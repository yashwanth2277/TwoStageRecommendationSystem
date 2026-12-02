
import { useEffect, useState } from 'react'
import { Star, CheckCircle2 } from 'lucide-react'
import './MovieDetailsModal.css'

const API_URL = 'http://127.0.0.1:8000'
const PROFILE_STORAGE_KEY = 'cinematch_profile_id'

function MovieDetailsModal({ movieData = {}, onClose }) {
  const title = movieData.title || 'Movie'
  const source = movieData.source || 'movielens'
  const tmdbId = movieData.tmdb_id

  const sourceId =
    movieData.source_id ??
    movieData.movie_id ??
    tmdbId ??
    movieData.id

  const movieKey =
    movieData.movie_key ||
    (sourceId ? `${source}:${sourceId}` : '')

  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [profileId] = useState(() =>
    localStorage.getItem(PROFILE_STORAGE_KEY) || ''
  )

  const [selectedRating, setSelectedRating] = useState(0)
  const [savedRating, setSavedRating] = useState(0)
  const [savingRating, setSavingRating] = useState(false)
  const [ratingMessage, setRatingMessage] = useState('')
  const [ratingError, setRatingError] = useState('')

  // A movie is considered watched once its rating is saved.
  const isWatched = savedRating > 0

  // Fetch movie details.
  useEffect(() => {
    const controller = new AbortController()

    async function fetchMovieDetails() {
      setLoading(true)
      setError('')
      setMovie(null)

      try {
        const detailsUrl =
          source === 'tmdb' && tmdbId
            ? `${API_URL}/movie-details?tmdb_id=${tmdbId}`
            : `${API_URL}/movie-details?title=${encodeURIComponent(title)}`

        const response = await fetch(detailsUrl, {
          signal: controller.signal,
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.detail || 'Could not load movie details.'
          )
        }

        setMovie(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(
            err.message || 'Unable to load movie details.'
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchMovieDetails()

    return () => controller.abort()
  }, [title, source, tmdbId])

  // Load an existing rating.
  // An existing rating means this movie is already watched.
  useEffect(() => {
    if (!profileId || !movieKey) return

    const controller = new AbortController()

    async function fetchExistingRating() {
      try {
        const response = await fetch(
          `${API_URL}/users/${profileId}/ratings`,
          {
            signal: controller.signal,
          }
        )

        if (!response.ok) return

        const data = await response.json()
        const ratings = data.ratings || []

        const existingRating = ratings.find(
          (item) => item.movie_key === movieKey
        )

        if (existingRating) {
          setSelectedRating(existingRating.rating)
          setSavedRating(existingRating.rating)
        } else {
          setSelectedRating(0)
          setSavedRating(0)
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          // Existing rating lookup is optional.
        }
      }
    }

    fetchExistingRating()

    return () => controller.abort()
  }, [profileId, movieKey])

  // Close modal with Escape and prevent background scrolling.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  function getYear(date) {
    return date ? date.slice(0, 4) : ''
  }

  function handleRatingSelect(value) {
    setSelectedRating(value)
    setRatingMessage('')
    setRatingError('')
  }

  async function handleSaveRating() {
    if (!profileId) {
      setRatingError(
        'Please create your CineMatch profile before rating movies.'
      )
      return
    }

    if (!movieKey || !sourceId) {
      setRatingError(
        'Movie information is missing. Unable to save rating.'
      )
      return
    }

    if (selectedRating < 1 || selectedRating > 5) {
      setRatingError('Please select a rating from 1 to 5.')
      return
    }

    setSavingRating(true)
    setRatingMessage('')
    setRatingError('')

    try {
      let movieGenres = ''

      if (typeof movieData.genres === 'string') {
        movieGenres = movieData.genres
      } else if (Array.isArray(movieData.genres)) {
        movieGenres = movieData.genres
          .map((item) =>
            typeof item === 'string' ? item : item.name
          )
          .filter(Boolean)
          .join('|')
      } else if (Array.isArray(movie?.genres)) {
        movieGenres = movie.genres
          .map((item) =>
            typeof item === 'string' ? item : item.name
          )
          .filter(Boolean)
          .join('|')
      }

      const payload = {
        movie_key: movieKey,
        source,
        source_id: String(sourceId),
        tmdb_id: tmdbId ? Number(tmdbId) : null,
        title: movie?.title || title,
        genres: movieGenres,

        // Save the poster URL so Watched Movies can display it.
        poster_url:
          movie?.poster_url ||
          movieData.poster_url ||
          null,

        rating: selectedRating,
      }

      const response = await fetch(
        `${API_URL}/users/${profileId}/ratings`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to save your rating.'
        )
      }

      // Update the modal's saved rating and watched status.
      setSavedRating(selectedRating)
      setRatingMessage('Your rating has been saved.')

      // Refresh the Watched Movies section.
      window.dispatchEvent(
        new Event('cinematch:ratings-updated')
      )
    } catch (err) {
      setRatingError(
        err.message ||
          'Could not save your rating. Please try again.'
      )
    } finally {
      setSavingRating(false)
    }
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
                  <p className="section-eyebrow">
                    MOVIE DETAILS
                  </p>

                  <h2>{movie.title || title}</h2>

                  <div className="movie-modal-meta">
                    {getYear(movie.release_date) && (
                      <span>
                        {getYear(movie.release_date)}
                      </span>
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
                    {movie.overview ||
                      'No synopsis available.'}
                  </p>
                </div>
              </div>

              <section className="movie-modal-section movie-rating-section">
                <h3>Rate This Movie</h3>

                {!profileId ? (
                  <p className="movie-modal-muted">
                    Create your CineMatch profile to rate and save movies.
                  </p>
                ) : (
                  <>
                    <p className="movie-rating-label">
                      How much did you enjoy this movie?
                    </p>

                    <div
                      className="movie-rating-stars"
                      role="radiogroup"
                      aria-label="Rate this movie from 1 to 5 stars"
                    >
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={
                            value <= selectedRating
                              ? 'movie-rating-star selected'
                              : 'movie-rating-star'
                          }
                          onClick={() =>
                            handleRatingSelect(value)
                          }
                          role="radio"
                          aria-checked={
                            selectedRating === value
                          }
                          aria-label={`${value} ${
                            value === 1 ? 'star' : 'stars'
                          }`}
                        >
                          <Star
                            size={28}
                            fill={
                              value <= selectedRating
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </button>
                      ))}
                    </div>

                    <p className="movie-rating-value">
                      {selectedRating > 0
                        ? `${selectedRating} out of 5`
                        : 'Select your rating'}
                    </p>

                    <button
                      type="button"
                      className="movie-rating-save-button"
                      onClick={handleSaveRating}
                      disabled={
                        savingRating ||
                        selectedRating < 1 ||
                        selectedRating > 5
                      }
                    >
                      {savingRating
                        ? 'Saving...'
                        : savedRating
                          ? 'Update Rating'
                          : 'Save Rating'}
                    </button>

                    {ratingMessage && (
                      <p
                        className="movie-rating-success"
                        role="status"
                      >
                        {ratingMessage}
                      </p>
                    )}

                    {ratingError && (
                      <p
                        className="movie-rating-error"
                        role="alert"
                      >
                        {ratingError}
                      </p>
                    )}

                    {isWatched && (
                      <div
                        className="movie-watched-status"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          marginTop: '12px',
                          color: '#22c55e',
                          fontSize: '14px',
                          fontWeight: 600,
                        }}
                        role="status"
                      >
                        <CheckCircle2 size={18} />

                        <span>
                          Watched · Added to your watched movies
                        </span>
                      </div>
                    )}
                  </>
                )}
              </section>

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
