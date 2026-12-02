
import { useEffect, useState } from 'react'
import {
  UserRound,
  CheckCircle2,
  LoaderCircle,
  Copy,
  AlertTriangle,
  Sparkles,
  RefreshCw,
} from 'lucide-react'
import './Profile.css'

const API_URL = 'http://127.0.0.1:8000'
const PROFILE_STORAGE_KEY = 'cinematch_profile_id'
const MIN_RATINGS_FOR_RECOMMENDATIONS = 5

function Profile() {
  const [profileId, setProfileId] = useState('')
  const [ratingsCount, setRatingsCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const ratingsRemaining = Math.max(
    0,
    MIN_RATINGS_FOR_RECOMMENDATIONS - ratingsCount
  )

  const progressPercentage = Math.min(
    100,
    (ratingsCount / MIN_RATINGS_FOR_RECOMMENDATIONS) * 100
  )

  const recommendationsReady =
    ratingsCount >= MIN_RATINGS_FOR_RECOMMENDATIONS

  async function refreshProfile(savedProfileId) {
    const response = await fetch(
      `${API_URL}/users/${savedProfileId}`
    )

    if (response.status === 404) {
      localStorage.removeItem(PROFILE_STORAGE_KEY)
      setProfileId('')
      setRatingsCount(0)
      return false
    }

    if (!response.ok) {
      throw new Error('Unable to load profile.')
    }

    const data = await response.json()

    setProfileId(data.profile_id)
    setRatingsCount(data.ratings_count ?? 0)

    return true
  }

  useEffect(() => {
    async function loadProfile() {
      const savedProfileId = localStorage.getItem(
        PROFILE_STORAGE_KEY
      )

      if (!savedProfileId) {
        setLoading(false)
        return
      }

      try {
        await refreshProfile(savedProfileId)
      } catch {
        setError(
          'Could not connect to CineMatch. Please try again.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [])

  async function handleRefreshProfile() {
    if (!profileId) return

    setLoading(true)
    setError('')

    try {
      await refreshProfile(profileId)
    } catch {
      setError(
        'Could not refresh your profile. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleCreateProfile() {
    setCreating(true)
    setError('')

    try {
      const response = await fetch(`${API_URL}/users`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Unable to create profile.')
      }

      const data = await response.json()

      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        data.profile_id
      )

      setProfileId(data.profile_id)
      setRatingsCount(0)
    } catch {
      setError(
        'Could not create your profile. Please try again.'
      )
    } finally {
      setCreating(false)
    }
  }

  async function handleCopyProfileId() {
    if (!profileId) return

    try {
      await navigator.clipboard.writeText(profileId)
    } catch {
      setError('Unable to copy profile ID.')
    }
  }

  return (
    <section className="profile-page-content">
      <div className="profile-page-header">
        <span className="profile-page-eyebrow">
          YOUR CINEMATCH ACCOUNT
        </span>

        <h1>Your Profile</h1>

        <p>
          Your movie taste, ratings, and personalized
          recommendations in one place.
        </p>
      </div>

      <div className="profile-card">
        {loading ? (
          <div className="profile-message">
            <LoaderCircle
              size={24}
              className="profile-spinner"
            />
            <span>Loading your profile...</span>
          </div>
        ) : profileId ? (
          <div className="profile-details">
            <div className="profile-card-top">
              <div className="profile-avatar">
                <UserRound size={30} />
              </div>

              <button
                className="profile-refresh-button"
                onClick={handleRefreshProfile}
                aria-label="Refresh profile"
                title="Refresh profile"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="profile-status">
              <CheckCircle2 size={17} />
              <span>Profile active</span>
            </div>

            <h2>Your CineMatch Profile</h2>

            <p className="profile-description">
              Rate movies to help CineMatch understand your
              taste and generate personalized recommendations.
            </p>

            <div className="profile-stats">
              <span className="profile-stat-value">
                {ratingsCount}
              </span>

              <span className="profile-stat-label">
                Movies rated
              </span>
            </div>

            {!recommendationsReady && (
              <div className="profile-progress-panel">
                <div className="profile-panel-heading">
                  <AlertTriangle size={20} />
                  <strong>Complete Your Movie Ratings</strong>
                </div>

                <p>
                  Rate {ratingsRemaining}{' '}
                  {ratingsRemaining === 1
                    ? 'more movie'
                    : 'more movies'}{' '}
                  to unlock personalized recommendations.
                </p>

                <div className="profile-progress-labels">
                  <span>Rating progress</span>

                  <strong>
                    {Math.min(
                      ratingsCount,
                      MIN_RATINGS_FOR_RECOMMENDATIONS
                    )}{' '}
                    / {MIN_RATINGS_FOR_RECOMMENDATIONS}
                  </strong>
                </div>

                <div className="profile-progress-track">
                  <div
                    className="profile-progress-fill"
                    style={{
                      width: `${progressPercentage}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {recommendationsReady && (
              <div className="profile-ready-panel">
                <div className="profile-panel-heading">
                  <Sparkles size={20} />
                  <strong>Recommendations Unlocked!</strong>
                </div>

                <p>
                  You've rated enough movies. You're ready
                  to discover personalized recommendations.
                </p>
              </div>
            )}

            <div className="profile-id-container">
              <span className="profile-id-label">
                Your profile ID
              </span>

              <div className="profile-id-row">
                <code>{profileId}</code>

                <button
                  className="profile-copy-button"
                  onClick={handleCopyProfileId}
                  aria-label="Copy profile ID"
                  title="Copy profile ID"
                >
                  <Copy size={17} />
                </button>
              </div>
            </div>

            <a
              href="#watched"
              className="profile-watched-link"
            >
              View Watched Movies
              <span>↗</span>
            </a>
          </div>
        ) : (
          <div className="profile-create">
            <div className="profile-avatar">
              <UserRound size={32} />
            </div>

            <span className="profile-welcome-label">
              WELCOME TO CINEMATCH
            </span>

            <h2>Create your movie profile</h2>

            <p>
              Create a profile to save your movie ratings
              and build recommendations based on your taste.
            </p>

            <button
              className="profile-create-button"
              onClick={handleCreateProfile}
              disabled={creating}
            >
              {creating ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="profile-spinner"
                  />
                  Creating profile...
                </>
              ) : (
                'Create Profile'
              )}
            </button>
          </div>
        )}

        {error && (
          <p className="profile-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}

export default Profile
