// src/components/admin/AdminSettings.jsx
import React, { useState, useEffect } from 'react';
import supabase from '../../supabase';
import './AdminSettings.css';

export default function AdminSettings() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    is_admin: false,
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [message, setMessage] = useState(null);

  // Fetch current user's profile on mount
  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      const user = supabase.auth.getUser ? (await supabase.auth.getUser()).data.user : null;
      if (!user) {
        setMessage({ type: 'error', text: 'No user logged in.' });
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('name, email, phone, is_admin')
        .eq('id', user.id)
        .single();

      if (error) {
        setMessage({ type: 'error', text: `Error loading profile: ${error.message}` });
      } else if (data) {
        setProfile({
          name: data.name || '',
          email: data.email || user.email || '',
          phone: data.phone || '',
          is_admin: data.is_admin || false,
        });
      }
      setLoading(false);
    };

    fetchProfile();
  }, []);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswords(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (passwords.newPassword && passwords.newPassword !== passwords.confirmPassword) {
      setMessage({ type: 'error', text: "New passwords don't match." });
      return;
    }

    setLoading(true);
    const user = (await supabase.auth.getUser()).data.user;

    try {
      // Update profile fields in 'profiles' table
      const { error: updateProfileError } = await supabase
        .from('profiles')
        .update({
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
        })
        .eq('id', user.id);

      if (updateProfileError) throw updateProfileError;

      // Update email/password in Supabase Auth if changed
      const updateAuthData = {};
      if (profile.email !== user.email) updateAuthData.email = profile.email;
      if (passwords.newPassword) updateAuthData.password = passwords.newPassword;

      if (Object.keys(updateAuthData).length > 0) {
        const { error: updateAuthError } = await supabase.auth.updateUser(updateAuthData);
        if (updateAuthError) throw updateAuthError;
      }

      setMessage({ type: 'success', text: 'Profile and settings updated successfully!' });

      // Clear password fields
      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (error) {
      setMessage({ type: 'error', text: `Update failed: ${error.message}` });
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="admin-settings-container">
        <div className="admin-settings-loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="admin-settings-container">
      <h1 className="admin-settings-title">Admin Settings</h1>
      
      {message && (
        <div className={`admin-settings-message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="admin-settings-content">
        <form className="admin-settings-form" onSubmit={handleSubmit}>
          <fieldset className="admin-settings-fieldset">
            <legend className="admin-settings-legend">Profile Information</legend>
            <label>
              Name
              <input
                type="text"
                name="name"
                value={profile.name}
                onChange={handleProfileChange}
                required
              />
            </label>

            <label>
              Email
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleProfileChange}
                required
              />
            </label>

            <label>
              Phone
              <input
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleProfileChange}
              />
            </label>

            <div className="admin-settings-info">
              <strong>Admin status:</strong> {profile.is_admin ? 'Yes' : 'No'}
            </div>
          </fieldset>

          <fieldset className="admin-settings-fieldset">
            <legend className="admin-settings-legend">Change Password</legend>
            <label>
              Current Password
              <input
                type="password"
                name="currentPassword"
                value={passwords.currentPassword}
                onChange={handlePasswordChange}
                disabled
                placeholder="Not required for Supabase"
              />
            </label>

            <label>
              New Password
              <input
                type="password"
                name="newPassword"
                value={passwords.newPassword}
                onChange={handlePasswordChange}
                placeholder="Leave blank to keep current password"
              />
            </label>

            <label>
              Confirm New Password
              <input
                type="password"
                name="confirmPassword"
                value={passwords.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Leave blank to keep current password"
              />
            </label>
          </fieldset>

          <button 
            type="submit" 
            className="admin-settings-save-btn"
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      </div>
    </div>
  );
}
