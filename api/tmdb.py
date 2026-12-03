
import os
import json
import re
import subprocess
from functools import lru_cache
from difflib import SequenceMatcher


TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500"
TMDB_BACKDROP_BASE_URL = "https://image.tmdb.org/t/p/w780"


def _tmdb_request(
    endpoint: str,
    params: dict | None = None,
) -> dict | None:
    api_key = os.getenv("TMDB_API_KEY")

    if not api_key:
        return None

    request_params = {
        "api_key": api_key,
        **(params or {}),
    }

    command = [
        "curl",
        "-4",
        "--retry", "3",
        "--retry-all-errors",
        "--retry-delay", "1",
        "-sS",
        "--fail",
        "--get",
        f"{TMDB_BASE_URL}/{endpoint.lstrip('/')}",
    ]

    for key, value in request_params.items():
        command.extend(["--data-urlencode", f"{key}={value}"])

    command.extend(["--max-time", "15"])

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=20,
            check=True,
        )

        return json.loads(result.stdout)

    except (subprocess.SubprocessError, json.JSONDecodeError):
        return None


def _parse_movie_title(title: str) -> tuple[str, int | None]:
    """
    Convert a MovieLens title such as:
    Toy Story (1995)

    into:
    ("Toy Story", 1995)
    """
    title = title.strip()

    match = re.search(r"\((\d{4})\)\s*$", title)

    if match:
        year = int(match.group(1))
        clean_title = title[:match.start()].strip()
        return clean_title, year

    return title, None


def _normalize_title(title: str) -> str:
    """
    Normalize titles for comparison.
    """
    title = title.casefold()

    return re.sub(r"[^a-z0-9]", "", title)


def _get_release_year(movie: dict) -> int | None:
    release_date = movie.get("release_date")

    if not release_date:
        return None

    try:
        return int(release_date[:4])
    except (ValueError, TypeError):
        return None


def _rank_movie_results(
    results: list[dict],
    requested_title: str,
    requested_year: int | None,
) -> dict | None:
    if not results:
        return None

    normalized_requested = _normalize_title(requested_title)

    best_movie = None
    best_score = float("-inf")

    for movie in results:
        if not movie.get("id"):
            continue

        candidate_titles = [
            movie.get("title", ""),
            movie.get("original_title", ""),
        ]

        normalized_candidates = [
            _normalize_title(candidate)
            for candidate in candidate_titles
            if candidate
        ]

        exact_match = any(
            candidate == normalized_requested
            for candidate in normalized_candidates
        )

        similarity = max(
            (
                SequenceMatcher(
                    None,
                    normalized_requested,
                    candidate,
                ).ratio()
                for candidate in normalized_candidates
            ),
            default=0,
        )

        release_year = _get_release_year(movie)

        year_match = (
            requested_year is not None
            and release_year == requested_year
        )

        year_mismatch = (
            requested_year is not None
            and release_year is not None
            and release_year != requested_year
        )

        score = similarity

        if exact_match:
            score += 10

        if year_match:
            score += 5

        if year_mismatch:
            score -= 5

        if score > best_score:
            best_score = score
            best_movie = movie

    return best_movie


@lru_cache(maxsize=2000)
def _search_movie(title: str) -> dict | None:
    clean_title, year = _parse_movie_title(title)

    search_params = {
        "query": clean_title,
    }

    if year:
        search_params["year"] = year

    data = _tmdb_request(
        "search/movie",
        search_params,
    )

    results = data.get("results", []) if data else []

    # If the year-specific search returned nothing,
    # retry without the year.
    if not results and year:
        data = _tmdb_request(
            "search/movie",
            {
                "query": clean_title,
            },
        )

        results = data.get("results", []) if data else []

    return _rank_movie_results(
        results,
        clean_title,
        year,
    )


@lru_cache(maxsize=2000)
def get_movie_poster(title: str) -> str | None:
    movie = _search_movie(title)

    if not movie:
        return None

    poster_path = movie.get("poster_path")

    if not poster_path:
        return None

    return f"{TMDB_IMAGE_BASE_URL}{poster_path}"



