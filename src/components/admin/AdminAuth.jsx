// src/components/admin/AdminAuth.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

export default function AdminAuth({ onLoginSuccess, onCancel }) {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    // Sign in with email and password
    const { data: authData, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError) {
      setError(loginError.message);
      return;
    }

    if (!authData.user) {
      setError(t(language, 'admin.loginFailedNoUser'));
      return;
    }

    try {
      // Fetch the user's admin status
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, is_admin')
        .eq('id', authData.user.id)
        .single();

      if (profileError) {
        setError(t(language, 'admin.failedToFetchProfile') + ': ' + profileError.message);
        await supabase.auth.signOut();
        return;
      }

      if (profile?.is_admin === true || profile?.role === 'admin') {
        if (onLoginSuccess) {
          await onLoginSuccess();
        }
        navigate('/admin');  // Navigate to admin dashboard on success
      } else {
        setError(t(language, 'admin.accessDeniedAdminsOnly'));
        await supabase.auth.signOut();
      }
    } catch (err) {
      setError(t(language, 'common.error') + ': ' + err.message);
      await supabase.auth.signOut();
    }
  };

  return (
    <div style={{ 
      fontFamily: 'var(--appearance-font-family)',
      color: 'var(--text-primary)'
    }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '1.5rem',
        paddingBottom: '1rem',
        borderBottom: '2px solid var(--border-color)'
      }}>
        <h2 style={{ 
          margin: 0, 
          fontSize: '1.5rem',
          fontWeight: 'bold',
          color: 'var(--text-primary)'
        }}>
          {t(language, 'admin.adminLogin')}
        </h2>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '1.5rem',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
              padding: '0.25rem 0.5rem',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '6px',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--bg-secondary)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
            aria-label={t(language, 'common.close')}
          >
            ×
          </button>
        )}
      </div>
      <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ 
            display: 'block', 
            marginBottom: '0.5rem',
            fontWeight: 'bold',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem'
          }}>
            {t(language, 'auth.email')}
          </label>
          <input
            type="email"
            placeholder={t(language, 'auth.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              fontSize: '1rem',
              transition: 'all 0.2s ease',
              boxSizing: 'border-box'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = 'var(--brand-orange)';
              e.target.style.boxShadow = '0 0 0 3px rgba(255, 152, 0, 0.1)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'var(--border-color)';
              e.target.style.boxShadow = 'none';
            }}
          />
        </div>
        <div>
          <label style={{ 
            display: 'block', 
            marginBottom: '0.5rem',
            fontWeight: 'bold',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem'
          }}>
            {t(language, 'auth.password')}
          </label>
          <input
            type="password"
            placeholder={t(language, 'auth.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              fontSize: '1rem',
              transition: 'all 0.2s ease',
              boxSizing: 'border-box'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = 'var(--brand-orange)';
              e.target.style.boxShadow = '0 0 0 3px rgba(255, 152, 0, 0.1)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'var(--border-color)';
              e.target.style.boxShadow = 'none';
            }}
          />
        </div>
        {error && (
          <div style={{
            padding: '0.75rem 1rem',
            background: '#ffebee',
            color: '#c62828',
            borderRadius: '8px',
            border: '1px solid #f44336',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
          <button 
            type="submit"
            style={{
              flex: 1,
              padding: '0.75rem 1.5rem',
              background: 'var(--brand-orange)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '1rem',
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 8px rgba(255, 152, 0, 0.3)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--brand-orange)';
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(255, 152, 0, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--brand-orange)';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(255, 152, 0, 0.3)';
            }}
          >
            {t(language, 'auth.logIn')}
          </button>
          {onCancel && (
            <button 
              type="button" 
              onClick={onCancel}
              style={{
                padding: '0.75rem 1.5rem',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '1rem',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--bg-tertiary)';
                e.currentTarget.style.borderColor = 'var(--text-secondary)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--bg-secondary)';
                e.currentTarget.style.borderColor = 'var(--border-color)';
              }}
            >
              {t(language, 'common.cancel')}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}


