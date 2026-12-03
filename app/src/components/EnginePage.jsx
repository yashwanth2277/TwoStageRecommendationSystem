
import './EnginePage.css'

function EnginePage() {
  return (
    <main className="engine-page">
      <section className="engine-hero">
        <div className="engine-hero-content">
          <span className="engine-eyebrow">
            <span className="engine-eyebrow-dot" />
            THE TECHNOLOGY BEHIND CINEMATCH
          </span>

          <h1>
            Not just recommendations.
            <br />
            <span>A smarter way to discover movies.</span>
          </h1>

          <p>
            CineMatch combines machine learning and
            intelligent ranking to turn a large movie
            catalog into personalized recommendations.
          </p>

          <div className="engine-hero-tags">
            <span>Two-Stage Recommendation</span>
            <span>Machine Learning</span>
            <span>Personalized Discovery</span>
          </div>
        </div>

        {/* Animated CineMatch Solar System */}
        <div className="engine-hero-visual">
          <div className="engine-visual-glow" />

          {/* Orbit paths */}
          <div className="engine-visual-orbit orbit-large" />
          <div className="engine-visual-orbit orbit-small" />

          {/* CineMatch central planet */}
          <div className="engine-visual-center">
            <span className="engine-logo-letter">C</span>
            <span>CINEMATCH</span>
          </div>

          {/* BPR orbit */}
          <div className="engine-planet-orbit orbit-bpr">
            <div className="engine-floating-node node-bpr">
              <span className="node-dot" />
              BPR
            </div>
          </div>

          {/* FAISS orbit */}
          <div className="engine-planet-orbit orbit-faiss">
            <div className="engine-floating-node node-faiss">
              <span className="node-dot" />
              FAISS
            </div>
          </div>

          {/* LightGBM orbit */}
          <div className="engine-planet-orbit orbit-lightgbm">
            <div className="engine-floating-node node-lightgbm">
              <span className="node-dot" />
              LightGBM
            </div>
          </div>
        </div>
      </section>

      <section className="engine-pipeline-section">
        <div className="engine-section-heading">
          <span className="engine-section-label">
            THE RECOMMENDATION PIPELINE
          </span>

          <h2>
            Two stages.
            <span> One personalized experience.</span>
          </h2>

          <p>
            Each stage has a specific role in finding
            and ordering movies for the user.
          </p>
        </div>

        <div className="engine-pipeline">
          {/* Stage 1: Retrieval */}
          <article className="engine-stage-card">
            <div className="engine-card-top">
              <span className="engine-stage-number">01</span>
              <span className="engine-stage-label">
                RETRIEVAL
              </span>
            </div>

            <div className="engine-visual engine-visual-retrieval">
              <div className="engine-orbit engine-orbit-one" />
              <div className="engine-orbit engine-orbit-two" />

              <div className="engine-visual-core">
                BPR
              </div>

              <span className="engine-node engine-node-one">
                User
              </span>

              <span className="engine-node engine-node-two">
                Movie
              </span>

              <span className="engine-node engine-node-three">
                Vector
              </span>
            </div>

            <h3>Candidate Retrieval</h3>

            <p>
              BPR learns user and movie embeddings.
              FAISS searches these representations to
              retrieve relevant movie candidates efficiently.
            </p>

            <div className="engine-model-tags">
              <span>BPR Embeddings</span>
              <span>FAISS</span>
            </div>

            <div className="engine-card-footer">
              <span>Efficient similarity search</span>
              <span className="engine-footer-arrow">↗</span>
            </div>
          </article>

          {/* Pipeline connector */}
          <div className="engine-pipeline-connector">
            <span className="engine-connector-line" />
            <span className="engine-connector-arrow">→</span>
            <span className="engine-connector-text">
              RANK
            </span>
          </div>

          {/* Stage 2: Ranking */}
          <article className="engine-stage-card engine-stage-card-highlight">
            <div className="engine-card-top">
              <span className="engine-stage-number">02</span>
              <span className="engine-stage-label">
                RANKING
              </span>
            </div>

            <div className="engine-visual engine-visual-ranking">
              <div className="engine-ranking-bars">
                <div className="engine-ranking-row">
                  <span className="engine-ranking-position">
                    01
                  </span>
                  <span className="engine-ranking-bar bar-one" />
                </div>

                <div className="engine-ranking-row">
                  <span className="engine-ranking-position">
                    02
                  </span>
                  <span className="engine-ranking-bar bar-two" />
                </div>

                <div className="engine-ranking-row">
                  <span className="engine-ranking-position">
                    03
                  </span>
                  <span className="engine-ranking-bar bar-three" />
                </div>
              </div>

              <div className="engine-ranking-caption">
                CANDIDATE RELEVANCE
              </div>
            </div>

            <h3>Personalized Ranking</h3>

            <p>
              LightGBM LambdaRank uses ranking features
              to score and reorder retrieved candidates,
              placing the most relevant movies first.
            </p>

            <div className="engine-model-tags">
              <span>LightGBM</span>
              <span>LambdaRank</span>
            </div>

            <div className="engine-card-footer">
              <span>Learning-to-rank</span>
              <span className="engine-footer-arrow">↗</span>
            </div>
          </article>
        </div>

        <div className="engine-bottom-note">
          <span className="engine-bottom-icon">✦</span>

          <p>
            <strong>Retrieve first. Rank second.</strong>
            <span>
              Combining efficient candidate search
              with a learning-to-rank model.
            </span>
          </p>
        </div>
      </section>
    </main>
  )
}

export default EnginePage
