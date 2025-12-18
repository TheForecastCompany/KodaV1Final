// src/components/GigSearchResults.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSession } from '../../contexts/SessionContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import { saveSearch } from '../../utils/savedSearches';
import './GigSearchResults.css';

export default function GigSearchResults({ query }) {
  const { language } = useLanguage();
  const { user } = useSession();
  const { formatDateTime, formatDate } = useDateTimeFormat();
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  useEffect(() => {
    if (!query || query.trim() === '') {
      setGigs([]);
      setError(null);
      return;
    }

    async function doSearch() {
      setLoading(true);
      setError(null);
      setSaveMessage(null);

      try {
        const { data, error } = await supabase
          .from('gigs')
          .select(`
            id,
            venue_id,
            title,
            description,
            created_at,
            min_price,
            max_price,
            duration,
            datetime,
            applications!applications_gig_id_fkey (
              id,
              status,
              profiles!applications_musician_id_fkey (
                name,
                profile_picture_url
              )
            ),
            venues (
              name
            )
          `)
          .or(`title.ilike.%${query}%,description.ilike.%${query}%`)
          .order('datetime', { ascending: true })
          .limit(50);

        if (error) throw error;
        setGigs(data || []);
      } catch (err) {
        setError(err.message);
        setGigs([]);
      } finally {
        setLoading(false);
      }
    }

    doSearch();
  }, [query]);

  const handleSaveSearch = async () => {
    if (!user) {
      setSaveMessage({ type: 'error', text: 'Please sign in to save searches.' });
      return;
    }

    if (!query || !query.trim()) {
      setSaveMessage({ type: 'error', text: 'Enter a search query before saving.' });
      return;
    }

    try {
      setSaving(true);
      const name = `gigs – ${query}`.slice(0, 120);
      await saveSearch({
        userId: user.id,
        searchType: 'gigs',
        name,
        params: { query },
      });
      setSaveMessage({ type: 'success', text: 'Search saved. You can enable alerts in Settings.' });
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message || 'Failed to save search.' });
    } finally {
      setSaving(false);
    }
  };

  const handleGigClick = (id) => {
    navigate(`/gigs/${id}`); // ✅ Navigates to GigCard.jsx
  };

  return (
    <section className="gig-results-container">
      <h2 className="gig-results-heading">{t(language, 'search.searchResults', { query })}</h2>

      <div className="search-actions-row">
        <button
          type="button"
          className="save-search-button"
          onClick={handleSaveSearch}
          disabled={saving || !query || !query.trim()}
        >
          {saving ? 'Saving…' : 'Save this search'}
        </button>
        {saveMessage && (
          <span
            className={`save-search-message ${
              saveMessage.type === 'error' ? 'error' : 'success'
            }`}
          >
            {saveMessage.text}
          </span>
        )}
      </div>

      {loading && <p className="gig-message">{t(language, 'search.loading', { type: t(language, 'search.gigs') })}</p>}
      {error && <p className="gig-message error">{t(language, 'search.error', { error })}</p>}
      {!loading && gigs.length === 0 && <p className="gig-message">{t(language, 'search.noResults', { type: t(language, 'search.gigs') })}</p>}

      <ul className="gig-list">
        {gigs.map((gig) => {
          // Safely handle venues - could be object or array
          const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
          const venueName = venue?.name || t(language, 'gigs.unknownVenue');
          const gigTitle = gig?.title || t(language, 'gigs.untitledGig');
          const gigDescription = gig?.description || '';
          const gigDateTime = gig?.datetime ? formatDateTime(gig.datetime) : t(language, 'gigs.dateTBD');
          const gigCreatedAt = gig?.created_at ? formatDate(gig.created_at) : '';
          const minPrice = gig?.min_price ?? 0;
          const maxPrice = gig?.max_price ?? 0;
          const duration = gig?.duration || t(language, 'gigs.durationUnknown');
          
          return (
            <li
              key={gig.id}
              className="gig-card"
              onClick={() => handleGigClick(gig.id)}
              style={{ cursor: 'pointer' }}
            >
              <h3 className="gig-title">{gigTitle}</h3>

              <p className="gig-venue">
                🎤 <strong>{venueName}</strong>
              </p>

              <p className="gig-date">
                📅 {gigDateTime}
              </p>

              {gigDescription && (
                <p className="gig-description">
                  {gigDescription.length > 100
                    ? gigDescription.slice(0, 100) + '...'
                    : gigDescription}
                </p>
              )}

              <p className="gig-detail">💲 {minPrice} – {maxPrice}</p>
              <p className="gig-detail">⏱️ {duration} {typeof duration === 'number' ? t(language, 'search.minutes') : ''}</p>
              {(() => {
                const acceptedApplications = (gig.applications || []).filter(
                  app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
                );
                const musicians = acceptedApplications
                  .map(app => ({
                    name: app.profiles?.name,
                    picture: app.profiles?.profile_picture_url,
                    id: app.profiles?.id || app.musician_id
                  }))
                  .filter(m => m.name);
                
                if (musicians.length > 0) {
                  return (
                    <p className="gig-detail">
                      🎤 <strong>{t(language, 'gigs.performing')}:</strong>
                      <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginLeft: '8px' }}>
                        {musicians.map((musician, idx) => (
                          <span key={musician.id || idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            {musician.picture && (
                              <img
                                src={musician.picture}
                                alt={musician.name}
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  objectFit: 'cover',
                                  border: '1.5px solid var(--brand-orange)',
                                  verticalAlign: 'middle'
                                }}
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            )}
                            {musician.name}
                            {idx < musicians.length - 1 && <span>,</span>}
                          </span>
                        ))}
                      </span>
                    </p>
                  );
                }
                return null;
              })()}
              {gigCreatedAt && (
                <p className="gig-posted">
                  {t(language, 'gigs.posted')}: {gigCreatedAt}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}






