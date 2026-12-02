
import { Play, ArrowRight } from 'lucide-react'
import './Hero.css'

const posters = [
  {
    title: 'The Dark Knight',
    image:
      'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    className: 'hero-poster-one',
  },
  {
    title: 'Interstellar',
    image:
      'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    className: 'hero-poster-two',
  },
  {
    title: 'Inception',
    image:
      'https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
    className: 'hero-poster-three',
  },
]

function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-background" aria-hidden="true">
        <div className="hero-ambient hero-ambient-one" />
        <div className="hero-ambient hero-ambient-two" />
        <div className="hero-ambient hero-ambient-three" />

        <div className="hero-light-beam" />

        <div className="hero-poster-wall">
          {posters.map((poster) => (
            <div
              key={poster.title}
              className={`hero-poster ${poster.className}`}
            >
              <img
                src={poster.image}
                alt=""
                loading="eager"
              />

              <div className="poster-overlay" />
            </div>
          ))}
        </div>

        <div className="hero-particles">
          {Array.from({ length: 12 }).map((_, index) => (
            <span key={index} />
          ))}
        </div>

        <div className="hero-vignette" />
      </div>

      <div className="hero-content">
        <div className="hero-eyebrow">
          <span className="eyebrow-line" />
          <span>THE CINEMATIC DISCOVERY EXPERIENCE</span>
        </div>

        <h1 className="hero-title">
          Find films that
          <br />
          <span>stay with you.</span>
        </h1>

        <p className="hero-description">
          Not just another movie list. Discover your next favourite film
          through intelligent recommendations shaped around your taste.
        </p>

        <div className="hero-feature">
          <span className="feature-label">FEATURED EXPERIENCE</span>
          <span className="feature-divider" />
          <span className="feature-name">Beyond the ordinary.</span>
        </div>

        <div className="hero-actions">
          <a href="#discover" className="hero-primary">
            Discover Movies
            <ArrowRight size={17} />
          </a>

          <a href="#recommendations" className="hero-secondary">
            <span className="play-icon">
              <Play size={14} fill="currentColor" />
            </span>
            Explore the experience
          </a>
        </div>
      </div>

      <div className="hero-bottom">
        <span>CURATED FOR YOUR TASTE</span>
        <span className="hero-bottom-line" />
        <span>YOUR NEXT FILM IS WAITING</span>
      </div>
    </section>
  )
}

export default Hero
