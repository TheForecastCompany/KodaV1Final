import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './Marketplace.css';
import MyListings from './MyListings';
import MyInquiries from './MyInquiries';

export default function Marketplace() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('explore'); // 'explore' | 'my' | 'inquiries'
  const [filters, setFilters] = useState({
    category: '',
    listingType: '',
    condition: '',
    minPrice: '',
    maxPrice: '',
    searchQuery: '',
    sortBy: 'created_at',
    sortOrder: 'desc'
  });
  const [currentUser, setCurrentUser] = useState(null);

  const fetchListings = useCallback(async () => {
    if (activeView !== 'explore') {
      return; // Only fetch listings for browse view
    }
    
    setLoading(true);
    
    try {
      // First, get active listings (including those with accepted offers)
      let query = supabase
        .from('marketplace_listings')
        .select(`
          *,
          seller:profiles!marketplace_listings_seller_id_fkey(id, name, profile_picture_url),
          category:marketplace_categories!marketplace_listings_category_id_fkey(id, name, slug),
          inquiries:marketplace_inquiries!marketplace_inquiries_listing_id_fkey(id, status)
        `)
        .eq('status', 'active');

    // Apply filters
    if (filters.category) {
      query = query.eq('category_id', filters.category);
    }
    if (filters.listingType) {
      query = query.eq('listing_type', filters.listingType);
    }
    if (filters.condition) {
      query = query.eq('condition', filters.condition);
    }
    if (filters.minPrice && !isNaN(parseFloat(filters.minPrice))) {
      query = query.gte('price', parseFloat(filters.minPrice));
    }
    if (filters.maxPrice && !isNaN(parseFloat(filters.maxPrice))) {
      query = query.lte('price', parseFloat(filters.maxPrice));
    }
    if (filters.searchQuery && filters.searchQuery.trim()) {
      query = query.or(`title.ilike.%${filters.searchQuery}%,description.ilike.%${filters.searchQuery}%`);
    }

    // Apply sorting
    query = query.order(filters.sortBy, { ascending: filters.sortOrder === 'asc' });

      const { data: activeListings, error: activeError } = await query;

      if (activeError) {
        console.error('Error fetching active listings:', activeError);
        setListings([]);
        setLoading(false);
        return;
      }

      // Process listings to add hasAcceptedOffer flag
      const processedListings = (activeListings || []).map(listing => {
        // Check if this listing has any offer_accepted inquiries
        const hasAcceptedOffer = listing.inquiries && listing.inquiries.some(
          inquiry => inquiry.status === 'offer_accepted'
        );
        return {
          ...listing,
          hasAcceptedOffer
        };
      });

      setListings(processedListings);
    } catch (err) {
      console.error('Error in fetchListings:', err);
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [filters, activeView]);

  const fetchCategories = useCallback(async () => {
    const { data, error } = await supabase
      .from('marketplace_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (!error && data) {
      setCategories(data);
    }
  }, []);

  useEffect(() => {
    async function fetchUser() {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
    }
    fetchUser();
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    if (activeView === 'explore') {
      fetchListings();
    }
  }, [fetchListings, activeView]);

  function handleFilterChange(key, value) {
    setFilters(prev => ({ ...prev, [key]: value }));
  }

  function clearFilters() {
    setFilters({
      category: '',
      listingType: '',
      condition: '',
      minPrice: '',
      maxPrice: '',
      searchQuery: '',
      sortBy: 'created_at',
      sortOrder: 'desc'
    });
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

  return (
    <div className="marketplace-container">
      <div className="marketplace-header">
        <h1>{t(language, 'marketplace.title')}</h1>
        <p>{t(language, 'marketplace.subtitle')}</p>
        <div className="marketplace-subtabs">
          <button
            type="button"
            className={`marketplace-subtab ${activeView === 'explore' ? 'active' : ''}`}
            onClick={() => setActiveView('explore')}
          >
            {t(language, 'marketplace.browse')}
          </button>
          {currentUser && (
            <>
              <button
                type="button"
                className={`marketplace-subtab ${activeView === 'my' ? 'active' : ''}`}
                onClick={() => setActiveView('my')}
              >
                {t(language, 'marketplace.sell')}
              </button>
              <button
                type="button"
                className={`marketplace-subtab ${activeView === 'inquiries' ? 'active' : ''}`}
                onClick={() => setActiveView('inquiries')}
              >
                {t(language, 'marketplace.buy')}
              </button>
            </>
          )}
        </div>
      </div>

      {activeView === 'explore' ? (
        <div className="marketplace-content">
          <aside className="marketplace-filters">
            <h2>{t(language, 'marketplace.filters')}</h2>
            
            <div className="filter-group">
              <label>{t(language, 'common.search')}</label>
              <input
                type="text"
                placeholder={t(language, 'marketplace.searchPlaceholder')}
                value={filters.searchQuery}
                onChange={(e) => handleFilterChange('searchQuery', e.target.value)}
                className="filter-input"
              />
            </div>

            <div className="filter-group">
              <label>{t(language, 'marketplace.category')}</label>
              <select
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="filter-select"
              >
                <option value="">{t(language, 'marketplace.allCategories')}</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>{t(language, 'marketplace.type')}</label>
              <select
                value={filters.listingType}
                onChange={(e) => handleFilterChange('listingType', e.target.value)}
                className="filter-select"
              >
                <option value="">{t(language, 'marketplace.allTypes')}</option>
                <option value="sell">{t(language, 'marketplace.sellType')}</option>
                <option value="rent">{t(language, 'marketplace.rentType')}</option>
                <option value="trade">{t(language, 'marketplace.tradeType')}</option>
                <option value="collaboration">{t(language, 'marketplace.collaborationType')}</option>
                <option value="service">{t(language, 'marketplace.serviceType')}</option>
              </select>
            </div>

            <div className="filter-group">
              <label>{t(language, 'marketplace.condition')}</label>
              <select
                value={filters.condition}
                onChange={(e) => handleFilterChange('condition', e.target.value)}
                className="filter-select"
              >
                <option value="">{t(language, 'marketplace.allConditions')}</option>
                <option value="new">{t(language, 'marketplace.newCondition')}</option>
                <option value="like_new">{t(language, 'marketplace.likeNewCondition')}</option>
                <option value="good">{t(language, 'marketplace.goodCondition')}</option>
                <option value="fair">{t(language, 'marketplace.fairCondition')}</option>
                <option value="poor">{t(language, 'marketplace.poorCondition')}</option>
              </select>
            </div>

            <div className="filter-group">
              <label>{t(language, 'marketplace.priceRange')}</label>
              <div className="price-range">
                <input
                  type="number"
                  placeholder={t(language, 'marketplace.minPrice')}
                  value={filters.minPrice}
                  onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                  className="filter-input price-input"
                />
                <span>to</span>
                <input
                  type="number"
                  placeholder={t(language, 'marketplace.maxPrice')}
                  value={filters.maxPrice}
                  onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                  className="filter-input price-input"
                />
              </div>
            </div>

            <div className="filter-group">
              <label>{t(language, 'marketplace.sortBy')}</label>
              <select
                value={filters.sortBy}
                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                className="filter-select"
              >
                <option value="created_at">{t(language, 'marketplace.newestFirst')}</option>
                <option value="price">{t(language, 'marketplace.priceLowToHigh')}</option>
                <option value="price">{t(language, 'marketplace.priceHighToLow')}</option>
                <option value="view_count">{t(language, 'marketplace.mostViews')}</option>
              </select>
            </div>

            <button className="clear-filters-btn" onClick={clearFilters}>
              {t(language, 'marketplace.clearFilters')}
            </button>
          </aside>

          <main className="marketplace-listings">
            {loading ? (
              <div className="loading-state">{t(language, 'marketplace.loadingListings')}</div>
            ) : listings.length === 0 ? (
              <div className="empty-state">
                <p>{t(language, 'marketplace.noListingsFound')}</p>
              </div>
            ) : (
              <div className="listings-grid">
                {listings.map(listing => {
                  const conditionBadge = getConditionBadge(listing.condition);
                  const listingTypeLabels = {
                    sell: t(language, 'marketplace.sellType'),
                    rent: t(language, 'marketplace.rentType'),
                    trade: t(language, 'marketplace.tradeType'),
                    collaboration: t(language, 'marketplace.collaborationType'),
                    service: t(language, 'marketplace.serviceType')
                  };
                  return (
                    <div
                      key={listing.id}
                      className={`listing-card ${listing.hasAcceptedOffer ? 'has-accepted-offer' : ''}`}
                      onClick={() => navigate(`/marketplace/${listing.id}`)}
                    >
                      {listing.images && listing.images.length > 0 ? (
                        <div
                          className="listing-image"
                          style={{ backgroundImage: `url(${listing.images[0]})` }}
                        />
                      ) : (
                        <div className="listing-image placeholder">
                          <span>{t(language, 'common.noResults')}</span>
                        </div>
                      )}
                      <div className="listing-content">
                        <div className="listing-header">
                          <h3>{listing.title}</h3>
                          <div className="listing-badges">
                            {listing.hasAcceptedOffer && (
                              <span className="offer-accepted-badge">
                                {t(language, 'marketplace.offerAccepted')}
                              </span>
                            )}
                            {listing.condition && (
                              <span className={`condition-badge ${conditionBadge.class}`}>
                                {conditionBadge.label}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="listing-price">
                          {formatPrice(listing.price, listing.currency)}
                          {listing.listing_type === 'rent' && <span className="rent-label">/rent</span>}
                        </p>
                        <p className="listing-type">
                          {listingTypeLabels[listing.listing_type] || listing.listing_type}
                        </p>
                        <p className="listing-description">
                          {listing.description.length > 100
                            ? `${listing.description.substring(0, 100)}...`
                            : listing.description}
                        </p>
                        <div className="listing-footer">
                          <span className="listing-location">
                            {listing.location || t(language, 'marketplace.locationNotSpecified')}
                          </span>
                          <span className="listing-views">
                            👁 {t(language, 'marketplace.viewCount', { count: listing.view_count || 0 })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      ) : activeView === 'my' ? (
        <div className="marketplace-my-items">
          <MyListings />
        </div>
      ) : activeView === 'inquiries' ? (
        <div className="marketplace-my-inquiries">
          <MyInquiries />
        </div>
      ) : null}
    </div>
  );
}

