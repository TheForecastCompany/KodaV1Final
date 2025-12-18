import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from '../../contexts/SessionContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './StripeConnectOnboarding.css';

export default function StripeConnectOnboarding() {
  const { user } = useSession();
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [accountStatus, setAccountStatus] = useState(null);
  const [error, setError] = useState(null);

  const checkAccountStatus = useCallback(async () => {
    if (!user) return;
    
    setCheckingStatus(true);
    setError(null);
    
    try {
      const response = await fetch(`/connect-account-status/${user.id}`);
      
      // Handle network errors (server not running)
      if (response.status === 0 || (!response.ok && response.status < 100)) {
        throw new Error('Cannot connect to payment server. Please make sure the server is running on port 3001. Run: npm run server');
      }
      
      // Check if response is actually JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Non-JSON response:', text.substring(0, 200));
        
        // Check if it's an HTML error page (server not found)
        if (text.includes('<!DOCTYPE') || text.includes('<html')) {
          throw new Error('Payment server is not running. Please start it with: npm run server');
        }
        
        throw new Error('Server returned non-JSON response. Make sure the payment server is running on port 3001.');
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: `Server returned ${response.status}` }));
        throw new Error(errorData.message || 'Failed to check account status');
      }
      
      const data = await response.json();
      setAccountStatus(data);
    } catch (err) {
      console.error('Error checking account status:', err);
      // Provide helpful error message
      if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError') || err.message.includes('ERR_CONNECTION_REFUSED')) {
        setError('Payment server is not running. Please start it with: npm run server (in a separate terminal)');
      } else {
        setError(err.message);
      }
    } finally {
      setCheckingStatus(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      checkAccountStatus();
    }
  }, [user, checkAccountStatus]);

  const handleConnectAccount = async () => {
    if (!user) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const origin = window.location.origin;
      const response = await fetch('/create-connect-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          email: user.email,
          returnUrl: `${origin}/settings?stripe_connect=success`,
          refreshUrl: `${origin}/settings?stripe_connect=refresh`,
        }),
      });

      // Handle network errors (server not running)
      if (response.status === 0 || (!response.ok && response.status < 100)) {
        throw new Error('Cannot connect to payment server. Please make sure the server is running on port 3001. Run: npm run server');
      }

      // Check if response is actually JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Non-JSON response:', text.substring(0, 200));
        
        // Check if it's an HTML error page (server not found)
        if (text.includes('<!DOCTYPE') || text.includes('<html')) {
          throw new Error('Payment server is not running. Please start it with: npm run server (in a separate terminal)');
        }
        
        throw new Error('Server returned non-JSON response. Make sure the payment server is running on port 3001.');
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: `Server returned ${response.status}` }));
        throw new Error(errorData.message || 'Failed to create Connect account');
      }

      const data = await response.json();
      
      // Redirect to Stripe onboarding
      window.location.href = data.onboardingUrl;
    } catch (err) {
      console.error('Error connecting account:', err);
      setError(err.message || 'Failed to start onboarding. Please try again.');
      setLoading(false);
    }
  };

  // Check for success/refresh in URL params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stripeConnect = params.get('stripe_connect');
    
      if (stripeConnect === 'success' || stripeConnect === 'refresh') {
        // Remove query param and refresh status
        window.history.replaceState({}, '', window.location.pathname);
        setTimeout(() => {
          checkAccountStatus();
        }, 1000);
      }
    }, [checkAccountStatus]);

  if (checkingStatus) {
    return (
      <div className="stripe-connect-container">
        <div className="stripe-connect-loading">
          {t(language, 'common.loading', { defaultValue: 'Loading...' })}
        </div>
      </div>
    );
  }

  const isConnected = accountStatus?.connected && accountStatus?.onboardingComplete;
  const needsOnboarding = accountStatus?.connected && !accountStatus?.onboardingComplete;

  return (
    <div className="stripe-connect-container">
      <div className="stripe-connect-header">
        <h3 className="stripe-connect-title">
          {t(language, 'settings.stripeConnect', { defaultValue: 'Stripe Connect' })}
        </h3>
        <p className="stripe-connect-description">
          {t(language, 'settings.stripeConnectDescription', {
            defaultValue: 'Connect your Stripe account to receive payments directly. You\'ll need to provide some business information to complete the setup.'
          })}
        </p>
      </div>

      {error && (
        <div className="stripe-connect-error">
          <strong>⚠️ Error:</strong> {error}
          {error.includes('server is not running') && (
            <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6b7280' }}>
              <strong>To fix this:</strong>
              <ol style={{ margin: '0.5rem 0', paddingLeft: '1.5rem' }}>
                <li>Open a terminal in the <code>gig-finder-app</code> directory</li>
                <li>Run: <code>npm run server</code></li>
                <li>Keep that terminal open and refresh this page</li>
              </ol>
            </div>
          )}
        </div>
      )}

      {isConnected ? (
        <div className="stripe-connect-success">
          <div className="stripe-connect-status">
            <span className="stripe-connect-status-icon">✓</span>
            <div className="stripe-connect-status-info">
              <strong>{t(language, 'settings.stripeConnected', { defaultValue: 'Stripe Account Connected' })}</strong>
              <p>
                {t(language, 'settings.stripeConnectedDescription', {
                  defaultValue: 'Your Stripe account is set up and ready to receive payments. Payments will be sent directly to your connected account.'
                })}
              </p>
              {accountStatus.email && (
                <p className="stripe-connect-account-details">
                  <small>Account: {accountStatus.email}</small>
                </p>
              )}
            </div>
          </div>
          <button
            className="stripe-connect-refresh-btn"
            onClick={checkAccountStatus}
            disabled={loading}
          >
            {t(language, 'settings.refreshStatus', { defaultValue: 'Refresh Status' })}
          </button>
        </div>
      ) : needsOnboarding ? (
        <div className="stripe-connect-pending">
          <div className="stripe-connect-status">
            <span className="stripe-connect-status-icon">⏳</span>
            <div className="stripe-connect-status-info">
              <strong>{t(language, 'settings.stripeOnboardingPending', { defaultValue: 'Onboarding In Progress' })}</strong>
              <p>
                {t(language, 'settings.stripeOnboardingPendingDescription', {
                  defaultValue: 'Your Stripe account has been created, but you need to complete the onboarding process to receive payments.'
                })}
              </p>
            </div>
          </div>
          <button
            className="stripe-connect-continue-btn"
            onClick={handleConnectAccount}
            disabled={loading}
          >
            {loading 
              ? t(language, 'common.loading', { defaultValue: 'Loading...' })
              : t(language, 'settings.completeOnboarding', { defaultValue: 'Complete Onboarding' })
            }
          </button>
        </div>
      ) : (
        <div className="stripe-connect-setup">
          <div className="stripe-connect-benefits">
            <h4>{t(language, 'settings.stripeConnectBenefits', { defaultValue: 'Benefits of Connecting:' })}</h4>
            <ul>
              <li>{t(language, 'settings.stripeBenefit1', { defaultValue: 'Receive payments directly to your account' })}</li>
              <li>{t(language, 'settings.stripeBenefit2', { defaultValue: 'Faster payouts (typically 2-7 business days)' })}</li>
              <li>{t(language, 'settings.stripeBenefit3', { defaultValue: 'Manage your payments through Stripe Dashboard' })}</li>
              <li>{t(language, 'settings.stripeBenefit4', { defaultValue: 'Secure and PCI-compliant payment processing' })}</li>
            </ul>
          </div>
          <button
            className="stripe-connect-connect-btn"
            onClick={handleConnectAccount}
            disabled={loading}
          >
            {loading 
              ? t(language, 'common.loading', { defaultValue: 'Loading...' })
              : t(language, 'settings.connectStripeAccount', { defaultValue: 'Connect Stripe Account' })
            }
          </button>
          <p className="stripe-connect-note">
            <small>
              {t(language, 'settings.stripeConnectNote', {
                defaultValue: 'You will be redirected to Stripe to complete the setup. This process takes about 5 minutes.'
              })}
            </small>
          </p>
        </div>
      )}
    </div>
  );
}



