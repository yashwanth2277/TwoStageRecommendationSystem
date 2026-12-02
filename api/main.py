
import re
from contextlib import asynccontextmanager

import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from api.artifacts import RecommendationArtifacts
from api.pipeline import RecommendationPipeline
from api.database import (
    initialize_db,
    profile_exists,
    get_profile_ratings,
)
from api.profile_builder import (
    build_user_profile,
    get_profile_status,
    score_movie_for_profile,
)
from api.routes.movies import router as movies_router
from api.routes.users import router as users_router
from api.tmdb import (
    get_movie_poster,
    get_movie_details,
    discover_tmdb_movies_by_genres,
)

load_dotenv()

artifacts = None
pipeline = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global artifacts, pipeline

    initialize_db()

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

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(movies_router)
app.include_router(users_router)


class GenreRecommendationRequest(BaseModel):
    genres: list[str] = Field(min_length=1, max_length=18)
    top_k: int = Field(default=10, ge=1, le=100)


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

        for movie in recommendations:
            movie["poster_url"] = get_movie_poster(movie["title"])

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





@app.post("/recommend/by-genres")
def recommend_by_genres(request: GenreRecommendationRequest):
    if artifacts is None:
        raise HTTPException(
            status_code=503,
            detail="Recommendation service is not ready.",
        )

    selected_genres = set(request.genres)

    if not selected_genres:
        raise HTTPException(
            status_code=422,
            detail="Select at least one genre.",
        )

    available_genres = set(artifacts.genre_columns)
    invalid_genres = selected_genres - available_genres

    if invalid_genres:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "One or more selected genres are invalid.",
                "invalid_genres": sorted(invalid_genres),
                "available_genres": sorted(available_genres),
            },
        )

    try:
        # --------------------------------------------------
        # 1. Generate MovieLens recommendations
        # --------------------------------------------------

        movies = artifacts.movies.copy()

        movie_genres = (
            movies["genres"]
            .fillna("")
            .str.split("|")
        )

        movies["matched_genres"] = movie_genres.apply(
            lambda genres: selected_genres.intersection(genres)
        )

        movies["genre_match_score"] = (
            movies["matched_genres"].apply(len)
            / len(selected_genres)
        )

        movies = movies[
            movies["genre_match_score"] > 0
        ].copy()

        movielens_recommendations = []

        if not movies.empty:
            movie_stats = artifacts.movie_features.reset_index()

            movies = movies.merge(
                movie_stats[
                    [
                        "movie_idx",
                        "movie_total_interactions",
                        "movie_positive_ratio",
                        "movie_avg_rating",
                    ]
                ],
                on="movie_idx",
                how="left",
            )

            movies = movies.fillna({
                "movie_total_interactions": 0,
                "movie_positive_ratio": 0,
                "movie_avg_rating": 0,
            })

            log_popularity = np.log1p(
                movies["movie_total_interactions"].clip(lower=0)
            )

            max_popularity = log_popularity.max()

            if max_popularity > 0:
                movies["popularity_score"] = (
                    log_popularity / max_popularity
                )
            else:
                movies["popularity_score"] = 0

            movies["rating_score"] = (
                movies["movie_avg_rating"].clip(0, 5) / 5
            )

            # Preserve your existing MovieLens scoring formula.
            movies["ranking_score"] = (
                0.65 * movies["genre_match_score"]
                + 0.20 * movies["movie_positive_ratio"]
                + 0.10 * movies["rating_score"]
                + 0.05 * movies["popularity_score"]
            )

            movies = movies.sort_values(
                by=[
                    "ranking_score",
                    "movie_total_interactions",
                ],
                ascending=False,
            )

            movies = movies.head(request.top_k)

            movielens_recommendations = movies[
                [
                    "movie_id",
                    "title",
                    "genres",
                    "ranking_score",
                ]
            ].to_dict(orient="records")

        # --------------------------------------------------
        # 2. Add MovieLens identity and poster fields
        # --------------------------------------------------

        for movie in movielens_recommendations:
            movie["source"] = "movielens"
            movie["source_id"] = str(movie["movie_id"])
            movie["movie_key"] = (
                f"movielens:{movie['movie_id']}"
            )
            movie["tmdb_id"] = None
            movie["poster_url"] = get_movie_poster(
                movie["title"]
            )

        # --------------------------------------------------
        # 3. Normalize titles for duplicate filtering
        # --------------------------------------------------

        def normalize_title(title):
            title = re.sub(
                r"\s*\(\d{4}\)\s*$",
                "",
                str(title),
            )

            return title.strip().lower()

        existing_titles = {
            normalize_title(title)
            for title in artifacts.movies["title"].dropna()
        }

        # --------------------------------------------------
        # 4. Discover TMDB movies using selected genres
        # --------------------------------------------------

        tmdb_candidates = []

        try:
            tmdb_candidates = (
                discover_tmdb_movies_by_genres(
                    sorted(selected_genres),
                    page=1,
                )
            )
        except Exception as exc:
            print("TMDB genre discovery failed:", str(exc))
            tmdb_candidates = []

        print("TMDB discovered:", len(tmdb_candidates))
        print("Selected genres:", sorted(selected_genres))

        # --------------------------------------------------
        # 5. Score TMDB candidates
        # --------------------------------------------------

        tmdb_recommendations = []

        for movie in tmdb_candidates:
            title = movie.get("title", "")
            movie_key = movie.get("movie_key")

            if not title or not movie_key:
                continue

            normalized_title = normalize_title(title)

            # Avoid movies already present in MovieLens.
            if normalized_title in existing_titles:
                continue

            genres = movie.get("genres", "")

            tmdb_genres = set(
                genres.split("|")
            )

            matched_genres = (
                selected_genres.intersection(tmdb_genres)
            )

            if not matched_genres:
                continue

            genre_match_score = (
                len(matched_genres)
                / len(selected_genres)
            )

            try:
                tmdb_rating = float(
                    movie.get("rating") or 0
                )
            except (TypeError, ValueError):
                tmdb_rating = 0.0

            rating_score = max(
                0.0,
                min(tmdb_rating / 10.0, 1.0),
            )

            # TMDB candidates use content-based scoring.
            # They are not scored by the trained LightGBM model.
            ranking_score = (
                0.70 * genre_match_score
                + 0.30 * rating_score
            )

            tmdb_recommendations.append({
                "movie_id": None,
                "title": title,
                "genres": genres,
                "ranking_score": ranking_score,
                "source": "tmdb",
                "source_id": str(movie.get("source_id")),
                "movie_key": movie_key,
                "tmdb_id": movie.get("tmdb_id"),
                "poster_url": movie.get("poster_url"),
            })

            existing_titles.add(normalized_title)

        tmdb_recommendations.sort(
            key=lambda movie: movie["ranking_score"],
            reverse=True,
        )

        print(
            "TMDB candidates after filtering and scoring:",
            len(tmdb_recommendations),
        )

        print(
            "TMDB scores:",
            [
                (
                    movie["title"],
                    round(movie["ranking_score"], 4),
                )
                for movie in tmdb_recommendations[:10]
            ],
        )

        # --------------------------------------------------
        # 6. Select TMDB movies and fill remaining slots
        # --------------------------------------------------

        # Include up to 2 TMDB movies with a reasonable score.
        max_tmdb_recommendations = min(
            2,
            request.top_k,
        )

        minimum_tmdb_score = 0.65

        eligible_tmdb = [
            movie
            for movie in tmdb_recommendations
            if movie["ranking_score"] >= minimum_tmdb_score
        ]

        selected_tmdb = eligible_tmdb[
            :max_tmdb_recommendations
        ]

        # Fill remaining slots with MovieLens recommendations.
        remaining_slots = (
            request.top_k - len(selected_tmdb)
        )

        selected_movielens = (
            movielens_recommendations[:remaining_slots]
        )

        # Combine selected results and sort by score.
        recommendations = (
            selected_tmdb + selected_movielens
        )

        recommendations.sort(
            key=lambda movie: movie["ranking_score"],
            reverse=True,
        )

        print(
            "Final genre recommendation sources:",
            {
                "TMDB": sum(
                    movie.get("source") == "tmdb"
                    for movie in recommendations
                ),
                "MovieLens": sum(
                    movie.get("source") == "movielens"
                    for movie in recommendations
                ),
            },
        )

        return {
            "genres": sorted(selected_genres),
            "recommendation_count": len(recommendations),
            "recommendations": recommendations,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=(
                "Genre recommendation generation failed: "
                f"{str(exc)}"
            ),
        )



@app.get("/movie-details")
def movie_details(
    title: str | None = Query(None, min_length=1),
    tmdb_id: int | None = Query(None, gt=0),
):
    if tmdb_id is not None:
        details = get_movie_details(tmdb_id=tmdb_id)
    elif title:
        details = get_movie_details(title=title)
    else:
        raise HTTPException(
            status_code=400,
            detail="Provide either a movie title or TMDB ID.",
        )

    if details is None:
        raise HTTPException(
            status_code=404,
            detail="Movie details could not be found.",
        )

    return details
