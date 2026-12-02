
import { useEffect, useState } from 'react'
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'
import MovieDetailsModal from './MovieDetailsModal'
import './MovieDiscovery.css'

const API_URL = 'http://127.0.0.1:8000'

const genres = [
  'All Genres',
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'War',
  'Western',
]

function MovieDiscovery() {
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('')
  const [page, setPage] = useState(1)
  const [movies, setMovies] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMovie, setSelectedMovie] = useState(null)

  const pageSize = 12
  const totalPages = Math.ceil(total / pageSize)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchMovies() {
      setLoading(true)
      setError('')

      try {
        const params = new URLSearchParams({
          page: String(page),
          page_size: String(pageSize),
        })

        if (query.trim()) {
          params.set('query', query.trim())
        }

        if (genre) {
          params.set('genre', genre)
        }

        const response = await fetch(`${API_URL}/movies?${params}`, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error('Unable to fetch movies.')
        }

        const data = await response.json()

        setMovies(data.movies)
        setTotal(data.total)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Could not connect to CineMatch. Please try again.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchMovies()

    return () => controller.abort()
  }, [query, genre, page])

  function handleQueryChange(value) {
    setQuery(value)
    setPage(1)
  }

  function handleGenreChange(value) {
    setGenre(value === 'All Genres' ? '' : value)
    setPage(1)
  }

  function handleMovieSelect(movie) {
    setSelectedMovie(movie)
  }

  function handleMovieKeyDown(event, movie) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleMovieSelect(movie)
    }
  }

  return (
    <section className="movie-discovery" id="discover">
      <div className="discovery-header">
        <div>
          <span className="section-eyebrow">THE COLLECTION</span>

          <h2>
            Discover <span>Movies.</span>
          </h2>

          <p>Explore films. Find your next favourite.</p>
        </div>
      </div>

      <div className="discovery-controls">
        <div className="movie-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search for a movie..."
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
          />
        </div>

        <select
          className="genre-select"
          value={genre || 'All Genres'}
          onChange={(event) => handleGenreChange(event.target.value)}
        >
          {genres.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="movie-results-info">
        <span>{total.toLocaleString()} films</span>

        {genre && <span className="active-filter">{genre}</span>}
      </div>

      {loading ? (
        <div className="discovery-message">
          Loading movies...
        </div>
      ) : error ? (
        <div className="discovery-message error-message">
          {error}
        </div>
      ) : movies.length === 0 ? (
        <div className="discovery-message">
          No movies found.
        </div>
      ) : (
        <div className="movie-grid">
          {movies.map((movie) => (
            <article
              className="movie-card"
              key={movie.movie_key || movie.movie_id}
              role="button"
              tabIndex={0}
              aria-label={`View details for ${movie.title}`}
              onClick={() => handleMovieSelect(movie)}
              onKeyDown={(event) => handleMovieKeyDown(event, movie)}
            >
              {movie.poster_url ? (
                <img
                  className="movie-card-poster"
                  src={movie.poster_url}
                  alt={`${movie.title} poster`}
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none'

                    const placeholder =
                      event.currentTarget.nextElementSibling

                    if (placeholder) {
                      placeholder.style.display = 'flex'
                    }
                  }}
                />
              ) : null}

              <div
                className="movie-card-placeholder"
                style={{
                  display: movie.poster_url ? 'none' : 'flex',
                }}
              >
                <span className="movie-placeholder-icon">C</span>

                <span className="movie-card-id">
                  #{movie.movie_id || movie.source_id || movie.tmdb_id || ''}
                </span>
              </div>

              <div className="movie-card-info">
                <h3>{movie.title}</h3>

                <div className="movie-genres">
                  {(movie.genres || '')
                    .split('|')
                    .filter(Boolean)
                    .map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && !error && totalPages > 1 && (
        <div className="movie-pagination">
          <button
            onClick={() => setPage((currentPage) => currentPage - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={18} />
          </button>

          <span>
            Page <strong>{page}</strong> of {totalPages}
          </span>

          <button
            onClick={() => setPage((currentPage) => currentPage + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {selectedMovie && (
        <MovieDetailsModal
          movieData={selectedMovie}
          onClose={() => setSelectedMovie(null)}
        />
      )}
    </section>
  )
}

export default MovieDiscovery
