import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminSearchPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [activeTab, setActiveTab] = useState('saved');
  const [savedSearches, setSavedSearches] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'saved') {
        const { data, error } = await supabase
          .from('saved_searches')
          .select(`
            *,
            user:profiles!saved_searches_user_id_fkey(id, name, email)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setSavedSearches(data || []);
      } else if (activeTab === 'history') {
        const { data, error } = await supabase
          .from('search_history')
          .select(`
            *,
            user:profiles!search_history_user_id_fkey(id, name, email)
          `)
          .order('searched_at', { ascending: false })
          .limit(500);
        if (error) throw error;
        setSearchHistory(data || []);
      }
    } catch (error) {
      console.error('Error fetching search data:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteSavedSearch = async (searchId) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteSearch') || 'Delete this saved search?')) return;

    try {
      const { error } = await supabase
        .from('saved_searches')
        .delete()
        .eq('id', searchId);

      if (error) throw error;
      await fetchData();
    } catch (error) {
      console.error('Error deleting saved search:', error);
      alert(t(language, 'admin.errorDeletingSearch') || 'Error deleting saved search');
    }
  };

  const filteredSavedSearches = savedSearches.filter(search => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      search.search_query?.toLowerCase().includes(query) ||
      search.user?.name?.toLowerCase().includes(query) ||
      search.user?.email?.toLowerCase().includes(query)
    );
  });

  const filteredSearchHistory = searchHistory.filter(history => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      history.search_query?.toLowerCase().includes(query) ||
      history.user?.name?.toLowerCase().includes(query) ||
      history.user?.email?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.search') || 'Search Management'}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        {['saved', 'history'].map(tab => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setSearchQuery('');
            }}
            style={{
              padding: '0.75rem 1.5rem',
              background: activeTab === tab ? 'var(--brand-orange)' : 'transparent',
              color: activeTab === tab ? 'white' : 'var(--text-primary)',
              border: 'none',
              borderBottom: activeTab === tab ? '3px solid var(--brand-orange)' : '3px solid transparent',
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'all 0.2s ease'
            }}
          >
            {t(language, `admin.${tab}Searches`) || `${tab.charAt(0).toUpperCase() + tab.slice(1)} Searches`}
          </button>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder={t(language, 'admin.search') || 'Search...'}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          maxWidth: '400px',
          padding: '0.75rem',
          marginBottom: '1.5rem',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          background: 'var(--bg-elevated)',
          color: 'var(--text-primary)'
        }}
      />

      {/* Saved Searches */}
      {activeTab === 'saved' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>User</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Search Query</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Filters</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSavedSearches.map(search => (
                <tr key={search.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{search.user?.name || search.user?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{search.search_query || '-'}</td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                    {search.filters ? JSON.stringify(search.filters).slice(0, 50) + '...' : '-'}
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(search.created_at)}</td>
                  <td style={{ padding: '1rem' }}>
                    <button
                      onClick={() => deleteSavedSearch(search.id)}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.85rem'
                      }}
                    >
                      {t(language, 'common.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Search History */}
      {activeTab === 'history' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>User</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Search Query</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Results Count</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Searched</th>
              </tr>
            </thead>
            <tbody>
              {filteredSearchHistory.map(history => (
                <tr key={history.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{history.user?.name || history.user?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{history.search_query || '-'}</td>
                  <td style={{ padding: '1rem' }}>{history.results_count || 0}</td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(history.searched_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

