
import numpy as np
import pandas as pd


class RecommendationPipeline:
    def __init__(self, artifacts):
        self.artifacts = artifacts

    def retrieve_candidates(
        self,
        user_idx: int,
        candidate_k: int = 100,
        search_k: int = 500,
    ) -> pd.DataFrame:

        search_k = min(search_k, self.artifacts.movie_index.ntotal)

        scores, movie_ids = self.artifacts.movie_index.search(
            self.artifacts.user_embeddings[user_idx].reshape(1, -1),
            search_k,
        )

        seen = self.artifacts.seen_items.get(user_idx, set())

        candidates = [
            (int(movie_id), float(score))
            for movie_id, score in zip(movie_ids[0], scores[0])
            if movie_id >= 0 and int(movie_id) not in seen
        ]

        candidates = candidates[:candidate_k]

        return pd.DataFrame({
            "user_idx": user_idx,
            "movie_idx": [item[0] for item in candidates],
            "retrieval_score": [item[1] for item in candidates],
            "retrieval_rank": range(1, len(candidates) + 1),
        })

    def build_features(self, candidates: pd.DataFrame) -> pd.DataFrame:
        if candidates.empty:
            return candidates.copy()

        a = self.artifacts

        # User interaction statistics
        candidates = candidates.merge(
            a.user_features.reset_index(),
            on="user_idx",
            how="left",
        )

        # Movie interaction statistics
        candidates = candidates.merge(
            a.movie_features.reset_index(),
            on="movie_idx",
            how="left",
        )

        # Movie genre features
        candidates = candidates.merge(
            a.movie_genre_features.reset_index(),
            on="movie_idx",
            how="left",
        )

        # User genre affinity features
        user_genre = a.user_genre_affinity.reindex(
            candidates["user_idx"].values
        )

        user_genre.index = candidates.index

        candidates = pd.concat(
            [candidates, user_genre],
            axis=1,
        )

        # Missing user/movie/genre statistics
        candidates = candidates.fillna(0)

        # Exact feature schema and ordering
        feature_matrix = candidates[a.feature_columns].astype(np.float32)

        return feature_matrix

    def recommend(
        self,
        user_idx: int,
        top_k: int = 10,
        candidate_k: int = 100,
        search_k: int = 500,
    ) -> pd.DataFrame:

        candidates = self.retrieve_candidates(
            user_idx=user_idx,
            candidate_k=candidate_k,
            search_k=search_k,
        )

        if candidates.empty:
            return candidates

        features = self.build_features(candidates)

        scores = self.artifacts.ranker.predict(features)

        candidates["ranking_score"] = scores

        candidates = candidates.sort_values(
            "ranking_score",
            ascending=False,
        ).head(top_k)

        # Attach movie metadata
        candidates = candidates.merge(
            self.artifacts.movies[
                ["movie_idx", "movie_id", "title", "genres"]
            ],
            on="movie_idx",
            how="left",
        )

        return candidates.reset_index(drop=True)

import numpy as np
import pandas as pd


class RecommendationPipeline:
    def __init__(self, artifacts):
        self.artifacts = artifacts

    def retrieve_candidates(
        self,
        user_idx: int,
        candidate_k: int = 100,
        search_k: int = 500,
    ) -> pd.DataFrame:

        search_k = min(search_k, self.artifacts.movie_index.ntotal)

        scores, movie_ids = self.artifacts.movie_index.search(
            self.artifacts.user_embeddings[user_idx].reshape(1, -1),
            search_k,
        )

        seen = self.artifacts.seen_items.get(user_idx, set())

        candidates = [
            (int(movie_id), float(score))
            for movie_id, score in zip(movie_ids[0], scores[0])
            if movie_id >= 0 and int(movie_id) not in seen
        ]

        candidates = candidates[:candidate_k]

        return pd.DataFrame({
            "user_idx": user_idx,
            "movie_idx": [item[0] for item in candidates],
            "retrieval_score": [item[1] for item in candidates],
            "retrieval_rank": range(1, len(candidates) + 1),
        })

    def build_features(self, candidates: pd.DataFrame) -> pd.DataFrame:
        if candidates.empty:
            return candidates.copy()

        a = self.artifacts

        # User interaction statistics
        candidates = candidates.merge(
            a.user_features.reset_index(),
            on="user_idx",
            how="left",
        )

        # Movie interaction statistics
        candidates = candidates.merge(
            a.movie_features.reset_index(),
            on="movie_idx",
            how="left",
        )

        # Movie genre features
        candidates = candidates.merge(
            a.movie_genre_features.reset_index(),
            on="movie_idx",
            how="left",
        )

        # User genre affinity features
        user_genre = a.user_genre_affinity.reindex(
            candidates["user_idx"].values
        )

        user_genre.index = candidates.index

        candidates = pd.concat(
            [candidates, user_genre],
            axis=1,
        )

        # Missing user/movie/genre statistics
        candidates = candidates.fillna(0)

        # Exact feature schema and ordering
        feature_matrix = candidates[a.feature_columns].astype(np.float32)

        return feature_matrix

    def recommend(
        self,
        user_idx: int,
        top_k: int = 10,
        candidate_k: int = 100,
        search_k: int = 500,
    ) -> pd.DataFrame:

        candidates = self.retrieve_candidates(
            user_idx=user_idx,
            candidate_k=candidate_k,
            search_k=search_k,
        )

        if candidates.empty:
            return candidates

        features = self.build_features(candidates)

        scores = self.artifacts.ranker.predict(features)

        candidates["ranking_score"] = scores

        candidates = candidates.sort_values(
            "ranking_score",
            ascending=False,
        ).head(top_k)

        # Attach movie metadata
        candidates = candidates.merge(
            self.artifacts.movies[
                ["movie_idx", "movie_id", "title", "genres"]
            ],
            on="movie_idx",
            how="left",
        )

        return candidates.reset_index(drop=True)
