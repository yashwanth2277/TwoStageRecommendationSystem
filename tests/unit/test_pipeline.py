import numpy as np
import pytest

from api.artifacts import RecommendationArtifacts
from api.pipeline import RecommendationPipeline


@pytest.fixture(scope="module")
def pipeline():
    artifacts = RecommendationArtifacts()
    return RecommendationPipeline(artifacts)


def test_candidate_retrieval(pipeline):
    candidates = pipeline.retrieve_candidates(user_idx=0)

    assert not candidates.empty
    assert candidates["movie_idx"].is_unique
    assert candidates["movie_idx"].min() >= 0


def test_seen_movies_are_filtered(pipeline):
    candidates = pipeline.retrieve_candidates(user_idx=0)

    seen = pipeline.artifacts.seen_items.get(0, set())

    assert not any(movie in seen for movie in candidates["movie_idx"])


def test_feature_schema(pipeline):
    candidates = pipeline.retrieve_candidates(user_idx=0)
    features = pipeline.build_features(candidates)

    assert features.shape[1] == 48
    assert list(features.columns) == pipeline.artifacts.feature_columns
    assert np.isfinite(features.to_numpy()).all()


def test_ranking_integrity(pipeline):
    results = pipeline.recommend(user_idx=0, top_k=20)

    assert len(results) == 20
    assert results["movie_idx"].is_unique
    assert results["ranking_score"].is_monotonic_decreasing
    assert np.isfinite(results["ranking_score"]).all()


def test_recommendation_limit(pipeline):
    results = pipeline.recommend(user_idx=0, top_k=5)

    assert len(results) == 5