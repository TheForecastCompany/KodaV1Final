import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../supabase';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('dark'); // default to dark
  const [highContrast, setHighContrast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userPreferences, setUserPreferences] = useState(null);
  const [appearanceSettings, setAppearanceSettings] = useState(null);

  // Determine effective theme (handles 'auto' and guards against unsupported values)
  const getEffectiveTheme = useCallback((themePreference) => {
    if (themePreference === 'auto') {
      // Check system preference
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    }
    // Only allow 'light' or 'dark'; fall back to dark for anything else
    if (themePreference === 'light' || themePreference === 'dark') {
      return themePreference;
    }
    return 'dark';
  }, []);

  // Fetch user preferences from database
  const fetchAppearanceSettings = useCallback(async (userId) => {
    if (!userId) {
      // No user, use default
      setTheme('dark');
      setHighContrast(false);
      setLoading(false);
      return;
    }

    try {
      // Fetch from user_preferences table
      const { data: preferencesData, error: preferencesError } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (preferencesError && preferencesError.code !== 'PGRST116') {
        // PGRST116 = no rows returned, which is fine
        console.error('Error fetching user preferences:', preferencesError);
      }

      // Fetch from appearance_settings table
      const { data: appearanceData, error: appearanceError } = await supabase
        .from('appearance_settings')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (appearanceError && appearanceError.code !== 'PGRST116') {
        console.error('Error fetching appearance settings:', appearanceError);
      }

      // Set high contrast from either table (appearance_settings takes priority)
      const highContrastValue = appearanceData?.high_contrast ?? preferencesData?.high_contrast ?? false;
      setHighContrast(highContrastValue);

      if (preferencesData) {
        setUserPreferences(preferencesData);
        const effectiveTheme = getEffectiveTheme(preferencesData.theme);
        setTheme(effectiveTheme);
      } else {
        // No settings found, create default
        const { data: newSettings } = await supabase
          .from('user_preferences')
          .insert({
            user_id: userId,
            theme: 'dark',
            high_contrast: false
          })
          .select()
          .single();

        if (newSettings) {
          setUserPreferences(newSettings);
          setTheme('dark');
        }
      }

      if (appearanceData) {
        setAppearanceSettings(appearanceData);
      }
    } catch (err) {
      console.error('Error in fetchAppearanceSettings:', err);
      setTheme('dark'); // fallback
      setHighContrast(false);
    } finally {
      setLoading(false);
    }
  }, [getEffectiveTheme]);

  // Update theme in database
  const updateTheme = useCallback(async (newTheme, userId) => {
    if (!userId) return;

    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: userId,
          theme: newTheme,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id'
        })
        .select()
        .single();

      if (error) throw error;

      setUserPreferences(data);
      const effectiveTheme = getEffectiveTheme(newTheme);
      setTheme(effectiveTheme);
    } catch (err) {
      console.error('Error updating theme:', err);
    }
  }, [getEffectiveTheme]);

  // Update high contrast mode in database
  const updateHighContrast = useCallback(async (enabled, userId) => {
    if (!userId) return;

    try {
      // Update both tables for consistency
      const updates = [
        supabase
          .from('appearance_settings')
          .upsert({
            user_id: userId,
            high_contrast: enabled,
            updated_at: new Date().toISOString()
          }, {
            onConflict: 'user_id'
          }),
        supabase
          .from('user_preferences')
          .upsert({
            user_id: userId,
            high_contrast: enabled,
            updated_at: new Date().toISOString()
          }, {
            onConflict: 'user_id'
          })
      ];

      await Promise.all(updates);
      setHighContrast(enabled);

      // Update local state
      if (appearanceSettings) {
        setAppearanceSettings(prev => ({ ...prev, high_contrast: enabled }));
      }
      if (userPreferences) {
        setUserPreferences(prev => ({ ...prev, high_contrast: enabled }));
      }
    } catch (err) {
      console.error('Error updating high contrast:', err);
    }
  }, [appearanceSettings, userPreferences]);

  // Listen for system theme changes when in 'auto' mode
  useEffect(() => {
    if (userPreferences?.theme === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => {
        const effectiveTheme = getEffectiveTheme('auto');
        setTheme(effectiveTheme);
      };

      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [userPreferences, getEffectiveTheme]);

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.remove('dark-mode', 'light-mode');
    root.classList.add(theme === 'dark' ? 'dark-mode' : 'light-mode');
    
    // Also apply to html element for better specificity
    const html = document.documentElement;
    html.setAttribute('data-theme', theme);
  }, [theme]);

  // Apply high contrast mode to document root
  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.setAttribute('data-high-contrast', 'true');
      root.classList.add('high-contrast');
    } else {
      root.removeAttribute('data-high-contrast');
      root.classList.remove('high-contrast');
    }
  }, [highContrast]);

  return (
    <ThemeContext.Provider value={{ 
      theme, 
      highContrast,
      userPreferences, 
      appearanceSettings,
      updateTheme, 
      updateHighContrast,
      loading, 
      fetchAppearanceSettings 
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}

