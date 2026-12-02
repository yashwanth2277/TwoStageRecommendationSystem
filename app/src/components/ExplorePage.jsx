
import MovieDiscovery from './MovieDiscovery'
import Recommendations from './Recommendations'
import './ExplorePage.css'

function ExplorePage() {
  return (
    <main className="explore-page">
      <div className="explore-page-header">
        <span className="explore-page-eyebrow">
          FIND YOUR NEXT FAVORITE
        </span>

        <h1>Explore Movies</h1>

        <p>
          Discover movies and get recommendations tailored to your taste.
        </p>
      </div>

      <section id="discover" className="explore-discovery-section">
        <MovieDiscovery />
      </section>

      <section
        id="recommendations"
        className="explore-recommendations-section"
      >
        <Recommendations />
      </section>
    </main>
  )
}

export default ExplorePage
