// src/components/UniversalSearch.jsx
import React, { useState, useEffect } from 'react'
import FanSearchResults from './FanSearchResults.jsx'
import MusicianSearchResults from './MusicianSearchResults.jsx'
import VenueSearchResults from './VenueSearchResults.jsx'
import GigSearchResults from './GigSearchResults.jsx'
import SavedSearches from './SavedSearches.jsx'
import { useLanguage } from '../../contexts/LanguageContext'
import { useSession } from '../../contexts/SessionContext'
import { t } from '../../utils/translations'
import { saveSearch } from '../../utils/savedSearches'
import './UniversalSearch.css'

/**
 * onSelectFan(id)       — called when a fan is clicked
 * onSelectMusician(id)  — called when a musician is clicked
 * onSelectVenue(id)     — called when a venue is clicked
 * onSelectGig(id)       — called when a gig is clicked
 */
export default function UniversalSearch({
  onSelectFan,
  onSelectMusician,
  onSelectVenue,
  onSelectGig,
}) {
  const { language } = useLanguage()
  const { user } = useSession()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('fans')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState(null)
  const [showSavedSearches, setShowSavedSearches] = useState(false)

  // whenever you switch categories, clear the "submitted" flag
  useEffect(() => {
    setSubmitted(false)
  }, [category])

  const handleSearch = (e) => {
    e.preventDefault()
    setSubmitted(true)
    setSaveMessage(null)
    setShowSavedSearches(false)
  }

  const handleSelectSavedSearch = ({ query, category }) => {
    setQuery(query)
    setCategory(category)
    setSubmitted(true)
    setShowSavedSearches(false)
    setSaveMessage(null)
  }

  const handleSaveSearch = async () => {
    if (!user) {
      setSaveMessage({ type: 'error', text: 'Please sign in to save searches.' })
      return
    }
    if (!query || !query.trim()) {
      setSaveMessage({ type: 'error', text: 'Enter a search query before saving.' })
      return
    }

    try {
      setSaving(true)
      const name = `${category} – ${query}`.slice(0, 120)
      await saveSearch({
        userId: user.id,
        searchType: category,
        name,
        params: { query, category },
      })
      setSaveMessage({ type: 'success', text: 'Search saved. You can enable alerts in Settings.' })
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message || 'Failed to save search.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="universal-search-container">
      <form onSubmit={handleSearch} className="universal-search-form">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="universal-search-select"
        >
          <option value="fans">{t(language, 'search.fans')}</option>
          <option value="musicians">{t(language, 'search.musicians')}</option>
          <option value="venues">{t(language, 'search.venues')}</option>
          <option value="gigs">{t(language, 'search.gigs')}</option>
        </select>

        <input
          type="text"
          placeholder={t(language, 'search.searchFor', { type: t(language, `search.${category}`) })}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="universal-search-input"
        />

        <button type="submit" className="universal-search-button">
          {t(language, 'common.search')}
        </button>

        {submitted && (
          <button
            type="button"
            className="universal-search-save-button"
            onClick={handleSaveSearch}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save this search'}
          </button>
        )}
      </form>

      {saveMessage && (
        <div
          className={`universal-search-save-message ${
            saveMessage.type === 'error' ? 'error' : 'success'
          }`}
        >
          {saveMessage.text}
        </div>
      )}

      {user && (
        <div className="universal-search-saved-link">
          <button
            type="button"
            className="saved-searches-link-button"
            onClick={() => setShowSavedSearches(!showSavedSearches)}
          >
            {showSavedSearches 
              ? (t(language, 'search.hideSavedSearches') || 'Hide Saved Searches')
              : (t(language, 'search.viewSavedSearches') || 'View Saved Searches')
            }
          </button>
        </div>
      )}

      {showSavedSearches && (
        <SavedSearches
          onSelectSearch={handleSelectSavedSearch}
          onClose={() => setShowSavedSearches(false)}
        />
      )}

      <div className="universal-search-results">
        {submitted && category === 'fans' && (
          <FanSearchResults query={query} onSelect={onSelectFan} />
        )}
        {submitted && category === 'musicians' && (
          <MusicianSearchResults query={query} onSelect={onSelectMusician} />
        )}
        {submitted && category === 'venues' && (
          <VenueSearchResults query={query} onSelect={onSelectVenue} />
        )}
        {submitted && category === 'gigs' && (
          <GigSearchResults query={query} onSelect={onSelectGig} />
        )}
      </div>
    </div>
  )
}


