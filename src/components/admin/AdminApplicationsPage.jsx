import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminApplicationsPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchApplications();
  }, [statusFilter]);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('applications')
        .select(`
          *,
          musician:profiles!applications_musician_id_fkey(id, name, email),
          gig:gigs!applications_gig_id_fkey(id, title, datetime, venue_id, venues!gigs_venue_id_fkey(id, name, owner_id, owner:profiles!venues_owner_id_fkey(id, name, email)))
        `)
        .order('applied_at', { ascending: false });

      if (error) throw error;
      setApplications(data || []);
    } catch (error) {
      console.error('Error fetching applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateApplicationStatus = async (applicationId, newStatus) => {
    try {
      const { error } = await supabase
        .from('applications')
        .update({ status: newStatus })
        .eq('id', applicationId);

      if (error) throw error;
      await fetchApplications();
    } catch (error) {
      console.error('Error updating application:', error);
      alert(t(language, 'admin.errorUpdatingApplication') || 'Error updating application');
    }
  };

  const filteredApplications = applications.filter(app => {
    if (statusFilter !== 'all' && app.status !== statusFilter) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      app.gig?.title?.toLowerCase().includes(query) ||
      app.musician?.name?.toLowerCase().includes(query) ||
      app.musician?.email?.toLowerCase().includes(query) ||
      app.message?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.applications') || 'Applications Management'}
      </h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder={t(language, 'admin.search') || 'Search...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            minWidth: '200px',
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        >
          <option value="all">{t(language, 'admin.all')}</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="shortlisted">Shortlisted</option>
        </select>
      </div>

      <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: 'var(--bg-secondary)' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Gig</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Musician</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Venue</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Proposed Price</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Status</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Applied</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredApplications.map(app => (
              <tr key={app.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '1rem' }}>{app.gig?.title || 'N/A'}</td>
                <td style={{ padding: '1rem' }}>{app.musician?.name || app.musician?.email || 'N/A'}</td>
                <td style={{ padding: '1rem' }}>
                  {app.gig?.venues?.name || app.gig?.venues?.owner?.name || 'N/A'}
                </td>
                <td style={{ padding: '1rem' }}>
                  {app.proposed_price ? `$${app.proposed_price}` : '-'}
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{
                    padding: '0.25rem 0.75rem',
                    borderRadius: '12px',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    background: app.status === 'accepted' ? '#4caf50' : app.status === 'rejected' ? '#f44336' : '#ff9800',
                    color: 'white'
                  }}>
                    {app.status}
                  </span>
                </td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(app.applied_at)}</td>
                <td style={{ padding: '1rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {app.status !== 'accepted' && (
                      <button
                        onClick={() => updateApplicationStatus(app.id, 'accepted')}
                        style={{
                          padding: '0.5rem 1rem',
                          background: '#4caf50',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.85rem'
                        }}
                      >
                        Accept
                      </button>
                    )}
                    {app.status !== 'rejected' && (
                      <button
                        onClick={() => updateApplicationStatus(app.id, 'rejected')}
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
                        Reject
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

