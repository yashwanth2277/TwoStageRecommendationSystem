
from collections import defaultdict


MIN_RATINGS_FOR_RECOMMENDATIONS = 5

# Small neutral prior to prevent overconfidence with very few ratings.
GENRE_SMOOTHING = 0.5


def build_user_profile(
    ratings: list[dict],
) -> dict:
    """
    Build a genre preference profile from 1-5 movie ratings.

    Rating preference:
        1 -> -1.0
        2 -> -0.5
        3 ->  0.0
        4 ->  0.5
        5 ->  1.0

    Every valid rating contributes genre evidence.
    Neutral ratings contribute zero preference.
    """

    genre_preference_sum = defaultdict(float)
    genre_rating_count = defaultdict(int)

    rated_movie_keys = set()
    valid_rating_count = 0

    for rating_data in ratings:
        try:
            rating = float(rating_data.get("rating", 3))
        except (TypeError, ValueError):
            continue

        if not 1 <= rating <= 5:
            continue

        valid_rating_count += 1

        movie_key = rating_data.get("movie_key")

        if movie_key:
            rated_movie_keys.add(movie_key)

        genres = rating_data.get("genres", "")

        if isinstance(genres, str):
            genres = genres.split("|")

        preference = (rating - 3.0) / 2.0

        for genre in genres:
            genre = genre.strip()

            if not genre:
                continue

            genre_preference_sum[genre] += preference
            genre_rating_count[genre] += 1

    genre_scores = {}

    for genre, preference_sum in genre_preference_sum.items():
        count = genre_rating_count[genre]

        # Smooth toward neutral (0), not toward positive preference.
        score = preference_sum / (
            count + GENRE_SMOOTHING
        )

        genre_scores[genre] = round(
            max(-1.0, min(1.0, score)),
            4,
        )

    positive_genres = sorted(
        genre
        for genre, score in genre_scores.items()
        if score > 0.2
    )

    negative_genres = sorted(
        genre
        for genre, score in genre_scores.items()
        if score < -0.2
    )

    return {
        "ratings_count": valid_rating_count,
        "ready_for_recommendations": (
            valid_rating_count >= MIN_RATINGS_FOR_RECOMMENDATIONS
        ),
        "genre_scores": genre_scores,
        "genre_rating_count": dict(genre_rating_count),
        "positive_genres": positive_genres,
        "negative_genres": negative_genres,
        "rated_movie_keys": rated_movie_keys,
    }


def score_movie_for_profile(
    profile: dict,
    genres: str | list[str],
    movie_key: str | None = None,
) -> float:
    """
    Calculate a personalized genre-affinity score from -1 to 1.

    Unknown genres are neutral.
    Previously rated movies are excluded.
    """

    if movie_key and movie_key in profile.get(
        "rated_movie_keys", set()
    ):
        return -1.0

    if isinstance(genres, str):
        genres = genres.split("|")

    normalized_genres = [
        genre.strip()
        for genre in genres
        if genre and genre.strip()
    ]

    if not normalized_genres:
        return 0.0

    genre_scores = profile.get("genre_scores", {})

    scores = [
        genre_scores.get(genre, 0.0)
        for genre in normalized_genres
    ]

    movie_score = sum(scores) / len(scores)

    return round(
        max(-1.0, min(1.0, movie_score)),
        4,
    )


def get_profile_status(
    profile: dict,
) -> dict:
    """
    Return profile readiness information for the API/frontend.
    """

    ratings_count = profile.get("ratings_count", 0)

    remaining = max(
        0,
        MIN_RATINGS_FOR_RECOMMENDATIONS - ratings_count,
    )

    return {
        "ratings_count": ratings_count,
        "minimum_ratings": MIN_RATINGS_FOR_RECOMMENDATIONS,
        "ratings_remaining": remaining,
        "ready_for_recommendations": remaining == 0,
    }
