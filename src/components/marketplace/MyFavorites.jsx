import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './MyFavorites.css';

export default function MyFavorites() {
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    async function fetchUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }
      setCurrentUser(user);
      fetchFavorites(user.id);
    }
    fetchUser();
  }, [navigate]);

  async function fetchFavorites(userId) {
    setLoading(true);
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
      setLoading(false);
    }
  }

  async function removeFavorite(favoriteId, listingId) {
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

  function formatPrice(price, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(price);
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

  // Filter out deleted or inactive listings
  const activeFavorites = favorites.filter(fav => fav.listing && fav.listing.status === 'active');

  return (
    <div className="my-favorites-container">
      <div className="my-favorites-header">
        <h1>{t(language, 'marketplace.myFavorites')}</h1>
        <p>{t(language, 'marketplace.myFavoritesDescription')}</p>
      </div>

      {loading ? (
        <div className="loading-state">{t(language, 'marketplace.loadingFavorites')}</div>
      ) : activeFavorites.length === 0 ? (
        <div className="empty-state">
          <p>{t(language, 'marketplace.noFavorites')}</p>
          <button
            className="browse-listings-btn"
            onClick={() => navigate('/marketplace')}
          >
            {t(language, 'marketplace.browseListings')}
          </button>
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
                      removeFavorite(favorite.id, favorite.listing.id);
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
      )}
    </div>
  );
}