@lru_cache(maxsize=1000)
def get_movie_details(
    title: str | None = None,
    tmdb_id: int | None = None,
) -> dict | None:
    if tmdb_id is not None:
        movie_id = tmdb_id
    else:
        if not title:
            return None

        movie = _search_movie(title)

        if not movie:
            return None

        movie_id = movie.get("id")

    details = _tmdb_request(
        f"movie/{movie_id}",
        {
            "append_to_response": "credits,watch/providers",
        },
    )

    if not details:
        return None

    cast = details.get("credits", {}).get("cast", [])

    providers_data = (
        details.get("watch/providers", {})
        .get("results", {})
        .get("IN", {})
    )

    streaming_providers = providers_data.get("flatrate", [])
    rent_providers = providers_data.get("rent", [])
    buy_providers = providers_data.get("buy", [])

    poster_path = details.get("poster_path")
    backdrop_path = details.get("backdrop_path")

    return {
        "tmdb_id": details.get("id"),
        "title": details.get("title"),
        "original_title": details.get("original_title"),
        "overview": details.get("overview"),
        "release_date": details.get("release_date"),
        "runtime": details.get("runtime"),
        "genres": [
            genre.get("name")
            for genre in details.get("genres", [])
        ],
        "rating": details.get("vote_average"),
        "rating_count": details.get("vote_count"),
        "poster_url": (
            f"{TMDB_IMAGE_BASE_URL}{poster_path}"
            if poster_path
            else None
        ),
        "backdrop_url": (
            f"{TMDB_BACKDROP_BASE_URL}{backdrop_path}"
            if backdrop_path
            else None
        ),
        "cast": [
            {
                "name": actor.get("name"),
                "character": actor.get("character"),
                "profile_url": (
                    f"{TMDB_IMAGE_BASE_URL}{actor['profile_path']}"
                    if actor.get("profile_path")
                    else None
                ),
            }
            for actor in cast[:10]
        ],
        "streaming": [
            {
                "name": provider.get("provider_name"),
                "logo_url": (
                    f"{TMDB_IMAGE_BASE_URL}{provider['logo_path']}"
                    if provider.get("logo_path")
                    else None
                ),
            }
            for provider in streaming_providers
        ],
        "rent": [
            provider.get("provider_name")
            for provider in rent_providers
        ],
        "buy": [
            provider.get("provider_name")
            for provider in buy_providers
        ],
        "watch_link": providers_data.get("link"),
        "region": "IN",
    }


# TMDB genre IDs
TMDB_GENRES = {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Sci-Fi",
    10770: "TV Movie",
    53: "Thriller",
    10752: "War",
    37: "Western",
}


@lru_cache(maxsize=500)
def search_tmdb_movies(
    query: str,
    page: int = 1,
) -> list[dict]:
    """
    Search TMDB for movies outside or inside MovieLens.

    Returns movie data in a format compatible with
    the existing frontend movie cards.
    """
    query = query.strip()

    if not query:
        return []

    data = _tmdb_request(
        "search/movie",
        {
            "query": query,
            "page": page,
            "include_adult": "false",
        },
    )

    if not data:
        return []

    movies = []

    for movie in data.get("results", []):
        tmdb_id = movie.get("id")

        if not tmdb_id:
            continue

        poster_path = movie.get("poster_path")

        genre_names = [
            TMDB_GENRES[genre_id]
            for genre_id in movie.get("genre_ids", [])
            if genre_id in TMDB_GENRES
        ]

        movies.append({
            "movie_id": tmdb_id,
            "source": "tmdb",
            "source_id": tmdb_id,
            "tmdb_id": tmdb_id,
            "title": (
                f"{movie.get('title', 'Unknown')}"
                f" ({movie.get('release_date', '')[:4]})"
                if movie.get("release_date")
                else movie.get("title", "Unknown")
            ),
            "genres": "|".join(genre_names),
            "overview": movie.get("overview"),
            "release_date": movie.get("release_date"),
            "rating": movie.get("vote_average"),
            "poster_url": (
                f"{TMDB_IMAGE_BASE_URL}{poster_path}"
                if poster_path
                else None
            ),
        })

    return movies

