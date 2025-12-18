import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import './AdminNotificationsPage.css';

export default function NotificationsPage() {
  const { formatDateTime } = useDateTimeFormat();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingReadId, setMarkingReadId] = useState(null);

  useEffect(() => {
    async function fetchNotifications() {
      setLoading(true);
      setError(null);
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error('User not logged in');

        const { data, error: fetchError } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (fetchError) throw fetchError;

        setNotifications(data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchNotifications();
  }, []);

  async function markAsRead(notificationId) {
    setMarkingReadId(notificationId);
    try {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (updateError) throw updateError;

      setNotifications((prev) =>
        prev.map((notif) =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );
    } catch (err) {
      alert('Failed to mark notification as read: ' + err.message);
    } finally {
      setMarkingReadId(null);
    }
  }

  if (loading) {
    return (
      <div className="admin-notifications-container">
        <div className="admin-notifications-content">
          <div className="admin-notifications-loading">
            <p>Loading notifications...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-notifications-container">
        <div className="admin-notifications-content">
          <div className="admin-notifications-error">
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className="admin-notifications-container">
        <div className="admin-notifications-content">
          <div className="admin-notifications-header">
            <h1 className="admin-notifications-title">Notifications</h1>
            <p className="admin-notifications-subtitle">Stay up to date with your activity</p>
          </div>
          <div className="admin-notifications-empty">
            <div className="admin-notifications-empty-icon">🔔</div>
            <p className="admin-notifications-empty-text">No notifications found.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-notifications-container">
      <div className="admin-notifications-content">
        <div className="admin-notifications-header">
          <h1 className="admin-notifications-title">Notifications</h1>
          <p className="admin-notifications-subtitle">Stay up to date with your activity</p>
        </div>
        <ul className="admin-notifications-list">
          {notifications.map(({ id, type, content, created_at, is_read }) => (
            <li
              key={id}
              className={`admin-notification-item ${is_read ? 'read' : 'unread'}`}
            >
              <div className="admin-notification-header-row">
                <span className="admin-notification-type">{type}</span>
                <span className="admin-notification-time">{formatDateTime(created_at)}</span>
              </div>
              <p className="admin-notification-content">{content}</p>
              {!is_read && (
                <div className="admin-notification-actions">
                  <button
                    className="admin-mark-read-btn"
                    onClick={() => markAsRead(id)}
                    disabled={markingReadId === id}
                  >
                    {markingReadId === id ? 'Marking...' : 'Mark as read'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
