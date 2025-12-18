import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminActivityPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] = useState('all');

  useEffect(() => {
    fetchActivities();
  }, [activityTypeFilter]);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('user_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (activityTypeFilter !== 'all') {
        query = query.eq('activity_type', activityTypeFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setActivities(data || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredActivities = activities.filter(activity => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      activity.user_id?.toLowerCase().includes(query) ||
      activity.activity_type?.toLowerCase().includes(query) ||
      activity.description?.toLowerCase().includes(query) ||
      JSON.stringify(activity.metadata)?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.activityLogs') || 'Activity Logs'}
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
          value={activityTypeFilter}
          onChange={(e) => setActivityTypeFilter(e.target.value)}
          style={{
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        >
          <option value="all">{t(language, 'admin.all')}</option>
          <option value="login">Login</option>
          <option value="logout">Logout</option>
          <option value="profile_update">Profile Update</option>
          <option value="gig_create">Gig Create</option>
          <option value="gig_update">Gig Update</option>
          <option value="application_submit">Application Submit</option>
        </select>
      </div>

      <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: 'var(--bg-secondary)' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>User ID</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Activity Type</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Description</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>IP Address</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
            </tr>
          </thead>
          <tbody>
            {filteredActivities.map(activity => (
              <tr key={activity.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{activity.user_id?.slice(0, 8)}...</td>
                <td style={{ padding: '1rem' }}>{activity.activity_type}</td>
                <td style={{ padding: '1rem', maxWidth: '300px' }}>
                  {activity.description?.length > 50 ? activity.description.slice(0, 50) + '...' : activity.description || '-'}
                </td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{activity.ip_address || '-'}</td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(activity.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

