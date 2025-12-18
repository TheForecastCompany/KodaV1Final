import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import { createNotification } from '../../utils/notifications';
import './ListingDetail.css';

export default function ListingDetail() {
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();
  const { id } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [priceOffering, setPriceOffering] = useState('');
  const [showInquiryForm, setShowInquiryForm] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [inquiries, setInquiries] = useState([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [acceptingOffer, setAcceptingOffer] = useState(null);
  const [showAcceptModal, setShowAcceptModal] = useState(false);

  const fetchListing = useCallback(async () => {
    setLoading(true);
    try {
      // Increment view count (fallback approach)
      const { data: current } = await supabase
        .from('marketplace_listings')
        .select('view_count')
        .eq('id', id)
        .single();
      
      if (current) {
        await supabase
          .from('marketplace_listings')
          .update({ view_count: (current.view_count || 0) + 1 })
          .eq('id', id);
      }

      // Fetch listing - should work for active listings, sold listings (if user is seller or has accepted offer), etc.
      const { data, error } = await supabase
        .from('marketplace_listings')
        .select(`
          *,
          seller:profiles!marketplace_listings_seller_id_fkey(
            id,
            name,
            profile_picture_url,
            role,
            bio
          ),
          category:marketplace_categories!marketplace_listings_category_id_fkey(
            id,
            name,
            slug
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      setListing(data);
      setSeller(data.seller);
    } catch (err) {
      console.error('Error fetching listing:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      await fetchListing();
    }
    fetchData();
  }, [id, fetchListing]);

  // Fetch inquiries if user is the seller
  useEffect(() => {
    async function fetchInquiries() {
      if (!currentUser || !listing || currentUser.id !== listing.seller_id) {
        return;
      }

      setLoadingInquiries(true);
      try {
        const { data, error } = await supabase
          .from('marketplace_inquiries')
          .select(`
            *,
            buyer:profiles!marketplace_inquiries_buyer_id_fkey(
              id,
              name,
              profile_picture_url,
              role
            )
          `)
          .eq('listing_id', id)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setInquiries(data || []);
      } catch (err) {
        console.error('Error fetching inquiries:', err);
      } finally {
        setLoadingInquiries(false);
      }
    }

    fetchInquiries();
  }, [currentUser, listing, id]);

  // Check if user has favorited this listing once both user and listing are known
  useEffect(() => {
    async function checkFavorite() {
      if (!currentUser || !listing) return;
      try {
        const { data: favorite } = await supabase
          .from('marketplace_favorites')
          .select('id')
          .eq('user_id', currentUser.id)
          .eq('listing_id', id)
          .maybeSingle();
        setIsFavorite(!!favorite);
      } catch (err) {
        console.error('Error checking favorite status:', err);
      }
    }
    checkFavorite();
  }, [currentUser, listing, id]);

  async function toggleFavorite() {
    if (!currentUser) {
      alert(t(language, 'marketplace.loginToFavorite'));
      return;
    }

    try {
      if (isFavorite) {
        await supabase
          .from('marketplace_favorites')
          .delete()
          .eq('user_id', currentUser.id)
          .eq('listing_id', id);
        setIsFavorite(false);
      } else {
        await supabase
          .from('marketplace_favorites')
          .insert({
            user_id: currentUser.id,
            listing_id: id
          });
        setIsFavorite(true);
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
    }
  }

  async function sendInquiry() {
    if (!currentUser) {
      alert(t(language, 'marketplace.loginToInquire'));
      return;
    }

    if (!inquiryMessage.trim()) {
      alert('Please enter a message');
      return;
    }

    try {
      const { data: inserted, error } = await supabase
        .from('marketplace_inquiries')
        .insert({
          listing_id: id,
          buyer_id: currentUser.id,
          message: inquiryMessage.trim(),
          price_offering: priceOffering ? parseFloat(priceOffering) : null,
          status: 'pending'
        })
        .select()
        .single();

      if (error) throw error;

      // Inquiry count is automatically updated by database trigger
      // Refresh listing to get updated count
      const { data: updatedListing } = await supabase
        .from('marketplace_listings')
        .select('inquiry_count')
        .eq('id', id)
        .single();
      if (updatedListing) {
        setListing(prev => ({ ...prev, inquiry_count: updatedListing.inquiry_count }));
      }

      // Notify seller about the new inquiry
      if (seller?.id) {
        await createNotification({
          userId: seller.id,
          type: 'marketplace_inquiry',
          content: `${currentUser.email || 'A user'} sent you a question about "${listing.title}".`,
          relatedId: inserted?.id,
          actionUrl: `/marketplace/${id}`,
          priority: 'normal',
          metadata: { listingId: id },
        });
      }

      alert(t(language, 'marketplace.inquirySent'));
      setInquiryMessage('');
      setPriceOffering('');
      setShowInquiryForm(false);
      
      // Refresh inquiries if seller is viewing
      if (currentUser && listing && currentUser.id === listing.seller_id) {
        const { data } = await supabase
          .from('marketplace_inquiries')
          .select(`
            *,
            buyer:profiles!marketplace_inquiries_buyer_id_fkey(
              id,
              name,
              profile_picture_url,
              role
            )
          `)
          .eq('listing_id', id)
          .order('created_at', { ascending: false });
        if (data) setInquiries(data);
      }
    } catch (err) {
      console.error('Error sending inquiry:', err);
      alert(t(language, 'marketplace.inquiryFailed'));
    }
  }

  function formatPrice(price, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(price);
  }

  function handleAcceptOffer(inquiry) {
    setAcceptingOffer(inquiry);
    setShowAcceptModal(true);
  }

  async function confirmAcceptOffer() {
    if (!acceptingOffer) return;

    try {
      // Update inquiry status to offer_accepted first
      console.log('Attempting to update inquiry:', acceptingOffer.id, 'to status: offer_accepted');
      const { data: updatedInquiry, error: inquiryError } = await supabase
        .from('marketplace_inquiries')
        .update({ status: 'offer_accepted' })
        .eq('id', acceptingOffer.id)
        .select();

      if (inquiryError) {
        console.error('Error updating inquiry status:', inquiryError);
        console.error('Error details:', JSON.stringify(inquiryError, null, 2));
        throw new Error(`Failed to update inquiry status: ${inquiryError.message || inquiryError.code || 'Unknown error'}`);
      }

      if (!updatedInquiry || updatedInquiry.length === 0) {
        console.error('No rows updated - inquiry may not exist or RLS policy blocked update');
        throw new Error('No inquiry was updated. You may not have permission to update this inquiry.');
      }

      console.log('Inquiry updated successfully:', updatedInquiry);

      // Note: Listing stays on the market with 'active' status
      // The offer_accepted status on the inquiry indicates the offer has been accepted

      // Notify buyer about offer acceptance
      if (acceptingOffer.buyer?.id) {
        await createNotification({
          userId: acceptingOffer.buyer.id,
          type: 'marketplace_offer_accepted',
          content: `Your offer of ${formatPrice(acceptingOffer.price_offering, listing.currency)} for "${listing.title}" has been accepted! You can now send payment.`,
          relatedId: acceptingOffer.id,
          actionUrl: `/marketplace/${id}`,
          priority: 'high',
          metadata: { listingId: id, inquiryId: acceptingOffer.id },
        });
      }

      // Refresh inquiries to show updated status
      const { data: updatedInquiries } = await supabase
        .from('marketplace_inquiries')
        .select(`
          *,
          buyer:profiles!marketplace_inquiries_buyer_id_fkey(
            id,
            name,
            profile_picture_url,
            role
          )
        `)
        .eq('listing_id', id)
        .order('created_at', { ascending: false });
      
      if (updatedInquiries) {
        setInquiries(updatedInquiries);
      }

      setShowAcceptModal(false);
      setAcceptingOffer(null);
      
      // Show success message
      alert(t(language, 'marketplace.offerAccepted') + '\n' + 
            t(language, 'marketplace.inquiryStatusUpdated'));
    } catch (err) {
      console.error('Error accepting offer:', err);
      const errorMessage = err.message || err.toString();
      alert(`${t(language, 'marketplace.acceptOfferFailed')}: ${errorMessage}`);
    }
  }

  async function handleDeleteInquiry(inquiryId) {
    if (!window.confirm(t(language, 'marketplace.confirmDeleteInquiry'))) {
      return;
    }

    try {
      const { error } = await supabase
        .from('marketplace_inquiries')
        .delete()
        .eq('id', inquiryId);

      if (error) throw error;

      // Inquiry count is automatically updated by database trigger
      // Refresh listing to get updated count
      const { data: updatedListing } = await supabase
        .from('marketplace_listings')
        .select('inquiry_count')
        .eq('id', id)
        .single();
      if (updatedListing) {
        setListing(prev => ({ ...prev, inquiry_count: updatedListing.inquiry_count }));
      }

      // Refresh inquiries
      const { data } = await supabase
        .from('marketplace_inquiries')
        .select(`
          *,
          buyer:profiles!marketplace_inquiries_buyer_id_fkey(
            id,
            name,
            profile_picture_url,
            role
          )
        `)
        .eq('listing_id', id)
        .order('created_at', { ascending: false });
      if (data) setInquiries(data);
    } catch (err) {
      console.error('Error deleting inquiry:', err);
      alert(t(language, 'marketplace.deleteInquiryFailed'));
    }
  }

  function getConditionBadge(condition) {
    const badges = {
      new: { label: t(language, 'marketplace.conditionNew'), class: 'condition-new' },
      like_new: { label: t(language, 'marketplace.conditionLikeNew'), class: 'condition-like-new' },
      good: { label: t(language, 'marketplace.conditionGood'), class: 'condition-good' },
      fair: { label: t(language, 'marketplace.conditionFair'), class: 'condition-fair' },
      poor: { label: t(language, 'marketplace.conditionPoor'), class: 'condition-poor' }
    };
    return badges[condition] || { label: condition, class: '' };
  }

  if (loading) {
    return <div className="loading-state">{t(language, 'common.loading')}</div>;
  }

  if (!listing) {
    return (
      <div className="error-state">
        <p>{t(language, 'marketplace.listingNotFound')}</p>
        <button onClick={() => navigate('/marketplace')}>{t(language, 'marketplace.backToMarketplace')}</button>
      </div>
    );
  }

  const conditionBadge = getConditionBadge(listing.condition);
  const images = listing.images || [];

  return (
    <div className="listing-detail-container">
      <button className="back-btn" onClick={() => navigate('/marketplace')}>
        ← {t(language, 'marketplace.backToMarketplace')}
      </button>

      <div className="listing-detail-content">
        <div className="listing-images-section">
          {images.length > 0 ? (
            <>
              <div className="main-image">
                <img src={images[selectedImageIndex]} alt={listing.title} />
              </div>
              {images.length > 1 && (
                <div className="image-thumbnails">
                  {images.map((url, index) => (
                    <img
                      key={index}
                      src={url}
                      alt={`${listing.title} ${index + 1}`}
                      className={index === selectedImageIndex ? 'active' : ''}
                      onClick={() => setSelectedImageIndex(index)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="main-image placeholder">
              <span>{t(language, 'marketplace.noImageAvailable')}</span>
            </div>
          )}
        </div>

        <div className="listing-info-section">
          <div className="listing-header">
            <h1>{listing.title}</h1>
            {listing.condition && (
              <span className={`condition-badge ${conditionBadge.class}`}>
                {conditionBadge.label}
              </span>
            )}
          </div>

          <div className="listing-price-section">
            <span className="price">{formatPrice(listing.price, listing.currency)}</span>
            {listing.listing_type === 'rent' && <span className="rent-label">/rent</span>}
            <span className="listing-type">{listing.listing_type.toUpperCase()}</span>
          </div>

          <div className="listing-meta">
            <div className="meta-item">
              <strong>{t(language, 'marketplace.category')}:</strong> {listing.category?.name || 'N/A'}
            </div>
            {listing.location && (
              <div className="meta-item">
                <strong>{t(language, 'marketplace.location')}:</strong> {listing.location}
              </div>
            )}
            <div className="meta-item">
              <strong>{t(language, 'marketplace.views')}:</strong> {listing.view_count || 0}
            </div>
            <div className="meta-item">
              <strong>{t(language, 'marketplace.listed')}:</strong> {formatDate(listing.created_at)}
            </div>
          </div>

          <div className="listing-description">
            <h2>{t(language, 'common.description')}</h2>
            <p>{listing.description}</p>
          </div>

          {listing.tags && listing.tags.length > 0 && (
            <div className="listing-tags">
              {listing.tags.map((tag, index) => (
                <span key={index} className="tag">{tag}</span>
              ))}
            </div>
          )}

          <div className="seller-info">
            <h2>{t(language, 'marketplace.seller')}</h2>
            <div className="seller-card">
              {seller?.profile_picture_url ? (
                <img src={seller.profile_picture_url} alt={seller.name} />
              ) : (
                <div className="seller-avatar-placeholder">{seller?.name?.[0] || '?'}</div>
              )}
              <div className="seller-details">
                <h3>{seller?.name || t(language, 'common.unknown')}</h3>
                <p>{seller?.role || t(language, 'common.user')}</p>
                <button
                  className="view-profile-btn"
                  onClick={() => navigate(`/${seller?.role || 'fan'}/${seller?.id}`)}
                >
                  {t(language, 'profile.viewProfile')}
                </button>
              </div>
            </div>
          </div>

          <div className="listing-actions">
            {currentUser && currentUser.id !== listing.seller_id && (
              <>
                <button
                  className={`favorite-btn ${isFavorite ? 'active' : ''}`}
                  onClick={toggleFavorite}
                >
                  {isFavorite ? `❤️ ${t(language, 'marketplace.favorited')}` : `🤍 ${t(language, 'marketplace.favorite')}`}
                </button>
                <button
                  className="inquiry-btn"
                  onClick={() => setShowInquiryForm(!showInquiryForm)}
                >
                  {t(language, 'marketplace.sendInquiry')}
                </button>
              </>
            )}
            {currentUser && currentUser.id === listing.seller_id && (
              <button
                className="edit-listing-btn"
                onClick={() => navigate(`/marketplace/edit/${id}`)}
              >
                {t(language, 'marketplace.editListing')}
              </button>
            )}
          </div>

          {showInquiryForm && (
            <div className="inquiry-form">
              <h3>{t(language, 'marketplace.sendInquiry')}</h3>
              <div className="inquiry-price-offering">
                <label htmlFor="price-offering">{t(language, 'marketplace.priceOffering')} ({listing.currency || 'USD'})</label>
                <input
                  id="price-offering"
                  type="number"
                  value={priceOffering}
                  onChange={(e) => setPriceOffering(e.target.value)}
                  placeholder={t(language, 'marketplace.priceOfferingPlaceholder')}
                  min="0"
                  step="0.01"
                />
                <p className="inquiry-price-hint">{t(language, 'marketplace.priceOfferingHint')}</p>
              </div>
              <textarea
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder={t(language, 'marketplace.inquiryMessage')}
                rows="4"
              />
              <div className="inquiry-actions">
                <button onClick={() => {
                  setShowInquiryForm(false);
                  setInquiryMessage('');
                  setPriceOffering('');
                }}>{t(language, 'common.cancel')}</button>
                <button onClick={sendInquiry} className="send-btn">{t(language, 'marketplace.send')}</button>
              </div>
            </div>
          )}

          {listing.pickup_available && (
            <div className="delivery-info">
              <strong>✓ {t(language, 'marketplace.pickupAvailable')}</strong>
            </div>
          )}
          {listing.delivery_available && (
            <div className="delivery-info">
              <strong>✓ {t(language, 'marketplace.deliveryAvailable')}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Inquiries Section - Separate box below description, only visible to seller */}
      {currentUser && currentUser.id === listing.seller_id && (
        <div className="inquiries-box-container">
          <div className="inquiries-box">
            <h2>{t(language, 'marketplace.inquiries')}</h2>
            {loadingInquiries ? (
              <div className="loading-inquiries">{t(language, 'common.loading')}</div>
            ) : inquiries.length === 0 ? (
              <div className="no-inquiries">
                <p>{t(language, 'marketplace.noInquiries')}</p>
              </div>
            ) : (
              <div className="inquiries-list">
                {inquiries.map((inquiry) => (
                  <div key={inquiry.id} className="inquiry-item">
                    <div className="inquiry-header">
                      <div className="inquiry-buyer">
                        {inquiry.buyer?.profile_picture_url ? (
                          <img 
                            src={inquiry.buyer.profile_picture_url} 
                            alt={inquiry.buyer.name || 'Buyer'} 
                            className="inquiry-avatar"
                          />
                        ) : (
                          <div className="inquiry-avatar-placeholder">
                            {inquiry.buyer?.name?.[0] || '?'}
                          </div>
                        )}
                        <div className="inquiry-buyer-info">
                          <h4>{inquiry.buyer?.name || t(language, 'common.unknown')}</h4>
                          <span className="inquiry-date">{formatDate(inquiry.created_at)}</span>
                        </div>
                      </div>
                      <span className={`inquiry-status inquiry-status-${inquiry.status}`}>
                        {inquiry.status}
                      </span>
                    </div>
                    {inquiry.price_offering && (
                      <div className="inquiry-price-offering-display">
                        <strong>{t(language, 'marketplace.priceOffering')}:</strong>{' '}
                        {formatPrice(inquiry.price_offering, listing.currency)}
                      </div>
                    )}
                    <div className="inquiry-message">
                      <p>{inquiry.message}</p>
                    </div>
                    <div className="inquiry-seller-actions">
                      {inquiry.price_offering && inquiry.status === 'pending' && (
                        <button
                          className="accept-offer-btn"
                          onClick={() => handleAcceptOffer(inquiry)}
                        >
                          {t(language, 'marketplace.acceptOffer')}
                        </button>
                      )}
                      {inquiry.status === 'offer_accepted' && (
                        <div className="offer-accepted-badge">
                          {t(language, 'marketplace.offerAcceptedAwaitingPayment')}
                        </div>
                      )}
                      {inquiry.buyer?.id && (
                        <button
                          className="contact-buyer-btn"
                          onClick={() => navigate(`/messages?user=${inquiry.buyer.id}`)}
                        >
                          {t(language, 'marketplace.contactBuyer')}
                        </button>
                      )}
                      {inquiry.status === 'pending' && (
                        <button
                          className="delete-inquiry-btn"
                          onClick={() => handleDeleteInquiry(inquiry.id)}
                        >
                          {t(language, 'common.delete')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accept Offer Confirmation Modal */}
      {showAcceptModal && acceptingOffer && (
        <div className="accept-offer-modal-overlay" onClick={() => {
          setShowAcceptModal(false);
          setAcceptingOffer(null);
        }}>
          <div className="accept-offer-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="accept-offer-modal-close"
              onClick={() => {
                setShowAcceptModal(false);
                setAcceptingOffer(null);
              }}
            >
              ×
            </button>
            <h2>{t(language, 'marketplace.acceptOffer')}</h2>
            <div className="accept-offer-details">
              <p className="accept-offer-question">{t(language, 'marketplace.acceptOfferConfirm')}</p>
              <div className="accept-offer-amount">
                <strong>{t(language, 'marketplace.offerAmount')}:</strong>{' '}
                {formatPrice(acceptingOffer.price_offering, listing.currency)}
              </div>
            </div>
            <div className="accept-offer-disclaimer">
              <h3>{t(language, 'marketplace.importantNotice')}</h3>
              <ul>
                <li>{t(language, 'marketplace.acceptOfferDisclaimer1')}</li>
                <li>{t(language, 'marketplace.acceptOfferDisclaimer2')}</li>
                <li>{t(language, 'marketplace.acceptOfferDisclaimer3')}</li>
                <li>{t(language, 'marketplace.acceptOfferDisclaimer4')}</li>
              </ul>
            </div>
            <div className="accept-offer-modal-actions">
              <button
                className="accept-offer-cancel-btn"
                onClick={() => {
                  setShowAcceptModal(false);
                  setAcceptingOffer(null);
                }}
              >
                {t(language, 'common.cancel')}
              </button>
              <button
                className="accept-offer-confirm-btn"
                onClick={confirmAcceptOffer}
              >
                {t(language, 'marketplace.acceptAndConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

