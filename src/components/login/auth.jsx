// src/components/Auth.jsx
import { useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import { createNotification } from '../../utils/notifications';
import './auth.css';

// Heroicons React components
import { MusicalNoteIcon, MicrophoneIcon, SpeakerWaveIcon } from '@heroicons/react/24/outline';

// React-icons Google icon
import { FcGoogle } from 'react-icons/fc';

// Import the logo image
import wordedLogo from '../../icons/worded_logo.png';

export default function Auth({ onLogin, onSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('musician'); // default signup role
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { language } = useLanguage();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (isSignup) {
        // Sign up user
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpError) throw signUpError;

        const user = signUpData?.user;
        if (user?.id) {
          // Update the role in the profile table created by your trigger
          const { error: updateError } = await supabase
            .from('profiles')
            .update({ role })
            .eq('id', user.id);

          if (updateError) {
            console.error('Error updating profile role:', updateError);
            setError('Signed up, but failed to save role.');
          }

          // Fire a welcome / registration notification for the new user
          await createNotification({
            userId: user.id,
            type: 'user_registered',
            content: t(language, 'auth.welcomeNotification'),
            relatedId: user.id,
            actionUrl: '/',
            priority: 'normal',
            metadata: { role },
          });
        }

        setMessage(t(language, 'auth.signUpSuccessful'));
        onSignup?.();  // notify parent to refresh session/profile
        return;
      } else {
        // Log in user
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;

        setMessage(t(language, 'auth.loggedInSuccessfully'));
        onLogin?.();  // notify parent to refresh session/profile
      }
    } catch (err) {
      setError(err.message || t(language, 'auth.authenticationFailed'));
      console.error('Auth error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider) => {
    setError('');
    setMessage('');
    setLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (oauthError) {
      setError(oauthError.message);
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="floating-icons" aria-hidden="true">
        <MusicalNoteIcon className="float-icon icon1" />
        <MicrophoneIcon className="float-icon icon2" />
        <SpeakerWaveIcon className="float-icon icon3" />
      </div>

      <div className="auth-container">
        <img src={wordedLogo} alt={t(language, 'common.logo')} className="auth-logo" />

        <h3 className="sub-heading">{t(language, 'auth.subHeading')}</h3>

        <div className="features-highlight">
          <div className="feature">
            <span className="feature-icon" aria-hidden="true">🎸</span>
            <p><strong>{t(language, 'auth.findGigs')}</strong></p>
          </div>
          <div className="feature">
            <span className="feature-icon" aria-hidden="true">🏟️</span>
            <p><strong>{t(language, 'auth.postEvents')}</strong></p>
          </div>
          <div className="feature">
            <span className="feature-icon" aria-hidden="true">🤝</span>
            <p><strong>{t(language, 'auth.connectMusicians')}</strong></p>
          </div>
        </div>

        <h2>{isSignup ? t(language, 'auth.signUp') : t(language, 'auth.logIn')}</h2>
        <form onSubmit={handleSubmit} className="auth-form">
          <input
            type="email"
            placeholder={t(language, 'auth.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
          />
          <input
            type="password"
            placeholder={t(language, 'auth.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="auth-input"
          />

          {isSignup && (
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
              className="auth-select"
            >
              <option value="musician">{t(language, 'auth.musician')}</option>
              <option value="venue">{t(language, 'auth.venue')}</option>
              <option value="fan">{t(language, 'auth.fan')}</option>
            </select>
          )}

          <button type="submit" disabled={loading} className="auth-button submit-btn">
            {loading ? t(language, 'auth.pleaseWait') : isSignup ? t(language, 'auth.signUp') : t(language, 'auth.logIn')}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSignup((f) => !f);
              setError('');
              setMessage('');
            }}
            className="auth-button toggle-btn"
          >
            {isSignup ? t(language, 'auth.alreadyHaveAccount') : t(language, 'auth.newHere')}
          </button>
        </form>

        <hr className="auth-divider" />

        <button
          onClick={() => handleOAuth('google')}
          disabled={loading}
          className="auth-button google-btn"
        >
          <FcGoogle size={20} aria-hidden="true" />
          {loading ? t(language, 'auth.redirecting') : t(language, 'auth.signInWithGoogle')}
        </button>

        {error && <p className="auth-error">{error}</p>}
        {message && <p className="auth-message">{message}</p>}
      </div>
    </div>
  );
}

