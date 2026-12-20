import pytest

from app.core.gemini import GeminiResponseError, GeminiUnavailableError
from app.pipelines.rag import RetrievedChunk
from app.schemas.contracts import (
    ChatRespondResponse,
    GenerateConceptMapResponse,
    GenerateQuizResponse,
    GenerateStudyGuideResponse,
    SemanticSearchHit,
    SynthesizeNotesResponse,
)


def _quiz(question_count=3, options=None):
    opts = options or ['a', 'b', 'c', 'd']
    return {
        'title': 'Quiz',
        'questions': [
            {
                'question': f'Q{i}?',
                'options': opts,
                'correctAnswerIndex': 1,
                'explanation': 'e',
            }
            for i in range(question_count)
        ],
    }


def _guide():
    return {
        'title': 'Guide',
        'chapters': [
            {
                'title': 'Chapter',
                'content': 'content',
                'keyPoints': ['point'],
                'definitions': [],
                'examples': ['example'],
                'commonMistakes': ['mistake'],
                'vivaQuestions': [{'question': 'Q?', 'answer': 'A'}],
            }
        ],
    }


def test_all_generation_endpoints(api_client, monkeypatch):
    client, headers = api_client
    calls = []

    def fake_structured(prompt, schema, model=None):
        calls.append((prompt, schema.__name__, model))
        if schema is SynthesizeNotesResponse:
            return SynthesizeNotesResponse(
                title='Notes',
                summary='Summary',
                highlights=['hi'],
                terms=[{'term': 'TCP', 'definition': 'protocol'}],
            )
        if schema is GenerateQuizResponse:
            return GenerateQuizResponse(**_quiz(3))
        if schema is GenerateStudyGuideResponse:
            return GenerateStudyGuideResponse(**_guide())
        return GenerateConceptMapResponse(
            title='Map',
            nodes=[
                {
                    'id': 'root',
                    'label': 'Root',
                    'description': '',
                    'type': 'root',
                    'x': 0,
                    'y': 0,
                }
            ],
            edges=[],
        )

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    notes = client.post(
        '/ai/notes/synthesize',
        json={'raw_notes': 'rough class notes', 'model': 'gemini-test'},
        headers=headers,
    )
    assert notes.status_code == 200
    assert notes.json()['title'] == 'Notes'
    assert 'rough class notes' in calls[-1][0]
    assert calls[-1][2] == 'gemini-test'

    quiz = client.post(
        '/ai/generate/quiz',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text', 'num_questions': 3},
        headers=headers,
    )
    assert quiz.status_code == 200
    assert len(quiz.json()['questions']) == 3
    assert 'exactly 3 multiple-choice' in calls[-1][0]

    guide = client.post(
        '/ai/generate/study-guide',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text'},
        headers=headers,
    )
    assert guide.status_code == 200
    assert guide.json()['chapters'][0]['title'] == 'Chapter'

    concept_map = client.post(
        '/ai/generate/concept-map',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text'},
        headers=headers,
    )
    assert concept_map.status_code == 200
    body = concept_map.json()
    assert body['nodes'][0]['type'] == 'root'
    assert body['nodes'][0]['x'] == 40
    assert body['nodes'][0]['y'] == 48
    assert body['nodes'][0]['description'] == 'Root'


