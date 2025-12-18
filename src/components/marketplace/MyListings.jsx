import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './MyListings.css';

export default function MyListings() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [activeListings, setActiveListings] = useState([]);
  const [inactiveListings, setInactiveListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  const fetchListings = useCallback(async (userId) => {
    setLoading(true);
    try {
      // Fetch all listings for the seller
      const { data, error } = await supabase
        .from('marketplace_listings')
        .select(`
          *,
          category:marketplace_categories!marketplace_listings_category_id_fkey(id, name)
        `)
        .eq('seller_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Get listings with payment_sent inquiries (completed transactions)
      const listingIds = (data || []).map(l => l.id);
      let completedListingIds = new Set();
      
      if (listingIds.length > 0) {
        const { data: completedInquiries } = await supabase
          .from('marketplace_inquiries')
          .select('listing_id')
          .in('listing_id', listingIds)
          .eq('status', 'payment_sent');
        
        completedListingIds = new Set(
          (completedInquiries || []).map(i => i.listing_id)
        );
      }
      
      // Separate into active and inactive
      // Active: status is 'active' and no payment_sent inquiries
      // Inactive: status is 'paused', 'sold', or has payment_sent inquiries
      const active = (data || []).filter(listing => 
        listing.status === 'active' && !completedListingIds.has(listing.id)
      );
      
      const inactive = (data || []).filter(listing => 
        listing.status === 'paused' || 
        listing.status === 'sold' || 
        completedListingIds.has(listing.id)
      );
      
      setActiveListings(active);
      setInactiveListings(inactive);
    } catch (err) {
      console.error('Error fetching listings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function fetchUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }
      setCurrentUser(user);
      fetchListings(user.id);
    }
    fetchUser();
  }, [navigate, fetchListings]);

  useEffect(() => {
    if (currentUser) {
      fetchListings(currentUser.id);
    }
  }, [currentUser, fetchListings]);

  async function updateListingStatus(listingId, newStatus) {
    try {
      const { error } = await supabase
        .from('marketplace_listings')
        .update({ status: newStatus })
        .eq('id', listingId);

      if (error) throw error;
      fetchListings(currentUser.id);
    } catch (err) {
      console.error('Error updating listing:', err);
      alert(t(language, 'marketplace.updateStatusFailed'));
    }
  }


  async function deleteListing(listingId) {
    if (!window.confirm(t(language, 'marketplace.confirmDelete'))) {
      return;
    }

    try {
      const { error } = await supabase
        .from('marketplace_listings')
        .delete()
        .eq('id', listingId);

      if (error) throw error;
      // Refresh listings after deletion
      await fetchListings(currentUser.id);
    } catch (err) {
      console.error('Error deleting listing:', err);
      alert(t(language, 'marketplace.deleteFailed'));
    }
  }

  function formatPrice(price, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(price);
  }

  function getStatusBadge(status) {
    const badges = {
      active: { label: t(language, 'marketplace.active'), class: 'status-active' },
      draft: { label: t(language, 'marketplace.draft'), class: 'status-draft' },
      sold: { label: t(language, 'marketplace.sold'), class: 'status-sold' },
      rented: { label: t(language, 'marketplace.rented'), class: 'status-rented' },
      paused: { label: t(language, 'marketplace.paused'), class: 'status-paused' },
      expired: { label: t(language, 'marketplace.expired'), class: 'status-expired' },
      removed: { label: t(language, 'marketplace.removed'), class: 'status-removed' }
    };
    return badges[status] || { label: status, class: '' };
  }

  if (!currentUser) {
    return <div className="loading-state">{t(language, 'common.loading')}</div>;
  }

  function renderListingsTable(listings, showActions = true) {
    if (listings.length === 0) return null;

    const listingTypeLabels = {
      sell: t(language, 'marketplace.sellType'),
      rent: t(language, 'marketplace.rentType'),
      trade: t(language, 'marketplace.tradeType'),
      collaboration: t(language, 'marketplace.collaborationType'),
      service: t(language, 'marketplace.serviceType')
    };

    return (
      <div className="listings-table">
        <table>
          <thead>
            <tr>
              <th>{t(language, 'marketplace.image')}</th>
              <th>{t(language, 'common.title')}</th>
              <th>{t(language, 'marketplace.category')}</th>
              <th>{t(language, 'marketplace.price')}</th>
              <th>{t(language, 'marketplace.type')}</th>
              <th>{t(language, 'common.status')}</th>
              <th>{t(language, 'marketplace.views')}</th>
              <th>{t(language, 'marketplace.inquiries')}</th>
              {showActions && <th>{t(language, 'common.actions')}</th>}
            </tr>
          </thead>
          <tbody>
            {listings.map(listing => {
                const statusBadge = getStatusBadge(listing.status);
                return (
                  <tr key={listing.id}>
                    <td>
                      {listing.images && listing.images.length > 0 ? (
                        <img
                          src={listing.images[0]}
                          alt={listing.title}
                          className="listing-thumbnail"
                        />
                      ) : (
                        <div className="listing-thumbnail placeholder">{t(language, 'marketplace.noImage')}</div>
                      )}
                    </td>
                    <td>
                      <strong>{listing.title}</strong>
                    </td>
                    <td>{listing.category?.name || 'N/A'}</td>
                    <td>{formatPrice(listing.price, listing.currency)}</td>
                    <td className="listing-type-cell">
                      {listingTypeLabels[listing.listing_type] || listing.listing_type}
                    </td>
                    <td>
                      <span className={`status-badge ${statusBadge.class}`}>
                        {statusBadge.label}
                      </span>
                    </td>
                    <td>{listing.view_count || 0}</td>
                    <td>{listing.inquiry_count || 0}</td>
                    {showActions && (
                      <td>
                        <div className="action-buttons">
                          <button
                            className="view-btn"
                            onClick={() => navigate(`/marketplace/${listing.id}`)}
                          >
                            {t(language, 'common.view')}
                          </button>
                          {listing.status !== 'sold' && (
                            <button
                              className="edit-btn"
                              onClick={() => navigate(`/marketplace/edit/${listing.id}`)}
                            >
                              {t(language, 'common.edit')}
                            </button>
                          )}
                          {listing.status === 'active' && (
                            <button
                              className="pause-btn"
                              onClick={() => updateListingStatus(listing.id, 'paused')}
                            >
                              {t(language, 'marketplace.pause')}
                            </button>
                          )}
                          {listing.status === 'paused' && (
                            <button
                              className="activate-btn"
                              onClick={() => updateListingStatus(listing.id, 'active')}
                            >
                              {t(language, 'marketplace.activate')}
                            </button>
                          )}
                          <button
                            className="delete-btn"
                            onClick={() => deleteListing(listing.id)}
                          >
                            {t(language, 'common.delete')}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
    );
  }

  return (
    <div className="my-listings-container">
      <div className="my-listings-header">
        <h1>{t(language, 'marketplace.myListings')}</h1>
      </div>

      {loading ? (
        <div className="loading-state">{t(language, 'marketplace.loadingYourListings')}</div>
      ) : (
        <>
          {/* Active Listings Section */}
          <div className="listings-section">
            <h2 className="listings-section-title">{t(language, 'marketplace.activeListings')}</h2>
            {activeListings.length === 0 ? (
              <div className="empty-state">
                <p>{t(language, 'marketplace.noActiveListings')}</p>
              </div>
            ) : (
              renderListingsTable(activeListings, true)
            )}
          </div>

          {/* Inactive Listings Section */}
          <div className="listings-section">
            <h2 className="listings-section-title">{t(language, 'marketplace.inactiveListings')}</h2>
            {inactiveListings.length === 0 ? (
              <div className="empty-state">
                <p>{t(language, 'marketplace.noInactiveListings')}</p>
              </div>
            ) : (
              renderListingsTable(inactiveListings, true)
            )}
          </div>
        </>
      )}

      <div className="my-listings-cta">
        <div className="my-listings-cta-content">
          <h2>{t(language, 'marketplace.createNewListing')}</h2>
          <p>{t(language, 'marketplace.myListingsCtaDescription')}</p>
        </div>
        <button
          className="create-listing-btn"
          onClick={() => navigate('/marketplace/create')}
        >
          {t(language, 'marketplace.createListing')}
        </button>
      </div>
    </div>
  );
}

