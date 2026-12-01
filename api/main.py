
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query

from api.artifacts import RecommendationArtifacts
from api.pipeline import RecommendationPipeline


artifacts = None
pipeline = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global artifacts, pipeline

    artifacts = RecommendationArtifacts()
    pipeline = RecommendationPipeline(artifacts)

    yield

    artifacts = None
    pipeline = None


app = FastAPI(
    title="Two-Stage Recommendation System",
    description="Movie recommendations using FAISS retrieval and LightGBM ranking.",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/")
def root():
    return {
        "name": "Two-Stage Recommendation System",
        "status": "running",
        "architecture": "FAISS Retrieval + LightGBM Ranking",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    if artifacts is None or pipeline is None:
        return {
            "status": "unavailable",
            "artifacts_loaded": False,
        }

    return {
        "status": "healthy",
        "artifacts_loaded": True,
        "users": len(artifacts.users),
        "movies": len(artifacts.movies),
        "ranking_features": len(artifacts.feature_columns),
    }


@app.get("/recommend/{user_id}")
def recommend(
    user_id: int,
    top_k: int = Query(default=10, ge=1, le=100),
):
    if artifacts is None or pipeline is None:
        raise HTTPException(
            status_code=503,
            detail="Recommendation service is not ready.",
        )

    if user_id not in artifacts.user_id_to_idx:
        raise HTTPException(
            status_code=404,
            detail=f"User ID {user_id} does not exist.",
        )

    user_idx = artifacts.user_id_to_idx[user_id]

    try:
        results = pipeline.recommend(
            user_idx=user_idx,
            top_k=top_k,
        )

        recommendations = results[
            ["movie_id", "title", "genres", "ranking_score"]
        ].to_dict(orient="records")

        return {
            "user_id": user_id,
            "recommendation_count": len(recommendations),
            "recommendations": recommendations,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Recommendation generation failed: {str(exc)}",
        )
