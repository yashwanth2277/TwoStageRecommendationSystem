
import { Search, UserRound } from 'lucide-react'
import './Navbar.css'

function Navbar() {
  return (
    <header className="navbar">
      <a href="#discover" className="navbar-brand">
        <span className="brand-accent">C</span>ineMatch
      </a>

      <nav className="navbar-links">
        <a href="#discover" className="nav-link">
          Discover
        </a>

        <a href="#recommendations" className="nav-link">
          Explore
        </a>

        <a href="#watched" className="nav-link nav-watched">
          Watched
        </a>

        <a href="#engine" className="nav-link">
          Our Engine
        </a>
      </nav>

      <div className="navbar-actions">
        <a
          href="#discover"
          className="nav-search"
          aria-label="Search movies"
          title="Search movies"
        >
          <Search size={18} strokeWidth={1.7} />
        </a>

        <a
          href="#profile"
          className="nav-profile"
          aria-label="Your profile"
          title="Your profile"
        >
          <UserRound size={18} strokeWidth={1.7} />
        </a>

        <a href="#discover" className="nav-cta">
          Find Your Movies
          <span>↗</span>
        </a>
      </div>
    </header>
  )
}

export default Navbar
