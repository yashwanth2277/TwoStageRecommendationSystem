
import { Search } from 'lucide-react'
import './Navbar.css'

function Navbar() {
  return (
    <header className="navbar">
      <a href="#home" className="navbar-brand">
        <span className="brand-accent">C</span>ineMatch
      </a>

      <nav className="navbar-links">
        <a href="#discover" className="nav-link">
          Discover
        </a>

        <a href="#recommendations" className="nav-link">
          Explore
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
        >
          <Search size={18} strokeWidth={1.7} />
        </a>

        <a href="#recommendations" className="nav-cta">
          Find Your Movies
          <span>↗</span>
        </a>
      </div>
    </header>
  )
}

export default Navbar
