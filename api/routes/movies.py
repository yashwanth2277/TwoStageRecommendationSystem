
import re

from fastapi import APIRouter, Query

from api.tmdb import get_movie_poster, search_tmdb_movies


router = APIRouter()


def _normalize_movie_title(title: str) -> str:
    """
    Normalize a movie title and remove a trailing release year.
    """
    title = re.sub(r"\s*\(\d{4}\)\s*$", "", title.strip())
    return re.sub(r"[^a-z0-9]", "", title.casefold())


@router.get("/movies")
def search_movies(
    query: str = Query(default="", min_length=0),
    genre: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    from api.main import artifacts

    # --------------------------------------------------
    # 1. Search the existing MovieLens catalog
    # --------------------------------------------------
    movies = artifacts.movies.copy()

    if query.strip():
        movies = movies[
            movies["title"].str.contains(
                query.strip(),
                case=False,
                regex=False,
                na=False,
            )
        ]

    if genre:
        movies = movies[
            movies["genres"].str.contains(
                genre.strip(),
                case=False,
                regex=False,
                na=False,
            )
        ]

    movielens_total = len(movies)

    start = (page - 1) * page_size
    local_page = movies.iloc[start:start + page_size]

    local_results = local_page[
        ["movie_id", "title", "genres"]
    ].to_dict(orient="records")

    for movie in local_results:
        movie_id = int(movie["movie_id"])

        movie["source"] = "movielens"
        movie["source_id"] = movie_id
        movie["movie_key"] = f"movielens:{movie_id}"
        movie["tmdb_id"] = None
        movie["poster_url"] = get_movie_poster(movie["title"])

    # --------------------------------------------------
    # 2. Search TMDB when a text query is provided
    # --------------------------------------------------
    tmdb_results = []

    if query.strip():
        tmdb_results = search_tmdb_movies(
            query=query.strip(),
            page=page,
        )

    # --------------------------------------------------
    # 3. Remove TMDB duplicates of MovieLens movies
    # --------------------------------------------------
    local_title_keys = {
        _normalize_movie_title(movie["title"])
        for movie in local_results
    }

    combined_results = list(local_results)
    seen_tmdb_titles = set()

    for movie in tmdb_results:
        normalized_title = _normalize_movie_title(
            movie.get("title", "")
        )

        if not normalized_title:
            continue

        # Avoid showing the same title twice.
        if normalized_title in local_title_keys:
            continue

        if normalized_title in seen_tmdb_titles:
            continue

        seen_tmdb_titles.add(normalized_title)

        tmdb_id = int(movie["tmdb_id"])
        movie["movie_key"] = f"tmdb:{tmdb_id}"

        # Apply the existing genre filter to TMDB results too.
        if genre:
            if genre.strip().casefold() not in (
                movie.get("genres", "").casefold()
            ):
                continue

        combined_results.append(movie)

    # --------------------------------------------------
    # 4. Return a compatible response
    # --------------------------------------------------
    return {
        "total": movielens_total + len(tmdb_results),
        "page": page,
        "page_size": page_size,
        "movies": combined_results,
    }
