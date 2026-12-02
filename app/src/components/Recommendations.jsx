
import { useState } from 'react'
import MovieDetailsModal from './MovieDetailsModal'
import './Recommendations.css'

const genres = [
  'Action',
  'Adventure',
  'Animation',
  "Children's",
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Fantasy',
  'Film-Noir',
  'Horror',
  'Musical',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'War',
  'Western',
]

function Recommendations() {
  const [selectedGenres, setSelectedGenres] = useState([])
  const [topK, setTopK] = useState('10')
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchedGenres, setSearchedGenres] = useState(null)
  const [selectedMovie, setSelectedMovie] = useState(null)

  function toggleGenre(genre) {
    setSelectedGenres((current) =>
      current.includes(genre)
        ? current.filter((item) => item !== genre)
        : [...current, genre]
    )
  }

  function handleSurpriseMe() {
    const shuffled = [...genres].sort(() => Math.random() - 0.5)
    setSelectedGenres(shuffled.slice(0, 3))
    setError('')
  }

  async function handleRecommend(event) {
    event.preventDefault()

    if (selectedGenres.length === 0) {
      setError('Please select at least one genre.')
      return
    }

    const count = Number(topK)

    if (!Number.isInteger(count) || count < 1 || count > 100) {
      setError('Choose between 1 and 100 recommendations.')
      return
    }

    setLoading(true)
    setError('')
    setRecommendations([])
    setSearchedGenres(null)

    try {
      const response = await fetch(
        'http://127.0.0.1:8000/recommend/by-genres',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            genres: selectedGenres,
            top_k: count,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Could not load recommendations.'
        )
      }

      setRecommendations(data.recommendations || [])
      setSearchedGenres(selectedGenres)
    } catch (err) {
      setError(
        err.message || 'Unable to connect to the recommendation server.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="recommendations-section" id="recommendations">
      <div className="recommendations-header">
        <div>
          <p className="section-eyebrow">PERSONALIZED FOR YOU</p>
          <h2>
            Find Your <span>Next Favorite</span>
          </h2>
          <p className="recommendations-description">
            Choose the genres you love. We'll find movies
            that match your taste.
          </p>
        </div>
      </div>

      <form className="recommendation-form" onSubmit={handleRecommend}>
        <div className="genre-selection">
          <div className="genre-selection-heading">
            <label>What genres do you enjoy?</label>

            <button
              type="button"
              className="surprise-genre-button"
              onClick={handleSurpriseMe}
            >
              Surprise me
            </button>
          </div>

          <div className="genre-options">
            {genres.map((genre) => (
              <button
                type="button"
                key={genre}
                className={`genre-chip ${
                  selectedGenres.includes(genre) ? 'selected' : ''
                }`}
                aria-pressed={selectedGenres.includes(genre)}
                onClick={() => toggleGenre(genre)}
              >
                {genre}
              </button>
            ))}
          </div>

          <p className="genre-selection-hint">
            {selectedGenres.length === 0
              ? 'Select one or more genres'
              : `${selectedGenres.length} genre${
                  selectedGenres.length > 1 ? 's' : ''
                } selected`}
          </p>
        </div>

        <div className="recommendation-field">
          <label htmlFor="recommend-count">Number of movies</label>
          <select
            id="recommend-count"
            value={topK}
            onChange={(event) => setTopK(event.target.value)}
          >
            <option value="10">10 movies</option>
            <option value="20">20 movies</option>
            <option value="50">50 movies</option>
            <option value="100">100 movies</option>
          </select>
        </div>

        <button type="submit" disabled={loading}>
          {loading ? 'Finding Movies...' : 'Find My Movies'}
        </button>
      </form>

      {error && <p className="recommendation-error">{error}</p>}

      {searchedGenres !== null && !loading && !error && (
        <div className="recommendation-results">
          <div className="recommendation-results-heading">
            <h3>Your Recommendations</h3>
            <span>
              {recommendations.length} movies ·{' '}
              {searchedGenres.join(' · ')}
            </span>
          </div>

          {recommendations.length === 0 ? (
            <p className="recommendation-empty">
              No movies found for those genres. Try selecting
              different genres.
            </p>
          ) : (
            <div className="recommendation-grid">
              {recommendations.map((movie, index) => (
                <article
                  className="recommendation-card"
                  key={
                    movie.movie_key ||
                    `${movie.source}-${movie.source_id || movie.title}`
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={`View details for ${movie.title}`}
                  onClick={() => setSelectedMovie(movie)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedMovie(movie)
                    }
                  }}
                >
                  <div className="recommendation-rank">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <div className="recommendation-poster">
                    {movie.poster_url ? (
                      <img
                        src={movie.poster_url}
                        alt={`${movie.title} poster`}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="poster-placeholder">
                        Poster unavailable
                      </div>
                    )}
                  </div>

                  <div className="recommendation-card-content">
                    <span
                      className={`recommendation-source-badge ${
                        movie.source === 'tmdb'
                          ? 'tmdb'
                          : 'movielens'
                      }`}
                    >
                      {movie.source === 'tmdb'
                        ? 'TMDB'
                        : 'MovieLens'}
                    </span>

                    <h4>{movie.title}</h4>

                    <p>
                      {movie.genres?.replaceAll('|', ' · ') || ''}
                    </p>

                    <span className="recommendation-score">
                      Ranking score:{' '}
                      {Number(movie.ranking_score || 0).toFixed(4)}
                    </span>

                    <span className="recommendation-view-details">
                      View movie details →
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedMovie && (
        <MovieDetailsModal
            title={selectedMovie.title}
            source={selectedMovie.source}
            tmdbId={selectedMovie.tmdb_id}
            onClose={() => setSelectedMovie(null)}
        />
        )}
    </section>
  )
}

export default Recommendations
