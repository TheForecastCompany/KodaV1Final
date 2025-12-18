import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import PaymentModal from '../payment/PaymentModal';
import './MyInquiries.css';
import './MyFavorites.css';

export default function MyInquiries() {
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();
  const navigate = useNavigate();
  const [inquiries, setInquiries] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [editingInquiry, setEditingInquiry] = useState(null);
  const [editMessage, setEditMessage] = useState('');
  const [editPriceOffering, setEditPriceOffering] = useState('');
  const [favorites, setFavorites] = useState([]);
  const [loadingFavorites, setLoadingFavorites] = useState(true);
  const [activeTab, setActiveTab] = useState('inquiries'); // 'inquiries' or 'purchases'

  useEffect(() => {
    async function fetchUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }
      setCurrentUser(user);
      fetchInquiries(user.id);
      fetchPurchases(user.id);
      fetchFavorites(user.id);
    }
    fetchUser();
  }, [navigate]);

  // Set up real-time subscription to listen for inquiry status changes
  useEffect(() => {
    if (!currentUser) return;

    const channel = supabase
      .channel(`inquiry-status-changes-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'marketplace_inquiries',
          filter: `buyer_id=eq.${currentUser.id}`
        },
        (payload) => {
          console.log('Inquiry status changed:', payload);
          // Update the specific inquiry in state immediately
          setInquiries(prev => 
            prev.map(inq => 
              inq.id === payload.new.id 
                ? { ...inq, ...payload.new }
                : inq
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser]);


  async function fetchInquiries(userId) {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('marketplace_inquiries')
        .select(`
          *,
          listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(
            id,
            title,
            price,
            currency,
            images,
            seller_id,
            seller:profiles!marketplace_listings_seller_id_fkey(
              id,
              name,
              profile_picture_url,
              role
            )
          )
        `)
        .eq('buyer_id', userId)
        .neq('status', 'payment_sent') // Exclude completed transactions
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInquiries(data || []);
    } catch (err) {
      console.error('Error fetching inquiries:', err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchPurchases(userId) {
    setLoadingPurchases(true);
    try {
      const { data, error } = await supabase
        .from('marketplace_inquiries')
        .select(`
          *,
          listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(
            id,
            title,
            price,
            currency,
            images,
            seller_id,
            status,
            seller:profiles!marketplace_listings_seller_id_fkey(
              id,
              name,
              profile_picture_url,
              role
            )
          )
        `)
        .eq('buyer_id', userId)
        .eq('status', 'payment_sent') // Only completed purchases
        .order('updated_at', { ascending: false }); // Order by when payment was sent

      if (error) throw error;
      setPurchases(data || []);
    } catch (err) {
      console.error('Error fetching purchases:', err);
    } finally {
      setLoadingPurchases(false);
    }
  }

  function formatPrice(price, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(price);
  }

  function formatStatus(status) {
    const statusMap = {
      'pending': t(language, 'marketplace.statusPending'),
      'answered': t(language, 'marketplace.statusAnswered'),
      'closed': t(language, 'marketplace.statusClosed'),
      'offer_accepted': t(language, 'marketplace.statusOfferAccepted'),
      'payment_sent': t(language, 'marketplace.statusPaymentSent')
    };
    return statusMap[status] || status;
  }

  function handleSendPayment(inquiry) {
    setSelectedInquiry(inquiry);
    setShowPaymentModal(true);
  }

  async function handlePaymentClose(paymentSuccess = false) {
    // If payment was successful, update inquiry status to payment_sent and mark listing as sold
    if (paymentSuccess && selectedInquiry) {
      try {
        // Update inquiry status to payment_sent
        const { error: inquiryError } = await supabase
          .from('marketplace_inquiries')
          .update({ status: 'payment_sent' })
          .eq('id', selectedInquiry.id);

        if (inquiryError) {
          console.error('Error updating inquiry status:', inquiryError);
        } else {
          // Mark listing as sold
          if (selectedInquiry.listing_id) {
            const { error: listingError } = await supabase
              .from('marketplace_listings')
              .update({ status: 'sold' })
              .eq('id', selectedInquiry.listing_id);

            if (listingError) {
              console.error('Error updating listing status:', listingError);
            }
          }

          // Refresh inquiries to reflect the updated status (will filter out payment_sent)
          await fetchInquiries(currentUser.id);
          // Refresh purchases to show the newly completed purchase
          await fetchPurchases(currentUser.id);
        }
      } catch (err) {
        console.error('Error in handlePaymentClose:', err);
      }
    }
    setShowPaymentModal(false);
    setSelectedInquiry(null);
  }

  function handleEditInquiry(inquiry) {
    // Don't allow editing if offer is accepted
    if (inquiry.status === 'offer_accepted') {
      return;
    }
    setEditingInquiry(inquiry);
    setEditMessage(inquiry.message);
    setEditPriceOffering(inquiry.price_offering ? inquiry.price_offering.toString() : '');
  }

  function handleCancelEdit() {
    setEditingInquiry(null);
    setEditMessage('');
    setEditPriceOffering('');
  }

  async function handleSaveEdit() {
    if (!editMessage.trim()) {
      alert(t(language, 'marketplace.inquiryMessageRequired'));
      return;
    }

    try {
      const { error } = await supabase
        .from('marketplace_inquiries')
        .update({
          message: editMessage.trim(),
          price_offering: editPriceOffering ? parseFloat(editPriceOffering) : null,
        })
        .eq('id', editingInquiry.id);

      if (error) throw error;

      // Refresh inquiries
      await fetchInquiries(currentUser.id);
      handleCancelEdit();
    } catch (err) {
      console.error('Error updating inquiry:', err);
      alert(t(language, 'marketplace.updateInquiryFailed'));
    }
  }

  async function handleDeleteInquiry(inquiryId) {
    if (!currentUser) {
      alert(t(language, 'common.pleaseLogin'));
      return;
    }

    const inquiry = inquiries.find(i => i.id === inquiryId);
    
    // Prevent deletion if offer is accepted or payment is sent
    if (inquiry?.status === 'offer_accepted') {
      alert(t(language, 'marketplace.cannotDeleteAcceptedOffer'));
      return;
    }
    
    if (inquiry?.status === 'payment_sent') {
      alert(t(language, 'marketplace.cannotDeleteCompletedTransaction'));
      return;
    }

    if (!window.confirm(t(language, 'marketplace.confirmDeleteInquiry'))) {
      return;
    }

    try {
      console.log('Attempting to delete inquiry:', inquiryId);
      const { data, error } = await supabase
        .from('marketplace_inquiries')
        .delete()
        .eq('id', inquiryId)
        .select();

      if (error) {
        console.error('Delete error details:', error);
        throw error;
      }

      console.log('Delete successful:', data);

      // Inquiry count is automatically updated by database trigger

      // Refresh inquiries
      await fetchInquiries(currentUser.id);
    } catch (err) {
      console.error('Error deleting inquiry:', err);
      const errorMessage = err.message || err.code || String(err);
      alert(`${t(language, 'marketplace.deleteInquiryFailed')}: ${errorMessage}`);
    }
  }

  async function fetchFavorites(userId) {
    setLoadingFavorites(true);
    try {
      const { data, error } = await supabase
        .from('marketplace_favorites')
        .select(`
          *,
          listing:marketplace_listings!marketplace_favorites_listing_id_fkey(
            id,
            title,
            price,
            currency,
            images,
            condition,
            location,
            status,
            view_count,
            created_at,
            seller:profiles!marketplace_listings_seller_id_fkey(
              id,
              name,
              profile_picture_url,
              role
            ),
            category:marketplace_categories!marketplace_listings_category_id_fkey(
              id,
              name
            )
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFavorites(data || []);
    } catch (err) {
      console.error('Error fetching favorites:', err);
    } finally {
      setLoadingFavorites(false);
    }
  }

  async function removeFavorite(favoriteId) {
    try {
      const { error } = await supabase
        .from('marketplace_favorites')
        .delete()
        .eq('id', favoriteId);

      if (error) throw error;

      // Remove from local state
      setFavorites(prev => prev.filter(fav => fav.id !== favoriteId));
    } catch (err) {
      console.error('Error removing favorite:', err);
      alert(t(language, 'marketplace.removeFavoriteFailed'));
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

  if (!currentUser) {
    return <div className="loading-state">{t(language, 'common.loading')}</div>;
  }

  return (
    <div className="my-inquiries-container">
      <div className="my-inquiries-header">
        <h1>{t(language, 'marketplace.myInquiries')}</h1>
        <p>{t(language, 'marketplace.myInquiriesDescription')}</p>
      </div>

      {/* Tab Switcher */}
      <div className="inquiries-tabs">
        <button
          className={`inquiry-tab ${activeTab === 'inquiries' ? 'active' : ''}`}
          onClick={() => setActiveTab('inquiries')}
        >
          {t(language, 'marketplace.myInquiries')} ({inquiries.length})
        </button>
        <button
          className={`inquiry-tab ${activeTab === 'purchases' ? 'active' : ''}`}
          onClick={() => setActiveTab('purchases')}
        >
          {t(language, 'marketplace.myPurchases')} ({purchases.length})
        </button>
      </div>

      {/* My Inquiries Tab */}
      {activeTab === 'inquiries' && (
        <>
          {loading ? (
            <div className="loading-state">{t(language, 'marketplace.loadingInquiries')}</div>
          ) : inquiries.length === 0 ? (
            <div className="empty-state">
              <p>{t(language, 'marketplace.noInquiriesSent')}</p>
              <button
                className="browse-listings-btn"
                onClick={() => navigate('/marketplace')}
              >
                {t(language, 'marketplace.browseListings')}
              </button>
            </div>
          ) : (
            <div className="inquiries-grid">
          {inquiries.map((inquiry) => {
            // Skip if this is a purchase (shouldn't happen, but safety check)
            if (inquiry.status === 'payment_sent') return null;
            return (
            <div key={inquiry.id} className="inquiry-card">
              <div className="inquiry-card-header">
                <div className="inquiry-listing-info">
                  {inquiry.listing?.images && inquiry.listing.images.length > 0 ? (
                    <img
                      src={inquiry.listing.images[0]}
                      alt={inquiry.listing.title}
                      className="inquiry-listing-image"
                    />
                  ) : (
                    <div className="inquiry-listing-image placeholder">
                      {t(language, 'marketplace.noImage')}
                    </div>
                  )}
                  <div className="inquiry-listing-details">
                    <h3
                      className="inquiry-listing-title"
                      onClick={() => navigate(`/marketplace/${inquiry.listing_id}`)}
                    >
                      {inquiry.listing?.title || t(language, 'marketplace.listingDeleted')}
                    </h3>
                    {inquiry.listing && (
                      <p className="inquiry-listing-price">
                        {formatPrice(inquiry.listing.price, inquiry.listing.currency)}
                      </p>
                    )}
                  </div>
                </div>
                <span className={`inquiry-status-badge inquiry-status-${inquiry.status}`}>
                  {formatStatus(inquiry.status)}
                </span>
              </div>

              <div className="inquiry-seller-info">
                <div className="seller-label">{t(language, 'marketplace.seller')}:</div>
                <div className="seller-details">
                  {inquiry.listing?.seller?.profile_picture_url ? (
                    <img
                      src={inquiry.listing.seller.profile_picture_url}
                      alt={inquiry.listing.seller.name}
                      className="seller-avatar"
                    />
                  ) : (
                    <div className="seller-avatar-placeholder">
                      {inquiry.listing?.seller?.name?.[0] || '?'}
                    </div>
                  )}
                  <span className="seller-name">
                    {inquiry.listing?.seller?.name || t(language, 'common.unknown')}
                  </span>
                </div>
              </div>

              {editingInquiry?.id === inquiry.id && inquiry.status !== 'offer_accepted' ? (
                <div className="inquiry-edit-form">
                  <div className="inquiry-edit-price-offering">
                    <label htmlFor={`edit-price-${inquiry.id}`}>{t(language, 'marketplace.priceOffering')} ({inquiry.listing?.currency || 'USD'})</label>
                    <input
                      id={`edit-price-${inquiry.id}`}
                      type="number"
                      value={editPriceOffering}
                      onChange={(e) => setEditPriceOffering(e.target.value)}
                      placeholder={t(language, 'marketplace.priceOfferingPlaceholder')}
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <textarea
                    value={editMessage}
                    onChange={(e) => setEditMessage(e.target.value)}
                    placeholder={t(language, 'marketplace.inquiryMessage')}
                    rows="4"
                  />
                  <div className="inquiry-edit-actions">
                    <button onClick={handleCancelEdit} className="cancel-edit-btn">
                      {t(language, 'common.cancel')}
                    </button>
                    <button onClick={handleSaveEdit} className="save-edit-btn">
                      {t(language, 'common.save')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {inquiry.price_offering && (
                    <div className="inquiry-price-offering-section">
                      <div className="inquiry-price-offering-label">{t(language, 'marketplace.yourPriceOffering')}:</div>
                      <div className="inquiry-price-offering-amount">
                        {formatPrice(inquiry.price_offering, inquiry.listing?.currency || 'USD')}
                      </div>
                    </div>
                  )}
                  <div className="inquiry-message-section">
                    <div className="inquiry-message-label">{t(language, 'marketplace.yourMessage')}:</div>
                    <div className="inquiry-message-content">
                      <p>{inquiry.message}</p>
                    </div>
                    <div className="inquiry-date">
                      {t(language, 'marketplace.sentOn')} {formatDate(inquiry.created_at)}
                    </div>
                  </div>
                </>
              )}

              {!editingInquiry || editingInquiry.id !== inquiry.id ? (
                <div className="inquiry-actions">
                  {inquiry.listing && inquiry.status === 'pending' && (
                    <>
                      <button
                        className="view-listing-btn"
                        onClick={() => navigate(`/marketplace/${inquiry.listing_id}`)}
                      >
                        {t(language, 'marketplace.viewListing')}
                      </button>
                      <button
                        className="edit-inquiry-btn"
                        onClick={() => handleEditInquiry(inquiry)}
                      >
                        {t(language, 'common.edit')}
                      </button>
                    </>
                  )}

                  {inquiry.listing && inquiry.status === 'offer_accepted' && (
                    <>
                      <div className="offer-accepted-notice">
                        {t(language, 'marketplace.offerAcceptedProceedPayment')}
                      </div>
                      <button
                        className="view-listing-btn"
                        onClick={() => navigate(`/marketplace/${inquiry.listing_id}`)}
                      >
                        {t(language, 'marketplace.viewListing')}
                      </button>
                      <button
                        className="send-payment-btn"
                        onClick={() => handleSendPayment(inquiry)}
                      >
                        {t(language, 'marketplace.sendPayment')}
                      </button>
                    </>
                  )}

                  {inquiry.listing && inquiry.status !== 'pending' && inquiry.status !== 'offer_accepted' && inquiry.status !== 'payment_sent' && (
                    <>
                      <button
                        className="view-listing-btn"
                        onClick={() => navigate(`/marketplace/${inquiry.listing_id}`)}
                      >
                        {t(language, 'marketplace.viewListing')}
                      </button>
                      <button
                        className="edit-inquiry-btn"
                        onClick={() => handleEditInquiry(inquiry)}
                      >
                        {t(language, 'common.edit')}
                      </button>
                    </>
                  )}

                  {!inquiry.listing && inquiry.status !== 'offer_accepted' && (
                    <button
                      className="edit-inquiry-btn"
                      onClick={() => handleEditInquiry(inquiry)}
                    >
                      {t(language, 'common.edit')}
                    </button>
                  )}

                  {/* Only show delete button for inquiries that can be deleted */}
                  {inquiry.status !== 'offer_accepted' && inquiry.status !== 'payment_sent' && (
                    <button
                      className="delete-inquiry-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteInquiry(inquiry.id);
                      }}
                      type="button"
                    >
                      {t(language, 'common.delete')}
                    </button>
                  )}
                </div>
              ) : null}

              {!inquiry.listing && (
                <div className="listing-deleted-notice">
                  {t(language, 'marketplace.listingNoLongerAvailable')}
                </div>
              )}
            </div>
            );
          })}
            </div>
          )}
        </>
      )}

      {/* My Purchases Tab */}
      {activeTab === 'purchases' && (
        <>
          {loadingPurchases ? (
            <div className="loading-state">{t(language, 'marketplace.loadingPurchases')}</div>
          ) : purchases.length === 0 ? (
            <div className="empty-state">
              <p>{t(language, 'marketplace.noPurchases')}</p>
              <button
                className="browse-listings-btn"
                onClick={() => navigate('/marketplace')}
              >
                {t(language, 'marketplace.browseListings')}
              </button>
            </div>
          ) : (
            <div className="inquiries-grid">
              {purchases.map((purchase) => (
                <div key={purchase.id} className="inquiry-card purchase-card">
                  <div className="inquiry-card-header">
                    <div className="inquiry-listing-info">
                      {purchase.listing?.images && purchase.listing.images.length > 0 ? (
                        <img
                          src={purchase.listing.images[0]}
                          alt={purchase.listing.title}
                          className="inquiry-listing-image"
                        />
                      ) : (
                        <div className="inquiry-listing-image placeholder">
                          {t(language, 'marketplace.noImage')}
                        </div>
                      )}
                      <div className="inquiry-listing-details">
                        <h3
                          className="inquiry-listing-title"
                          onClick={() => navigate(`/marketplace/${purchase.listing_id}`)}
                        >
                          {purchase.listing?.title || t(language, 'marketplace.listingDeleted')}
                        </h3>
                        {purchase.listing && (
                          <p className="inquiry-listing-price">
                            {formatPrice(purchase.price_offering || purchase.listing.price, purchase.listing.currency)}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className={`inquiry-status-badge inquiry-status-payment_sent purchase-badge`}>
                      {t(language, 'marketplace.purchased')}
                    </span>
                  </div>

                  <div className="inquiry-seller-info">
                    <div className="seller-label">{t(language, 'marketplace.seller')}:</div>
                    <div className="seller-details">
                      {purchase.listing?.seller?.profile_picture_url ? (
                        <img
                          src={purchase.listing.seller.profile_picture_url}
                          alt={purchase.listing.seller.name}
                          className="seller-avatar"
                        />
                      ) : (
                        <div className="seller-avatar-placeholder">
                          {purchase.listing?.seller?.name?.[0] || '?'}
                        </div>
                      )}
                      <span className="seller-name">
                        {purchase.listing?.seller?.name || t(language, 'common.unknown')}
                      </span>
                    </div>
                  </div>

                  {purchase.price_offering && (
                    <div className="inquiry-price-offering-section">
                      <div className="inquiry-price-offering-label">{t(language, 'marketplace.purchasePrice')}:</div>
                      <div className="inquiry-price-offering-amount">
                        {formatPrice(purchase.price_offering, purchase.listing?.currency || 'USD')}
                      </div>
                    </div>
                  )}

                  <div className="inquiry-message-section">
                    <div className="inquiry-message-label">{t(language, 'marketplace.yourMessage')}:</div>
                    <div className="inquiry-message-content">
                      <p>{purchase.message}</p>
                    </div>
                    <div className="inquiry-date">
                      {t(language, 'marketplace.purchasedOn')} {formatDate(purchase.updated_at || purchase.created_at)}
                    </div>
                  </div>

                  <div className="inquiry-actions">
                    {purchase.listing && (
                      <button
                        className="view-listing-btn"
                        onClick={() => navigate(`/marketplace/${purchase.listing_id}`)}
                      >
                        {t(language, 'marketplace.viewListing')}
                      </button>
                    )}
                  </div>

                  {!purchase.listing && (
                    <div className="listing-deleted-notice">
                      {t(language, 'marketplace.listingNoLongerAvailable')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* My Favorites Section */}
      <div className="my-favorites-section">
        <div className="my-favorites-header">
          <h2>{t(language, 'marketplace.myFavorites')}</h2>
          <p>{t(language, 'marketplace.myFavoritesDescription')}</p>
        </div>

        {loadingFavorites ? (
          <div className="loading-state">{t(language, 'marketplace.loadingFavorites')}</div>
        ) : (() => {
          const activeFavorites = favorites.filter(fav => fav.listing && fav.listing.status === 'active');
          return activeFavorites.length === 0 ? (
            <div className="empty-state">
              <p>{t(language, 'marketplace.noFavorites')}</p>
            </div>
          ) : (
            <div className="favorites-grid">
              {activeFavorites.map((favorite) => {
                const conditionBadge = getConditionBadge(favorite.listing?.condition);
                return (
                  <div key={favorite.id} className="favorite-card">
                    <div
                      className="favorite-card-image"
                      onClick={() => navigate(`/marketplace/${favorite.listing.id}`)}
                    >
                      {favorite.listing?.images && favorite.listing.images.length > 0 ? (
                        <img
                          src={favorite.listing.images[0]}
                          alt={favorite.listing.title}
                        />
                      ) : (
                        <div className="favorite-image-placeholder">
                          {t(language, 'marketplace.noImage')}
                        </div>
                      )}
                      <button
                        className="remove-favorite-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFavorite(favorite.id);
                        }}
                        aria-label={t(language, 'marketplace.removeFavorite')}
                      >
                        ❤️
                      </button>
                    </div>

                    <div className="favorite-card-content">
                      <div className="favorite-card-header">
                        <h3
                          className="favorite-listing-title"
                          onClick={() => navigate(`/marketplace/${favorite.listing.id}`)}
                        >
                          {favorite.listing?.title}
                        </h3>
                        {favorite.listing?.condition && (
                          <span className={`condition-badge ${conditionBadge.class}`}>
                            {conditionBadge.label}
                          </span>
                        )}
                      </div>

                      <div className="favorite-price-section">
                        <span className="favorite-price">
                          {formatPrice(favorite.listing?.price, favorite.listing?.currency)}
                        </span>
                        {favorite.listing?.location && (
                          <span className="favorite-location">
                            📍 {favorite.listing.location}
                          </span>
                        )}
                      </div>

                      {favorite.listing?.category && (
                        <div className="favorite-category">
                          {favorite.listing.category.name}
                        </div>
                      )}

                      <div className="favorite-meta">
                        <span className="favorite-views">
                          👁 {favorite.listing?.view_count || 0} {t(language, 'marketplace.views')}
                        </span>
                        <span className="favorite-date">
                          {formatDate(favorite.listing?.created_at)}
                        </span>
                      </div>

                      <div className="favorite-actions">
                        <button
                          className="view-listing-btn"
                          onClick={() => navigate(`/marketplace/${favorite.listing.id}`)}
                        >
                          {t(language, 'marketplace.viewListing')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {selectedInquiry && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={handlePaymentClose}
          inquiryId={selectedInquiry.id}
        />
      )}
    </div>
  );
}

