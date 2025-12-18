import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "../contexts/SessionContext";
import { useTheme } from "../contexts/ThemeContext";
import { useAppearance } from "../contexts/AppearanceContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useDateFormat } from "../contexts/DateFormatContext";
import { t } from "../utils/translations";
import supabase from "../supabase";
import StripeConnectOnboarding from "./payment/StripeConnectOnboarding";
import "./Settings.css";

export default function Settings() {
  const { user, userRole } = useSession();
  const { updateTheme, updateHighContrast } = useTheme();
  const { appearanceSettings: contextAppearance, updateAppearanceSetting, updateAppearanceSettings } = useAppearance();
  const { updateLanguage, language: contextLanguage } = useLanguage();
  const { updateDateFormat, updateTimeFormat, dateFormat: contextDateFormat, timeFormat: contextTimeFormat } = useDateFormat();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState("appearance");

  // Profile state
  const [profile, setProfile] = useState({
    name: "",
    bio: "",
    email: "",
    phone: "",
    profile_picture_url: "",
    cover_photo_url: "",
  });

  // Role-specific state
  const [venueSettings, setVenueSettings] = useState({
    venue_name: "",
    venue_location: "",
    venue_capacity: "",
    venue_contact: "",
    venue_description: "",
    amenities: [],
    hours: {
      monday: { open: "", close: "", closed: false },
      tuesday: { open: "", close: "", closed: false },
      wednesday: { open: "", close: "", closed: false },
      thursday: { open: "", close: "", closed: false },
      friday: { open: "", close: "", closed: false },
      saturday: { open: "", close: "", closed: false },
      sunday: { open: "", close: "", closed: false },
    },
  });

  const [musicianSettings, setMusicianSettings] = useState({
    genres: [],
    instruments: [],
    hourly_rate: 0,
    availability: {},
    spotify_url: "",
    soundcloud_url: "",
    youtube_url: "",
    social_links: {
      twitter: "",
      instagram: "",
      facebook: "",
      website: "",
    },
  });

  const [fanSettings, setFanSettings] = useState({
    favorite_genres: [],
    saved_searches: [],
  });

  // Notification settings
  const [notifications, setNotifications] = useState({
    gig_applications: true,
    gig_updates: true,
    new_messages: true,
    new_followers: true,
    review_notifications: true,
    payment_notifications: true,
    system_updates: true,
    weekly_digest: false,
    marketplace_notifications: true,
    financial_notifications: true,
    security_notifications: true,
    marketing_notifications: false,
    digest_frequency: "weekly",
    quiet_hours_start: "22:00:00",
    quiet_hours_end: "08:00:00",
    quiet_hours_enabled: false,
    saved_search_email: true,
    saved_search_in_app: true,
  });


  // Account settings (user_settings table)
  const [account, setAccount] = useState({
    timezone: "UTC",
    language: "en",
    currency: "USD",
    email_notifications: true,
    push_notifications: true,
    marketing_emails: false,
    profile_visibility: "public",
    show_contact_info: true,
    allow_messages: true,
    two_factor_enabled: false,
    login_notifications: true,
    security_alerts: true,
    data_export_enabled: true,
    account_deletion_requested: false,
    privacy_level: "standard",
    data_retention_days: 365,
    backup_frequency: "weekly",
    session_timeout_minutes: 30,
    max_login_attempts: 5,
    password_expiry_days: 90,
  });

  // Account Settings (account_settings table)
  const [accountSettings, setAccountSettings] = useState({
    account_type: "personal",
    business_name: "",
    tax_id: "",
    business_address: {},
    billing_address: {},
    payment_methods: [],
    subscription_tier: "free",
    subscription_status: "active",
    subscription_expires_at: null,
  });

  // Appearance Settings
  const [appearance, setAppearance] = useState({
    theme: "dark",
    font_family: "system",
    font_size: "medium",
    font_weight: "normal",
    line_height: "normal",
    sidebar_width: "medium",
    language: "en",
    date_format: "MM/DD/YYYY",
    time_format: "12h",
  });


  // Financial Settings
  const [financial, setFinancial] = useState({
    default_currency: "USD",
    currency_display_format: "symbol",
    tax_rate: 0,
    tax_inclusive: false,
    invoice_template: "default",
    payment_terms_days: 30,
    late_fee_percentage: 0,
    auto_invoice: false,
    invoice_reminders: [],
    expense_categories: [],
    income_categories: [],
    financial_year_start_month: 1,
    reporting_currency: "USD",
  });


  // User Preferences
  const [preferences] = useState({
    auto_play_videos: false,
    show_tutorials: true,
    compact_mode: false,
    sound_effects: true,
    haptic_feedback: true,
    reduced_motion: false,
    high_contrast: false,
    language: "en",
    date_format: "MM/DD/YYYY",
    time_format: "12h",
  });

  const fetchUserData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      if (profileData) {
        setProfile({
          name: profileData.name || "",
          bio: profileData.bio || "",
          email: profileData.email || user.email || "",
          phone: profileData.phone || profileData.phone_number || "",
          profile_picture_url: profileData.profile_picture_url || "",
          cover_photo_url: profileData.cover_photo_url || "",
        });

        // Role-specific data
        if (userRole === "venue") {
          setVenueSettings({
            venue_name: profileData.venue_name || "",
            venue_location: profileData.venue_location || "",
            venue_capacity: profileData.venue_capacity || "",
            venue_contact: profileData.venue_contact || "",
            venue_description: profileData.venue_description || "",
            amenities: profileData.amenities || [],
            hours: profileData.hours || venueSettings.hours,
          });
        } else if (userRole === "musician") {
          setMusicianSettings({
            genres: profileData.genres || [],
            instruments: profileData.instruments || [],
            hourly_rate: profileData.hourly_rate || 0,
            availability: profileData.availability || {},
            spotify_url: profileData.spotify_url || "",
            soundcloud_url: profileData.soundcloud_url || "",
            youtube_url: profileData.youtube_url || "",
            social_links: profileData.social_links || {
              twitter: "",
              instagram: "",
              facebook: "",
              website: "",
            },
          });
        } else if (userRole === "fan") {
          setFanSettings({
            favorite_genres: profileData.favorite_genres || [],
            saved_searches: [],
          });
        }

        // Fetch notification settings
        const { data: notifData } = await supabase
          .from("notification_settings")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (notifData) {
          setNotifications(notifData);
        }


        // Fetch user settings
        const { data: accountData } = await supabase
          .from("user_settings")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (accountData) {
          setAccount(accountData);
        }

        // Fetch account settings
        const { data: accountSettingsData } = await supabase
          .from("account_settings")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (accountSettingsData) {
          setAccountSettings(accountSettingsData);
        }

        // Fetch appearance settings
        const { data: appearanceData } = await supabase
          .from("appearance_settings")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (appearanceData) {
          setAppearance({
            ...appearanceData,
            language: appearanceData.language || contextLanguage || 'en',
            date_format: appearanceData.date_format || contextDateFormat || 'MM/DD/YYYY',
            time_format: appearanceData.time_format || contextTimeFormat || '12h',
          });
          // Sync with AppearanceContext (excluding theme, language, date_format, time_format)
          const { theme, custom_theme_colors, language, date_format, time_format, ...appearanceOnly } = appearanceData;
          updateAppearanceSettings(appearanceOnly, user.id);
          
          // Sync language, date format, and time format with contexts if they're different
          if (appearanceData.language && appearanceData.language !== contextLanguage) {
            updateLanguage(appearanceData.language, user.id);
          }
          if (appearanceData.date_format && appearanceData.date_format !== contextDateFormat) {
            updateDateFormat(appearanceData.date_format, user.id);
          }
          if (appearanceData.time_format && appearanceData.time_format !== contextTimeFormat) {
            updateTimeFormat(appearanceData.time_format, user.id);
          }
        } else if (contextAppearance) {
          // If no data in DB but context has settings, use context
          setAppearance(prev => ({
            ...prev,
            font_family: contextAppearance.font_family || prev.font_family,
            font_size: contextAppearance.font_size || prev.font_size,
            font_weight: contextAppearance.font_weight || prev.font_weight,
            line_height: contextAppearance.line_height || prev.line_height,
            language: contextLanguage || prev.language || 'en',
            date_format: contextDateFormat || prev.date_format || 'MM/DD/YYYY',
            time_format: contextTimeFormat || prev.time_format || '12h',
          }));
        } else {
          // Set defaults
          setAppearance(prev => ({
            ...prev,
            language: contextLanguage || 'en',
            date_format: contextDateFormat || 'MM/DD/YYYY',
            time_format: contextTimeFormat || '12h',
          }));
        }

        // Fetch financial settings
        const { data: financialData } = await supabase
          .from("financial_settings")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (financialData) {
          setFinancial(financialData);
        }

      }
    } catch (err) {
      console.error("Error fetching user data:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToLoadSettings') });
    } finally {
      setLoading(false);
    }
  }, [user, userRole, contextLanguage, updateLanguage, venueSettings.hours, contextAppearance, contextDateFormat, contextTimeFormat, updateAppearanceSettings, updateDateFormat, updateTimeFormat]);

  useEffect(() => {
    if (user) {
      fetchUserData();
    }
  }, [user, userRole, fetchUserData]);

  // eslint-disable-next-line no-unused-vars
  async function handleSaveProfile() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const updateData = {
        name: profile.name,
        bio: profile.bio,
        email: profile.email,
        phone: profile.phone || profile.phone_number,
        phone_number: profile.phone || profile.phone_number,
        profile_picture_url: profile.profile_picture_url,
        cover_photo_url: profile.cover_photo_url,
        updated_at: new Date().toISOString(),
      };

      // Add role-specific data
      if (userRole === "venue") {
        Object.assign(updateData, {
          venue_name: venueSettings.venue_name,
          venue_location: venueSettings.venue_location,
          venue_capacity: venueSettings.venue_capacity,
          venue_contact: venueSettings.venue_contact,
          venue_description: venueSettings.venue_description,
          amenities: venueSettings.amenities,
          hours: venueSettings.hours,
        });
      } else if (userRole === "musician") {
        Object.assign(updateData, {
          genres: musicianSettings.genres,
          instruments: musicianSettings.instruments,
          hourly_rate: musicianSettings.hourly_rate,
          availability: musicianSettings.availability,
          spotify_url: musicianSettings.spotify_url,
          soundcloud_url: musicianSettings.soundcloud_url,
          youtube_url: musicianSettings.youtube_url,
          social_links: musicianSettings.social_links,
        });
      } else if (userRole === "fan") {
        Object.assign(updateData, {
          favorite_genres: fanSettings.favorite_genres,
        });
      }

      const { error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id);

      if (error) throw error;

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.profileUpdatedSuccessfully') });
    } catch (err) {
      console.error("Error saving profile:", err);
      setMessage({ type: "error", text: err.message || t(contextLanguage || 'en', 'settings.failedToSaveProfile') });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveNotifications() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("notification_settings")
        .upsert({
          user_id: user.id,
          ...notifications,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.notificationSettingsSaved') });
    } catch (err) {
      console.error("Error saving notifications:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToSaveNotificationSettings') });
    } finally {
      setSaving(false);
    }
  }


  async function handleSaveAccount() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("user_settings")
        .upsert({
          user_id: user.id,
          ...account,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.accountSettingsSaved') });
    } catch (err) {
      console.error("Error saving account:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToSaveAccountSettings') });
    } finally {
      setSaving(false);
    }
  }

  // eslint-disable-next-line no-unused-vars
  async function handleSaveAccountSettings() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("account_settings")
        .upsert({
          user_id: user.id,
          ...accountSettings,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.accountSettingsSaved') });
    } catch (err) {
      console.error("Error saving account settings:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToSaveAccountSettings') });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAppearance() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("appearance_settings")
        .upsert({
          user_id: user.id,
          ...appearance,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Update theme in ThemeContext if theme changed
      if (appearance.theme) {
        await updateTheme(appearance.theme, user.id);
      }

      // Update appearance settings in AppearanceContext (excluding theme, language, date_format, time_format)
      const { theme, custom_theme_colors, language, date_format, time_format, ...appearanceOnly } = appearance;
      await updateAppearanceSettings(appearanceOnly, user.id);
      
      // Update language, date format, and time format if they changed
      if (appearance.language && appearance.language !== contextLanguage) {
        await updateLanguage(appearance.language, user.id);
      }
      if (appearance.date_format && appearance.date_format !== contextDateFormat) {
        await updateDateFormat(appearance.date_format, user.id);
      }
      if (appearance.time_format && appearance.time_format !== contextTimeFormat) {
        await updateTimeFormat(appearance.time_format, user.id);
      }

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.appearanceSettingsSaved') });
    } catch (err) {
      console.error("Error saving appearance:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToSaveAppearanceSettings') });
    } finally {
      setSaving(false);
    }
  }


  async function handleSaveFinancial() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("financial_settings")
        .upsert({
          user_id: user.id,
          ...financial,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.financialSettingsSaved') });
    } catch (err) {
      console.error("Error saving financial:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.failedToSaveFinancialSettings') });
    } finally {
      setSaving(false);
    }
  }


  // eslint-disable-next-line no-unused-vars
  async function handleSavePreferences() {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          ...preferences,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Update theme in ThemeContext if theme changed
      if (preferences.theme) {
        await updateTheme(preferences.theme, user.id);
      }

      // Update high contrast in ThemeContext if changed
      if (preferences.high_contrast !== undefined) {
        await updateHighContrast(preferences.high_contrast, user.id);
      }

      // Update language in LanguageContext if language changed
      if (preferences.language) {
        await updateLanguage(preferences.language, user.id);
      }

      // Dispatch event to refresh preferences in LanguageContext
      window.dispatchEvent(new CustomEvent('preferencesUpdated'));

      setMessage({ type: "success", text: t(contextLanguage || 'en', 'settings.saved') });
    } catch (err) {
      console.error("Error saving preferences:", err);
      setMessage({ type: "error", text: t(contextLanguage || 'en', 'settings.saveFailed') });
    } finally {
      setSaving(false);
    }
  }

  // eslint-disable-next-line no-unused-vars
  function handleProfileChange(field, value) {
    setProfile((prev) => ({ ...prev, [field]: value }));
  }

  function handleNotificationChange(field, value) {
    setNotifications((prev) => ({ ...prev, [field]: value }));
  }


  function handleAccountChange(field, value) {
    setAccount((prev) => ({ ...prev, [field]: value }));
  }

  // eslint-disable-next-line no-unused-vars
  function handleVenueChange(field, value) {
    setVenueSettings((prev) => ({ ...prev, [field]: value }));
  }

  function handleMusicianChange(field, value) {
    setMusicianSettings((prev) => ({ ...prev, [field]: value }));
  }

  function handleFanChange(field, value) {
    setFanSettings((prev) => ({ ...prev, [field]: value }));
  }

  // eslint-disable-next-line no-unused-vars
  function handleAccountSettingsChange(field, value) {
    setAccountSettings((prev) => ({ ...prev, [field]: value }));
  }

  function handleAppearanceChange(field, value) {
    setAppearance((prev) => ({ ...prev, [field]: value }));
    
    // If theme is changed, update immediately
    if (field === 'theme' && user) {
      updateTheme(value, user.id);
    }
    
    // If language, date format, or time format is changed, update immediately
    if (field === 'language' && user) {
      updateLanguage(value, user.id).then(() => {
        // Force component to re-render by updating a state
        // The contextLanguage will change, triggering a re-render
      });
    }
    
    if (field === 'date_format' && user) {
      updateDateFormat(value, user.id);
    }
    
    if (field === 'time_format' && user) {
      updateTimeFormat(value, user.id);
    }
    
    // Apply appearance settings immediately (except theme, language, date_format, time_format which are handled above)
    if (user && field !== 'theme' && field !== 'language' && field !== 'date_format' && field !== 'time_format') {
      updateAppearanceSetting(field, value, user.id);
    }
  }

  function handleFinancialChange(field, value) {
    setFinancial((prev) => ({ ...prev, [field]: value }));
  }
  
  // Sync appearance.language with contextLanguage when it changes
  useEffect(() => {
    if (contextLanguage && appearance.language !== contextLanguage) {
      setAppearance(prev => ({ ...prev, language: contextLanguage }));
    }
  }, [contextLanguage, appearance.language]);
  
  // Sync appearance.date_format with contextDateFormat when it changes
  useEffect(() => {
    if (contextDateFormat && appearance.date_format !== contextDateFormat) {
      setAppearance(prev => ({ ...prev, date_format: contextDateFormat }));
    }
  }, [contextDateFormat, appearance.date_format]);
  
  // Sync appearance.time_format with contextTimeFormat when it changes
  useEffect(() => {
    if (contextTimeFormat && appearance.time_format !== contextTimeFormat) {
      setAppearance(prev => ({ ...prev, time_format: contextTimeFormat }));
    }
  }, [contextTimeFormat, appearance.time_format]);
  
  // Sync appearance settings with context when context changes
  useEffect(() => {
    if (contextAppearance && user) {
      setAppearance(prev => ({
        ...prev,
        font_family: contextAppearance.font_family || prev.font_family,
        font_size: contextAppearance.font_size || prev.font_size,
        font_weight: contextAppearance.font_weight || prev.font_weight,
        line_height: contextAppearance.line_height || prev.line_height,
        reduced_motion: contextAppearance.reduced_motion !== undefined ? contextAppearance.reduced_motion : prev.reduced_motion,
        compact_mode: contextAppearance.compact_mode !== undefined ? contextAppearance.compact_mode : prev.compact_mode,
      }));
    }
  }, [contextAppearance, user]);

  // eslint-disable-next-line no-unused-vars
  function addGenre(genre) {
    if (userRole === "musician") {
      const genres = [...musicianSettings.genres];
      if (!genres.includes(genre) && genre.trim()) {
        genres.push(genre.trim());
        handleMusicianChange("genres", genres);
      }
    } else if (userRole === "fan") {
      const genres = [...fanSettings.favorite_genres];
      if (!genres.includes(genre) && genre.trim()) {
        genres.push(genre.trim());
        handleFanChange("favorite_genres", genres);
      }
    }
  }

  // eslint-disable-next-line no-unused-vars
  function removeGenre(index) {
    if (userRole === "musician") {
      const genres = [...musicianSettings.genres];
      genres.splice(index, 1);
      handleMusicianChange("genres", genres);
    } else if (userRole === "fan") {
      const genres = [...fanSettings.favorite_genres];
      genres.splice(index, 1);
      handleFanChange("favorite_genres", genres);
    }
  }

  // eslint-disable-next-line no-unused-vars
  function addInstrument(instrument) {
    const instruments = [...musicianSettings.instruments];
    if (!instruments.includes(instrument) && instrument.trim()) {
      instruments.push(instrument.trim());
      handleMusicianChange("instruments", instruments);
    }
  }

  // eslint-disable-next-line no-unused-vars
  function removeInstrument(index) {
    const instruments = [...musicianSettings.instruments];
    instruments.splice(index, 1);
    handleMusicianChange("instruments", instruments);
  }

  if (loading) {
  return (
      <div className="settings-container">
        <div className="settings-loading">{t(contextLanguage || 'en', 'common.loading')}</div>
      </div>
    );
  }

  return (
    <div className="settings-container">
      <h1 className="settings-title">{t(contextLanguage || 'en', 'settings.title')}</h1>

      {message && (
        <div className={`settings-message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="settings-tabs">
        <button
          className={`settings-tab ${activeTab === "notifications" ? "active" : ""}`}
          onClick={() => setActiveTab("notifications")}
        >
          {t(contextLanguage || 'en', 'settings.notifications')}
        </button>
        <button
          className={`settings-tab ${activeTab === "appearance" ? "active" : ""}`}
          onClick={() => setActiveTab("appearance")}
        >
          {t(contextLanguage || 'en', 'settings.appearance')}
        </button>
        <button
          className={`settings-tab ${activeTab === "account" ? "active" : ""}`}
          onClick={() => setActiveTab("account")}
        >
          {t(contextLanguage || 'en', 'settings.account')}
        </button>
        <button
          className={`settings-tab ${activeTab === "payments" ? "active" : ""}`}
          onClick={() => setActiveTab("payments")}
        >
          {t(contextLanguage || 'en', 'settings.payments', { defaultValue: 'Payments' })}
        </button>
      </div>

      <div className="settings-content">

        {activeTab === "notifications" && (
          <div className="settings-section">
            <h2>{t(contextLanguage || 'en', 'settings.notificationPreferences')}</h2>
            <div className="settings-form">
              <div className="settings-checkbox-grid">
                <label className="settings-checkbox">
          <input
            type="checkbox"
                    checked={notifications.gig_applications}
                    onChange={(e) => handleNotificationChange("gig_applications", e.target.checked)}
          />
                  <span>{t(contextLanguage || 'en', 'settings.gigApplications')}</span>
        </label>

                <label className="settings-checkbox">
          <input
            type="checkbox"
                    checked={notifications.gig_updates}
                    onChange={(e) => handleNotificationChange("gig_updates", e.target.checked)}
          />
                  <span>{t(contextLanguage || 'en', 'settings.gigUpdates')}</span>
        </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.new_messages}
                    onChange={(e) => handleNotificationChange("new_messages", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.newMessages')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.new_followers}
                    onChange={(e) => handleNotificationChange("new_followers", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.newFollowers')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.review_notifications}
                    onChange={(e) => handleNotificationChange("review_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.reviewNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.payment_notifications}
                    onChange={(e) => handleNotificationChange("payment_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.paymentNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.marketplace_notifications}
                    onChange={(e) => handleNotificationChange("marketplace_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.marketplaceNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.financial_notifications}
                    onChange={(e) => handleNotificationChange("financial_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.financialNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.security_notifications}
                    onChange={(e) => handleNotificationChange("security_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.securityNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={notifications.marketing_notifications}
                    onChange={(e) => handleNotificationChange("marketing_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.marketingNotifications')}</span>
                </label>
              </div>

              <button
                className="settings-save-btn"
                onClick={handleSaveNotifications}
                disabled={saving}
              >
                {saving ? t(contextLanguage || 'en', 'common.saving') : t(contextLanguage || 'en', 'settings.saveNotificationSettings')}
              </button>
            </div>
          </div>
        )}


        {activeTab === "account" && (
          <div className="settings-section">
            <h2>{t(contextLanguage || 'en', 'settings.accountSettings')}</h2>
            <div className="settings-form">
              <label>
                {t(contextLanguage || 'en', 'settings.timezone')}
                <select
                  value={account.timezone || "UTC"}
                  onChange={(e) => handleAccountChange("timezone", e.target.value)}
                >
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">{t(contextLanguage || 'en', 'settings.easternTime')}</option>
                  <option value="America/Chicago">{t(contextLanguage || 'en', 'settings.centralTime')}</option>
                  <option value="America/Denver">{t(contextLanguage || 'en', 'settings.mountainTime')}</option>
                  <option value="America/Los_Angeles">{t(contextLanguage || 'en', 'settings.pacificTime')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.currency')}
                <select
                  value={account.currency || "USD"}
                  onChange={(e) => handleAccountChange("currency", e.target.value)}
                >
                  <option value="USD">{t(contextLanguage || 'en', 'marketplace.currencyUSD')}</option>
                  <option value="EUR">{t(contextLanguage || 'en', 'marketplace.currencyEUR')}</option>
                  <option value="GBP">{t(contextLanguage || 'en', 'marketplace.currencyGBP')}</option>
                  <option value="CAD">{t(contextLanguage || 'en', 'settings.currencyCAD')}</option>
                </select>
              </label>

              <div className="settings-checkbox-grid">
                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.email_notifications !== false}
                    onChange={(e) => handleAccountChange("email_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.emailNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.push_notifications !== false}
                    onChange={(e) => handleAccountChange("push_notifications", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.pushNotifications')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.marketing_emails || false}
                    onChange={(e) => handleAccountChange("marketing_emails", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.marketingEmails')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.show_contact_info !== false}
                    onChange={(e) => handleAccountChange("show_contact_info", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.showContactInfo')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.allow_messages !== false}
                    onChange={(e) => handleAccountChange("allow_messages", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.allowMessages')}</span>
                </label>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={account.data_export_enabled !== false}
                    onChange={(e) => handleAccountChange("data_export_enabled", e.target.checked)}
                  />
                  <span>{t(contextLanguage || 'en', 'settings.dataExportEnabled')}</span>
                </label>
              </div>

              <label>
                {t(contextLanguage || 'en', 'settings.profileVisibility')}
                <select
                  value={account.profile_visibility || "public"}
                  onChange={(e) => handleAccountChange("profile_visibility", e.target.value)}
                >
                  <option value="public">{t(contextLanguage || 'en', 'settings.public')}</option>
                  <option value="friends">{t(contextLanguage || 'en', 'settings.friendsOnly')}</option>
                  <option value="private">{t(contextLanguage || 'en', 'settings.private')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.privacyLevel')}
                <select
                  value={account.privacy_level || "standard"}
                  onChange={(e) => handleAccountChange("privacy_level", e.target.value)}
                >
                  <option value="minimal">{t(contextLanguage || 'en', 'settings.minimal')}</option>
                  <option value="standard">{t(contextLanguage || 'en', 'settings.standard')}</option>
                  <option value="enhanced">{t(contextLanguage || 'en', 'settings.enhanced')}</option>
                  <option value="maximum">{t(contextLanguage || 'en', 'settings.maximum')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.dataRetentionDays')}
                <input
                  type="number"
                  value={account.data_retention_days || 365}
                  onChange={(e) => handleAccountChange("data_retention_days", parseInt(e.target.value) || 365)}
                  min="1"
                />
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.backupFrequency')}
                <select
                  value={account.backup_frequency || "weekly"}
                  onChange={(e) => handleAccountChange("backup_frequency", e.target.value)}
                >
                  <option value="daily">{t(contextLanguage || 'en', 'settings.daily')}</option>
                  <option value="weekly">{t(contextLanguage || 'en', 'settings.weekly')}</option>
                  <option value="monthly">{t(contextLanguage || 'en', 'settings.monthly')}</option>
                  <option value="never">{t(contextLanguage || 'en', 'settings.never')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.sessionTimeoutMinutes')}
                <input
                  type="number"
                  value={account.session_timeout_minutes || 30}
                  onChange={(e) => handleAccountChange("session_timeout_minutes", parseInt(e.target.value) || 30)}
                  min="1"
                />
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.maxLoginAttempts')}
                <input
                  type="number"
                  value={account.max_login_attempts || 5}
                  onChange={(e) => handleAccountChange("max_login_attempts", parseInt(e.target.value) || 5)}
                  min="1"
                />
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.passwordExpiryDays')}
                <input
                  type="number"
                  value={account.password_expiry_days || 90}
                  onChange={(e) => handleAccountChange("password_expiry_days", parseInt(e.target.value) || 90)}
                  min="1"
                />
              </label>


              <button
                className="settings-save-btn"
                onClick={handleSaveAccount}
                disabled={saving}
              >
                {saving ? t(contextLanguage || 'en', 'common.saving') : t(contextLanguage || 'en', 'settings.saveAccountSettings')}
              </button>
            </div>
          </div>
        )}

        {activeTab === "appearance" && (
          <div className="settings-section">
            <h2>{t(contextLanguage || 'en', 'settings.appearanceSettings')}</h2>
            <div className="settings-form">
              <label>
                {t(contextLanguage || 'en', 'settings.theme')}
                <select
                  value={appearance.theme}
                  onChange={(e) => handleAppearanceChange("theme", e.target.value)}
                >
                  <option value="light">{t(contextLanguage || 'en', 'settings.themeLight')}</option>
                  <option value="dark">{t(contextLanguage || 'en', 'settings.themeDark')}</option>
                  <option value="auto">{t(contextLanguage || 'en', 'settings.themeAuto')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.language')}
                <select
                  value={appearance.language || contextLanguage || "en"}
                  onChange={(e) => handleAppearanceChange("language", e.target.value)}
                >
                  <option value="en">{t(contextLanguage || 'en', 'settings.english')}</option>
                  <option value="es">{t(contextLanguage || 'en', 'settings.spanish')}</option>
                  <option value="fr">{t(contextLanguage || 'en', 'settings.french')}</option>
                  <option value="de">{t(contextLanguage || 'en', 'settings.german')}</option>
                  <option value="it">{t(contextLanguage || 'en', 'settings.italian')}</option>
                  <option value="pt">{t(contextLanguage || 'en', 'settings.portuguese')}</option>
                  <option value="ru">{t(contextLanguage || 'en', 'settings.russian')}</option>
                  <option value="zh">{t(contextLanguage || 'en', 'settings.chinese')}</option>
                  <option value="ja">{t(contextLanguage || 'en', 'settings.japanese')}</option>
                  <option value="ko">{t(contextLanguage || 'en', 'settings.korean')}</option>
                  <option value="ar">{t(contextLanguage || 'en', 'settings.arabic')}</option>
                  <option value="hi">{t(contextLanguage || 'en', 'settings.hindi')}</option>
                  <option value="tr">{t(contextLanguage || 'en', 'settings.turkish')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.fontFamily')}
                <select
                  value={appearance.font_family}
                  onChange={(e) => handleAppearanceChange("font_family", e.target.value)}
                >
                  <option value="system">{t(contextLanguage || 'en', 'settings.system')}</option>
                  <option value="serif">{t(contextLanguage || 'en', 'settings.serif')}</option>
                  <option value="sans-serif">{t(contextLanguage || 'en', 'settings.sansSerif')}</option>
                  <option value="monospace">{t(contextLanguage || 'en', 'settings.monospace')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.fontSize')}
                <select
                  value={appearance.font_size}
                  onChange={(e) => handleAppearanceChange("font_size", e.target.value)}
                >
                  <option value="small">{t(contextLanguage || 'en', 'settings.fontSizeSmall')}</option>
                  <option value="medium">{t(contextLanguage || 'en', 'settings.fontSizeMedium')}</option>
                  <option value="large">{t(contextLanguage || 'en', 'settings.fontSizeLarge')}</option>
                  <option value="extra-large">{t(contextLanguage || 'en', 'settings.fontSizeExtraLarge')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.fontWeight')}
                <select
                  value={appearance.font_weight}
                  onChange={(e) => handleAppearanceChange("font_weight", e.target.value)}
                >
                  <option value="light">{t(contextLanguage || 'en', 'settings.light')}</option>
                  <option value="normal">{t(contextLanguage || 'en', 'settings.normal')}</option>
                  <option value="medium">{t(contextLanguage || 'en', 'settings.medium')}</option>
                  <option value="bold">{t(contextLanguage || 'en', 'settings.bold')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.dateFormat')}
                <select
                  value={appearance.date_format || contextDateFormat}
                  onChange={(e) => handleAppearanceChange("date_format", e.target.value)}
                >
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.timeFormat')}
                <select
                  value={appearance.time_format || contextTimeFormat}
                  onChange={(e) => handleAppearanceChange("time_format", e.target.value)}
                >
                  <option value="12h">{t(contextLanguage || 'en', 'settings.timeFormat12h')}</option>
                  <option value="24h">{t(contextLanguage || 'en', 'settings.timeFormat24h')}</option>
                </select>
              </label>

              <label>
                {t(contextLanguage || 'en', 'settings.defaultCurrency')}
                <select
                  value={financial.default_currency || "USD"}
                  onChange={(e) => handleFinancialChange("default_currency", e.target.value)}
                >
                  <option value="USD">{t(contextLanguage || 'en', 'marketplace.currencyUSD')}</option>
                  <option value="EUR">{t(contextLanguage || 'en', 'marketplace.currencyEUR')}</option>
                  <option value="GBP">{t(contextLanguage || 'en', 'marketplace.currencyGBP')}</option>
                  <option value="CAD">{t(contextLanguage || 'en', 'settings.currencyCAD')}</option>
                </select>
              </label>

              <button
                className="settings-save-btn"
                onClick={async () => {
                  await handleSaveAppearance();
                  await handleSaveFinancial();
                }}
                disabled={saving}
              >
                {saving ? t(contextLanguage || 'en', 'common.saving') : t(contextLanguage || 'en', 'settings.saveAppearanceSettings')}
              </button>
            </div>
          </div>
        )}


        {activeTab === "payments" && (
          <div className="settings-section">
            <h2>{t(contextLanguage || 'en', 'settings.paymentSettings', { defaultValue: 'Payment Settings' })}</h2>
            <StripeConnectOnboarding />
          </div>
        )}


      </div>
    </div>
  );
}
