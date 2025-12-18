import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../supabase';

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('en'); // default to English
  const [loading, setLoading] = useState(true);
  const [userPreferences, setUserPreferences] = useState(null);

  // Fetch user preferences from database
  const fetchUserPreferences = useCallback(async (userId) => {
    if (!userId) {
      // No user, use default
      setLanguage('en');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        // PGRST116 = no rows returned, which is fine
        console.error('Error fetching user preferences:', error);
      }

      if (data) {
        setUserPreferences(data);
        setLanguage(data.language || 'en');
      } else {
        // No settings found, create default
        const { data: newSettings } = await supabase
          .from('user_preferences')
          .insert({
            user_id: userId,
            language: 'en'
          })
          .select()
          .single();

        if (newSettings) {
          setUserPreferences(newSettings);
          setLanguage('en');
        }
      }
    } catch (err) {
      console.error('Error in fetchUserPreferences:', err);
      setLanguage('en'); // fallback
    } finally {
      setLoading(false);
    }
  }, []);

  // Update language in database
  const updateLanguage = useCallback(async (newLanguage, userId) => {
    if (!userId) return;

    try {
      // First get existing preferences to preserve them
      const { data: existing } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      const updateData = {
        user_id: userId,
        language: newLanguage,
        updated_at: new Date().toISOString(),
        ...(existing && {
          // Preserve all other preferences
          theme: existing.theme,
          font_size: existing.font_size,
          auto_play_videos: existing.auto_play_videos,
          show_tutorials: existing.show_tutorials,
          compact_mode: existing.compact_mode,
          sound_effects: existing.sound_effects,
          haptic_feedback: existing.haptic_feedback,
          reduced_motion: existing.reduced_motion,
          high_contrast: existing.high_contrast,
          date_format: existing.date_format,
          time_format: existing.time_format,
        })
      };

      const { data, error } = await supabase
        .from('user_preferences')
        .upsert(updateData, {
          onConflict: 'user_id'
        })
        .select()
        .single();

      if (error) throw error;

      setUserPreferences(data);
      setLanguage(newLanguage);
      
      // Update document language attribute
      document.documentElement.setAttribute('lang', newLanguage);
      
      // Force a re-render by dispatching a custom event
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { language: newLanguage } }));
    } catch (err) {
      console.error('Error updating language:', err);
    }
  }, []);

  // Apply language to document root
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('lang', language);
  }, [language]);

  // Listen for preference changes (e.g., when time format is updated in Settings)
  useEffect(() => {
    const handlePreferenceChange = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await fetchUserPreferences(user.id);
      }
    };

    // Listen for custom events when preferences are saved
    window.addEventListener('preferencesUpdated', handlePreferenceChange);
    
    return () => {
      window.removeEventListener('preferencesUpdated', handlePreferenceChange);
    };
  }, [fetchUserPreferences]);

  return (
    <LanguageContext.Provider value={{ language, userPreferences, updateLanguage, loading, fetchUserPreferences }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}

