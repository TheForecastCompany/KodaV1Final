import React, { useState, useEffect, useCallback } from 'react';
import supabase from '../../supabase';
import FanProfileDetail from '../profileview/FanProfileDetail';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './FanSearchResults.css';

const GENRE_OPTIONS = [
  'Rock', 'Jazz', 'Classical', 'Electronic', 'Pop',
  'Hip-Hop', 'Country', 'Blues', 'Folk', 'Reggae',
];

export default function FanSearchResults({ query }) {
  const { language } = useLanguage();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [genreFilters, setGenreFilters] = useState([]);
  const [selectedFanId, setSelectedFanId] = useState(null);

  const toggleGenre = (genre) => {
    setGenreFilters((prev) =>
      prev.includes(genre)
        ? prev.filter((g) => g !== genre)
        : [...prev, genre]
    );
  };

  const doSearch = useCallback(async () => {
    setLoading(true);
    setError(null);

    let queryBuilder = supabase
      .from('profiles')
      .select('id, name, favorite_genres, profile_picture_url')
      .eq('role', 'fan')
      .ilike('name', `%${query}%`);

    if (genreFilters.length) {
      queryBuilder = queryBuilder.contains('favorite_genres', genreFilters);
    }

    const { data, error: fetchError } = await queryBuilder.limit(50);

    if (fetchError) {
      console.error(fetchError);
      setError(t(language, 'search.searchFailed'));
      setResults([]);
    } else {
      setResults(data || []);
    }

    setLoading(false);
  }, [query, genreFilters, language]);

  useEffect(() => {
    if (query?.trim()) {
      doSearch();
    }
  }, [query, genreFilters, doSearch]);

  if (selectedFanId) {
    return (
      <div className="search-detail">
        <button onClick={() => setSelectedFanId(null)} className="back-button">
          ← {t(language, 'search.backToResults')}
        </button>
        <FanProfileDetail fanId={selectedFanId} />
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
            {GENRE_OPTIONS.map((genre) => (
              <label
                key={genre}
                className={`genre-label ${genreFilters.includes(genre) ? 'checked' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={genreFilters.includes(genre)}
                  onChange={() => toggleGenre(genre)}
                />
                {genre}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading && <p>{t(language, 'search.loading', { type: t(language, 'search.fans') })}</p>}
      {error && <p className="error">{t(language, 'search.error', { error })}</p>}
      {!loading && !error && results.length === 0 && <p>{t(language, 'search.noResults', { type: t(language, 'search.fans') })}</p>}

      <div className="results-grid">
        {results.map((fan) => (
          <div
            key={fan.id}
            className="result-card"
            onClick={() => setSelectedFanId(fan.id)}
          >
            <img
              src={fan.profile_picture_url || '/default-avatar.png'}
              alt={fan.name}
              className="result-avatar"
            />
            <div className="result-info">
              <h3>{fan.name}</h3>
              <p className="result-genres">
                {fan.favorite_genres?.length ? fan.favorite_genres.join(', ') : t(language, 'profile.noGenres')}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
