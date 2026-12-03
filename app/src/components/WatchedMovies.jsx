
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Star, Eye, RefreshCw } from 'lucide-react'
import MovieDetailsModal from './MovieDetailsModal'
import './WatchedMovies.css'

const API_URL = 'http://127.0.0.1:8000'
const PROFILE_STORAGE_KEY = 'cinematch_profile_id'

const backgroundPosters = [
  {
    title: 'Guardians of the Galaxy Vol. 3',
    image:
      'https://image.tmdb.org/t/p/w500/r2J02Z2OpNTctfOSN1Ydgii51I3.jpg',
    className: 'watched-bg-poster-one',
  },
  {
    title: 'Avatar: The Way of Water',
    image:
      'https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg',
    className: 'watched-bg-poster-two',
  },
  {
    title: 'The Super Mario Bros. Movie',
    image:
      'https://image.tmdb.org/t/p/w500/qNBAXBIQlnOThrVvA6mA2B5ggV6.jpg',
    className: 'watched-bg-poster-three',
  },
]

function WatchedMovies() {
  const [ratings, setRatings] = useState([])
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchWatchedMovies = useCallback(async () => {
    const profileId = localStorage.getItem(PROFILE_STORAGE_KEY)

    if (!profileId) {
      setRatings([])
      setLoading(false)
      setError('')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API_URL}/users/${profileId}/ratings`
      )

      if (!response.ok) {
        throw new Error('Could not load your watched movies.')
      }

      const data = await response.json()
      setRatings(data.ratings || [])
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchWatchedMovies()

    const handleRatingsUpdated = () => {
      fetchWatchedMovies()
    }

    const handleProfileCreated = () => {
      fetchWatchedMovies()
    }

    window.addEventListener(
      'cinematch:ratings-updated',
      handleRatingsUpdated
    )

    window.addEventListener(
      'cinematch:profile-created',
      handleProfileCreated
    )

    return () => {
      window.removeEventListener(
        'cinematch:ratings-updated',
        handleRatingsUpdated
      )

      window.removeEventListener(
        'cinematch:profile-created',
        handleProfileCreated
      )
    }
  }, [fetchWatchedMovies])

  return (
    <section className="watched-section" id="watched">
      {/* Animated cinematic background */}
      <div
        className="watched-poster-background"
        aria-hidden="true"
      >
        {backgroundPosters.map((poster) => (
          <img
            key={poster.title}
            src={poster.image}
            alt=""
            className={`watched-bg-poster ${poster.className}`}
          />
        ))}

        <div className="watched-poster-shade" />
      </div>

      {/* Page content */}
      <div className="watched-content">
        <div className="watched-header">
          <div>
            <span className="watched-eyebrow">
              YOUR COLLECTION
            </span>

            <h2>Watched Movies</h2>

            <p>
              Movies you've rated are automatically added here.
            </p>
          </div>

          <button
            className="watched-refresh"
            onClick={fetchWatchedMovies}
            disabled={loading}
            aria-label="Refresh watched movies"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {loading && (
          <div className="watched-message">
            Loading your watched movies...
          </div>
        )}

        {!loading && error && (
          <div className="watched-message watched-error">
            <p>{error}</p>

            <button onClick={fetchWatchedMovies}>
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && ratings.length === 0 && (
          <div className="watched-empty">
            <div className="watched-empty-icon">
              <Eye size={28} />
            </div>

            <h3>Your watched list is empty</h3>

            <p>
              Create a profile and rate a movie. It will appear
              here automatically.
            </p>
          </div>
        )}

        {!loading && !error && ratings.length > 0 && (
          <>
            <div className="watched-count">
              {ratings.length}{' '}
              {ratings.length === 1 ? 'movie' : 'movies'} watched
            </div>

            <div className="watched-grid">
              {ratings.map((movie) => (
                <article
                  className="watched-card"
                  key={movie.movie_key}
                >
                  {movie.poster_url ? (
                    <img
                      className="watched-card-poster"
                      src={movie.poster_url}
                      alt={`${movie.title} poster`}
                      loading="lazy"
                    />
                  ) : (
                    <div className="watched-card-poster-placeholder">
                      <Eye size={22} />
                    </div>
                  )}

                  <div className="watched-card-content">
                    <div className="watched-card-top">
                      <span className="watched-source">
                        {movie.source === 'tmdb'
                          ? 'TMDB'
                          : 'MovieLens'}
                      </span>

                      <span className="watched-rating">
                        <Star size={15} fill="currentColor" />
                        {movie.rating}/5
                      </span>
                    </div>

                    <h3>{movie.title}</h3>

                    {movie.genres && (
                      <p className="watched-genres">
                        {movie.genres.replaceAll('|', ', ')}
                      </p>
                    )}

                    <button
                      className="watched-details-button"
                      onClick={() => setSelectedMovie(movie)}
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Render the modal outside this section's layout */}
      {selectedMovie &&
        createPortal(
          <MovieDetailsModal
            movieData={selectedMovie}
            onClose={() => setSelectedMovie(null)}
          />,
          document.body
        )}
    </section>
  )
}

export default WatchedMovies
