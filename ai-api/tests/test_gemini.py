from types import SimpleNamespace

import httpx
import pytest
from google.genai import errors

from app.core import gemini as gemini_module
from app.schemas.contracts import SynthesizeNotesResponse


def test_embedding_format_helpers():
    assert (
        gemini_module.format_embedding_document('chain rule')
        == 'title: none | text: chain rule'
    )
    assert (
        gemini_module.format_embedding_document('chain rule', 'Neural Networks')
        == 'title: Neural Networks | text: chain rule'
    )
    assert gemini_module.format_embedding_query('backprop') == 'task: search result | query: backprop'
    assert (
        gemini_module.format_embedding_query('why?', 'question answering')
        == 'task: question answering | query: why?'
    )


def _fake_client(captured, embeddings):
    class Models:
        def embed_content(self, *, model, contents, config):
            captured.update(model=model, contents=contents, config=config)
            return SimpleNamespace(
                embeddings=[SimpleNamespace(values=vector) for vector in embeddings]
            )

        def generate_content(self, *, model, contents, config):
            captured.update(model=model, contents=contents, config=config)
            return SimpleNamespace(text='answer')

    class Client:
        models = Models()

    return Client()


def test_generate_text_uses_configured_default_model(monkeypatch):
    captured = {}
    monkeypatch.setattr(
        gemini_module, 'get_gemini_client', lambda: _fake_client(captured, [])
    )
    monkeypatch.setattr(gemini_module.settings, 'default_model', 'gemini-3.8-flash')

    assert gemini_module.generate_text('question', 'system rule') == 'answer'
    assert captured['model'] == 'gemini-3.8-flash'
    assert captured['contents'] == 'question'
    assert captured['config'].system_instruction == 'system rule'


def test_embed_text_uses_embedding_2_with_768_dimensions(monkeypatch):
    captured = {}
    monkeypatch.setattr(
        gemini_module,
        'get_gemini_client',
        lambda: _fake_client(captured, [[0.01] * 768]),
    )

    vector = gemini_module.embed_text('chain rule', kind='document', title='Neural Networks')

    assert vector == [0.01] * 768
    assert captured['model'] == 'gemini-embedding-2'
    assert captured['contents'] == 'title: Neural Networks | text: chain rule'
    assert captured['config'].output_dimensionality == 768


def test_embed_text_formats_queries_and_rejects_wrong_dimensions(monkeypatch):
    captured = {}
    monkeypatch.setattr(
        gemini_module,
        'get_gemini_client',
        lambda: _fake_client(captured, [[0.02] * 32]),
    )

    with pytest.raises(RuntimeError, match='Expected 768-dimensional embedding, got 32'):
        gemini_module.embed_text('backprop', kind='query', task='question answering')

    assert captured['contents'] == 'task: question answering | query: backprop'


def _server_error(status=503):
    return errors.ServerError(
        status,
        httpx.Response(status, json={'error': {'message': 'high demand', 'status': 'UNAVAILABLE'}}),
    )


def test_generate_text_retries_transient_server_errors(monkeypatch):
    calls = []

    class Models:
        def generate_content(self, *, model, contents, config):
            calls.append(1)
            if len(calls) == 1:
                raise _server_error(503)
            return SimpleNamespace(text='recovered')

    class Client:
        models = Models()

    monkeypatch.setattr(gemini_module, 'get_gemini_client', lambda: Client())
    monkeypatch.setattr(gemini_module.settings, 'gemini_retry_delay_seconds', 0)
    monkeypatch.setattr(gemini_module.settings, 'gemini_max_retries', 2)

    assert gemini_module.generate_text('question') == 'recovered'
    assert len(calls) == 2


def test_generate_text_raises_unavailable_after_retries(monkeypatch):
    calls = []

    class Models:
        def generate_content(self, *, model, contents, config):
            calls.append(1)
            raise _server_error(503)

    class Client:
        models = Models()

    monkeypatch.setattr(gemini_module, 'get_gemini_client', lambda: Client())
    monkeypatch.setattr(gemini_module.settings, 'gemini_retry_delay_seconds', 0)
    monkeypatch.setattr(gemini_module.settings, 'gemini_max_retries', 1)

    with pytest.raises(gemini_module.GeminiUnavailableError, match='temporarily unavailable'):
        gemini_module.generate_text('question')
    assert len(calls) == 2


def test_retryable_classification_handles_status_and_connection_errors():
    assert gemini_module._is_retryable(
        errors.ServerError(
            503,
            httpx.Response(503, json={'error': {'message': 'high demand', 'status': 'UNAVAILABLE'}}),
        )
    )
    assert gemini_module._is_retryable(httpx.ReadError('connection reset'))
    assert not gemini_module._is_retryable(
        errors.ClientError(400, httpx.Response(400, json={'error': {'message': 'bad request'}}))
    )


def test_generate_structured_retries_invalid_json(monkeypatch):
    calls = []

    class Models:
        def generate_content(self, *, model, contents, config):
            calls.append(1)
            if len(calls) == 1:
                return SimpleNamespace(text='not json')
            return SimpleNamespace(
                text=(
                    '{"title":"Notes","summary":"Summary","highlights":["hi"],'
                    '"terms":[{"term":"TCP","definition":"protocol"}]}'
                )
            )

    class Client:
        models = Models()

    monkeypatch.setattr(gemini_module, 'get_gemini_client', lambda: Client())
    monkeypatch.setattr(gemini_module.settings, 'gemini_retry_delay_seconds', 0)
    monkeypatch.setattr(gemini_module.settings, 'gemini_max_retries', 1)

    notes = gemini_module.generate_structured('prompt', SynthesizeNotesResponse)
    assert notes.title == 'Notes'
    assert len(calls) == 2
