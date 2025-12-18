import React, { useEffect, useState, useCallback } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminSecurityPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [securityEvents, setSecurityEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const fetchSecurityEvents = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('security_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (eventTypeFilter !== 'all') {
        query = query.eq('event_type', eventTypeFilter);
      }

      if (severityFilter !== 'all') {
        query = query.eq('severity', severityFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setSecurityEvents(data || []);
    } catch (error) {
      console.error('Error fetching security events:', error);
    } finally {
      setLoading(false);
    }
  }, [eventTypeFilter, severityFilter]);

  useEffect(() => {
    fetchSecurityEvents();
  }, [fetchSecurityEvents]);

  const filteredEvents = securityEvents.filter(event => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      event.user_id?.toLowerCase().includes(query) ||
      event.event_type?.toLowerCase().includes(query) ||
      event.description?.toLowerCase().includes(query) ||
      event.ip_address?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.securityEvents') || 'Security Events'}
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
          value={eventTypeFilter}
          onChange={(e) => setEventTypeFilter(e.target.value)}
          style={{
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        >
          <option value="all">{t(language, 'admin.all')}</option>
          <option value="failed_login">Failed Login</option>
          <option value="suspicious_activity">Suspicious Activity</option>
          <option value="unauthorized_access">Unauthorized Access</option>
          <option value="password_change">Password Change</option>
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          style={{
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        >
          <option value="all">{t(language, 'admin.all')}</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: 'var(--bg-secondary)' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Event Type</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>User ID</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Description</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Severity</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>IP Address</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
            </tr>
          </thead>
          <tbody>
            {filteredEvents.map(event => (
              <tr key={event.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '1rem' }}>{event.event_type}</td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{event.user_id?.slice(0, 8)}...</td>
                <td style={{ padding: '1rem', maxWidth: '300px' }}>
                  {event.description?.length > 50 ? event.description.slice(0, 50) + '...' : event.description || '-'}
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{
                    padding: '0.25rem 0.75rem',
                    borderRadius: '12px',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    background: event.severity === 'critical' ? '#f44336' : event.severity === 'high' ? '#ff9800' : event.severity === 'medium' ? '#ffc107' : '#4caf50',
                    color: 'white'
                  }}>
                    {event.severity}
                  </span>
                </td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{event.ip_address || '-'}</td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(event.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

