
from pathlib import Path

DATA_DIR = Path("data/raw/ml-1m")

EXPECTED_COUNTS = {
    "ratings": 1_000_209,
    "movies": 3_883,
    "users": 6_040,
}


def validate_movies():
    movie_ids = set()
    malformed = 0

    with open(DATA_DIR / "movies.dat", encoding="latin-1") as file:
        for line_number, line in enumerate(file, start=1):
            parts = line.rstrip("\n").split("::")

            if len(parts) != 3:
                malformed += 1
                continue

            movie_id = int(parts[0])

            if movie_id in movie_ids:
                raise ValueError(f"Duplicate movie ID: {movie_id}")

            movie_ids.add(movie_id)

    if malformed:
        raise ValueError(f"Malformed movie records: {malformed}")

    if len(movie_ids) != EXPECTED_COUNTS["movies"]:
        raise ValueError(
            f"Movie count mismatch: expected "
            f"{EXPECTED_COUNTS['movies']}, got {len(movie_ids)}"
        )

    print(f"Movies: {len(movie_ids)} — PASS")

    return movie_ids


def validate_users():
    user_ids = set()
    malformed = 0

    with open(DATA_DIR / "users.dat", encoding="latin-1") as file:
        for line_number, line in enumerate(file, start=1):
            parts = line.rstrip("\n").split("::")

            if len(parts) != 5:
                malformed += 1
                continue

            user_id = int(parts[0])

            if user_id in user_ids:
                raise ValueError(f"Duplicate user ID: {user_id}")

            user_ids.add(user_id)

    if malformed:
        raise ValueError(f"Malformed user records: {malformed}")

    if len(user_ids) != EXPECTED_COUNTS["users"]:
        raise ValueError(
            f"User count mismatch: expected "
            f"{EXPECTED_COUNTS['users']}, got {len(user_ids)}"
        )

    print(f"Users: {len(user_ids)} — PASS")

    return user_ids


def validate_ratings(user_ids, movie_ids):
    count = 0
    malformed = 0
    invalid_ratings = 0
    invalid_timestamps = 0
    unknown_users = 0
    unknown_movies = 0
    duplicate_interactions = 0

    seen_interactions = set()

    with open(DATA_DIR / "ratings.dat", encoding="latin-1") as file:
        for line_number, line in enumerate(file, start=1):
            parts = line.rstrip("\n").split("::")

            if len(parts) != 4:
                malformed += 1
                continue

            try:
                user_id, movie_id, rating, timestamp = map(int, parts)
            except ValueError:
                malformed += 1
                continue

            count += 1

            if not 1 <= rating <= 5:
                invalid_ratings += 1

            if timestamp <= 0:
                invalid_timestamps += 1

            if user_id not in user_ids:
                unknown_users += 1

            if movie_id not in movie_ids:
                unknown_movies += 1

            interaction = (user_id, movie_id)

            if interaction in seen_interactions:
                duplicate_interactions += 1
            else:
                seen_interactions.add(interaction)

    errors = []

    if count != EXPECTED_COUNTS["ratings"]:
        errors.append(
            f"Rating count mismatch: expected "
            f"{EXPECTED_COUNTS['ratings']}, got {count}"
        )

    if malformed:
        errors.append(f"Malformed rating records: {malformed}")

    if invalid_ratings:
        errors.append(f"Invalid rating values: {invalid_ratings}")

    if invalid_timestamps:
        errors.append(f"Invalid timestamps: {invalid_timestamps}")

    if unknown_users:
        errors.append(f"Unknown user references: {unknown_users}")

    if unknown_movies:
        errors.append(f"Unknown movie references: {unknown_movies}")

    if duplicate_interactions:
        errors.append(
            f"Duplicate user-movie interactions: {duplicate_interactions}"
        )

    if errors:
        raise ValueError("\n".join(errors))

    print(f"Ratings: {count} — PASS")
    print("Malformed ratings: 0 — PASS")
    print("Rating range: 1-5 — PASS")
    print("Timestamps: valid — PASS")
    print("User references: valid — PASS")
    print("Movie references: valid — PASS")
    print("Duplicate interactions: 0 — PASS")


def main():
    print("===== DATASET VALIDATION =====")

    movie_ids = validate_movies()
    user_ids = validate_users()

    validate_ratings(user_ids, movie_ids)

    print("\n===== VALIDATION RESULT =====")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        print("\n===== VALIDATION FAILED =====")
        print(error)
        raise SystemExit(1)
