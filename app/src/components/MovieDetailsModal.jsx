
import { useEffect, useState } from 'react'
import './MovieDetailsModal.css'

function MovieDetailsModal({ title, source, tmdbId, onClose }) {
  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function fetchMovieDetails() {
      setLoading(true)
      setError('')
      setMovie(null)

      try {
        const response = await fetch(
          source === 'tmdb' && tmdbId
            ? `http://127.0.0.1:8000/movie-details?tmdb_id=${tmdbId}`
            : `http://127.0.0.1:8000/movie-details?title=${encodeURIComponent(title)}`,
          { signal: controller.signal }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.detail || 'Could not load movie details.'
          )
        }

        setMovie(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load movie details.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchMovieDetails()

    return () => controller.abort()
  }, [title])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose])

  function getYear(date) {
    return date ? date.slice(0, 4) : ''
  }

  return (
    <div
      className="movie-modal-overlay"
      onClick={onClose}
    >
      <div
        className="movie-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${title} movie details`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="movie-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close movie details"
        >
          ×
        </button>

        {loading && (
          <div className="movie-modal-status">
            <div className="movie-modal-spinner" />
            <p>Loading movie details...</p>
          </div>
        )}

        {error && !loading && (
          <div className="movie-modal-status">
            <p className="movie-modal-error">{error}</p>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
        )}

        {movie && !loading && (
          <>
            <div
              className="movie-modal-backdrop"
              style={{
                backgroundImage: movie.backdrop_url
                  ? `linear-gradient(to top, #101011 5%, rgba(16,16,17,0.65) 55%, rgba(16,16,17,0.2)), url("${movie.backdrop_url}")`
                  : 'linear-gradient(to top, #101011, #29292b)',
              }}
            />

            <div className="movie-modal-body">
              <div className="movie-modal-main">
                <div className="movie-modal-poster">
                  {movie.poster_url && (
                    <img
                      src={movie.poster_url}
                      alt={`${movie.title} poster`}
                    />
                  )}
                </div>

                <div className="movie-modal-heading">
                  <p className="section-eyebrow">MOVIE DETAILS</p>
                  <h2>{movie.title}</h2>

                  <div className="movie-modal-meta">
                    {getYear(movie.release_date) && (
                      <span>{getYear(movie.release_date)}</span>
                    )}

                    {movie.runtime > 0 && (
                      <span>{movie.runtime} min</span>
                    )}

                    {movie.rating > 0 && (
                      <span className="movie-modal-rating">
                        ★ {movie.rating.toFixed(1)}
                      </span>
                    )}
                  </div>

                  {movie.genres?.length > 0 && (
                    <div className="movie-modal-genres">
                      {movie.genres.map((genre) => (
                        <span key={genre}>{genre}</span>
                      ))}
                    </div>
                  )}

                  <p className="movie-modal-overview">
                    {movie.overview || 'No synopsis available.'}
                  </p>
                </div>
              </div>

              {movie.cast?.length > 0 && (
                <section className="movie-modal-section">
                  <h3>Cast</h3>

                  <div className="movie-modal-cast">
                    {movie.cast.map((person) => (
                      <div
                        className="movie-modal-cast-member"
                        key={`${person.name}-${person.character}`}
                      >
                        {person.profile_url ? (
                          <img
                            src={person.profile_url}
                            alt={person.name}
                            loading="lazy"
                          />
                        ) : (
                          <div className="movie-modal-cast-placeholder" />
                        )}

                        <p>{person.name}</p>
                        <span>{person.character}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="movie-modal-section">
                <h3>Where to Watch</h3>

                {movie.streaming?.length > 0 ? (
                  <div className="movie-modal-providers">
                    {movie.streaming.map((provider) => (
                      <div
                        className="movie-modal-provider"
                        key={provider.name}
                      >
                        {provider.logo_url && (
                          <img
                            src={provider.logo_url}
                            alt=""
                            loading="lazy"
                          />
                        )}
                        <span>{provider.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="movie-modal-muted">
                    No streaming providers found for India.
                  </p>
                )}

                {movie.rent?.length > 0 && (
                  <div className="movie-modal-watch-list">
                    <span>Rent</span>
                    <p>{movie.rent.join(' · ')}</p>
                  </div>
                )}

                {movie.buy?.length > 0 && (
                  <div className="movie-modal-watch-list">
                    <span>Buy</span>
                    <p>{movie.buy.join(' · ')}</p>
                  </div>
                )}

                {movie.watch_link && (
                  <a
                    className="movie-modal-watch-link"
                    href={movie.watch_link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View streaming options ↗
                  </a>
                )}
              </section>

              <p className="movie-modal-attribution">
                Movie data provided by TMDB
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default MovieDetailsModal