INDUSTRY_LANGUAGE_MAP = {
    "hollywood": ["en"],
    "bollywood": ["hi"],
    "korean": ["ko"],
    "tollywood": ["te"],
    "south_indian": ["te", "ta", "ml", "kn"],
    "japanese": ["ja"],
    "chinese": ["zh"],
}

INDUSTRY_COUNTRY_MAP = {
    "hollywood": ["US"],
    "bollywood": ["IN"],
    "korean": ["KR"],
    "tollywood": ["IN"],
    "south_indian": ["IN"],
    "japanese": ["JP"],
    "chinese": ["CN"],
}

def discover_tmdb_movies_by_genres(
    genres: list[str],
    page: int = 1,
    industries: list[str] | None = None,
    languages: list[str] | None = None,
) -> list[dict]:
    """
    Discover TMDB movies by genre, industry, and language.

    Industry and language preferences are optional.
    Multiple selected languages are fetched separately
    and merged without duplicate TMDB IDs.
    """

    if not genres:
        return []

    industries = industries or []
    languages = languages or []

    genre_ids = [
        str(genre_id)
        for genre_id, genre_name in TMDB_GENRES.items()
        if genre_name in genres
    ]

    if not genre_ids:
        return []

    # Languages implied by selected industries.
    selected_languages = set(languages)

    for industry in industries:
        selected_languages.update(
            INDUSTRY_LANGUAGE_MAP.get(industry, [])
        )

    selected_countries = {
        country
        for industry in industries
        for country in INDUSTRY_COUNTRY_MAP.get(
            industry, []
        )
    }

    # If no language preference is active, preserve
    # the original single-request behavior.
    languages_to_fetch = (
        sorted(selected_languages)
        if selected_languages
        else [None]
    )

    movies_by_id = {}

    for language in languages_to_fetch:
        params = {
            "with_genres": "|".join(genre_ids),
            "sort_by": "popularity.desc",
            "include_adult": "false",
            "vote_count.gte": 50,
            "page": max(1, page),
        }

        if language:
            params["with_original_language"] = language

        if selected_countries:
            params["with_origin_country"] = "|".join(
                sorted(selected_countries)
            )

        data = _tmdb_request(
            "discover/movie",
            params,
        )

        if not data:
            continue

        for movie in data.get("results", []):
            tmdb_id = movie.get("id")

            if not tmdb_id:
                continue

            original_language = movie.get(
                "original_language", ""
            )

            # Verify language locally as well.
            if (
                selected_languages
                and original_language not in selected_languages
            ):
                continue

            poster_path = movie.get("poster_path")

            genre_names = [
                TMDB_GENRES[genre_id]
                for genre_id in movie.get("genre_ids", [])
                if genre_id in TMDB_GENRES
            ]

            release_date = movie.get("release_date") or ""
            title = movie.get("title") or "Unknown"

            if release_date:
                title = f"{title} ({release_date[:4]})"

            movies_by_id[tmdb_id] = {
                "movie_id": tmdb_id,
                "source": "tmdb",
                "source_id": str(tmdb_id),
                "tmdb_id": tmdb_id,
                "movie_key": f"tmdb:{tmdb_id}",
                "title": title,
                "genres": "|".join(genre_names),
                "overview": movie.get("overview"),
                "release_date": release_date,
                "rating": movie.get("vote_average"),
                "original_language": original_language,
                "origin_country": movie.get(
                    "origin_country", []
                ),
                "poster_url": (
                    f"{TMDB_IMAGE_BASE_URL}{poster_path}"
                    if poster_path
                    else None
                ),
            }

    return list(movies_by_id.values())
