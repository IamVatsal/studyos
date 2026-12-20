from app.pipelines.rag import (
    RetrievedChunk,
    _extract_highlight,
    build_rag_context,
    retrieve_relevant_chunks,
    semantic_search_lectures,
)


def chunk(lecture_id='l1', content='Backpropagation uses the chain rule.', similarity=0.9):
    return RetrievedChunk(
        chunk_id='c1',
        lecture_id=lecture_id,
        lecture_title='Neural Networks',
        subject_name='AI',
        professor='Dr. Turing',
        lecture_summary='Summary',
        content=content,
        start_time='12:30',
        related_concepts=['gradient', 'chain rule'],
        similarity=similarity,
    )


def test_extract_highlight_finds_query_term_or_truncates():
    assert _extract_highlight('Long intro. Backpropagation follows.', 'backpropagation').startswith('Long intro.')
    assert _extract_highlight('abcdefghij', 'zzz') == 'abcdefghij'


def test_build_rag_context_citations():
    assert build_rag_context([]) == ('', [])
    text, citations = build_rag_context([chunk()])
    assert citations == ['Neural Networks (AI @ 12:30)']
    assert text.startswith('[1] Neural Networks (AI @ 12:30)')


async def test_semantic_search_deduplicates_lectures_and_clamps_confidence(monkeypatch):
    async def fake_retrieve(**_kwargs):
        return [chunk('l1', similarity=1.4), chunk('l1', similarity=0.2), chunk('l2', similarity=-0.1)]

    monkeypatch.setattr('app.pipelines.rag.retrieve_relevant_chunks', fake_retrieve)
    hits = await semantic_search_lectures(user_id='u1', query='backprop', top_k=2)
    assert [hit.lectureId for hit in hits] == ['l1', 'l2']
    assert hits[0].confidence == 100
    assert hits[1].confidence == 0
    assert hits[0].relatedConcepts == ['gradient', 'chain rule']


async def test_semantic_search_highlight_is_substring_of_excerpt_near_boundary(monkeypatch):
    long_content = 'a' * 370 + ' backprop ' + 'b' * 300

    async def fake_retrieve(**_kwargs):
        return [chunk('l1', content=long_content, similarity=0.8)]

    monkeypatch.setattr('app.pipelines.rag.retrieve_relevant_chunks', fake_retrieve)
    hits = await semantic_search_lectures(user_id='u1', query='backprop', top_k=1)

    assert len(hits) == 1
    assert len(hits[0].matchSegment) <= 400
    assert hits[0].highlightText
    assert hits[0].highlightText in hits[0].matchSegment
    assert 'backprop' in hits[0].highlightText


async def test_semantic_search_highlight_falls_back_inside_excerpt(monkeypatch):
    long_content = 'intro ' + ('x' * 450) + ' backprop'

    async def fake_retrieve(**_kwargs):
        return [chunk('l1', content=long_content, similarity=0.8)]

    monkeypatch.setattr('app.pipelines.rag.retrieve_relevant_chunks', fake_retrieve)
    hits = await semantic_search_lectures(user_id='u1', query='backprop', top_k=1)

    assert hits[0].highlightText == hits[0].matchSegment[:160]
    assert hits[0].highlightText in hits[0].matchSegment


async def test_retrieve_relevant_chunks_passes_embedding_and_filters(monkeypatch):
    class Conn:
        def __init__(self):
            self.args = None

        async def fetch(self, sql, *args):
            self.args = args
            return [
                {
                    'chunk_id': 'c1',
                    'lecture_id': 'l1',
                    'lecture_title': 'Neural Networks',
                    'subject_name': 'AI',
                    'professor': 'Dr. Turing',
                    'lecture_summary': None,
                    'content': 'text',
                    'start_time': None,
                    'related_concepts': None,
                    'similarity': 0.75,
                }
            ]

    class Ctx:
        def __init__(self, conn):
            self.conn = conn

        async def __aenter__(self):
            return self.conn

        async def __aexit__(self, *_exc):
            return False

    class Pool:
        def __init__(self, conn):
            self.conn = conn

        def acquire(self):
            return Ctx(self.conn)

    conn = Conn()
    embed_calls = []

    def fake_embed(text, **kwargs):
        embed_calls.append((text, kwargs))
        return [0.1] * 768

    monkeypatch.setattr('app.pipelines.rag.get_db_pool', lambda: Pool(conn))
    monkeypatch.setattr('app.pipelines.rag.embed_text', fake_embed)

    result = await retrieve_relevant_chunks(
        user_id='u1', query='backprop', top_k=4, lecture_id='l9'
    )

    assert conn.args == ([0.1] * 768, 'u1', 'l9', 4)
    assert embed_calls == [('backprop', {'kind': 'query', 'task': 'search result'})]
    assert result[0].similarity == 0.75
    assert result[0].related_concepts == []
