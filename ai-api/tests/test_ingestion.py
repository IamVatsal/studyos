import json
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.core.gemini import GeminiResponseError
from app.pipelines.ingestion import (
    ExtractedLecturePayload,
    TranscriptSegmentOut,
    _extract_lecture_with_gemini,
    chunk_transcript,
    process_lecture_pipeline,
)
from app.schemas.contracts import ProcessLectureRequest, TermDefinition


class _Ctx:
    def __init__(self, value):
        self.value = value

    async def __aenter__(self):
        return self.value

    async def __aexit__(self, *_exc):
        return False


class FakeConn:
    def __init__(self):
        self.executes = []
        self.executemany_calls = []
        self.embed_calls = []
        self.events = []

    async def execute(self, sql, *args):
        self.executes.append((sql, args))
        self.events.append(('execute', sql))

    async def fetchval(self, sql, *args):
        assert 'SELECT title FROM lectures' in sql
        return 'Neural Networks'

    async def executemany(self, sql, rows):
        self.executemany_calls.append((sql, rows))
        self.events.append(('executemany', sql))

    def transaction(self):
        return _Ctx(self)


class FakePool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        return _Ctx(self.conn)


def request():
    return ProcessLectureRequest(
        lecture_id='11111111-1111-4111-8111-111111111111',
        user_id='22222222-2222-4222-8222-222222222222',
        file_url='C:/uploads/lecture.txt',
        mime_type='text/plain',
    )


def extracted():
    return ExtractedLecturePayload(
        summary='A short summary',
        key_topics=['topic-a', 'topic-b'],
        definitions=[TermDefinition(term='Vector', definition='A numeric array')],
        transcript=[TranscriptSegmentOut(speaker='Dr. X', time='01:15', text='Backpropagation')],
    )


def patched(monkeypatch, conn, payload=None, error=None, embed_error=None):
    pool = FakePool(conn)

    def extract(*_args):
        if error:
            raise error
        return payload or extracted()

    def fake_embed(text, **kwargs):
        conn.embed_calls.append((text, kwargs))
        if embed_error:
            raise embed_error
        return [0.01] * 768

    monkeypatch.setattr('app.pipelines.ingestion.get_db_pool', lambda: pool)
    monkeypatch.setattr('app.pipelines.ingestion._extract_lecture_with_gemini', extract)
    monkeypatch.setattr('app.pipelines.ingestion.embed_text', fake_embed)


def test_chunk_transcript_handles_empty_and_short_windows():
    assert chunk_transcript([]) == []

    segments = [
        TranscriptSegmentOut(speaker='A', time='00:01', text='one'),
        TranscriptSegmentOut(speaker='B', time='00:02', text='two'),
        TranscriptSegmentOut(speaker='C', time='00:03', text='three'),
    ]
    chunks = chunk_transcript(segments, max_chars=10, overlap_segments=1)
    assert [start for _, start in chunks] == ['00:01', '00:02', '00:03']
    assert all('one' in text or 'two' in text or 'three' in text for text, _ in chunks)


@pytest.mark.asyncio
async def test_successful_ingestion_writes_transcript_definitions_and_vectors(monkeypatch):
    conn = FakeConn()
    patched(monkeypatch, conn)
    req = request()

    await process_lecture_pipeline(req)

    status_updates = [
        (sql, args) for sql, args in conn.executes if 'UPDATE lectures' in sql and 'status' in sql
    ]
    assert any(
        "status = 'Processing'" in sql and args == (req.lecture_id,)
        for sql, args in status_updates
    )
    assert any(
        "status = 'Ready'" in sql and args[0] == req.lecture_id
        for sql, args in status_updates
    )
    assert any('DELETE FROM lecture_chunks' in sql for sql, _ in conn.executes)
    assert len(conn.executemany_calls) == 3
    assert 'embedding' in conn.executemany_calls[-1][0]
    assert len(conn.executemany_calls[-1][1]) == 1
    assert conn.executemany_calls[-1][1][0][-1] == [0.01] * 768
    assert len(conn.embed_calls) == 1
    embedded_text, embed_kwargs = conn.embed_calls[0]
    assert 'Backpropagation' in embedded_text
    assert embed_kwargs == {'kind': 'document', 'title': 'Neural Networks'}

    delete_index = min(
        i for i, (event, sql) in enumerate(conn.events) if event == 'execute' and 'DELETE' in sql
    )
    assert delete_index > 0
    assert all(
        not (event == 'execute' and 'DELETE' in sql)
        for event, sql in conn.events[:delete_index]
    )
    assert any(
        event == 'executemany' and 'embedding' in sql
        for event, sql in conn.events[delete_index:]
    )


@pytest.mark.asyncio
async def test_ingestion_failure_marks_lecture_failed(monkeypatch):
    conn = FakeConn()
    patched(monkeypatch, conn, error=RuntimeError('Gemini unavailable'))

    req = request()
    await process_lecture_pipeline(req)

    assert any(
        "status = 'Failed'" in sql and args == (req.lecture_id,)
        for sql, args in conn.executes
        if 'UPDATE lectures SET status' in sql
    )
    assert conn.executemany_calls == []
    assert conn.embed_calls == []
    assert not any('DELETE' in sql for sql, _ in conn.executes)


@pytest.mark.asyncio
async def test_embedding_failure_preserves_existing_lecture_rows(monkeypatch):
    conn = FakeConn()
    patched(monkeypatch, conn, embed_error=RuntimeError('Gemini rate limited'))
    req = request()

    await process_lecture_pipeline(req)

    assert any(
        "status = 'Failed'" in sql and args == (req.lecture_id,)
        for sql, args in conn.executes
        if 'UPDATE lectures SET status' in sql
    )
    assert conn.executemany_calls == []
    assert not any('DELETE' in sql for sql, _ in conn.executes)