def test_concept_map_normalizes_coordinates_ids_and_edges(api_client, monkeypatch):
    client, headers = api_client

    def fake_structured(prompt, schema, model=None):
        return GenerateConceptMapResponse(
            title=' Map ',
            nodes=[
                {'id': 'a', 'label': 'First', 'description': '', 'type': 'category', 'x': 900, 'y': -50},
                {'id': 'a', 'label': 'Duplicate', 'description': 'desc', 'type': 'concept', 'x': 120, 'y': 250},
                {'id': 'b', 'label': 'Second', 'description': 'desc', 'type': 'detail', 'x': 500, 'y': 999},
            ],
            edges=[
                {'id': 'e1', 'source': 'a', 'target': 'a-2', 'label': ' links '},
                {'id': 'e2', 'source': 'a', 'target': 'a-2', 'label': 'duplicate'},
                {'id': 'e3', 'source': 'a', 'target': 'missing', 'label': 'broken'},
                {'id': 'e4', 'source': 'a', 'target': 'a', 'label': 'self'},
                {'id': 'e1', 'source': 'a-2', 'target': 'b', 'label': None},
            ],
        )

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    res = client.post(
        '/ai/generate/concept-map',
        json={'lecture_id': 'l1', 'transcript_text': 'text'},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body['title'] == 'Map'
    assert [n['id'] for n in body['nodes']] == ['a', 'a-2', 'b']
    assert body['nodes'][0]['type'] == 'root'
    assert all(n['type'] != 'root' or n['id'] == 'a' for n in body['nodes'])
    assert body['nodes'][0]['x'] == 500
    assert body['nodes'][0]['y'] == 48
    assert body['nodes'][0]['description'] == 'First'
    assert body['nodes'][2]['x'] == 500
    assert body['nodes'][2]['y'] == 420
    assert [(e['source'], e['target'], e['label']) for e in body['edges']] == [
        ('a', 'a-2', 'links'),
        ('a-2', 'b', None),
    ]


def test_quiz_retries_when_question_count_is_short(api_client, monkeypatch):
    client, headers = api_client
    calls = []
    responses = [_quiz(1), _quiz(2)]

    def fake_structured(prompt, schema, model=None):
        calls.append(prompt)
        return GenerateQuizResponse(**responses[min(len(calls) - 1, 1)])

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    res = client.post(
        '/ai/generate/quiz',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text', 'num_questions': 2},
        headers=headers,
    )
    assert res.status_code == 200
    assert len(res.json()['questions']) == 2
    assert len(calls) == 2
    assert 'Correction: Return exactly 2 questions' in calls[1]


def test_quiz_rejects_duplicate_options_after_retry(api_client, monkeypatch):
    client, headers = api_client
    calls = []

    def fake_structured(prompt, schema, model=None):
        calls.append(prompt)
        return GenerateQuizResponse(**_quiz(1, options=['a', 'a', 'b', 'c']))

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    res = client.post(
        '/ai/generate/quiz',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text', 'num_questions': 1},
        headers=headers,
    )
    assert res.status_code == 502
    assert len(calls) == 2
    assert '4 distinct options' in res.json()['detail']


def test_study_guide_validator_rejects_blank_content(api_client, monkeypatch):
    client, headers = api_client
    calls = []
    payload = _guide()
    payload['chapters'][0]['keyPoints'] = ['   ']

    def fake_structured(prompt, schema, model=None):
        calls.append(prompt)
        return GenerateStudyGuideResponse(**payload)

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    res = client.post(
        '/ai/generate/study-guide',
        json={'lecture_id': 'l1', 'transcript_text': 'lecture text'},
        headers=headers,
    )
    assert res.status_code == 502
    assert len(calls) == 2
    assert 'keyPoints' in res.json()['detail']


def test_notes_validator_rejects_blank_terms(api_client, monkeypatch):
    client, headers = api_client

    def fake_structured(prompt, schema, model=None):
        return SynthesizeNotesResponse(
            title='Notes',
            summary='Summary',
            highlights=['hi'],
            terms=[{'term': ' ', 'definition': ' '}],
        )

    monkeypatch.setattr('app.routers.ai.generate_structured', fake_structured)

    res = client.post(
        '/ai/notes/synthesize',
        json={'raw_notes': 'rough notes'},
        headers=headers,
    )
    assert res.status_code == 502


@pytest.mark.parametrize(
    ('error', 'status_code'),
    [
        (GeminiUnavailableError('Gemini service is temporarily unavailable. Please try again.'), 503),
        (GeminiResponseError('Gemini returned an invalid structured response. Please try again.'), 502),
    ],
)
def test_gemini_classified_errors_map_to_http_status(api_client, monkeypatch, error, status_code):
    client, headers = api_client

    def broken(prompt, schema, model=None):
        raise error

    monkeypatch.setattr('app.routers.ai.generate_structured', broken)

    res = client.post(
        '/ai/notes/synthesize',
        json={'raw_notes': 'some notes'},
        headers=headers,
    )
    assert res.status_code == status_code
    assert res.json()['detail'] == str(error)


def test_chat_respond_uses_rag_context_and_citations(api_client, monkeypatch):
    client, headers = api_client
    chunk = RetrievedChunk(
        chunk_id='c1',
        lecture_id='l1',
        lecture_title='Neural Networks',
        subject_name='AI',
        professor='Dr. Turing',
        lecture_summary='Summary',
        content='Backpropagation uses the chain rule.',
        start_time='12:30',
        related_concepts=['gradient'],
        similarity=0.9,
    )

    async def fake_retrieve(**kwargs):
        assert kwargs == {
            'user_id': 'u1',
            'query': 'How does backprop work?',
            'top_k': 5,
            'lecture_id': 'l1',
            'task': 'question answering',
        }
        return [chunk]

    def fake_generate_text(prompt, system_instruction, model=None):
        assert 'Neural Networks (AI @ 12:30)' in prompt
        assert 'USER: earlier question' in prompt
        assert 'bracketed markers [1], [2]' in system_instruction
        assert 'Socratic style' in system_instruction
        return 'Grounded answer'

    monkeypatch.setattr('app.routers.ai.retrieve_relevant_chunks', fake_retrieve)
    monkeypatch.setattr('app.routers.ai.generate_text', fake_generate_text)

    res = client.post(
        '/ai/chat/respond',
        json={
            'user_id': 'u1',
            'lecture_id': 'l1',
            'history': [{'sender': 'user', 'text': 'earlier question'}],
            'message': 'How does backprop work?',
            'ai_creativity': 'interactive',
            'rag_enabled': True,
        },
        headers=headers,
    )
    assert res.status_code == 200
    assert res.json() == {
        'reply': 'Grounded answer',
        'citations': ['Neural Networks (AI @ 12:30)'],
    }

    invalid = client.post(
        '/ai/chat/respond',
        json={'user_id': 'u1', 'message': 'hi', 'ai_creativity': 'poetic'},
        headers=headers,
    )
    assert invalid.status_code == 422


def test_semantic_search_and_lecture_processing(api_client, monkeypatch):
    client, headers = api_client

    async def fake_search(user_id, query, top_k):
        assert (user_id, query, top_k) == ('u1', 'deadlock', 2)
        return [
            SemanticSearchHit(
                lectureId='l1',
                lectureTitle='OS',
                subjectName='OS',
                professor='Dr. X',
                confidence=90,
                matchSegment='Banker',
                highlightText='Banker',
                summary='summary',
                relatedConcepts=[],
            )
        ]

    processed = []

    async def fake_pipeline(req):
        processed.append(req.lecture_id)

    monkeypatch.setattr('app.routers.ai.semantic_search_lectures', fake_search)
    monkeypatch.setattr('app.routers.ai.process_lecture_pipeline', fake_pipeline)

    search = client.post(
        '/ai/search/semantic',
        json={'user_id': 'u1', 'query': 'deadlock', 'top_k': 2},
        headers=headers,
    )
    assert search.status_code == 200
    assert search.json()[0]['lectureId'] == 'l1'

    blank = client.post(
        '/ai/search/semantic',
        json={'user_id': 'u1', 'query': '   ', 'top_k': 2},
        headers=headers,
    )
    assert blank.status_code == 200
    assert blank.json() == []

    process = client.post(
        '/ai/lectures/process',
        json={
            'lecture_id': 'l1',
            'user_id': 'u1',
            'file_url': 'C:/uploads/file.txt',
            'mime_type': 'text/plain',
        },
        headers=headers,
    )
    assert process.status_code == 202
    assert process.json() == {'status': 'accepted', 'lecture_id': 'l1'}
    assert processed == ['l1']


def test_gemini_failure_returns_500_without_leaking_key(api_client, monkeypatch):
    client, headers = api_client

    def broken(prompt, schema, model=None):
        raise RuntimeError('GEMINI_API_KEY is not configured in ai-api/.env')

    monkeypatch.setattr('app.routers.ai.generate_structured', broken)
    res = client.post(
        '/ai/notes/synthesize', json={'raw_notes': 'some notes'}, headers=headers
    )
    assert res.status_code == 500
    assert 'GEMINI_API_KEY' not in res.text
