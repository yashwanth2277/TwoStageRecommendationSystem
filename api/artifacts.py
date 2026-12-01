
from pathlib import Path
import json

import faiss
import joblib
import numpy as np
import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parent.parent


class RecommendationArtifacts:
    def __init__(self):
        self.load_all()

    def load_all(self):
        print("Loading recommendation artifacts...")

        data_dir = PROJECT_ROOT / "data"
        raw_dir = data_dir / "raw" / "ml-1m"
        split_dir = data_dir / "splits"
        artifact_dir = PROJECT_ROOT / "artifacts"

        bpr_dir = artifact_dir / "two_tower" / "bpr"
        faiss_dir = artifact_dir / "faiss"
        ranking_dir = artifact_dir / "ranking"

        # Load training data
        self.train_df = pd.read_csv(split_dir / "train.csv.gz")

        # Load BPR embeddings
        self.user_embeddings = np.load(
            bpr_dir / "user_embeddings.npy"
        )

        self.movie_embeddings = np.load(
            bpr_dir / "movie_embeddings.npy"
        )

        # Load FAISS index
        self.movie_index = faiss.read_index(
            str(faiss_dir / "movie_index.faiss")
        )

        # Load ranking model
        self.ranker = joblib.load(
            ranking_dir / "lambdarank_model.joblib"
        )

        # Load exact feature schema
        with open(ranking_dir / "feature_columns.json") as f:
            self.feature_columns = json.load(f)

        # Load movie metadata
        self.movies = pd.read_csv(
            raw_dir / "movies.dat",
            sep="::",
            engine="python",
            encoding="latin-1",
            header=None,
            names=["movie_id", "title", "genres"],
        ).sort_values("movie_id").reset_index(drop=True)

        self.movies["movie_idx"] = np.arange(
            len(self.movies), dtype=np.int32
        )

        # Load user metadata and create raw-ID mapping
        self.users = pd.read_csv(
            raw_dir / "users.dat",
            sep="::",
            engine="python",
            header=None,
            names=["user_id", "gender", "age", "occupation", "zip_code"],
        ).sort_values("user_id").reset_index(drop=True)

        self.user_id_to_idx = {
            int(user_id): idx
            for idx, user_id in enumerate(self.users["user_id"])
        }

        self.user_idx_to_id = {
            idx: int(user_id)
            for idx, user_id in enumerate(self.users["user_id"])
        }

        self.movie_id_to_idx = {
            int(movie_id): idx
            for idx, movie_id in enumerate(self.movies["movie_id"])
        }

        self.movie_idx_to_id = {
            idx: int(movie_id)
            for idx, movie_id in enumerate(self.movies["movie_id"])
        }

        # Training history: user_idx -> seen movie_idx set
        self.seen_items = (
            self.train_df.groupby("user_idx")["movie_idx"]
            .apply(set)
            .to_dict()
        )

        # User statistics
        self.user_features = (
            self.train_df.groupby("user_idx")
            .agg(
                user_total_interactions=("rating", "count"),
                user_positive_interactions=("label", "sum"),
                user_negative_interactions=(
                    "label",
                    lambda x: (x == 0).sum(),
                ),
                user_avg_rating=("rating", "mean"),
            )
        )

        self.user_features["user_positive_ratio"] = (
            self.user_features["user_positive_interactions"]
            / self.user_features["user_total_interactions"]
        )

        # Movie statistics
        self.movie_features = (
            self.train_df.groupby("movie_idx")
            .agg(
                movie_total_interactions=("rating", "count"),
                movie_positive_interactions=("label", "sum"),
                movie_negative_interactions=(
                    "label",
                    lambda x: (x == 0).sum(),
                ),
                movie_avg_rating=("rating", "mean"),
            )
        )

        self.movie_features["movie_positive_ratio"] = (
            self.movie_features["movie_positive_interactions"]
            / self.movie_features["movie_total_interactions"]
        )

        # Ensure all movie indices exist
        all_movie_indices = pd.Index(
            range(len(self.movies)),
            name="movie_idx",
        )

        self.movie_features = self.movie_features.reindex(
            all_movie_indices
        )

        count_columns = [
            "movie_total_interactions",
            "movie_positive_interactions",
            "movie_negative_interactions",
        ]

        self.movie_features[count_columns] = (
            self.movie_features[count_columns]
            .fillna(0)
            .astype(int)
        )

        # Genre matrix
        genre_matrix = self.movies["genres"].str.get_dummies(sep="|")

        self.genre_columns = genre_matrix.columns.tolist()

        self.movie_genre_features = pd.concat(
            [
                self.movies[["movie_idx"]],
                genre_matrix,
            ],
            axis=1,
        ).set_index("movie_idx")

        # User genre affinity based on positive training interactions
        positive_train = self.train_df.loc[
            self.train_df["label"] == 1
        ].copy()

        positive_train = positive_train.merge(
            genre_matrix.assign(
                movie_idx=self.movies["movie_idx"]
            ),
            on="movie_idx",
            how="left",
            validate="many_to_one",
        )

        user_genre_counts = (
            positive_train.groupby("user_idx")[self.genre_columns]
            .sum()
        )

        user_positive_counts = (
            positive_train.groupby("user_idx")
            .size()
        )

        self.user_genre_affinity = (
            user_genre_counts.div(
                user_positive_counts,
                axis=0,
            )
        )

        self.user_genre_affinity.columns = [
            f"user_genre_{genre}"
            for genre in self.genre_columns
        ]

        # Validate loaded artifacts
        assert len(self.feature_columns) == 48
        assert self.user_embeddings.shape[0] == len(self.users)
        assert self.movie_embeddings.shape[0] == len(self.movies)
        assert self.movie_index.ntotal == len(self.movies)

        print("Artifacts loaded successfully.")
        print("Users:", len(self.users))
        print("Movies:", len(self.movies))
        print("Ranking features:", len(self.feature_columns))
