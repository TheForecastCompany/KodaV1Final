import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../supabase';

const DateFormatContext = createContext();

export function DateFormatProvider({ children }) {
  const [dateFormat, setDateFormat] = useState('MM/DD/YYYY'); // default format
  const [timeFormat, setTimeFormat] = useState('12h'); // default time format
  const [loading, setLoading] = useState(true);
  const [userPreferences, setUserPreferences] = useState(null);

  // Fetch user preferences from database
  const fetchUserPreferences = useCallback(async (userId) => {
    if (!userId) {
      // No user, use defaults
      setDateFormat('MM/DD/YYYY');
      setTimeFormat('12h');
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
        setDateFormat(data.date_format || 'MM/DD/YYYY');
        setTimeFormat(data.time_format || '12h');
      } else {
        // No settings found, use defaults
        setDateFormat('MM/DD/YYYY');
        setTimeFormat('12h');
      }
    } catch (err) {
      console.error('Error in fetchUserPreferences:', err);
      setDateFormat('MM/DD/YYYY'); // fallback
      setTimeFormat('12h');
    } finally {
      setLoading(false);
    }
  }, []);

  // Update date format in database
  const updateDateFormat = useCallback(async (newDateFormat, userId) => {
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
        date_format: newDateFormat,
        updated_at: new Date().toISOString(),
        ...(existing && {
          // Preserve all other preferences
          theme: existing.theme,
          language: existing.language,
          font_size: existing.font_size,
          auto_play_videos: existing.auto_play_videos,
          show_tutorials: existing.show_tutorials,
          compact_mode: existing.compact_mode,
          sound_effects: existing.sound_effects,
          haptic_feedback: existing.haptic_feedback,
          reduced_motion: existing.reduced_motion,
          high_contrast: existing.high_contrast,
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
      setDateFormat(newDateFormat);
      
      // Force a re-render by dispatching a custom event
      window.dispatchEvent(new CustomEvent('dateFormatChanged', { detail: { dateFormat: newDateFormat } }));
    } catch (err) {
      console.error('Error updating date format:', err);
    }
  }, []);

  // Update time format in database
  const updateTimeFormat = useCallback(async (newTimeFormat, userId) => {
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
        time_format: newTimeFormat,
        updated_at: new Date().toISOString(),
        ...(existing && {
          // Preserve all other preferences
          theme: existing.theme,
          language: existing.language,
          font_size: existing.font_size,
          auto_play_videos: existing.auto_play_videos,
          show_tutorials: existing.show_tutorials,
          compact_mode: existing.compact_mode,
          sound_effects: existing.sound_effects,
          haptic_feedback: existing.haptic_feedback,
          reduced_motion: existing.reduced_motion,
          high_contrast: existing.high_contrast,
          date_format: existing.date_format,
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
      setTimeFormat(newTimeFormat);
      
      // Force a re-render by dispatching a custom event
      window.dispatchEvent(new CustomEvent('timeFormatChanged', { detail: { timeFormat: newTimeFormat } }));
    } catch (err) {
      console.error('Error updating time format:', err);
    }
  }, []);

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
    <DateFormatContext.Provider value={{ 
      dateFormat, 
      timeFormat,
      userPreferences, 
      updateDateFormat, 
      updateTimeFormat,
      loading, 
      fetchUserPreferences 
    }}>
      {children}
    </DateFormatContext.Provider>
  );
}

export function useDateFormat() {
  const context = useContext(DateFormatContext);
  if (!context) {
    throw new Error('useDateFormat must be used within DateFormatProvider');
  }
  return context;
}








