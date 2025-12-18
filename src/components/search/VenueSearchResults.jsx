import React, { useState, useEffect, useCallback } from 'react';
import supabase from '../../supabase';
import { FaMapPin, FaGlobe, FaUsers, FaStar } from 'react-icons/fa';
import VenueProfileDetail from '../profileview/VenueProfileDetail';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './VenueSearchResults.css';

export default function VenueSearchResults({ query }) {
  const { language } = useLanguage();
  const [results, setResults] = useState([]);
  const [ratings, setRatings] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedVenueId, setSelectedVenueId] = useState(null);

  const [locationFilter, setLocationFilter] = useState('');
  const [capacityMin, setCapacityMin] = useState('');
  const [capacityMax, setCapacityMax] = useState('');

  const doSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let qb = supabase
        .from('profiles')
        .select('id, venue_name, venue_location, venue_capacity, venue_contact, website, role, profile_picture_url')
        .eq('role', 'venue')
        .ilike('venue_name', `%${query}%`);

      if (locationFilter.trim()) qb = qb.ilike('venue_location', `%${locationFilter}%`);
      if (capacityMin) qb = qb.gte('venue_capacity', parseInt(capacityMin, 10));
      if (capacityMax) qb = qb.lte('venue_capacity', parseInt(capacityMax, 10));

      const { data, error: fetchError } = await qb.limit(50);
      if (fetchError) throw fetchError;
      setResults(data || []);

      // Fetch average ratings from fan reviews for each venue
      const { data: ratingData } = await supabase
        .from('fan_reviews')
        .select('reviewee_id, rating')
        .eq('reviewee_role', 'venue');

      const ratingMap = {};
      if (ratingData) {
        ratingData.forEach(r => {
          if (!ratingMap[r.reviewee_id]) ratingMap[r.reviewee_id] = [];
          ratingMap[r.reviewee_id].push(r.rating);
        });
      }

      const avgRatings = {};
      for (const id in ratingMap) {
        const ratingsArr = ratingMap[id];
        avgRatings[id] = (
          ratingsArr.reduce((sum, r) => sum + r, 0) / ratingsArr.length
        ).toFixed(1);
      }

      setRatings(avgRatings);
    } catch (err) {
      console.error('Venue search error:', err);
      setError(err.message || t(language, 'search.searchFailed'));
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, locationFilter, capacityMin, capacityMax, language]);

  useEffect(() => {
    doSearch();
  }, [doSearch]);

  if (selectedVenueId) {
    return (
      <div className="search-detail">
        <button onClick={() => setSelectedVenueId(null)} className="back-button">
          ← {t(language, 'search.backToResults')}
        </button>
        <VenueProfileDetail venueId={selectedVenueId} />
      </div>
    );
  }

  return (
    <section className="search-container">
      <div className="filter-bar">
        <input
          type="text"
          placeholder={t(language, 'search.filterByLocation')}
          value={locationFilter}
          onChange={e => setLocationFilter(e.target.value)}
        />
        <input
          type="number"
          placeholder={t(language, 'search.minCapacity')}
          value={capacityMin}
          onChange={e => setCapacityMin(e.target.value)}
          min="0"
        />
        <input
          type="number"
          placeholder={t(language, 'search.maxCapacity')}
          value={capacityMax}
          onChange={e => setCapacityMax(e.target.value)}
          min="0"
        />
      </div>

      {loading && <p>{t(language, 'search.loading', { type: t(language, 'search.venues') })}</p>}
      {error && <p className="error">{t(language, 'search.error', { error })}</p>}
      {!loading && !error && results.length === 0 && <p>{t(language, 'search.noResults', { type: t(language, 'search.venues') })}</p>}

      <div className="results-grid">
        {results.map(v => (
          <div
            key={v.id}
            className="result-card"
            onClick={() => setSelectedVenueId(v.id)}
          >
            {v.profile_picture_url && (
              <div className="result-card-image">
                <img 
                  src={v.profile_picture_url} 
                  alt={v.venue_name || t(language, 'profile.unnamedVenue')}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              </div>
            )}
            <h3>{v.venue_name || t(language, 'profile.unnamedVenue')}</h3>
            <p><FaMapPin /> {v.venue_location || t(language, 'search.unknownLocation')}</p>
            <p><FaUsers /> {t(language, 'profile.venueCapacity')}: {v.venue_capacity ?? 'N/A'}</p>
            {v.website && (
              <p>
                <FaGlobe />{' '}
                <a
                  href={v.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                >
                  {t(language, 'common.website')}
                </a>
              </p>
            )}
            {v.venue_contact && (
              <p>{t(language, 'profile.contact')}: {v.venue_contact}</p>
            )}
            <p className="rating">
              <FaStar className="star-icon" /> {ratings[v.id] ? `${ratings[v.id]} / 5` : t(language, 'reviews.noRating')}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}