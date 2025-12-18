import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from '../../contexts/SessionContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import { fetchSavedSearches, deleteSavedSearch } from '../../utils/savedSearches';
import './SavedSearches.css';

export default function SavedSearches({ onSelectSearch, onClose }) {
  const { user } = useSession();
  const { language } = useLanguage();
  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSavedSearches = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const searches = await fetchSavedSearches(user.id);
      setSavedSearches(searches);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadSavedSearches();
    }
  }, [user, loadSavedSearches]);

  async function handleDelete(id) {
    if (!user) return;
    
    if (!window.confirm(t(language, 'search.confirmDelete') || 'Are you sure you want to delete this saved search?')) {
      return;
    }

    try {
      await deleteSavedSearch(user.id, id);
      await loadSavedSearches();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (user) {
      loadSavedSearches();
    }
  }, [user, loadSavedSearches]);

  function handleSelectSearch(search) {
    if (onSelectSearch) {
      onSelectSearch({
        query: search.search_query || search.params?.query || '',
        category: search.search_type,
      });
    }
    if (onClose) {
      onClose();
    }
  }

  if (!user) {
    return (
      <div className="saved-searches-container">
        <div className="saved-searches-empty">
          <p>{t(language, 'search.signInToViewSaved') || 'Please sign in to view your saved searches.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="saved-searches-container">
      <div className="saved-searches-header">
        <h3>{t(language, 'search.savedSearches') || 'Saved Searches'}</h3>
        {onClose && (
          <button className="saved-searches-close" onClick={onClose}>
            ×
          </button>
        )}
      </div>

      {loading && (
        <div className="saved-searches-loading">
          <p>{t(language, 'common.loading')}</p>
        </div>
      )}

      {error && (
        <div className="saved-searches-error">
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && savedSearches.length === 0 && (
        <div className="saved-searches-empty">
          <p>{t(language, 'search.noSavedSearches') || 'No saved searches yet.'}</p>
        </div>
      )}

      {!loading && !error && savedSearches.length > 0 && (
        <ul className="saved-searches-list">
          {savedSearches.map((search) => (
            <li key={search.id} className="saved-search-item">
              <div 
                className="saved-search-content"
                onClick={() => handleSelectSearch(search)}
              >
                <div className="saved-search-name">{search.name}</div>
                <div className="saved-search-meta">
                  <span className="saved-search-type">{search.search_type}</span>
                  <span className="saved-search-query">{search.search_query || search.params?.query || ''}</span>
                </div>
              </div>
              <button
                className="saved-search-delete"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(search.id);
                }}
                title={t(language, 'common.delete') || 'Delete'}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