def _fake_file_client(states, mime_capture, *, generate_errors=None):
    payload = extracted().model_dump()
    generate_errors = list(generate_errors or [])
    generate_calls = []

    class Files:
        def upload(self, *, file, config):
            mime_capture.append(config)
            return SimpleNamespace(name='files/1', state=states[0])

        def get(self, *, name):
            assert name == 'files/1'
            return SimpleNamespace(name='files/1', state=states[1])

        def delete(self, *, name):
            mime_capture.append(('delete', name))

    class Models:
        def generate_content(self, *, model, contents, config):
            generate_calls.append((model, contents, config))
            if generate_errors:
                raise generate_errors.pop(0)
            mime_capture.append(('contents', contents))
            return SimpleNamespace(text=json.dumps(payload))

    client = SimpleNamespace(files=Files(), models=Models(), generate_calls=generate_calls)
    return client


def test_extract_waits_for_uploaded_file_to_become_active(monkeypatch, tmp_path):
    captured = []
    sleeps = []
    slides = tmp_path / 'slides.pdf'
    slides.write_bytes(b'%PDF-1.4')
    monkeypatch.setattr(settings, 'allowed_upload_dir', str(tmp_path))
    monkeypatch.setattr(
        'app.pipelines.ingestion.get_gemini_client',
        lambda: _fake_file_client(['PROCESSING', 'ACTIVE'], captured),
    )
    monkeypatch.setattr('app.pipelines.ingestion.time.sleep', lambda seconds: sleeps.append(seconds))
    monkeypatch.setattr(settings, 'file_poll_interval_seconds', 0)
    monkeypatch.setattr(settings, 'file_processing_timeout_seconds', 5)

    result = _extract_lecture_with_gemini(str(slides), 'application/pdf', None)

    assert result.summary == 'A short summary'
    assert sleeps == [0]
    assert captured[0].mime_type == 'application/pdf'
    assert ('delete', 'files/1') in captured


def test_extract_retries_503_and_returns_extraction(monkeypatch, tmp_path):
    import httpx
    from google.genai import errors

    captured = []
    slides = tmp_path / 'slides.pdf'
    slides.write_bytes(b'%PDF-1.4')
    error_503 = errors.ServerError(
        503,
        httpx.Response(
            503,
            json={'error': {'message': 'high demand', 'status': 'UNAVAILABLE'}},
        ),
    )
    client = _fake_file_client(['ACTIVE', 'ACTIVE'], captured, generate_errors=[error_503])
    monkeypatch.setattr(settings, 'allowed_upload_dir', str(tmp_path))
    monkeypatch.setattr('app.pipelines.ingestion.get_gemini_client', lambda: client)
    monkeypatch.setattr('app.pipelines.ingestion.time.sleep', lambda _seconds: None)
    monkeypatch.setattr(settings, 'gemini_retry_delay_seconds', 0)
    monkeypatch.setattr(settings, 'gemini_max_retries', 2)

    result = _extract_lecture_with_gemini(str(slides), 'application/pdf', None)

    assert result.summary == 'A short summary'
    assert len(client.generate_calls) == 2
    assert ('delete', 'files/1') in captured


def test_extract_rejects_failed_uploaded_file(monkeypatch, tmp_path):
    captured = []
    slides = tmp_path / 'slides.pdf'
    slides.write_bytes(b'%PDF-1.4')
    monkeypatch.setattr(settings, 'allowed_upload_dir', str(tmp_path))
    monkeypatch.setattr(
        'app.pipelines.ingestion.get_gemini_client',
        lambda: _fake_file_client(['FAILED', 'FAILED'], captured),
    )
    monkeypatch.setattr('app.pipelines.ingestion.time.sleep', lambda _seconds: None)

    with pytest.raises(GeminiResponseError, match='failed to process'):
        _extract_lecture_with_gemini(str(slides), 'application/pdf', None)


def test_extract_rejects_path_outside_allowed_upload_dir(monkeypatch, tmp_path):
    upload_dir = tmp_path / 'uploads'
    upload_dir.mkdir()
    secret_file = tmp_path / 'secret.txt'
    secret_file.write_text('top-secret', encoding='utf-8')
    monkeypatch.setattr(settings, 'allowed_upload_dir', str(upload_dir))

    with pytest.raises(ValueError, match='outside allowed upload directory'):
        _extract_lecture_with_gemini(str(secret_file), 'text/plain', None)


@pytest.mark.asyncio
async def test_deleted_lecture_skips_gemini_extraction(monkeypatch):
    conn = FakeConn()

    async def missing_title(_sql, *_args):
        return None

    conn.fetchval = missing_title
    extract_called = False

    def fail_if_called(*_args):
        nonlocal extract_called
        extract_called = True
        raise AssertionError('Should not call Gemini for deleted lecture')

    pool = FakePool(conn)
    monkeypatch.setattr('app.pipelines.ingestion.get_db_pool', lambda: pool)
    monkeypatch.setattr('app.pipelines.ingestion._extract_lecture_with_gemini', fail_if_called)

    await process_lecture_pipeline(request())
    assert extract_called is False
    assert conn.executes == []


@pytest.mark.asyncio
async def test_empty_extraction_marks_lecture_failed(monkeypatch):
    conn = FakeConn()
    empty_payload = ExtractedLecturePayload(
        summary='   ',
        key_topics=[],
        definitions=[],
        transcript=[],
    )
    patched(monkeypatch, conn, payload=empty_payload)
    req = request()

    await process_lecture_pipeline(req)

    assert any(
        "status = 'Failed'" in sql and "progress = 0" in sql and args == (req.lecture_id,)
        for sql, args in conn.executes
    )
    assert conn.executemany_calls == []
