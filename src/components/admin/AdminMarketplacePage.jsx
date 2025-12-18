import React, { useEffect, useState, useCallback } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminMarketplacePage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [activeTab, setActiveTab] = useState('listings');
  const [listings, setListings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'listings') {
        const { data, error } = await supabase
          .from('marketplace_listings')
          .select(`
            *,
            seller:profiles!marketplace_listings_seller_id_fkey(id, name, email),
            category:marketplace_categories!marketplace_listings_category_id_fkey(id, name)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setListings(data || []);
      } else if (activeTab === 'inquiries') {
        const { data, error } = await supabase
          .from('marketplace_inquiries')
          .select(`
            *,
            listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(id, title),
            buyer:profiles!marketplace_inquiries_buyer_id_fkey(id, name, email)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setInquiries(data || []);
      } else if (activeTab === 'orders') {
        const { data, error } = await supabase
          .from('marketplace_orders')
          .select(`
            *,
            listing:marketplace_listings!marketplace_orders_listing_id_fkey(id, title),
            buyer:profiles!marketplace_orders_buyer_id_fkey(id, name, email),
            seller:profiles!marketplace_orders_seller_id_fkey(id, name, email)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setOrders(data || []);
      } else if (activeTab === 'reviews') {
        const { data, error } = await supabase
          .from('marketplace_reviews')
          .select(`
            *,
            listing:marketplace_listings!marketplace_reviews_listing_id_fkey(id, title),
            reviewer:profiles!marketplace_reviews_reviewer_id_fkey(id, name, email),
            reviewee:profiles!marketplace_reviews_reviewee_id_fkey(id, name, email)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setReviews(data || []);
      }
    } catch (error) {
      console.error('Error fetching marketplace data:', error);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredListings = listings.filter(listing => {
    if (statusFilter !== 'all' && listing.status !== statusFilter) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      listing.title?.toLowerCase().includes(query) ||
      listing.description?.toLowerCase().includes(query) ||
      listing.seller?.name?.toLowerCase().includes(query) ||
      listing.seller?.email?.toLowerCase().includes(query)
    );
  });

  const filteredInquiries = inquiries.filter(inquiry => {
    if (statusFilter !== 'all' && inquiry.status !== statusFilter) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      inquiry.listing?.title?.toLowerCase().includes(query) ||
      inquiry.buyer?.name?.toLowerCase().includes(query) ||
      inquiry.buyer?.email?.toLowerCase().includes(query) ||
      inquiry.message?.toLowerCase().includes(query)
    );
  });

  const filteredOrders = orders.filter(order => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      order.listing?.title?.toLowerCase().includes(query) ||
      order.order_number?.toLowerCase().includes(query) ||
      order.buyer?.name?.toLowerCase().includes(query) ||
      order.seller?.name?.toLowerCase().includes(query)
    );
  });

  const filteredReviews = reviews.filter(review => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      review.listing?.title?.toLowerCase().includes(query) ||
      review.reviewer?.name?.toLowerCase().includes(query) ||
      review.comment?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.marketplace') || 'Marketplace Management'}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        {['listings', 'inquiries', 'orders', 'reviews'].map(tab => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setSearchQuery('');
              setStatusFilter('all');
            }}
            style={{
              padding: '0.75rem 1.5rem',
              background: activeTab === tab ? 'var(--brand-orange)' : 'transparent',
              color: activeTab === tab ? 'white' : 'var(--text-primary)',
              border: 'none',
              borderBottom: activeTab === tab ? '3px solid var(--brand-orange)' : '3px solid transparent',
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'all 0.2s ease'
            }}
          >
            {t(language, `admin.marketplace${tab.charAt(0).toUpperCase() + tab.slice(1)}`) || tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Search and Filters */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder={t(language, 'admin.search') || 'Search...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            minWidth: '200px',
            padding: '0.75rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        />
        {(activeTab === 'listings' || activeTab === 'inquiries' || activeTab === 'orders') && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: '0.75rem',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)'
            }}
          >
            <option value="all">{t(language, 'admin.all')}</option>
            {activeTab === 'listings' && (
              <>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="sold">Sold</option>
                <option value="paused">Paused</option>
              </>
            )}
            {activeTab === 'inquiries' && (
              <>
                <option value="pending">Pending</option>
                <option value="answered">Answered</option>
                <option value="closed">Closed</option>
              </>
            )}
            {activeTab === 'orders' && (
              <>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="completed">Completed</option>
              </>
            )}
          </select>
        )}
      </div>

      {/* Listings Tab */}
      {activeTab === 'listings' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Title</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Seller</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Category</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Price</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Status</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredListings.map(listing => (
                <tr key={listing.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{listing.title}</td>
                  <td style={{ padding: '1rem' }}>{listing.seller?.name || listing.seller?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{listing.category?.name || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>${listing.price} {listing.currency}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      padding: '0.25rem 0.75rem',
                      borderRadius: '12px',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      background: listing.status === 'active' ? '#4caf50' : listing.status === 'sold' ? '#2196f3' : '#757575',
                      color: 'white'
                    }}>
                      {listing.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(listing.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inquiries Tab */}
      {activeTab === 'inquiries' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Listing</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Buyer</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Message</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Price Offering</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Status</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredInquiries.map(inquiry => (
                <tr key={inquiry.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{inquiry.listing?.title || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{inquiry.buyer?.name || inquiry.buyer?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem', maxWidth: '300px' }}>
                    {inquiry.message?.length > 50 ? inquiry.message.slice(0, 50) + '...' : inquiry.message}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {inquiry.price_offering ? `$${inquiry.price_offering}` : '-'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      padding: '0.25rem 0.75rem',
                      borderRadius: '12px',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      background: inquiry.status === 'pending' ? '#ff9800' : inquiry.status === 'answered' ? '#4caf50' : '#757575',
                      color: 'white'
                    }}>
                      {inquiry.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(inquiry.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Order #</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Listing</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Buyer</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Seller</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Amount</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Status</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map(order => (
                <tr key={order.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{order.order_number}</td>
                  <td style={{ padding: '1rem' }}>{order.listing?.title || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{order.buyer?.name || order.buyer?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{order.seller?.name || order.seller?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>${order.total_amount} {order.currency}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{
                      padding: '0.25rem 0.75rem',
                      borderRadius: '12px',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      background: order.status === 'completed' ? '#4caf50' : order.status === 'pending' ? '#ff9800' : '#757575',
                      color: 'white'
                    }}>
                      {order.status}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(order.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reviews Tab */}
      {activeTab === 'reviews' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Listing</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewer</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewee</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Rating</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Comment</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredReviews.map(review => (
                <tr key={review.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{review.listing?.title || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewer?.name || review.reviewer?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewee?.name || review.reviewee?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ fontWeight: 'bold', color: 'var(--brand-orange)' }}>
                      {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} {review.rating}/5
                    </span>
                  </td>
                  <td style={{ padding: '1rem', maxWidth: '300px' }}>
                    {review.comment?.length > 50 ? review.comment.slice(0, 50) + '...' : review.comment || '-'}
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(review.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

