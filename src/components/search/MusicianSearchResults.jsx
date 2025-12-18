import React, { useState, useEffect, useCallback } from 'react';
import supabase from '../../supabase';
import MusicianProfileDetail from '../profileview/MusicianProfileDetail';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './MusicianSearchResults.css';

const GENRE_OPTIONS = [
  'Rock', 'Jazz', 'Classical', 'Electronic', 'Pop',
  'Hip-Hop', 'Country', 'Blues', 'Folk', 'Reggae',
];

export default function MusicianSearchResults({ query }) {
  const { language } = useLanguage();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [genreFilters, setGenreFilters] = useState([]);
  const [selectedMusicianId, setSelectedMusicianId] = useState(null);

  const toggleGenre = (g) => {
    setGenreFilters((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const doSearch = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('🔍 QUERY:', query);
      console.log('🎵 Genre Filters:', genreFilters);

      let queryBuilder = supabase
        .from('profiles')
        .select('id, name, genres, profile_picture_url') // Use "genres" here
        .eq('role', 'musician');

      if (query?.trim()) {
        queryBuilder = queryBuilder.ilike('name', `%${query.trim()}%`);
      }

      if (genreFilters.length) {
        queryBuilder = queryBuilder.contains('genres', genreFilters); // Use "genres" here too
      }

      const { data, error: fetchError } = await queryBuilder.limit(50);

      console.log('📦 Raw Results:', data);
      if (fetchError) {
        console.error('❌ Supabase fetch error:', fetchError);
        throw new Error(fetchError.message || t(language, 'search.searchFailed'));
      }

      if (!data || data.length === 0) {
        setResults([]);
        setLoading(false);
        return;
      }

      const musicianIds = data.map((musician) => musician.id);
      console.log('🆔 Fetched Musician IDs:', musicianIds);

      const { data: reviewData, error: reviewError } = await supabase
        .from('fan_reviews')
        .select('reviewee_id, rating, comment')
        .in('reviewee_id', musicianIds)
        .eq('reviewee_role', 'musician');

      if (reviewError) {
        console.warn('⚠️ Review fetch error:', reviewError.message);
      } else {
        console.log('📝 Review Data:', reviewData);
      }

      let resultsWithReviews = data;

      if (reviewData && Array.isArray(reviewData)) {
        const reviewsMap = {};
        reviewData.forEach(({ reviewee_id, rating, comment }) => {
          if (!reviewsMap[reviewee_id]) {
            reviewsMap[reviewee_id] = [];
          }
          reviewsMap[reviewee_id].push({ rating, comment });
        });

        resultsWithReviews = data.map((musician) => ({
          ...musician,
          reviews: reviewsMap[musician.id] || [],
        }));
      }

      setResults(resultsWithReviews);
    } catch (err) {
      console.error('🚨 Search Error:', err);
      setError(t(language, 'search.searchFailed') + ': ' + err.message);
      setResults([]);
    }

    setLoading(false);
  }, [query, genreFilters, language]);

  useEffect(() => {
    if (query !== undefined) {
      doSearch();
    }
  }, [query, genreFilters, doSearch]);

  if (selectedMusicianId) {
    return (
      <div className="search-detail">
        <button onClick={() => setSelectedMusicianId(null)} className="back-button">
          ← {t(language, 'search.backToResults')}
        </button>
        <MusicianProfileDetail musicianId={selectedMusicianId} />
      </div>
    );
  }

  return (
    <section className="search-container">
      {/* Filters */}
      <div className="filter-section">
        <div className="genre-filter">
          <strong>{t(language, 'search.filterByGenres')}:</strong>
          <div className="genre-checkboxes">
            {GENRE_OPTIONS.map((g) => (
              <label
                key={g}
                className={`genre-label ${genreFilters.includes(g) ? 'checked' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={genreFilters.includes(g)}
                  onChange={() => toggleGenre(g)}
                />
                {g}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading && <p>{t(language, 'search.loading', { type: t(language, 'search.musicians') })}</p>}
      {error && <p className="error">{t(language, 'search.error', { error })}</p>}
      {!loading && results.length === 0 && !error && <p>{t(language, 'search.noResults', { type: t(language, 'search.musicians') })}</p>}

      <div className="results-grid">
        {results.map((musician) => (
          <div
            key={musician.id}
            className="result-card"
            onClick={() => setSelectedMusicianId(musician.id)}
          >
            <img
              src={musician.profile_picture_url || '/default-avatar.png'}
              alt={musician.name}
              className="result-avatar"
            />
            <div className="result-info">
              <h3>{musician.name}</h3>
              <p className="result-genres">
                {Array.isArray(musician.genres) && musician.genres.length > 0
                  ? musician.genres.join(', ')
                  : t(language, 'profile.noGenres')}
              </p>
              {musician.reviews && musician.reviews.length > 0 && (
                <p className="rating">
                  ⭐ {(
                    musician.reviews.reduce((sum, r) => sum + r.rating, 0) / musician.reviews.length
                  ).toFixed(1)} / 5 ({t(language, 'reviews.totalReviews', { count: musician.reviews.length })})
                </p>
                )}
              </div>
            </div>
        ))}
      </div>
    </section>
  );
}

