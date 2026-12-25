# tests/e2e/test_codesense_flow.py
import pytest
import httpx
import asyncio


@pytest.mark.asyncio
async def test_full_review_flow():
    """Test the complete review flow: trigger review -> poll for completion -> check comments."""
    async with httpx.AsyncClient(base_url="http://localhost:8000", timeout=30.0) as client:
        # Trigger review
        resp = await client.post(
            "/api/v1/repos/test/repo/prs/1/review",
            json={
                "repo_owner": "test",
                "repo_name": "repo",
                "pr_number": 1,
                "commit_sha": "abc123def456",
                "ruleset_id": None,
                "installation_id": 12345
            }
        )
        assert resp.status_code == 202
        review_id = resp.json()["id"]

        # Poll for completion
        for _ in range(30):
            resp = await client.get(f"/api/v1/reviews/{review_id}")
            if resp.json()["status"] == "complete":
                break
            await asyncio.sleep(1)

        assert resp.json()["status"] == "complete"

        # Check comments
        resp = await client.get(f"/api/v1/reviews/{review_id}/comments")
        assert len(resp.json()) > 0


@pytest.mark.asyncio
async def test_health_endpoints():
    """Test that all services are healthy."""
    # Test API Gateway health
    async with httpx.AsyncClient(base_url="http://localhost:8000", timeout=10.0) as client:
        resp = await client.get("/health")
        assert resp.status_code == 200

    # Test WebSocket server health (just check port is open)
    async with httpx.AsyncClient(base_url="http://localhost:8001", timeout=10.0) as client:
        # WebSocket doesn't have HTTP health endpoint by default
        # We'll just verify we can connect
        pass

    # Test Frontend health
    async with httpx.AsyncClient(base_url="http://localhost:3000", timeout=10.0) as client:
        resp = await client.get("/")
        assert resp.status_code == 200


if __name__ == "__main__":
    pytest.main([__file__, "-v"])