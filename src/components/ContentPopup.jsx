import React, { useState, useEffect, useCallback } from 'react';
import { FiX, FiShield, FiAlertCircle } from 'react-icons/fi';
import supabase from '../supabase';
import { useSession } from '../contexts/SessionContext';
import { useLanguage } from '../contexts/LanguageContext';
import { t } from '../utils/translations';
import './ContentPopup.css';

export default function ContentPopup() {
  const { user } = useSession();
  const { language } = useLanguage();
  const [content, setContent] = useState(null);
  const [dismissedContentIds, setDismissedContentIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchContentAndDismissed = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Fetch the most recent content
      const { data: contentData, error: contentError } = await supabase
        .from('content')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (contentError) {
        console.error('Error fetching content:', contentError);
        setLoading(false);
        return;
      }

      // Fetch user settings to get dismissed content IDs
      const { data: userSettings, error: settingsError } = await supabase
        .from('user_settings')
        .select('dismissed_content_ids')
        .eq('user_id', user.id)
        .maybeSingle();

      if (settingsError && settingsError.code !== 'PGRST116') {
        console.error('Error fetching user settings:', settingsError);
      }

      const dismissed = userSettings?.dismissed_content_ids || [];
      setDismissedContentIds(Array.isArray(dismissed) ? dismissed : []);

      // Only show content if it exists and hasn't been dismissed
      if (contentData && !dismissed.includes(contentData.id)) {
        setContent(contentData);
      } else {
        setContent(null);
      }
    } catch (err) {
      console.error('Error in fetchContentAndDismissed:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    fetchContentAndDismissed();
    
    // Subscribe to content changes
    const contentSubscription = supabase
      .channel('content_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'content' },
        () => {
          fetchContentAndDismissed();
        }
      )
      .subscribe();

    return () => {
      contentSubscription.unsubscribe();
    };
  }, [user?.id, fetchContentAndDismissed]);

  async function handleDismiss() {
    if (!user?.id || !content) return;

    try {
      const newDismissedIds = [...dismissedContentIds, content.id];

      // Update user_settings with dismissed content ID
      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: user.id,
          dismissed_content_ids: newDismissedIds,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id'
        });

      if (error) {
        console.error('Error dismissing content:', error);
        return;
      }

      setDismissedContentIds(newDismissedIds);
      setContent(null);
    } catch (err) {
      console.error('Error in handleDismiss:', err);
    }
  }

  if (loading || !content || !user) {
    return null;
  }

  return (
    <div className="content-popup-overlay">
      <div className="content-popup-container">
        {/* Admin Badge */}
        <div className="content-popup-admin-badge">
          <FiShield className="content-popup-shield-icon" />
          <span className="content-popup-admin-text">
            {t(language, 'contentPopup.importantMessageFromAdmin') || 'Important Message from Site Administration'}
          </span>
        </div>

        <button
          className="content-popup-close"
          onClick={handleDismiss}
          aria-label={t(language, 'common.close') || 'Close'}
          title={t(language, 'common.close') || 'Close'}
        >
          <FiX size={20} />
        </button>

        <div className="content-popup-header">
          <div className="content-popup-title-wrapper">
            <FiAlertCircle className="content-popup-alert-icon" />
            <h2 className="content-popup-title">{content.title}</h2>
          </div>
        </div>

        <div className="content-popup-body">
          <p style={{ whiteSpace: 'pre-wrap' }}>{content.body}</p>
        </div>

        <div className="content-popup-footer">
          <button
            className="content-popup-dismiss-btn"
            onClick={handleDismiss}
          >
            {t(language, 'contentPopup.acknowledge') || 'Acknowledge'}
          </button>
        </div>
      </div>
    </div>
  );
}
