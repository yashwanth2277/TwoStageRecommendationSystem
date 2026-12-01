import pytest
from fastapi.testclient import TestClient

from api.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_root_endpoint(client):
    response = client.get("/")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "running"
    assert data["architecture"] == "FAISS Retrieval + LightGBM Ranking"


def test_health_endpoint(client):
    response = client.get("/health")

    assert response.status_code == 200
    data = response.json()

    assert data["status"] == "healthy"
    assert data["artifacts_loaded"] is True
    assert data["users"] == 6040
    assert data["movies"] == 3883
    assert data["ranking_features"] == 48


def test_recommendations_endpoint(client):
    response = client.get("/recommend/1?top_k=10")

    assert response.status_code == 200
    data = response.json()

    assert data["user_id"] == 1
    assert data["recommendation_count"] == 10
    assert len(data["recommendations"]) == 10

    for movie in data["recommendations"]:
        assert "movie_id" in movie
        assert "title" in movie
        assert "genres" in movie
        assert "ranking_score" in movie


def test_invalid_user(client):
    response = client.get("/recommend/99999")

    assert response.status_code == 404
    assert response.json()["detail"] == "User ID 99999 does not exist."


def test_invalid_top_k(client):
    response = client.get("/recommend/1?top_k=101")

    assert response.status_code == 422