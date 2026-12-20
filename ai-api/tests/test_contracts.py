import pytest
from pydantic import ValidationError

from app.schemas.contracts import (
    ChatHistoryItem,
    ChatRespondRequest,
    ConceptNodeOut,
    GenerateQuizRequest,
    ProcessLectureRequest,
    SynthesizeNotesRequest,
)


def test_empty_generated_text_is_rejected():
    with pytest.raises(ValidationError):
        SynthesizeNotesRequest(raw_notes='')


def test_quiz_question_count_bounds():
    assert GenerateQuizRequest(lecture_id='l1', transcript_text='text', num_questions=20).num_questions == 20
    with pytest.raises(ValidationError):
        GenerateQuizRequest(lecture_id='l1', transcript_text='text', num_questions=0)
    with pytest.raises(ValidationError):
        GenerateQuizRequest(lecture_id='l1', transcript_text='text', num_questions=21)


def test_chat_request_defaults_and_style_validation():
    req = ChatRespondRequest(user_id='u1', message='hello')
    assert req.ai_creativity == 'concise'
    assert req.rag_enabled is True
    assert req.history == []

    with pytest.raises(ValidationError):
        ChatRespondRequest(user_id='u1', message='hello', ai_creativity='poetic')
    with pytest.raises(ValidationError):
        ChatHistoryItem(sender='human', text='hi')


def test_concept_node_type_and_lecture_payload():
    assert ConceptNodeOut(id='n1', label='Root', description='', type='root', x=0, y=0).type == 'root'
    with pytest.raises(ValidationError):
        ConceptNodeOut(id='n1', label='Root', description='', type='unknown', x=0, y=0)

    req = ProcessLectureRequest(
        lecture_id='l1', user_id='u1', file_url='/tmp/file.mp3', mime_type='audio/mpeg'
    )
    assert 'callback_url' not in req.model_dump()
    assert req.model is None
