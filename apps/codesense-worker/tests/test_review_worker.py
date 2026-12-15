# apps/codesense-worker/tests/test_review_worker.py
import pytest
from unittest.mock import AsyncMock, patch
from worker_review.llm import analyze_diff
from worker_review.prompts import SYSTEM_PROMPT


@pytest.mark.asyncio
async def test_analyze_diff_returns_structured_comments():
    mock_response = '''
    [
        {"file": "test.py", "line": 10, "side": "RIGHT", "severity": "warning",
         "message": "Unused variable", "suggestion": "Remove or use", "confidence": 0.9}
    ]
    '''
    with patch('worker_review.llm.completion', return_value=mock_response):
        comments = await analyze_diff("def foo():\n    x = 1\n    return 2", "test.py", {})
        assert len(comments) == 1
        assert comments[0].file == "test.py"
        assert comments[0].line == 10
        assert comments[0].severity == "warning"


@pytest.mark.asyncio
async def test_analyze_diff_handles_invalid_json():
    with patch('worker_review.llm.completion', return_value="not json"):
        comments = await analyze_diff("code", "test.py", {})
        assert comments == []  # Should return empty, not crash