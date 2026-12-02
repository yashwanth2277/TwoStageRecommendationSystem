
import { useEffect, useState } from 'react'
import './App.css'

import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Profile from './components/Profile'
import WatchedMovies from './components/WatchedMovies'
import EnginePage from './components/EnginePage'
import ExplorePage from './components/ExplorePage'

function getPageFromHash() {
  const hash = window.location.hash

  if (
    hash === '#explore' ||
    hash === '#discover' ||
    hash === '#recommendations'
  ) {
    return 'explore'
  }

  if (hash === '#profile') return 'profile'
  if (hash === '#watched') return 'watched'
  if (hash === '#engine') return 'engine'

  return 'home'
}

function App() {
  const [currentPage, setCurrentPage] = useState(getPageFromHash)
  const [currentHash, setCurrentHash] = useState(
    window.location.hash
  )

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash

      setCurrentPage(getPageFromHash())
      setCurrentHash(hash)

      // Section links should scroll to their own sections.
      if (
        hash !== '#discover' &&
        hash !== '#recommendations'
      ) {
        window.scrollTo(0, 0)
      }
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  useEffect(() => {
    if (
      currentPage === 'explore' &&
      (
        currentHash === '#discover' ||
        currentHash === '#recommendations'
      )
    ) {
      requestAnimationFrame(() => {
        document
          .getElementById(currentHash.slice(1))
          ?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
      })
    }
  }, [currentPage, currentHash])

  return (
    <>
      <Navbar />

      {currentPage === 'explore' ? (
        <ExplorePage />
      ) : currentPage === 'profile' ? (
        <main className="profile-page">
          <Profile />
        </main>
      ) : currentPage === 'watched' ? (
        <main className="watched-page">
          <div className="watched-page-header">
            <span className="watched-page-eyebrow">
              YOUR COLLECTION
            </span>

            <h1>Watched Movies</h1>

            <p>
              Keep track of the movies you have watched and rated.
            </p>
          </div>

          <WatchedMovies />
        </main>
      ) : currentPage === 'engine' ? (
        <EnginePage />
      ) : (
        <Hero />
      )}
    </>
  )
}

export default App
