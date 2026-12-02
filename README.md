# CineMatch — Two-Stage Movie Recommendation System

**CineMatch** is an end-to-end two-stage movie recommendation system and full-stack web application built on the **MovieLens 1M** dataset. It pairs **Bayesian Personalized Ranking (BPR)** Two-Tower embeddings and **FAISS** inner-product similarity search for fast candidate retrieval with a **LightGBM LambdaRank** gradient-boosted ranking model over 48 engineered features, wrapped in a **FastAPI** backend, **SQLite** user-profile store, **TMDB** metadata/poster enrichment, and a **React + Vite** frontend.

---

## Overview & Key Features

Modern large-scale recommender systems separate **candidate generation** (retrieving hundreds of relevant items from a full catalog in sub-millisecond time) from **ranking** (scoring and reordering those candidates with rich interaction, popularity, and affinity features). CineMatch implements this architecture end to end:

- **Two-Stage ML Recommendation Pipeline**:
  - **Stage 1 (Retrieval)**: 32-dimensional BPR Two-Tower user and movie embeddings indexed in a `faiss.IndexFlatIP` inner-product index (`3,883` indexed movies), filtering previously watched training items.
  - **Stage 2 (Ranking)**: `LightGBM` (`lambdarank` objective) trained on 48 features—retrieval scores/ranks, user & movie interaction statistics, one-hot movie genres, and user genre affinities—to produce final top-$K$ rankings.
- **Full-Stack Discovery & Rating Web App (React + Vite)**:
  - **Movie Discovery**: Search and browse the MovieLens 1M catalog (`3,883` films) with genre filtering, pagination, and hybrid **TMDB** search results deduplicated against local titles.
  - **Genre-Based Recommendations**: Multi-genre preference selection (with a *Surprise me* random picker) blending MovieLens catalog scoring with newly discovered TMDB titles.
  - **Rich Movie Details Modal**: Fetches synopses, release dates, runtimes, TMDB ratings, cast (top 10), backdrops, posters, and regional watch providers (`IN`: streaming, rent, buy) via TMDB.
  - **Persistent User Profiles & Watched List**: UUID-based profiles persisted in SQLite (`data/cinematch.db`) and browser `localStorage`, allowing users to rate movies (`1–5` stars) and track their watched collection.
  - **Architecture Showcase (`#engine`)**: Dedicated in-app page explaining the BPR → FAISS → LightGBM LambdaRank workflow.

---

## Screenshots

> **Note**: Screenshots are not yet committed to the repository. Replace the placeholders below with captures from a local run (`docs/screenshots/`).

