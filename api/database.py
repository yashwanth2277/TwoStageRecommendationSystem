
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path


DB_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "cinematch.db"
)


def get_connection(db_path: Path = DB_PATH):
    db_path.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(db_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    return connection


def initialize_db(db_path: Path = DB_PATH):
    connection = get_connection(db_path)

    try:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                profile_id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ratings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                profile_id TEXT NOT NULL,
                movie_key TEXT NOT NULL,
                source TEXT NOT NULL,
                source_id TEXT NOT NULL,
                tmdb_id INTEGER,
                title TEXT NOT NULL,
                genres TEXT NOT NULL DEFAULT '',
                poster_url TEXT,
                rating INTEGER NOT NULL
                    CHECK (rating BETWEEN 1 AND 5),
                updated_at TEXT NOT NULL,

                FOREIGN KEY (profile_id)
                    REFERENCES profiles(profile_id)
                    ON DELETE CASCADE,

                UNIQUE (profile_id, movie_key)
            );
            """
        )

        # --------------------------------------------------
        # Migrate existing databases
        # --------------------------------------------------
        # Existing ratings tables may not have poster_url.
        # Add the column without deleting existing data.

        columns = connection.execute(
            "PRAGMA table_info(ratings)"
        ).fetchall()

        column_names = {
            column["name"]
            for column in columns
        }

        if "poster_url" not in column_names:
            connection.execute(
                "ALTER TABLE ratings ADD COLUMN poster_url TEXT"
            )

        connection.commit()

    finally:
        connection.close()


def create_profile(db_path: Path = DB_PATH) -> str:
    profile_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    connection = get_connection(db_path)

    try:
        connection.execute(
            """
            INSERT INTO profiles (profile_id, created_at)
            VALUES (?, ?)
            """,
            (profile_id, created_at),
        )

        connection.commit()

    finally:
        connection.close()

    return profile_id


def profile_exists(
    profile_id: str,
    db_path: Path = DB_PATH,
) -> bool:
    connection = get_connection(db_path)

    try:
        row = connection.execute(
            """
            SELECT 1
            FROM profiles
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()

        return row is not None

    finally:
        connection.close()


def save_rating(
    profile_id: str,
    movie_key: str,
    source: str,
    source_id: str,
    tmdb_id: int | None,
    title: str,
    genres: str,
    rating: int,
    poster_url: str | None = None,
    db_path: Path = DB_PATH,
):
    updated_at = datetime.now(timezone.utc).isoformat()

    connection = get_connection(db_path)

    try:
        connection.execute(
            """
            INSERT INTO ratings (
                profile_id,
                movie_key,
                source,
                source_id,
                tmdb_id,
                title,
                genres,
                poster_url,
                rating,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

            ON CONFLICT(profile_id, movie_key)
            DO UPDATE SET
                source = excluded.source,
                source_id = excluded.source_id,
                tmdb_id = excluded.tmdb_id,
                title = excluded.title,
                genres = excluded.genres,
                poster_url = excluded.poster_url,
                rating = excluded.rating,
                updated_at = excluded.updated_at
            """,
            (
                profile_id,
                movie_key,
                source,
                source_id,
                tmdb_id,
                title,
                genres,
                poster_url,
                rating,
                updated_at,
            ),
        )

        connection.commit()

    finally:
        connection.close()


def get_profile_ratings(
    profile_id: str,
    db_path: Path = DB_PATH,
) -> list[dict]:
    connection = get_connection(db_path)

    try:
        rows = connection.execute(
            """
            SELECT
                movie_key,
                source,
                source_id,
                tmdb_id,
                title,
                genres,
                poster_url,
                rating,
                updated_at
            FROM ratings
            WHERE profile_id = ?
            ORDER BY updated_at DESC
            """,
            (profile_id,),
        ).fetchall()

        return [dict(row) for row in rows]

    finally:
        connection.close()
