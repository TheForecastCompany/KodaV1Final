import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminVenuesPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVenue, setSelectedVenue] = useState(null);

  useEffect(() => {
    fetchVenues();
  }, []);

  const fetchVenues = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('venues')
        .select(`
          *,
          owner:profiles!venues_owner_id_fkey(id, name, email, role)
        `)
        .order('name', { ascending: true });

      if (error) throw error;
      setVenues(data || []);
    } catch (error) {
      console.error('Error fetching venues:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteVenue = async (venueId) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteVenue') || 'Delete this venue?')) return;

    try {
      const { error } = await supabase
        .from('venues')
        .delete()
        .eq('id', venueId);

      if (error) throw error;
      await fetchVenues();
      setSelectedVenue(null);
    } catch (error) {
      console.error('Error deleting venue:', error);
      alert(t(language, 'admin.errorDeletingVenue') || 'Error deleting venue');
    }
  };

  const filteredVenues = venues.filter(venue => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      venue.name?.toLowerCase().includes(query) ||
      venue.address?.toLowerCase().includes(query) ||
      venue.description?.toLowerCase().includes(query) ||
      venue.owner?.name?.toLowerCase().includes(query) ||
      venue.owner?.email?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.venues') || 'Venues Management'}
      </h1>

      <input
        type="text"
        placeholder={t(language, 'admin.searchVenues') || 'Search venues...'}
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

      <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: 'var(--bg-secondary)' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Name</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Owner</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Address</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Description</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredVenues.map(venue => (
              <tr 
                key={venue.id} 
                style={{ borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}
                onClick={() => setSelectedVenue(venue)}
              >
                <td style={{ padding: '1rem', fontWeight: 'bold' }}>{venue.name}</td>
                <td style={{ padding: '1rem' }}>{venue.owner?.name || venue.owner?.email || 'N/A'}</td>
                <td style={{ padding: '1rem' }}>{venue.address || '-'}</td>
                <td style={{ padding: '1rem', maxWidth: '300px' }}>
                  {venue.description?.length > 50 ? venue.description.slice(0, 50) + '...' : venue.description || '-'}
                </td>
                <td style={{ padding: '1rem' }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteVenue(venue.id);
                    }}
                    style={{
                      padding: '0.5rem 1rem',
                      background: '#f44336',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 'bold',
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
    </div>
  );
}