| Landing Hero (`#home`) | Movie Discovery & Details (`#discover`) |
| :---: | :---: |
| ![CineMatch Hero Placeholder](https://via.placeholder.com/640x360?text=CineMatch+Hero+View) | ![CineMatch Discovery Placeholder](https://via.placeholder.com/640x360?text=Discover+Movies+%26+TMDB+Modal) |

| Genre Recommendations (`#recommendations`) | Two-Stage Engine (`#engine`) |
| :---: | :---: |
| ![CineMatch Recommendations Placeholder](https://via.placeholder.com/640x360?text=Genre+Recommendations+Grid) | ![CineMatch Engine Placeholder](https://via.placeholder.com/640x360?text=BPR+%2B+FAISS+%2B+LightGBM+Pipeline) |

---

## System Architecture & Recommendation Pipeline

```text
                       ┌──────────────────────────────────────┐
                       │       React + Vite Frontend          │
                       │  Hero · Discover · Explore · Profile │
                       │  Watched · Movie Details · Engine    │
                       └──────────────────┬───────────────────┘
                                          │ HTTP / JSON (CORS: localhost:5173)
                                          ▼
                       ┌──────────────────────────────────────┐
                       │            FastAPI Backend           │
                       │  /recommend/{user_id}                │
                       │  /recommend/by-genres                │
                       │  /movies  ·  /movie-details          │
                       │  /users   ·  /users/{id}/ratings     │
                       └───┬──────────────┬───────────────┬───┘
                           │              │               │
           ┌───────────────▼──┐    ┌──────▼──────┐    ┌───▼───────────────┐
           │   Two-Stage ML   │    │  TMDB API   │    │  SQLite Database  │
           │     Pipeline     │    │  (curl CLI) │    │ data/cinematch.db │
           └───────┬──────────┘    └─────────────┘    └───────────────────┘
                   │
     ┌─────────────┴───────────────────────────────────────────┐
     │ Stage 1: Candidate Retrieval                            │
     │   32-d BPR User Embedding ──► FAISS IndexFlatIP         │
     │   Search top 500 ──► Filter seen items ──► Top 100      │
     └─────────────┬───────────────────────────────────────────┘
                   │
     ┌─────────────▼───────────────────────────────────────────┐
     │ Stage 2: Feature Assembly (48 features) & Ranking       │
     │   • retrieval_score, retrieval_rank                     │
     │   • User stats (5) & Movie stats (5)                    │
     │   • Movie genres (18) & User genre affinities (18)      │
     │   LightGBM LambdaRank ──► Sort descending ──► Top K     │
     └─────────────────────────────────────────────────────────┘
```

### Pipeline Walkthrough (`api/pipeline.py` & `api/artifacts.py`)

1. **Artifact Loading at Startup**: On FastAPI lifespan startup, `RecommendationArtifacts` loads the MovieLens 1M raw metadata (`movies.dat`, `users.dat`), training split (`train.csv.gz`), 32-dimensional BPR user/movie embeddings (`user_embeddings.npy`, `movie_embeddings.npy`), the FAISS `IndexFlatIP` index (`movie_index.faiss`), the trained `lambdarank_model.joblib` ranker, and the exact 48-column feature schema (`feature_columns.json`). It also precomputes user/movie interaction statistics, 18 binary genre indicators, and user genre-affinity scores from positive training interactions (`label == 1`).
2. **Stage 1 — Candidate Retrieval (`retrieve_candidates`)**: Given a `user_idx`, the 32-d BPR user vector queries `movie_index.search(..., search_k=500)`. Any movie already present in the user's training history (`seen_items`) is excluded, and the top `candidate_k=100` unseen candidates are retained with their `retrieval_score` and `retrieval_rank`.
3. **Stage 2 — Feature Engineering & Ranking (`build_features` & `recommend`)**: Each `(user_idx, movie_idx)` candidate pair is enriched into an ordered 48-feature `float32` matrix:
   - **Retrieval signals (2)**: `retrieval_score`, `retrieval_rank`
   - **User interaction statistics (5)**: `user_total_interactions`, `user_positive_interactions`, `user_negative_interactions`, `user_avg_rating`, `user_positive_ratio`
   - **Movie interaction statistics (5)**: `movie_total_interactions`, `movie_positive_interactions`, `movie_negative_interactions`, `movie_avg_rating`, `movie_positive_ratio`
   - **Movie genre one-hot flags (18)**: `Action` through `Western`
   - **User genre affinities (18)**: `user_genre_Action` through `user_genre_Western` (normalized positive interaction share per genre)
   The `LightGBM LambdaRank` model scores all candidates, sorts them in descending order of `ranking_score`, attaches MovieLens metadata (`movie_id`, `title`, `genres`), and returns the top-$K$ results enriched with TMDB poster URLs.

---

## Technologies Used

### Backend & Machine Learning
- **Python 3.12** (`>=3.12,<3.13`, managed with `uv`)
- **FastAPI** & **Uvicorn** — REST API, lifespan artifact loading, OpenAPI docs, CORS middleware
- **TensorFlow / Keras** — Two-Tower neural retrieval & BPR pairwise training (`.keras` models & `.npy` embeddings)
- **FAISS (`faiss-cpu`)** — Fast inner-product vector similarity search (`IndexFlatIP`)
- **LightGBM** — `LambdaRank` gradient-boosted learning-to-rank model (serialized via `joblib`)
- **Pandas & NumPy** — Data preprocessing, feature assembly, and scoring
- **SQLite (`sqlite3`)** — Persistent user profiles and 1–5 star ratings (`data/cinematch.db`)
- **TMDB REST API + `python-dotenv`** — Movie posters, backdrops, cast, synopses, search, genre discovery, and watch providers
- **Pytest & HTTPX** — Unit and API endpoint testing

### Frontend
- **React 19** (`react`, `react-dom`)
- **Vite 8** (`@vitejs/plugin-react`)
- **Lucide React** — UI iconography
- **CSS3** — Custom modular stylesheets per component

---

## Model Evaluation Results

Offline evaluation uses the MovieLens 1M temporal/interaction splits where observed ratings $\ge 4$ are treated as positive ground truth, ratings $\le 2$ (and unobserved candidates during ranking) as negatives, and rating `3` is excluded.

### Measured Stage-Level Metrics

| Stage / Model | Evaluation Scope | Recall@10 | Hit Rate@10 | NDCG@10 | Recall@20 | Hit Rate@20 | NDCG@20 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **FAISS Retrieval (`IndexFlatIP`)** | Validation (`5,778` users, `k=20`) | — | — | — | `0.094106` | `0.393216` | `0.068947` |
| **LightGBM LambdaRank** | Ranking validation (`779` users, 48 features) | `0.243510` | `0.504493` | `0.173251` | `0.385752` | `0.676508` | `0.220165` |

### Key Highlights from Recorded Artifacts

- **FAISS Retrieval Efficiency (`artifacts/faiss/phase11_results.json`)**:
  - Indexed `3,883` 32-d BPR movie embeddings in `IndexFlatIP`.
  - Average query latency of **0.368 ms/user** (`2.12 s` total across `5,778` users) vs. **0.843 ms/user** (`4.87 s`) for brute-force search — a **2.29x speedup** with verified ranking equivalence.
- **End-to-End Held-Out Test Ablation (`artifacts/phase14/phase14_results.json`)**:
  - Evaluated across `5,827` test users with positive interactions (`53,077` test positives, excluding train and validation seen items):
  - Adding LightGBM LambdaRank on top of FAISS retrieval improved **Recall@20 by +9.11%** (`0.086481` → `0.094360`), **HR@20 by +8.78%** (`0.387163` → `0.421143`), and **NDCG@20 by +13.00%** (`0.065929` → `0.074500`).

---

## Repository Structure

```text
TwoStageRecommendationSystem/
├── api/                                # FastAPI application & inference pipeline
│   ├── routes/
│   │   ├── movies.py                   # GET /movies (MovieLens + TMDB search & pagination)
│   │   └── users.py                    # /users & /users/{profile_id}/ratings endpoints
│   ├── artifacts.py                    # Startup loader for embeddings, FAISS, LightGBM & stats
│   ├── database.py                     # SQLite schema & CRUD (data/cinematch.db)
│   ├── main.py                         # FastAPI app, lifespan, CORS, recommend & TMDB details
│   ├── pipeline.py                     # RecommendationPipeline (FAISS retrieval + 48-feature ranker)
│   ├── profile_builder.py              # Genre-preference profile & scoring utilities
│   └── tmdb.py                         # Cached TMDB API client (posters, details, search, discover)
├── app/                                # React + Vite frontend
│   ├── public/                         # Static SVG assets
│   ├── src/
│   │   ├── assets/                     # Frontend visual assets
│   │   ├── components/                 # Navbar, Hero, ExplorePage, MovieDiscovery,
│   │   │                               # Recommendations, MovieDetailsModal, Profile,
│   │   │                               # WatchedMovies, EnginePage (+ component CSS)
│   │   ├── styles/                     # Global styles
│   │   ├── App.jsx                     # Hash-based page routing (#discover, #profile, etc.)
│   │   └── main.jsx                    # React entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── artifacts/                          # Saved models, embeddings, FAISS index & eval metrics
│   ├── faiss/                          # movie_index.faiss, phase11_results.json
│   ├── metadata/                       # experiment_registry.json
│   ├── phase14/                        # End-to-end test comparison & ablation results
│   ├── ranking/                        # lambdarank_model.joblib, feature_columns.json, metrics
│   └── two_tower/                      # baseline & bpr .keras models, .npy embeddings, CSV/JSONs
├── data/                               # Dataset & SQLite storage (mostly gitignored)
│   ├── raw/ml-1m/                      # MovieLens 1M (.dat files)
│   ├── splits/                         # train.csv.gz, validation.csv.gz, test.csv.gz
│   └── cinematch.db                    # Runtime SQLite database (auto-created on startup)
├── notebooks/                          # Experimental & training notebooks (01 through 09)
├── scripts/
│   └── validate_raw_dataset.py         # Integrity check for raw MovieLens 1M .dat files
├── src/                                # Reserved modular recommender package scaffolding
├── tests/
│   ├── api/test_endpoints.py           # FastAPI TestClient endpoint tests
│   └── unit/test_pipeline.py           # Retrieval, schema & ranking unit tests
├── pyproject.toml                      # Python 3.12 project metadata & dependencies
├── uv.lock                             # Locked Python dependency graph
└── README.md
```

---

## Installation & Setup

### Prerequisites

- **Python 3.12** (`>=3.12,<3.13`)
- **[uv](https://docs.astral.sh/uv/)** (recommended for Python environment management)
- **Node.js & npm** (for the React/Vite frontend)
- **`curl`** available on `PATH` (used by `api/tmdb.py` for TMDB HTTP requests)
- **TMDB API Key** (free developer key from [The Movie Database](https://www.themoviedb.org/settings/api))

### 1. Backend Setup

1. Clone the repository and navigate to the project root:

   ```bash
   git clone <your-repository-url>
   cd TwoStageRecommendationSystem
   ```

2. Install Python dependencies into `.venv` using `uv`:

   ```bash
   uv sync
   ```

   > **Note**: `api/artifacts.py` uses `joblib` to load `lambdarank_model.joblib`. Ensure `joblib` is present in your environment (if not pulled transitively in your setup, install it with `uv pip install joblib`).

3. Configure environment variables safely by creating a `.env` file in the repository root (**never commit `.env` to version control**; `.gitignore` already excludes `.env` and `.env.*`):

   ```env
   TMDB_API_KEY=your_tmdb_v3_api_key_here
   ```

   If `TMDB_API_KEY` is omitted, MovieLens recommendations and catalog browsing still work, while TMDB posters, movie details, and TMDB search/discovery fall back gracefully (`None` / empty lists).

4. Verify the MovieLens 1M raw dataset (once placed in `data/raw/ml-1m/`):

   ```bash
   uv run python scripts/validate_raw_dataset.py
   ```

### 2. Frontend Setup

1. Install Node dependencies inside `app/`:

   ```bash
   cd app
   npm install
   ```

---

## Running Locally

Start the **FastAPI backend** and **Vite frontend** in two separate terminals:

### Terminal 1 — Start the Backend API

From the repository root:

```bash
uv run uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger / OpenAPI docs: `http://127.0.0.1:8000/docs`

### Terminal 2 — Start the Frontend Dev Server

From `app/`:

```bash
npm run dev
```

- Frontend URL: `http://localhost:5173` (CORS in `api/main.py` allows `http://localhost:5173` and `http://127.0.0.1:5173`)
- Note: The frontend components currently target `http://127.0.0.1:8000` directly, so keep the backend running on port `8000`.

### Running Tests

From the repository root (requires the dataset and model artifacts in `data/` and `artifacts/`):

```bash
uv run pytest
```

---

## API Endpoints

| Method | Endpoint | Description | Query / Body Parameters |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Service status and architecture summary | — |
| `GET` | `/health` | Readiness check returning loaded user, movie, and feature counts | — |
| `GET` | `/recommend/{user_id}` | Personalized two-stage recommendations (FAISS + LightGBM) for a MovieLens user ID, with TMDB posters | `user_id` (path `int`), `top_k` (query `int`, `1–100`, default `10`) |
| `POST` | `/recommend/by-genres` | Genre-based recommendations blending MovieLens catalog scoring and TMDB discovery | JSON body: `{"genres": ["Sci-Fi", "Thriller"], "top_k": 10}` (`1–18` genres, `top_k` `1–100`) |
| `GET` | `/movies` | Paginated MovieLens catalog search + deduplicated TMDB search results when `query` is supplied | `query` (`str`), `genre` (`str`), `page` (`int >= 1`), `page_size` (`1–100`, default `20`) |
| `GET` | `/movie-details` | Detailed TMDB metadata (synopsis, cast, posters/backdrops, India watch providers) | `title` (`str`) or `tmdb_id` (`int > 0`) |
| `POST` | `/users` | Create a new user profile and return its UUID `profile_id` | — |
| `GET` | `/users/{profile_id}` | Get profile existence and saved `ratings_count` | `profile_id` (path `str`) |
| `POST` | `/users/{profile_id}/ratings` | Save or update a `1–5` star rating in SQLite | JSON body: `movie_key`, `source` (`"movielens"` \| `"tmdb"`), `source_id`, `tmdb_id`, `title`, `genres`, `poster_url`, `rating` (`1–5`) |
| `GET` | `/users/{profile_id}/ratings` | Retrieve all rated movies for a profile ordered by most recently updated | `profile_id` (path `str`) |

### Example Requests

```bash
# Health check
curl http://127.0.0.1:8000/health

# Personalized two-stage recommendations for MovieLens user 1
curl "http://127.0.0.1:8000/recommend/1?top_k=10"

# Genre-based recommendations
curl -X POST http://127.0.0.1:8000/recommend/by-genres \
  -H "Content-Type: application/json" \
  -d '{"genres": ["Sci-Fi", "Action"], "top_k": 10}'
```

---

## Dataset & Model Artifact Notes

- **Dataset**: Built on the **MovieLens 1M** dataset (`1,000,209` ratings across `6,040` users and `3,883` movies in `18` genres).
- **Gitignored Data & Artifacts**: Per `.gitignore`, raw/split data (`data/raw/*`, `data/splits/*`, `data/cinematch.db`) and directories under `artifacts/models/`, `artifacts/embeddings/`, `artifacts/indexes/`, and `artifacts/metadata/` are excluded from Git.
- **Required Runtime Files**: To boot the FastAPI server (`api/artifacts.py`), the following files must exist locally (generated by running the notebooks in `notebooks/01_eda.ipynb` through `notebooks/09_experiment_tracking_and_artifact_finalization.ipynb`):
  - `data/raw/ml-1m/movies.dat` and `data/raw/ml-1m/users.dat`
  - `data/splits/train.csv.gz`
  - `artifacts/two_tower/bpr/user_embeddings.npy` and `movie_embeddings.npy`
  - `artifacts/faiss/movie_index.faiss`
  - `artifacts/ranking/lambdarank_model.joblib` and `feature_columns.json`
- **Database**: `data/cinematch.db` is created and migrated automatically on API startup via `initialize_db()` in `api/database.py`.

---

## Future Improvements

- **Real-Time Personalization for Web Profiles**: Connect the SQLite-backed user ratings and `api/profile_builder.py` genre affinity logic directly to dynamic user-embedding folding or re-ranking so custom web profiles receive personalized two-stage recommendations beyond genre selection.
- **Configurable Frontend API Base URL**: Replace hardcoded `http://127.0.0.1:8000` URLs in `app/src/components/` with a Vite environment variable (e.g., `import.meta.env.VITE_API_URL`) for seamless staging/production deployment.
- **Approximate Nearest Neighbor (ANN) Scaling**: Transition from exact `faiss.IndexFlatIP` to `IndexIVFFlat` or `IndexHNSW` when scaling beyond MovieLens 1M to larger catalogs.
- **Modular Package & Extended Test Suite**: Consolidate notebook training/evaluation pipelines into the `src/recommender/` package modules and populate `tests/integration/` and `tests/performance/`.
- **Containerization & Caching**: Add Dockerfiles / `docker-compose.yml` for one-command deployment and replace in-process `lru_cache` TMDB lookups with persistent or Redis-backed caching.
