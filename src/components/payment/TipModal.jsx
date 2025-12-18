import React, { useState } from 'react';
import Modal from 'react-modal';
import './TipModal.css';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

// Required for screen readers
Modal.setAppElement('#root');

export default function TipModal({ isOpen, onClose, musicianId, musicianName }) {
  const { language } = useLanguage();
  const [amount, setAmount] = useState('');
  const [comment, setComment] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);

  const handleTip = async () => {
    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than $0.');
      return;
    }

    if (parsedAmount < 0.50) {
      setError('Minimum tip amount is $0.50.');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // Prepare and send request
      const requestBody = { 
        musicianId, 
        amount: parsedAmount,
        comment: comment.trim() || null
      };
      console.log('TipModal - Sending tip request', { musicianId, amount: parsedAmount });
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      let response;
      try {
        response = await fetch('/create-tip-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        
        if (fetchError.name === 'AbortError') {
          // Try direct URL as fallback
          try {
            response = await fetch('http://localhost:3001/create-tip-session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(requestBody)
            });
          } catch (fallbackError) {
            setError('Request timed out. Please check if the payment server is running on port 3001.');
            setProcessing(false);
            return;
          }
        } else {
          throw fetchError;
        }
      }

      // Check if response is HTML (likely a 404 or error page)
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const responseText = await response.text();
        console.error('TipModal - Server returned non-JSON response:', {
          status: response.status,
          contentType,
          preview: responseText.substring(0, 200)
        });
        
        if (response.status === 404) {
          setError('Tip endpoint not found. Please make sure the payment server is running on port 3001 and includes the /create-tip-session endpoint.');
        } else {
          setError(`Server returned an unexpected response (${response.status}). The payment server may not be running or configured correctly.`);
        }
        setProcessing(false);
        return;
      }

      // Parse response
      let responseData;
      try {
        const responseText = await response.text();
        responseData = responseText ? JSON.parse(responseText) : {};
      } catch (parseError) {
        console.error('TipModal - Failed to parse response:', parseError);
        const responseText = await response.text();
        console.error('TipModal - Response was:', responseText.substring(0, 500));
        
        if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
          setError('Server returned HTML instead of JSON. The payment server may not be running or the endpoint is missing. Please check if the server is running on port 3001.');
        } else {
          setError('Invalid response from server: ' + parseError.message);
        }
        setProcessing(false);
        return;
      }

      if (!response.ok) {
        const errorMsg = responseData.message || responseData.error || `Server returned ${response.status}`;
        console.error('TipModal - Request failed:', { status: response.status, error: errorMsg });
        setError(errorMsg);
        setProcessing(false);
        return;
      }

      // Validate session response
      if (!responseData || !responseData.id) {
        console.error('TipModal - Invalid session response:', responseData);
        setError('Invalid session response from server.');
        setProcessing(false);
        return;
      }

      // Redirect to Stripe checkout using session URL
      if (responseData.url) {
        console.log('TipModal - Redirecting to Stripe checkout:', responseData.url);
        window.location.href = responseData.url;
        // Don't reset processing state - redirect is happening
        return;
      }
      
      // Fallback: If no URL, show error
      console.error('TipModal - No session URL in response:', responseData);
      setError('Tip session created but no checkout URL provided. Please contact support.');
      setProcessing(false);
      
    } catch (error) {
      console.error('TipModal - Tip error:', error);
      
      let errorMsg = error.message || 'An unexpected error occurred';
      
      // Provide helpful error messages
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        errorMsg = 'Cannot connect to payment server. Please make sure the payment server is running on port 3001.';
      } else if (error.name === 'AbortError') {
        errorMsg = 'Request timed out. The server may be slow or not responding.';
      } else if (error.message.includes('Failed to fetch')) {
        errorMsg = 'Network error: Cannot reach the payment server. Check your connection and ensure the server is running.';
      }
      
      setError(errorMsg);
      setProcessing(false);
    }
  };

  const handleClose = () => {
    if (!processing) {
      setAmount('');
      setComment('');
      setError(null);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleClose}
      contentLabel="Tip Modal"
      className="tip-modal"
      overlayClassName="tip-modal-overlay"
    >
      <button className="tip-close-btn" onClick={handleClose} disabled={processing}>
        &times;
      </button>

      <div className="tip-body">
        <h2 className="tip-title">Virtual Tip Jar</h2>

        <p className="tip-message">
          Show your appreciation for {musicianName || 'this musician'} by sending a tip.
          By proceeding with the tip, you acknowledge and agree to the following:
        </p>

        {/* Amount Input */}
        <div className="tip-input-group">
          <label htmlFor="tip-amount" className="tip-label">
            Tip Amount ($)
          </label>
          <div className="tip-amount-input-wrapper">
            <span className="tip-currency-symbol">$</span>
            <input
              id="tip-amount"
              type="number"
              min="0.50"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="tip-amount-input"
              disabled={processing}
            />
          </div>
          <p className="tip-input-hint">Minimum: $0.50</p>
        </div>

        {/* Comment Input */}
        <div className="tip-input-group">
          <label htmlFor="tip-comment" className="tip-label">
            Message (Optional)
          </label>
          <textarea
            id="tip-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Leave a message for the musician..."
            className="tip-comment-input"
            rows="3"
            maxLength={500}
            disabled={processing}
          />
          <p className="tip-input-hint">{comment.length}/500 characters</p>
        </div>

        {/* Disclaimer */}
        <div className="tip-disclaimer-section">
          <h3 className="tip-disclaimer-title">Payment Disclaimer</h3>
          <ul className="tip-disclaimer-list">
            <li>
              <strong>Payment Processing:</strong> The tip will be processed through our platform,
              where we take a 1% commission on the total amount. The remaining amount will be sent directly to the musician.
            </li>
            <li>
              <strong>Platform's Role:</strong> Our platform acts solely as an intermediary to facilitate payments.
              We are not responsible for any disputes or issues arising from the tip transaction.
            </li>
            <li>
              <strong>Refunds and Disputes:</strong> We are not responsible for refunds, chargebacks, or disputes. 
              If there are any issues with the tip, you must resolve them directly with the musician.
            </li>
            <li>
              <strong>Third-Party Payment Processor:</strong> Payments are processed by a third-party payment processor (Stripe).
              By proceeding, you acknowledge that you are subject to their terms and conditions, as well as their privacy policy.
            </li>
            <li>
              <strong>Indemnification:</strong> You agree to indemnify and hold harmless our platform, its officers, employees, and affiliates 
              from any claims, damages, or losses arising out of the tip transaction or any disputes.
            </li>
            <li>
              <strong>No Warranty:</strong> We make no guarantees regarding the tip transaction.
              You proceed at your own risk.
            </li>
            <li>
              <strong>Governing Law:</strong> Any legal disputes related to this tip will be governed by the laws of [Your Jurisdiction],
              and you consent to the exclusive jurisdiction and venue of the courts in [Your Location].
            </li>
          </ul>
        </div>
      </div>

      {error && (
        <div className="tip-error" style={{
          padding: '12px',
          margin: '0 1.8rem 1rem',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '8px',
          color: '#ef4444',
          fontSize: '0.9rem'
        }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      <div className="tip-modal-buttons">
        <button
          onClick={handleTip}
          disabled={processing || !amount || parseFloat(amount) < 0.50}
          className="tip-action-btn"
        >
          {processing ? t(language, 'common.processing') : t(language, 'common.proceedToPayment')}
        </button>
        <button
          onClick={handleClose}
          className="tip-cancel-btn"
          disabled={processing}
        >
          {t(language, 'common.cancel')}
        </button>
      </div>
    </Modal>
  );
}



