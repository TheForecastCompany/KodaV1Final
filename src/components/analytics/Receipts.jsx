import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import { useSession } from '../../contexts/SessionContext';
import { generateReceiptPDF } from '../../utils/generateReceiptPDF';
import { FiDownload } from 'react-icons/fi';
import './Receipts.css';

export default function Receipts() {
  const { language } = useLanguage();
  const { user } = useSession();
  const { formatDateTime } = useDateTimeFormat();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all', 'sent', 'received'
  const processedPaymentsRef = useRef(new Set()); // Track which payments we've already generated receipts for

  const fetchPaymentsData = useCallback(async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      let query = supabase
        .from('payments')
        .select(`
          *,
          payer:profiles!payments_payer_id_fkey(id, name, email, profile_picture_url),
          payee:profiles!payments_payee_id_fkey(id, name, email, profile_picture_url),
          gig:gigs(id, title)
        `)
        .order('created_at', { ascending: false });

      // Filter by sent or received
      if (filter === 'sent') {
        query = query.eq('payer_id', user.id);
      } else if (filter === 'received') {
        query = query.eq('payee_id', user.id);
      } else {
        // Show all payments where user is payer or payee
        query = query.or(`payer_id.eq.${user.id},payee_id.eq.${user.id}`);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Fetch marketplace listings separately for payments that have listingId in metadata
      const paymentsWithListings = await Promise.all((data || []).map(async (payment) => {
        if (payment.metadata?.listingId || payment.metadata?.inquiryId) {
          try {
            // Try to get listing from listingId in metadata
            if (payment.metadata.listingId) {
              const { data: listing } = await supabase
                .from('marketplace_listings')
                .select('id, title')
                .eq('id', payment.metadata.listingId)
                .single();
              
              if (listing) {
                return { ...payment, marketplace_listing: listing };
              }
            }
            
            // If we have inquiryId but no listingId, fetch listing from inquiry
            if (payment.metadata.inquiryId && !payment.metadata.listingId) {
              const { data: inquiry } = await supabase
                .from('marketplace_inquiries')
                .select('listing_id, listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(id, title)')
                .eq('id', payment.metadata.inquiryId)
                .single();
              
              if (inquiry?.listing) {
                return { 
                  ...payment, 
                  marketplace_listing: inquiry.listing,
                  metadata: {
                    ...payment.metadata,
                    listingId: inquiry.listing_id
                  }
                };
              }
            }
          } catch (err) {
            console.error('Error fetching marketplace listing:', err);
          }
        }
        return payment;
      }));
      
      setPayments(paymentsWithListings);
    } catch (err) {
      console.error('Error fetching payments:', err);
    } finally {
      setLoading(false);
    }
  }, [user, filter]);

  useEffect(() => {
    if (!user) return;
    fetchPaymentsData();
  }, [user, filter, fetchPaymentsData]);

  // Auto-process receipts for new payments
  useEffect(() => {
    if (!user || loading) return;

    // Check if we came from a successful payment (URL param)
    const paymentSuccess = searchParams.get('payment_success');
    const sessionId = searchParams.get('session_id');

    if (paymentSuccess === 'true' && sessionId) {
      // Call webhook endpoint to create payment records (fallback if webhook didn't fire)
      fetch('/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sessionId, sessionId })
      }).catch(err => {
        console.log('Webhook fallback call failed (this is okay if webhook already processed):', err);
      });

      // Refresh payments after a short delay to get the newly created records
      setTimeout(() => {
        fetchPaymentsData();
      }, 2000);
      
      return; // Don't process receipts until payments are refreshed
    }

    if (!payments.length) return;

    // Find the most recent successful payment that we haven't processed yet
    const successfulPayments = payments.filter(p => {
      const status = String(p.status || '').toLowerCase();
      const isSuccessful = ['succeeded', 'paid', 'completed', 'success'].includes(status) || !p.status;
      const notProcessed = !processedPaymentsRef.current.has(p.id);
      return isSuccessful && notProcessed;
    });

    if (successfulPayments.length > 0) {
      // Get the most recent successful payment
      const mostRecentPayment = successfulPayments.sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
      )[0];

      // Auto-generate receipt if:
      // 1. We have a payment_success param, OR
      // 2. The payment was created in the last 5 minutes (likely just completed)
      const paymentDate = new Date(mostRecentPayment.created_at);
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const isRecent = paymentDate > fiveMinutesAgo;

      if (paymentSuccess === 'true' || isRecent) {
        // Mark as processed
        processedPaymentsRef.current.add(mostRecentPayment.id);
        
        // Generate receipt automatically
        setTimeout(async () => {
          try {
            const isSent = mostRecentPayment.payer_id === user.id;
            await generateReceiptPDF(mostRecentPayment, {
              isSent,
              language,
              t
            });
          } catch (error) {
            console.error('Error auto-generating receipt:', error);
            // Don't show error to user, they can manually download if needed
          }
        }, 1000); // Small delay to ensure UI is ready

        // Clean up URL params
        if (paymentSuccess || sessionId) {
          const newParams = new URLSearchParams(searchParams);
          newParams.delete('payment_success');
          newParams.delete('session_id');
          setSearchParams(newParams, { replace: true });
        }
      }
    }
  }, [payments, user, loading, searchParams, setSearchParams, language, fetchPaymentsData]);

  useEffect(() => {
    if (!user) return;
    fetchPaymentsData();
  }, [user, filter, fetchPaymentsData]);

  function formatPrice(amount, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }

  function getPaymentType(payment) {
    if (payment.gig_id) {
      return t(language, 'receipts.gigPayment');
    }
    // Check metadata for listing_id if it exists
    if (payment.metadata && payment.metadata.listingId) {
      return t(language, 'receipts.marketplacePayment');
    }
    return t(language, 'receipts.payment');
  }

  function getPaymentTitle(payment) {
    if (payment.gig) {
      return payment.gig.title;
    }
    if (payment.marketplace_listing) {
      return payment.marketplace_listing.title;
    }
    // Check metadata for listing title if it exists
    if (payment.metadata && payment.metadata.listingTitle) {
      return payment.metadata.listingTitle;
    }
    return t(language, 'receipts.unknownItem');
  }

  async function handleDownloadReceipt(payment) {
    try {
      const isSent = payment.payer_id === user.id;
      await generateReceiptPDF(payment, {
        isSent,
        language,
        t
      });
    } catch (error) {
      console.error('Error generating receipt PDF:', error);
      alert(t(language, 'receipts.downloadError', { defaultValue: 'Error generating receipt. Please try again.' }));
    }
  }

  if (loading) {
    return <div className="receipts-loading">{t(language, 'common.loading')}</div>;
  }

  return (
    <div className="receipts-container">
      <div className="receipts-filters">
        <button
          className={`receipts-filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          {t(language, 'receipts.allPayments')}
        </button>
        <button
          className={`receipts-filter-btn ${filter === 'sent' ? 'active' : ''}`}
          onClick={() => setFilter('sent')}
        >
          {t(language, 'receipts.paymentsSent')}
        </button>
        <button
          className={`receipts-filter-btn ${filter === 'received' ? 'active' : ''}`}
          onClick={() => setFilter('received')}
        >
          {t(language, 'receipts.paymentsReceived')}
        </button>
      </div>

      {payments.length === 0 ? (
        <div className="receipts-empty">
          <p>{t(language, 'receipts.noPayments')}</p>
        </div>
      ) : (
        <div className="receipts-list">
          {payments.map((payment) => {
            const isSent = payment.payer_id === user.id;
            const otherParty = isSent ? payment.payee : payment.payer;
            
            return (
              <div key={payment.id} className={`receipt-card ${isSent ? 'sent' : 'received'}`}>
                <div className="receipt-header">
                  <div className="receipt-type-badge">
                    {getPaymentType(payment)}
                  </div>
                  <div className={`receipt-amount ${isSent ? 'sent' : 'received'}`}>
                    {isSent ? '-' : '+'}{formatPrice(payment.amount, payment.currency)}
                  </div>
                </div>

                <div className="receipt-details">
                  <div className="receipt-item">
                    <strong>{t(language, 'receipts.item')}:</strong>
                    <span>{getPaymentTitle(payment)}</span>
                  </div>

                  <div className="receipt-party">
                    <strong>
                      {isSent ? t(language, 'receipts.paidTo') : t(language, 'receipts.paidBy')}:
                    </strong>
                    <div className="receipt-party-info">
                      {otherParty?.profile_picture_url ? (
                        <img
                          src={otherParty.profile_picture_url}
                          alt={otherParty.name}
                          className="receipt-party-avatar"
                        />
                      ) : (
                        <div className="receipt-party-avatar-placeholder">
                          {otherParty?.name?.[0] || '?'}
                        </div>
                      )}
                      <span>{otherParty?.name || otherParty?.email || t(language, 'common.unknown')}</span>
                    </div>
                  </div>

                  <div className="receipt-status">
                    <strong>{t(language, 'receipts.status')}:</strong>
                    <span className={`status-badge status-${payment.status}`}>
                      {payment.status}
                    </span>
                  </div>

                  <div className="receipt-date">
                    <strong>{t(language, 'receipts.date')}:</strong>
                    <span>{formatDateTime(payment.created_at)}</span>
                  </div>

                  {payment.stripe_payment_intent_id && (
                    <div className="receipt-reference">
                      <strong>{t(language, 'receipts.reference')}:</strong>
                      <span className="receipt-reference-id">{payment.stripe_payment_intent_id}</span>
                    </div>
                  )}
                </div>

                <div className="receipt-actions">
                  <button
                    className="receipt-download-btn"
                    onClick={() => handleDownloadReceipt(payment)}
                    title={t(language, 'receipts.downloadReceipt', { defaultValue: 'Download Receipt PDF' })}
                  >
                    <FiDownload size={16} style={{ marginRight: '6px' }} />
                    {t(language, 'receipts.downloadReceipt', { defaultValue: 'Download PDF' })}
                  </button>
                  {payment.gig_id && (
                    <button
                      className="receipt-view-btn"
                      onClick={() => navigate(`/gigs/${payment.gig_id}`)}
                    >
                      {t(language, 'receipts.viewGig')}
                    </button>
                  )}
                  {(payment.metadata?.listingId || payment.marketplace_listing?.id) && (
                    <button
                      className="receipt-view-btn"
                      onClick={() => navigate(`/marketplace/${payment.metadata?.listingId || payment.marketplace_listing?.id}`)}
                    >
                      {t(language, 'receipts.viewListing')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

