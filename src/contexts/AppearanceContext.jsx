import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../supabase';

const AppearanceContext = createContext();

export function AppearanceProvider({ children }) {
  const [appearanceSettings, setAppearanceSettings] = useState({
    font_family: 'system',
    font_size: 'medium',
    font_weight: 'normal',
    line_height: 'normal',
    border_radius: 'medium',
    animation_speed: 'normal',
    show_animations: true,
    reduced_motion: false,
    compact_mode: false,
  });
  const [loading, setLoading] = useState(true);

  // Map font family values to CSS font families
  const getFontFamily = useCallback((fontFamily) => {
    const fontMap = {
      system: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif',
      serif: '"Times New Roman", Times, serif',
      'sans-serif': '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      monospace: '"Courier New", Courier, monospace',
    };
    return fontMap[fontFamily] || fontMap.system;
  }, []);

  // Map font size values to CSS font sizes
  const getFontSize = useCallback((fontSize) => {
    const sizeMap = {
      small: '0.875rem',      // 14px
      medium: '1rem',         // 16px
      large: '1.125rem',      // 18px
      'extra-large': '1.25rem', // 20px
    };
    return sizeMap[fontSize] || sizeMap.medium;
  }, []);

  // Map font weight values to CSS font weights
  const getFontWeight = useCallback((fontWeight) => {
    const weightMap = {
      light: '300',
      normal: '400',
      medium: '500',
      bold: '700',
    };
    return weightMap[fontWeight] || weightMap.normal;
  }, []);

  // Calculate relative font weights based on base weight
  const getRelativeFontWeights = useCallback((baseWeight) => {
    const base = parseInt(baseWeight) || 400;
    return {
      light: Math.max(100, base - 100).toString(),
      normal: base.toString(),
      medium: Math.min(900, base + 100).toString(),
      semibold: Math.min(900, base + 200).toString(),
      bold: Math.min(900, base + 300).toString(),
      extrabold: Math.min(900, base + 400).toString(),
    };
  }, []);

  // Map line height values to CSS line heights
  const getLineHeight = useCallback((lineHeight) => {
    const heightMap = {
      tight: '1.25',
      normal: '1.5',
      relaxed: '1.75',
      loose: '2',
    };
    return heightMap[lineHeight] || heightMap.normal;
  }, []);

  // Map border radius values to CSS border radius
  const getBorderRadius = useCallback((borderRadius) => {
    const radiusMap = {
      none: '0',
      small: '4px',
      medium: '8px',
      large: '12px',
    };
    return radiusMap[borderRadius] || radiusMap.medium;
  }, []);

  // Map animation speed values to CSS transition durations
  const getAnimationSpeed = useCallback((animationSpeed) => {
    const speedMap = {
      slow: '0.5s',
      normal: '0.3s',
      fast: '0.15s',
      none: '0s',
    };
    return speedMap[animationSpeed] || speedMap.normal;
  }, []);

  // Fetch appearance settings from database
  const fetchAppearanceSettings = useCallback(async (userId) => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('appearance_settings')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        // PGRST116 = no rows returned, which is fine
        console.error('Error fetching appearance settings:', error);
      }

      if (data) {
        setAppearanceSettings({
          font_family: data.font_family || 'system',
          font_size: data.font_size || 'medium',
          font_weight: data.font_weight || 'normal',
          line_height: data.line_height || 'normal',
          border_radius: data.border_radius || 'medium',
          animation_speed: data.animation_speed || 'normal',
          show_animations: data.show_animations !== false,
          reduced_motion: data.reduced_motion || false,
          compact_mode: data.compact_mode || false,
        });
      }
    } catch (err) {
      console.error('Error in fetchAppearanceSettings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Update appearance setting
  const updateAppearanceSetting = useCallback(async (field, value, userId) => {
    if (!userId) return;

    setAppearanceSettings(prev => ({ ...prev, [field]: value }));

    try {
      const { error } = await supabase
        .from('appearance_settings')
        .upsert({
          user_id: userId,
          [field]: value,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;
    } catch (err) {
      console.error('Error updating appearance setting:', err);
    }
  }, []);

  // Update multiple appearance settings at once
  const updateAppearanceSettings = useCallback(async (settings, userId) => {
    if (!userId) return;

    setAppearanceSettings(prev => ({ ...prev, ...settings }));

    try {
      const { error } = await supabase
        .from('appearance_settings')
        .upsert({
          user_id: userId,
          ...settings,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;
    } catch (err) {
      console.error('Error updating appearance settings:', err);
    }
  }, []);

  // Apply appearance settings to document root via CSS variables
  useEffect(() => {
    const root = document.documentElement;

    // Font family
    root.style.setProperty('--appearance-font-family', getFontFamily(appearanceSettings.font_family));

    // Font size
    root.style.setProperty('--appearance-font-size', getFontSize(appearanceSettings.font_size));

    // Font weight
    const baseWeight = getFontWeight(appearanceSettings.font_weight);
    root.style.setProperty('--appearance-font-weight', baseWeight);
    
    // Set relative font weights based on base weight
    const relativeWeights = getRelativeFontWeights(baseWeight);
    root.style.setProperty('--font-weight-light', relativeWeights.light);
    root.style.setProperty('--font-weight-normal', relativeWeights.normal);
    root.style.setProperty('--font-weight-medium', relativeWeights.medium);
    root.style.setProperty('--font-weight-semibold', relativeWeights.semibold);
    root.style.setProperty('--font-weight-bold', relativeWeights.bold);
    root.style.setProperty('--font-weight-extrabold', relativeWeights.extrabold);

    // Line height
    root.style.setProperty('--appearance-line-height', getLineHeight(appearanceSettings.line_height));

    // Border radius
    root.style.setProperty('--appearance-border-radius', getBorderRadius(appearanceSettings.border_radius));

    // Animation speed
    root.style.setProperty('--appearance-transition-duration', getAnimationSpeed(appearanceSettings.animation_speed));

    // Reduced motion
    if (appearanceSettings.reduced_motion) {
      root.setAttribute('data-reduced-motion', 'true');
      root.classList.add('reduced-motion');
    } else {
      root.removeAttribute('data-reduced-motion');
      root.classList.remove('reduced-motion');
    }

    // Show animations
    if (!appearanceSettings.show_animations || appearanceSettings.animation_speed === 'none') {
      root.setAttribute('data-no-animations', 'true');
      root.classList.add('no-animations');
    } else {
      root.removeAttribute('data-no-animations');
      root.classList.remove('no-animations');
    }

    // Compact mode
    if (appearanceSettings.compact_mode) {
      root.setAttribute('data-compact-mode', 'true');
      root.classList.add('compact-mode');
    } else {
      root.removeAttribute('data-compact-mode');
      root.classList.remove('compact-mode');
    }

    // Apply font family and size to body
    document.body.style.fontFamily = getFontFamily(appearanceSettings.font_family);
    document.body.style.fontSize = getFontSize(appearanceSettings.font_size);
    document.body.style.fontWeight = getFontWeight(appearanceSettings.font_weight);
    document.body.style.lineHeight = getLineHeight(appearanceSettings.line_height);
  }, [appearanceSettings, getFontFamily, getFontSize, getFontWeight, getRelativeFontWeights, getLineHeight, getBorderRadius, getAnimationSpeed]);

  return (
    <AppearanceContext.Provider value={{
      appearanceSettings,
      updateAppearanceSetting,
      updateAppearanceSettings,
      fetchAppearanceSettings,
      loading,
      getFontFamily,
      getFontSize,
      getFontWeight,
      getLineHeight,
      getBorderRadius,
      getAnimationSpeed,
    }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) {
    throw new Error('useAppearance must be used within AppearanceProvider');
  }
  return context;
}








