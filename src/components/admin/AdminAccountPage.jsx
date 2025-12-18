import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

export default function MyAccountPage() {
  const { language } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [accountSettings, setAccountSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      setLoading(true);
      setError(null);
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error('User not logged in');

        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profileError) throw profileError;

        setProfile(profileData);
        setName(profileData.name || '');
        setEmail(profileData.email || '');
        setPhone(profileData.phone || profileData.phone_number || '');
        setBio(profileData.bio || '');

        // Fetch account settings
        const { data: accountData } = await supabase
          .from('account_settings')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        setAccountSettings(accountData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchProfile();
  }, []);

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const updates = {
        id: profile.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error: updateError } = await supabase
        .from('profiles')
        .upsert(updates);

      if (updateError) throw updateError;

      alert('Profile updated successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</div>;
  if (error) return <div style={{ padding: '2rem', color: '#f44336' }}>{error}</div>;

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.myAccount')}
      </h1>

      <div style={{ 
        background: 'var(--bg-elevated)', 
        padding: '2rem', 
        borderRadius: '12px',
        border: '1px solid var(--border-color)',
        marginBottom: '2rem'
      }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
          {t(language, 'admin.profileInformation')}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{t(language, 'common.name')}</span>
            <input 
              value={name} 
              onChange={e => setName(e.target.value)}
              style={{
                padding: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem'
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{t(language, 'common.email')}</span>
            <input 
              type="email" 
              value={email} 
              onChange={e => setEmail(e.target.value)}
              style={{
                padding: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem'
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{t(language, 'common.phone')}</span>
            <input 
              value={phone} 
              onChange={e => setPhone(e.target.value)}
              style={{
                padding: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem'
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{t(language, 'common.bio')}</span>
            <textarea 
              value={bio} 
              onChange={e => setBio(e.target.value)}
              rows={4}
              style={{
                padding: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem',
                resize: 'vertical'
              }}
            />
          </label>
        </div>

        <button 
          onClick={handleSave} 
          disabled={saving}
          style={{
            marginTop: '1.5rem',
            padding: '0.75rem 2rem',
            background: 'var(--brand-orange)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: saving ? 'not-allowed' : 'pointer',
            fontWeight: 'bold',
            fontSize: '1rem',
            opacity: saving ? 0.6 : 1,
            transition: 'all 0.2s ease'
          }}
        >
          {saving ? t(language, 'common.saving') : t(language, 'common.save')}
        </button>
      </div>

      {accountSettings && (
        <div style={{ 
          background: 'var(--bg-elevated)', 
          padding: '2rem', 
          borderRadius: '12px',
          border: '1px solid var(--border-color)'
        }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
            {t(language, 'admin.accountSettings')}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.accountType')}:</strong>
              <div style={{ color: 'var(--text-primary)' }}>{accountSettings.account_type || 'N/A'}</div>
            </div>
            <div>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.subscriptionTier')}:</strong>
              <div style={{ color: 'var(--text-primary)' }}>{accountSettings.subscription_tier || 'N/A'}</div>
            </div>
            <div>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.subscriptionStatus')}:</strong>
              <div style={{ color: 'var(--text-primary)' }}>{accountSettings.subscription_status || 'N/A'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
