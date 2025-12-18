import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../../supabase';
import { createNotification } from '../../../utils/notifications';
import PaymentModal from '../../payment/PaymentModal'; // ✅ use your own component
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './VenueActions.css';

// Helper component to handle payment amount extraction
function PaymentModalWrapper({ gig, isOpen, onClose }) {
  const [amount, setAmount] = useState(null);
  const [sellerId, setSellerId] = useState(null);
  const [loading, setLoading] = useState(false);

  // Debug: Log when props change
  useEffect(() => {
    console.log('PaymentModalWrapper - Props changed:', {
      isOpen,
      hasGig: !!gig,
      gigId: gig?.id,
      gigType: typeof gig,
      gigKeys: gig ? Object.keys(gig) : 'no gig',
      gigString: gig ? JSON.stringify(gig).substring(0, 200) : 'no gig'
    });
  }, [isOpen, gig]);

  useEffect(() => {
    if (isOpen) {
      console.log('PaymentModalWrapper - Modal opened, checking gig:', {
        hasGig: !!gig,
        gigId: gig?.id,
        gigIdType: typeof gig?.id
      });
      
      if (!gig) {
        console.error('PaymentModalWrapper - ❌ gig prop is null/undefined!');
        return;
      }
      
      if (!gig.id) {
        console.error('PaymentModalWrapper - ❌ gig.id is missing!', {
          gig,
          gigKeys: Object.keys(gig || {}),
          gigId: gig?.id
        });
        return;
      }
      
      fetchPaymentAmount();
    } else if (!isOpen) {
      // Reset when modal closes
      setAmount(null);
      setSellerId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, gig?.id]);

  async function fetchPaymentAmount() {
    setLoading(true);
    setAmount(null);
    setSellerId(null);
    
    try {
      console.log('VenueActions - Starting fetchPaymentAmount for gig:', gig.id);
      console.log('VenueActions - Gig applications:', gig.applications);
      
      // First, try to get from the gig object
      const acceptedApplication = gig.applications?.find(app => app.status === 'accepted');
      console.log('VenueActions - Accepted application from gig object:', acceptedApplication);
      
      if (acceptedApplication) {
        const proposedPrice = acceptedApplication.proposed_price;
        console.log('VenueActions - Proposed price from gig object:', proposedPrice, 'type:', typeof proposedPrice);
        const parsedAmount = parseProposedPrice(proposedPrice);
        
        if (parsedAmount != null && parsedAmount > 0) {
          console.log('VenueActions - ✓ Found amount from gig object:', parsedAmount);
          setAmount(parsedAmount);
          setSellerId(acceptedApplication.musician_id);
          setLoading(false);
          return;
        } else {
          console.warn('VenueActions - Could not parse price from gig object:', proposedPrice);
        }
      }

      // Fallback: Direct database query to get the proposed_price
      console.log('VenueActions - Fetching amount directly from database for gig:', gig.id);
      const { data: applications, error } = await supabase
        .from('applications')
        .select('id, musician_id, proposed_price, status')
        .eq('gig_id', gig.id)
        .eq('status', 'accepted')
        .limit(1);

      console.log('VenueActions - Database query result:', { applications, error });

      if (error) {
        console.error('VenueActions - Error fetching application:', error);
      }
      
      if (applications && applications.length > 0) {
        const app = applications[0];
        console.log('VenueActions - Application from database:', app);
        console.log('VenueActions - Proposed price from database:', app.proposed_price, 'type:', typeof app.proposed_price);
        
        const parsedAmount = parseProposedPrice(app.proposed_price);
        console.log('VenueActions - Parsed amount:', parsedAmount);
        
        if (parsedAmount != null && parsedAmount > 0) {
          console.log('VenueActions - ✓ Found amount from database:', parsedAmount);
          setAmount(parsedAmount);
          setSellerId(app.musician_id);
        } else {
          console.error('VenueActions - ✗ Could not parse amount from database. Raw value:', app.proposed_price);
        }
      } else {
        console.warn('VenueActions - ✗ No accepted applications found in database for gig:', gig.id);
      }
    } catch (err) {
      console.error('VenueActions - Error in fetchPaymentAmount:', err);
    } finally {
      setLoading(false);
      console.log('VenueActions - fetchPaymentAmount completed. Final amount:', amount, 'sellerId:', sellerId);
    }
  }

  function parseProposedPrice(price) {
    console.log('VenueActions - parseProposedPrice input:', price, 'type:', typeof price);
    
    if (price == null || price === '' || price === undefined) {
      console.log('VenueActions - Price is null/empty/undefined');
      return null;
    }
    
    // Handle string, number, or numeric string
    let parsed;
    if (typeof price === 'string') {
      parsed = parseFloat(price.trim());
    } else {
      parsed = Number(price);
    }
    
    console.log('VenueActions - Parsed value:', parsed, 'isNaN:', isNaN(parsed));
    
    if (isNaN(parsed) || parsed <= 0) {
      console.warn('VenueActions - Invalid price value:', price, 'parsed as:', parsed);
      return null;
    }
    
    console.log('VenueActions - ✓ Valid price:', parsed);
    return parsed;
  }

  // Show loading state or render modal with current amount
  const gigId = gig?.id;
  
  console.log('PaymentModalWrapper - Rendering PaymentModal:', {
    isOpen,
    loading,
    gigId,
    hasGig: !!gig,
    gigKeys: gig ? Object.keys(gig) : 'no gig'
  });

  if (!gigId) {
    console.error('PaymentModalWrapper - No gigId available!', { gig, gigId });
    return null;
  }

  // Debug: Log what we're passing to PaymentModal
  console.log('PaymentModalWrapper - About to render PaymentModal with:', {
    isOpen: isOpen && !loading,
    gigId,
    hasGigId: !!gigId,
    loading,
    gig: gig ? { id: gig.id, hasId: !!gig.id } : null
  });

  // Ensure gigId is always a string (not undefined/null)
  const finalGigId = gigId || (gig?.id) || null;
  
  if (!finalGigId) {
    console.error('PaymentModalWrapper - Cannot render: gigId is missing', {
      gigId,
      gig: gig ? { id: gig.id } : null,
      hasGig: !!gig
    });
    return null;
  }

  return (
    <PaymentModal
      isOpen={isOpen && !loading}
      onClose={onClose}
      gigId={finalGigId}
    />
  );
}

export default function VenueActions({ gig, onEdit, onUpdate, userRole }) {
  const { language } = useLanguage();
  const [processingAppId, setProcessingAppId] = useState(null);
  const [applicationsClosed, setApplicationsClosed] = useState(gig.applications_open === false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setApplicationsClosed(gig.applications_open === false);
  }, [gig.applications_open]);

  const handleApplicationStatus = async (applicationId, status) => {
    try {
      // Get the application to find the musician
      const { data: application } = await supabase
        .from('applications')
        .select('musician_id, proposed_price')
        .eq('id', applicationId)
        .single();

      await supabase.from('applications').update({ status }).eq('id', applicationId);
      if (status === 'accepted') {
        await supabase.from('applications').update({ status: 'rejected' }).eq('gig_id', gig.id).neq('id', applicationId);
        await supabase.from('gigs').update({ applications_open: false }).eq('id', gig.id);
        setApplicationsClosed(true);
      }

      // Create notification for the musician
      if (application?.musician_id) {
        await createNotification({
          userId: application.musician_id,
          type: status === 'accepted' ? 'application_accepted' : 'application_rejected',
          content: status === 'accepted' 
            ? `Your application for "${gig.title}" has been accepted!`
            : `Your application for "${gig.title}" has been rejected.`,
          relatedId: gig.id,
          actionUrl: `/gigs/${gig.id}`,
          priority: status === 'accepted' ? 'high' : 'normal',
          metadata: { application_id: applicationId, gig_id: gig.id }
        });
      }

      alert(t(language, 'gigs.applicationStatus', { status }));
      await onUpdate();
    } catch (error) {
      alert(t(language, 'gigs.failed') + ': ' + error.message);
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleAcceptApplication = (applicationId) => {
    if (window.confirm(t(language, 'gigs.confirmAccept'))) {
      setProcessingAppId(applicationId);
      handleApplicationStatus(applicationId, 'accepted');
    }
  };

  const handleRejectApplication = (applicationId) => {
    if (window.confirm(t(language, 'gigs.confirmReject'))) {
      setProcessingAppId(applicationId);
      handleApplicationStatus(applicationId, 'rejected');
    }
  };

  const handleApplicationToggle = async (status) => {
    if (!window.confirm(t(language, status === 'close' ? 'gigs.confirmClose' : 'gigs.confirmReopen'))) return;
    try {
      // Update the gig's application status
      await supabase.from('gigs').update({ applications_open: status === 'close' ? false : true }).eq('id', gig.id);
      setApplicationsClosed(status === 'close');
  
      // If reopening applications, set the status of all applications back to "pending"
      if (status === 'reopen') {
        const { error } = await supabase
          .from('applications')
          .update({ status: 'pending' })
          .eq('gig_id', gig.id)
        if (error) {
          console.error('Error updating application statuses:', error);
        } else {
          console.log('Applications status updated to "pending".');
        }
      }
  
      alert(t(language, status === 'close' ? 'gigs.applicationsClosed' : 'gigs.applicationsReopened'));
      await onUpdate();
    } catch (err) {
      alert(t(language, 'common.error') + ': ' + err.message);
    }
  };

  const handleMessageClick = async (musicianId) => {
    if (!musicianId) return;
    setProcessingAppId(true);

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('User not authenticated');

      const { data: existingConvos, error: convoError } = await supabase
        .from('conversations')
        .select('id')
        .contains('participants', [user.id, musicianId]);

      let conversationId;
      if (convoError) {
        console.error('Error fetching conversation:', convoError);
        return;
      }

      if (existingConvos && existingConvos.length > 0) {
        conversationId = existingConvos[0].id;
      } else {
        const { data: newConvo, error: createError } = await supabase
          .from('conversations')
          .insert([{ participants: [user.id, musicianId], updated_at: new Date() }])
          .select('id')
          .single();

        if (createError) {
          console.error('Error creating conversation:', createError);
          return;
        }

        conversationId = newConvo.id;
      }

      navigate(`/messages/${conversationId}`);
    } catch (err) {
      console.error('Error starting conversation:', err.message);
    } finally {
      setProcessingAppId(false);
    }
  };

  return (
    <>
      <button className="gig-card-button edit-btn" onClick={onEdit}>
        {t(language, 'gigs.editGig')}
      </button>

      <button
        className={`gig-card-button ${applicationsClosed ? 'reopen-applications-btn' : 'close-applications-btn'}`}
        onClick={() => handleApplicationToggle(applicationsClosed ? 'reopen' : 'close')}
      >
        {applicationsClosed ? t(language, 'gigs.reopenApplications') : t(language, 'gigs.closeApplications')}
      </button>

      {/* ✅ Only show Send Payment if user is venue AND someone has been accepted */}
      {userRole === 'venue' && gig && gig.id && gig.applications && gig.applications.some(app => app.status === 'accepted') && (() => {
        console.log('VenueActions - Rendering Send Payment button:', {
          hasGig: !!gig,
          gigId: gig?.id,
          hasApplications: !!gig.applications,
          applicationsCount: gig.applications?.length
        });
        
        const acceptedApp = gig.applications?.find(app => app.status === 'accepted');
        const hasValidPrice = acceptedApp?.proposed_price != null && acceptedApp.proposed_price > 0;
        
        return (
          <button
            className="gig-card-button send-payment-btn"
            onClick={() => {
              console.log('VenueActions - Send Payment button clicked:', {
                gigId: gig?.id,
                hasGig: !!gig,
                acceptedApp,
                hasValidPrice
              });
              
              if (!gig || !gig.id) {
                console.error('VenueActions - ❌ Cannot open payment: gig or gig.id is missing!', { gig });
                alert('Error: Gig information is missing. Please refresh the page.');
                return;
              }
              
              if (!hasValidPrice) {
                alert('Cannot send payment: No valid proposed price found for the accepted application.');
                return;
              }
              
              console.log('VenueActions - Opening payment modal with gigId:', gig.id);
              setShowPaymentModal(true);
            }}
            title={!hasValidPrice ? 'No valid price set for accepted application' : ''}
          >
            {t(language, 'gigs.sendPayment')}
          </button>
        );
      })()}

      {/* ✅ PaymentModal is reused here */}
      {(() => {
        console.log('VenueActions - Rendering PaymentModalWrapper:', {
          hasGig: !!gig,
          gigId: gig?.id,
          showPaymentModal,
          gigType: typeof gig
        });
        
        if (!gig) {
          console.error('VenueActions - ❌ gig is null/undefined when rendering PaymentModalWrapper!');
          return null;
        }
        
        if (!gig.id) {
          console.error('VenueActions - ❌ gig.id is missing!', {
            gig,
            gigKeys: Object.keys(gig)
          });
          return null;
        }
        
        return (
          <PaymentModalWrapper 
            gig={gig}
            isOpen={showPaymentModal}
            onClose={() => {
              console.log('VenueActions - Closing payment modal');
              setShowPaymentModal(false);
            }}
          />
        );
      })()}

      <h3>{t(language, 'gigs.applicants')}:</h3>
      {gig.applications.length > 0 ? (
        <ul className="gig-card-applicants-list">
          {gig.applications.map((app) => {
            // Safely handle profiles - could be object or array
            const profile = Array.isArray(app.profiles) ? app.profiles[0] : app.profiles;
            const musicianName = profile?.name || t(language, 'common.unknown');
            const proposedPrice = app.proposed_price || 0;
            const status = app.status || 'pending';
            
            return (
              <li key={app.id}>
                <div className="gig-card-applicant-info">
                  {profile?.profile_picture_url && (
                    <img
                      src={profile.profile_picture_url}
                      alt={musicianName}
                      className="gig-card-applicant-avatar"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  )}
                  <a href={`/musician/${app.musician_id}`}>
                    {musicianName}
                  </a>
                  <span className="gig-card-applicant-details">
                    <span className="gig-card-applicant-price">${proposedPrice}</span>
                    <span className={`gig-card-applicant-status ${status}`}>
                      {status}
                    </span>
                  </span>
                </div>
                {app.message && (
                  <div className="gig-card-applicant-message">
                    <div className="gig-card-applicant-message-header">
                      <span className="message-icon">💬</span>
                      <strong>{t(language, 'gigs.applicationMessage') || 'Message'}:</strong>
                    </div>
                    <p className="gig-card-applicant-message-text">{app.message}</p>
                  </div>
                )}
                <div className="gig-card-applicant-actions">
                  {app.status === 'pending' && (
                    <>
                      <button
                        className="accept-btn"
                        onClick={() => handleAcceptApplication(app.id)}
                        disabled={processingAppId === app.id}
                      >
                        {processingAppId === app.id ? t(language, 'common.processing') : t(language, 'gigs.accept')}
                      </button>
                      <button
                        className="reject-btn"
                        onClick={() => handleRejectApplication(app.id)}
                        disabled={processingAppId === app.id}
                      >
                        {processingAppId === app.id ? t(language, 'common.processing') : t(language, 'gigs.reject')}
                      </button>
                    </>
                  )}
                  {app.status === 'accepted' && (
                    <button
                      className="message-btn"
                      onClick={() => handleMessageClick(app.musician_id)}
                    >
                      {t(language, 'gigs.messageMusician')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="gig-card-no-applicants">{t(language, 'gigs.noApplicants')}</p>
      )}
    </>
  );
}

