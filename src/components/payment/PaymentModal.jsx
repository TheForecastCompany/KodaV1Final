import React, { useState, useEffect, useRef } from 'react';
import Modal from 'react-modal';
import './PaymentModal.css';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

// Required for screen readers
Modal.setAppElement('#root');

export default function PaymentModal({ isOpen, onClose, gigId, inquiryId, listingId, sellerId, amount, currency }) {
  const { language } = useLanguage();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState([]);
  const [showDebug, setShowDebug] = useState(false);
  
  // Use refs to always have the latest props, even if they change during async operations
  const propsRef = useRef({ gigId, inquiryId, listingId, sellerId, amount, currency });
  
  // Update ref whenever props change
  useEffect(() => {
    propsRef.current = { gigId, inquiryId, listingId, sellerId, amount, currency };
    console.log('PaymentModal - Props received and stored in ref:', {
      isOpen,
      gigId,
      inquiryId,
      listingId,
      sellerId,
      amount,
      currency,
      hasGigId: !!gigId,
      hasInquiryId: !!inquiryId,
      hasListingId: !!listingId,
      refValue: propsRef.current
    });
  }, [isOpen, gigId, inquiryId, listingId, sellerId, amount, currency]);

  const addDebugLog = (step, message, data = null) => {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      step,
      message,
      data: data ? JSON.stringify(data, null, 2) : null
    };
    setDebugInfo(prev => [...prev, logEntry]);
    console.log(`[${step}] ${message}`, data || '');
  };

  const handlePayment = async () => {
    setProcessing(true);
    setError(null);
    setDebugInfo([]);
    setShowDebug(true);

    try {
      // Get the latest props from ref (in case they changed)
      const currentProps = propsRef.current;
      const currentGigId = currentProps.gigId || gigId;
      const currentInquiryId = currentProps.inquiryId || inquiryId;
      const currentListingId = currentProps.listingId || listingId;
      const currentSellerId = currentProps.sellerId || sellerId;
      const currentAmount = currentProps.amount || amount;
      const currentCurrency = currentProps.currency || currency;

      console.log('PaymentModal - handlePayment called with props:', {
        fromProps: { gigId, inquiryId, listingId, sellerId, amount, currency },
        fromRef: currentProps,
        final: {
          gigId: currentGigId,
          inquiryId: currentInquiryId,
          listingId: currentListingId,
          sellerId: currentSellerId,
          amount: currentAmount,
          currency: currentCurrency
        }
      });

      // STEP 0: Validate that we have at least one identifier
      if (!currentGigId && !currentInquiryId && !currentListingId) {
        const errorMsg = 'Payment error: No gig, inquiry, or listing ID provided. Please refresh the page and try again.';
        addDebugLog('STEP 0', 'Validation failed - no IDs provided', {
          props: { gigId, inquiryId, listingId, sellerId, amount, currency },
          refProps: currentProps,
          finalProps: {
            gigId: currentGigId,
            inquiryId: currentInquiryId,
            listingId: currentListingId
          },
          hasGigId: !!currentGigId,
          hasInquiryId: !!currentInquiryId,
          hasListingId: !!currentListingId
        });
        setError(errorMsg);
        setProcessing(false);
        return;
      }

      // STEP 1: Prepare request body
      addDebugLog('STEP 1', 'Preparing request body', {
        props: { gigId: currentGigId, inquiryId: currentInquiryId, listingId: currentListingId, sellerId: currentSellerId, amount: currentAmount, currency: currentCurrency },
        hasGigId: !!currentGigId,
        hasInquiryId: !!currentInquiryId,
        hasListingId: !!currentListingId
      });

      const requestBody = {};
      if (currentGigId) {
        requestBody.gigId = currentGigId;
        addDebugLog('STEP 1', 'Added gigId to request', { gigId: currentGigId });
      }
      if (currentInquiryId) {
        requestBody.inquiryId = currentInquiryId;
        addDebugLog('STEP 1', 'Added inquiryId to request', { inquiryId: currentInquiryId });
      }
      // Fallback: if inquiryId not provided but marketplace fields are, pass them directly
      if (!currentInquiryId && currentListingId) {
        requestBody.listingId = currentListingId;
        if (currentSellerId) requestBody.sellerId = currentSellerId;
        if (currentAmount) requestBody.amount = currentAmount;
        if (currentCurrency) requestBody.currency = currentCurrency;
        addDebugLog('STEP 1', 'Added marketplace fields to request (fallback)', {
          listingId: currentListingId, sellerId: currentSellerId, amount: currentAmount, currency: currentCurrency
        });
      }

      // Validate that we have at least one ID in the request body
      if (!requestBody.gigId && !requestBody.inquiryId && !requestBody.listingId) {
        const errorMsg = 'Payment error: Unable to determine payment type. Please refresh the page and try again.';
        addDebugLog('STEP 1', 'Validation failed - no IDs in request body', { requestBody });
        setError(errorMsg);
        setProcessing(false);
        return;
      }

      addDebugLog('STEP 1', 'Final request body', requestBody);

      // STEP 2: Send request
      addDebugLog('STEP 2', 'Sending request to server', {
        url: '/create-checkout-session',
        method: 'POST',
        body: requestBody
      });

      const response = await fetch('/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      addDebugLog('STEP 2', 'Response received', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries())
      });

      // STEP 3: Parse response
      let responseData;
      try {
        const responseText = await response.text();
        addDebugLog('STEP 3', 'Response text (raw)', { text: responseText.substring(0, 500) });
        
        responseData = responseText ? JSON.parse(responseText) : {};
        addDebugLog('STEP 3', 'Response parsed successfully', responseData);
      } catch (parseError) {
        addDebugLog('STEP 3', 'Failed to parse response', {
          error: parseError.message,
          responseText: await response.text()
        });
        throw parseError;
      }

      if (!response.ok) {
        addDebugLog('STEP 3', 'Response indicates error', {
          status: response.status,
          errorData: responseData,
          fullDebugInfo: responseData.debug
        });
        
        const errorMessage = responseData.message || responseData.error || `Server returned ${response.status}`;
        const debugInfo = responseData.debug || {};
        
        // Build detailed error message with debug info
        let detailedError = errorMessage;
        if (debugInfo) {
          detailedError += `\n\n🔍 Debug Information:`;
          if (debugInfo.step) {
            detailedError += `\n- Step: ${debugInfo.step}`;
          }
          if (debugInfo.inquiryId) {
            detailedError += `\n- Inquiry ID: ${debugInfo.inquiryId}`;
          }
          if (debugInfo.actualStatus !== undefined) {
            detailedError += `\n- Inquiry Status: ${debugInfo.actualStatus} (expected: offer_accepted)`;
          }
          if (debugInfo.foundWithAnyStatus !== undefined) {
            detailedError += `\n- Inquiry Found: ${debugInfo.foundWithAnyStatus ? 'Yes' : 'No'}`;
          }
          if (debugInfo.price_offering !== undefined) {
            detailedError += `\n- Price Offering: ${debugInfo.price_offering} (${typeof debugInfo.price_offering})`;
          }
          if (debugInfo.rawPriceOffering !== undefined) {
            detailedError += `\n- Raw Price Offering: ${debugInfo.rawPriceOffering} (${typeof debugInfo.rawPriceOffering})`;
          }
          if (debugInfo.finalAmount !== undefined) {
            detailedError += `\n- Final Amount: ${debugInfo.finalAmount} (${debugInfo.finalAmountType})`;
          }
          if (debugInfo.parsedAmount !== undefined) {
            detailedError += `\n- Parsed Amount: ${debugInfo.parsedAmount} (${debugInfo.parsedAmountType})`;
          }
          if (debugInfo.note) {
            detailedError += `\n- Note: ${debugInfo.note}`;
          }
          if (debugInfo.fullInquiryData) {
            detailedError += `\n- Full Inquiry Data: ${JSON.stringify(debugInfo.fullInquiryData, null, 2)}`;
          }
        }
        
        setError(detailedError);
        setProcessing(false);
        return;
      }

      // STEP 4: Validate session
      addDebugLog('STEP 4', 'Validating session response', {
        hasId: !!responseData.id,
        hasUrl: !!responseData.url,
        sessionData: responseData
      });

      if (!responseData || !responseData.id) {
        addDebugLog('STEP 4', 'Invalid session - missing ID', responseData);
        setError('Invalid session response from server.');
        setProcessing(false);
        return;
      }

      // STEP 5: Redirect to Stripe
      if (responseData.url) {
        addDebugLog('STEP 5', 'Redirecting to Stripe checkout', { url: responseData.url });
        window.location.href = responseData.url;
        // Don't reset processing state - redirect is happening
        return;
      }

      // Fallback: If no URL, show error
      addDebugLog('STEP 5', 'No session URL in response', responseData);
      setError('Payment session created but no checkout URL provided. Please contact support.');
      setProcessing(false);
    } catch (error) {
      addDebugLog('ERROR', 'Payment flow error', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      
      console.error('Payment failed:', error);
      setError(`An error occurred: ${error.message}`);
      setProcessing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      contentLabel="Payment Modal"
      className="payment-modal"
      overlayClassName="payment-modal-overlay"
    >
      <button className="payment-close-btn" onClick={onClose}>
        &times;
      </button>

      <div className="payment-body">
        <h2 className="payment-title">Payment Disclaimer</h2>

        <p className="payment-message">
          {gigId 
            ? 'Please ensure the musician has completed their gig as agreed upon. By proceeding with the payment, you acknowledge and agree to the following:'
            : 'By proceeding with the payment, you acknowledge and agree to the following:'}
        </p>

      <ul className="payment-disclaimer-list">
        <li>
          <strong>Payment Processing:</strong> The payment will be processed through our platform,
          where we take a 1% commission on the total amount. The remaining amount will be sent directly to the {gigId ? 'musician' : 'seller'}.
        </li>
        <li>
          <strong>Platform's Role:</strong> Our platform acts solely as an intermediary to facilitate payments.
          We are not responsible for {gigId ? 'the completion of the gig, any disputes between the musician and venue' : 'any disputes between the buyer and seller'} or any issues arising from the {gigId ? 'service provided' : 'transaction'}.
        </li>
        <li>
          <strong>Refunds and Disputes:</strong> We are not responsible for refunds, chargebacks, or disputes. 
          If there are any issues {gigId ? 'with the gig or payment' : 'with the transaction or payment'}, you must resolve them directly with the {gigId ? 'musician or the venue' : 'seller'}.
        </li>
        <li>
          <strong>Third-Party Payment Processor:</strong> Payments are processed by a third-party payment processor (Stripe).
          By proceeding, you acknowledge that you are subject to their terms and conditions, as well as their privacy policy.
        </li>
        <li>
          <strong>Indemnification:</strong> You agree to indemnify and hold harmless our platform, its officers, employees, and affiliates 
          from any claims, damages, or losses arising out of {gigId ? 'the gig, the payment process' : 'the transaction, the payment process'} or any disputes {gigId ? 'with the musician or venue' : 'with the seller'}.
        </li>
        <li>
          <strong>No Warranty:</strong> We make no guarantees regarding {gigId ? 'the completion of the gig or the satisfaction of the parties involved' : 'the transaction or the satisfaction of the parties involved'}.
          You proceed at your own risk.
        </li>
        <li>
          <strong>Governing Law:</strong> Any legal disputes related to this payment will be governed by the laws of [Your Jurisdiction],
          and you consent to the exclusive jurisdiction and venue of the courts in [Your Location].
        </li>
      </ul>
      </div>

      {error && (
        <div className="payment-error" style={{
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

      {debugInfo.length > 0 && (
        <div style={{
          padding: '12px',
          margin: '0 1.8rem 1rem',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          border: '1px solid rgba(59, 130, 246, 0.3)',
          borderRadius: '8px',
          fontSize: '0.75rem',
          maxHeight: '300px',
          overflowY: 'auto',
          fontFamily: 'monospace',
          position: 'relative'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <strong style={{ color: '#3b82f6', cursor: 'pointer' }} onClick={() => setShowDebug(!showDebug)}>
              🔍 Debug Log ({debugInfo.length} entries) {showDebug ? '▼' : '▶'}
            </strong>
            <button
              onClick={() => {
                const debugText = debugInfo.map(log => 
                  `[${log.timestamp}] [${log.step}] ${log.message}${log.data ? '\n' + log.data : ''}`
                ).join('\n\n');
                navigator.clipboard.writeText(debugText);
                alert('Debug log copied to clipboard!');
              }}
              style={{
                padding: '4px 8px',
                fontSize: '0.7rem',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Copy Log
            </button>
          </div>
          {showDebug && (
            <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
              {debugInfo.map((log, idx) => (
                <div key={idx} style={{ 
                  marginBottom: '8px', 
                  color: '#1e40af', 
                  borderLeft: '2px solid #3b82f6', 
                  paddingLeft: '8px',
                  backgroundColor: idx % 2 === 0 ? 'rgba(0,0,0,0.02)' : 'transparent'
                }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                    [{log.step}] {log.message}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: '4px' }}>
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </div>
                  {log.data && (
                    <pre style={{ 
                      margin: '4px 0 0 0', 
                      fontSize: '0.7rem',
                      color: '#64748b',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      backgroundColor: 'rgba(0,0,0,0.05)',
                      padding: '4px',
                      borderRadius: '4px',
                      maxHeight: '150px',
                      overflowY: 'auto'
                    }}>
                      {log.data}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="payment-modal-buttons">
        <button
          onClick={handlePayment}
          disabled={processing}
          className="payment-action-btn"
        >
          {processing ? t(language, 'common.processing') : t(language, 'common.acceptAndProceedToPayment')}
        </button>
        <button
          onClick={onClose}
          className="payment-cancel-btn"
          disabled={processing}
        >
          {t(language, 'common.cancel')}
        </button>
      </div>
    </Modal>
  );
}

