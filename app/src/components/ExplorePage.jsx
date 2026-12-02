
import MovieDiscovery from './MovieDiscovery'
import Recommendations from './Recommendations'
import './ExplorePage.css'


const backgroundPosters = [
  {
    title: 'Avengers: Endgame',
    image:
      'https://image.tmdb.org/t/p/w500/ulzhLuWrPK07P1YkdWQLZnQh1JL.jpg',
    className: 'explore-bg-poster-one',
  },
  {
    title: 'Joker',
    image:
      'https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg',
    className: 'explore-bg-poster-two',
  },
  {
    title: "Harry Potter and the Sorcerer's Stone",
    image:
      'https://image.tmdb.org/t/p/w500/wuMc08IPKEatf9rnMNXvIDxqP4W.jpg',
    className: 'explore-bg-poster-three',
  },
]


function ExplorePage() {
  return (
    <main className="explore-page">
      {/* Fixed cinematic poster background */}
      <div className="explore-poster-background" aria-hidden="true">
        {backgroundPosters.map((poster) => (
          <img
            key={poster.title}
            src={poster.image}
            alt=""
            className={`explore-bg-poster ${poster.className}`}
          />
        ))}

        <div className="explore-poster-shade" />
      </div>

      {/* Page content */}
      <div className="explore-page-header">
        <span className="explore-page-eyebrow">
          FIND YOUR NEXT FAVORITE
        </span>

        <h1>Explore Movies</h1>

        <p>
          Discover movies and get recommendations tailored to your taste.
        </p>
      </div>

      <section
        id="discover"
        className="explore-discovery-section"
      >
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
