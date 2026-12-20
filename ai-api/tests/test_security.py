from app.schemas.contracts import SynthesizeNotesResponse


def test_internal_key_guard(api_client, monkeypatch):
    client, headers = api_client
    monkeypatch.setattr(
        'app.routers.ai.generate_structured',
        lambda prompt, schema, model=None: SynthesizeNotesResponse(
            title='ok',
            summary='ok',
            highlights=['ok'],
            terms=[{'term': 'ok', 'definition': 'ok'}],
        ),
    )
    payload = {'raw_notes': 'some rough notes'}

    missing = client.post('/ai/notes/synthesize', json=payload)
    # FastAPI validates the required header before dependency body execution.
    assert missing.status_code == 422

    wrong = client.post(
        '/ai/notes/synthesize', json=payload, headers={'X-Internal-Service-Key': 'wrong'}
    )
    assert wrong.status_code == 401

    allowed = client.post('/ai/notes/synthesize', json=payload, headers=headers)
    assert allowed.status_code == 200
