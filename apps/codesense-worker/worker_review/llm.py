# apps/codesense-worker/worker_review/llm.py
import json
from typing import List, Dict, Any
from dataclasses import dataclass

from worker_review.prompts import SYSTEM_PROMPT, FEW_SHOT_EXAMPLES


@dataclass
class ReviewComment:
    file: str
    line: int
    side: str
    severity: str
    message: str
    suggestion: str
    confidence: float


async def completion(prompt: str) -> str:
    """Call LLM API. In tests, this is mocked."""
    # This will be replaced by actual LLM call in production
    # Using litellm or similar in real implementation
    raise NotImplementedError("LLM completion not implemented")


async def analyze_diff(diff: str, filename: str, ruleset: Dict[str, Any]) -> List[ReviewComment]:
    """
    Analyze a diff using LLM and return structured review comments.

    Args:
        diff: The unified diff text for a single file
        filename: The filename being reviewed
        ruleset: Optional ruleset configuration

    Returns:
        List of ReviewComment objects
    """
    # Build the prompt with diff and few-shot examples
    examples_text = "\n\n".join([
        f"Example diff:\n{ex['diff']}\n\nExpected output:\n{json.dumps(ex['comments'], indent=2)}"
        for ex in FEW_SHOT_EXAMPLES
    ])

    user_prompt = f"""Review this diff for {filename}:

{diff}

{f"Ruleset: {json.dumps(ruleset)}" if ruleset else ""}

Examples:
{examples_text}

Return ONLY the JSON array of comments."""

    try:
        response = await completion(user_prompt)

        # Parse JSON response
        comments_data = json.loads(response)

        # Validate and convert to ReviewComment objects
        comments = []
        for c in comments_data:
            if all(k in c for k in ("file", "line", "side", "severity", "message", "suggestion", "confidence")):
                comments.append(ReviewComment(
                    file=c["file"],
                    line=c["line"],
                    side=c["side"],
                    severity=c["severity"],
                    message=c["message"],
                    suggestion=c["suggestion"],
                    confidence=c["confidence"],
                ))

        return comments

    except json.JSONDecodeError:
        # Return empty list on invalid JSON
        return []
    except Exception:
        # Return empty list on any other error
        return []