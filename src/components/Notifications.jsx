import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useDateTimeFormat } from '../utils/dateTimeFormat';
import { t } from '../utils/translations';
import './Notifications.css';

export default function Notifications({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();

  // Fetch notifications from Supabase
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setNotifications(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Mark a notification as read
  const markAsRead = async (id, e) => {
    if (e) {
      e.stopPropagation(); // Prevent triggering the notification click
    }
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);

      if (error) throw error;

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      console.error('Error marking as read:', err.message);
    }
  };

  // Mark a notification as unread
  const markAsUnread = async (id, e) => {
    e.stopPropagation(); // Prevent triggering the notification click
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: false })
        .eq('id', id);

      if (error) throw error;

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: false } : n))
      );
    } catch (err) {
      console.error('Error marking as unread:', err.message);
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
    if (unreadIds.length === 0) return;

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .in('id', unreadIds);

      if (error) throw error;

      setNotifications((prev) =>
        prev.map((n) => ({ ...n, is_read: true }))
      );
    } catch (err) {
      console.error('Error marking all as read:', err.message);
    }
  };

  // Mark all notifications as unread
  const markAllAsUnread = async () => {
    const readIds = notifications.filter(n => n.is_read).map(n => n.id);
    if (readIds.length === 0) return;

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: false })
        .in('id', readIds);

      if (error) throw error;

      setNotifications((prev) =>
        prev.map((n) => ({ ...n, is_read: false }))
      );
    } catch (err) {
      console.error('Error marking all as unread:', err.message);
    }
  };

  // Handle notification click
  const handleNotificationClick = async (notification) => {
    // Mark as read if unread (only if clicking the card, not the button)
    if (!notification.is_read) {
      await markAsRead(notification.id);
    }

    // Navigate to action URL if available
    if (notification.action_url) {
      navigate(notification.action_url);
    }
  };

  // Format time ago
  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t(language, 'notifications.justNow');
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDate(dateString, { locale: true });
  };

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setError('User ID not available');
      return;
    }

    fetchNotifications();

    // Setup realtime subscription for notifications
    const subscription = supabase
      .channel('public:notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          // Add the new notification to the list
          setNotifications((prev) => [payload.new, ...prev]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          // Update the notification in the list
          setNotifications((prev) =>
            prev.map((n) => (n.id === payload.new.id ? payload.new : n))
          );
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(subscription);
    };
  }, [userId, fetchNotifications]);

  // Separate read and unread notifications
  const unreadNotifications = notifications.filter(n => !n.is_read);
  const readNotifications = notifications.filter(n => n.is_read);

  if (loading) {
    return (
      <div className="notifications-container">
        <div className="notifications-content">
          <div className="notifications-loading">
            <p>{t(language, 'common.loading')}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="notifications-container">
        <div className="notifications-content">
          <div className="notifications-error">
            <p>{t(language, 'notifications.errorLoadingNotifications', { error })}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="notifications-container">
        <div className="notifications-content">
          <div className="notifications-error">
            <p>{t(language, 'notifications.pleaseLogInToViewNotifications')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="notifications-container">
      <div className="notifications-content">
        <div className="notifications-header">
          <h1 className="notifications-title">{t(language, 'notifications.title')}</h1>
          <p className="notifications-subtitle">{t(language, 'notifications.subtitle')}</p>
        </div>

        {notifications.length > 0 && (
          <div className="notifications-actions">
            {unreadNotifications.length > 0 && (
              <button
                className="notification-action-btn"
                onClick={markAllAsRead}
              >
                {t(language, 'notifications.markAllRead')}
              </button>
            )}
            {readNotifications.length > 0 && (
              <button
                className="notification-action-btn"
                onClick={markAllAsUnread}
              >
                Mark All as Unread
              </button>
            )}
          </div>
        )}

        {/* Unread Notifications Section */}
        {unreadNotifications.length > 0 && (
          <div className="notifications-section">
            <div className="section-header">
              <h2 className="section-title">
                {t(language, 'notifications.unread')}
                <span className="section-badge">{unreadNotifications.length}</span>
              </h2>
            </div>
            <div className="notifications-list">
              {unreadNotifications.map((notification) => (
                <div
                  key={notification.id}
                  className="notification-card unread"
                  onClick={() => handleNotificationClick(notification)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNotificationClick(notification);
                    }
                  }}
                >
                  <div className="notification-content">
                    <div className="notification-text">
                      {notification.content}
                    </div>
                    <div className="notification-meta">
                      <div className="notification-meta-top">
                        <span className="notification-time">
                          {formatTimeAgo(notification.created_at)}
                        </span>
                        <button
                          className="notification-mark-read-btn"
                          onClick={(e) => markAsRead(notification.id, e)}
                          title={t(language, 'notifications.markAsRead')}
                          aria-label={t(language, 'notifications.markAsRead')}
                        >
                          {t(language, 'notifications.markAsRead')}
                        </button>
                      </div>
                      {notification.priority && notification.priority !== 'normal' && (
                        <span className={`notification-priority ${notification.priority}`}>
                          {notification.priority}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Read Notifications Section */}
        {readNotifications.length > 0 && (
          <div className="notifications-section">
            <div className="section-header">
              <h2 className="section-title">
                {t(language, 'notifications.read')}
                <span className="section-badge">{readNotifications.length}</span>
              </h2>
            </div>
            <div className="notifications-list">
              {readNotifications.map((notification) => (
                <div
                  key={notification.id}
                  className="notification-card read"
                  onClick={() => handleNotificationClick(notification)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNotificationClick(notification);
                    }
                  }}
                >
                  <div className="notification-content">
                    <div className="notification-text">
                      {notification.content}
                    </div>
                    <div className="notification-meta">
                      <div className="notification-meta-top">
                        <span className="notification-time">
                          {formatTimeAgo(notification.created_at)}
                        </span>
                        <button
                          className="notification-mark-unread-btn"
                          onClick={(e) => markAsUnread(notification.id, e)}
                          title={t(language, 'notifications.markAsUnread')}
                          aria-label={t(language, 'notifications.markAsUnread')}
                        >
                          {t(language, 'notifications.markAsUnread')}
                        </button>
                      </div>
                      {notification.priority && notification.priority !== 'normal' && (
                        <span className={`notification-priority ${notification.priority}`}>
                          {notification.priority}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {notifications.length === 0 && (
          <div className="notifications-empty">
            <div className="notifications-empty-icon">🔔</div>
            <p className="notifications-empty-text">{t(language, 'notifications.noNotifications')}</p>
            <p style={{ marginTop: '8px', fontSize: '0.95rem', opacity: 0.7 }}>
              You'll see notifications here when you receive messages, gig updates, and more.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

