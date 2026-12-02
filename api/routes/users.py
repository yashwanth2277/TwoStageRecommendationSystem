
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from api.database import (
    create_profile,
    profile_exists,
    save_rating,
    get_profile_ratings,
)


router = APIRouter(prefix="/users", tags=["Users"])


class RatingRequest(BaseModel):
    movie_key: str = Field(min_length=1)
    source: Literal["movielens", "tmdb"]
    source_id: str = Field(min_length=1)
    tmdb_id: int | None = None
    title: str = Field(min_length=1)
    genres: str = ""
    poster_url: str | None = None
    rating: int = Field(ge=1, le=5)


@router.post("")
def create_user():
    profile_id = create_profile()

    return {
        "profile_id": profile_id,
        "message": "Profile created successfully",
    }


@router.get("/{profile_id}")
def get_user(profile_id: str):
    if not profile_exists(profile_id):
        raise HTTPException(
            status_code=404,
            detail="Profile not found",
        )

    ratings = get_profile_ratings(profile_id)

    return {
        "profile_id": profile_id,
        "ratings_count": len(ratings),
    }


@router.post("/{profile_id}/ratings")
def add_rating(
    profile_id: str,
    rating_data: RatingRequest,
):
    if not profile_exists(profile_id):
        raise HTTPException(
            status_code=404,
            detail="Profile not found",
        )

    save_rating(
        profile_id=profile_id,
        movie_key=rating_data.movie_key,
        source=rating_data.source,
        source_id=rating_data.source_id,
        tmdb_id=rating_data.tmdb_id,
        title=rating_data.title,
        genres=rating_data.genres,
        poster_url=rating_data.poster_url,
        rating=rating_data.rating,
    )

    return {
        "message": "Rating saved successfully",
        "movie_key": rating_data.movie_key,
        "rating": rating_data.rating,
    }


@router.get("/{profile_id}/ratings")
def get_user_ratings(profile_id: str):
    if not profile_exists(profile_id):
        raise HTTPException(
            status_code=404,
            detail="Profile not found",
        )

    ratings = get_profile_ratings(profile_id)

    return {
        "profile_id": profile_id,
        "ratings_count": len(ratings),
        "ratings": ratings,
    }
