
import { Play, ArrowRight } from 'lucide-react'
import './Hero.css'

function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-background" />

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

          <a href="#discover" className="hero-secondary">
            <span className="play-icon">
              <Play size={14} fill="currentColor" />
            </span>
            Explore the experience
          </a>
        </div>
      </div>

      <div className="hero-bottom">
        <span>CURATED FOR YOUR TASTE</span>
        <span className="hero-scroll">SCROLL TO EXPLORE ↓</span>
      </div>
    </section>
  )
}

export default Hero
