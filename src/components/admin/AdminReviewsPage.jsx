import React, { useEffect, useState, useCallback } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminReviewsPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [activeTab, setActiveTab] = useState('fan');
  const [fanReviews, setFanReviews] = useState([]);
  const [professionalReviews, setProfessionalReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'fan') {
        const { data, error } = await supabase
          .from('fan_reviews')
          .select(`
            *,
            reviewer:profiles!fan_reviews_reviewer_id_fkey(id, name, email),
            reviewee:profiles!fan_reviews_reviewee_id_fkey(id, name, email)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setFanReviews(data || []);
      } else if (activeTab === 'professional') {
        const { data, error } = await supabase
          .from('professional_reviews')
          .select(`
            *,
            reviewer:profiles!professional_reviews_reviewer_id_fkey(id, name, email),
            reviewee:profiles!professional_reviews_reviewee_id_fkey(id, name, email),
            gig:gigs!professional_reviews_gig_id_fkey(id, title)
          `)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setProfessionalReviews(data || []);
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredFanReviews = fanReviews.filter(review => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      review.reviewer?.name?.toLowerCase().includes(query) ||
      review.reviewer?.email?.toLowerCase().includes(query) ||
      review.reviewee?.name?.toLowerCase().includes(query) ||
      review.comment?.toLowerCase().includes(query)
    );
  });

  const filteredProfessionalReviews = professionalReviews.filter(review => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      review.reviewer?.name?.toLowerCase().includes(query) ||
      review.reviewer?.email?.toLowerCase().includes(query) ||
      review.reviewee?.name?.toLowerCase().includes(query) ||
      review.gig?.title?.toLowerCase().includes(query) ||
      review.comment?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.reviews') || 'Reviews Management'}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        {['fan', 'professional'].map(tab => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setSearchQuery('');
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
            {t(language, `admin.${tab}Reviews`) || `${tab.charAt(0).toUpperCase() + tab.slice(1)} Reviews`}
          </button>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder={t(language, 'admin.search') || 'Search...'}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          maxWidth: '400px',
          padding: '0.75rem',
          marginBottom: '1.5rem',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          background: 'var(--bg-elevated)',
          color: 'var(--text-primary)'
        }}
      />

      {/* Fan Reviews */}
      {activeTab === 'fan' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewer</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewee</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Role</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Rating</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Comment</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredFanReviews.map(review => (
                <tr key={review.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{review.reviewer?.name || review.reviewer?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewee?.name || review.reviewee?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewee_role}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ fontWeight: 'bold', color: 'var(--brand-orange)' }}>
                      {'★'.repeat(review.rating || 0)}{'☆'.repeat(5 - (review.rating || 0))} {review.rating}/5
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

      {/* Professional Reviews */}
      {activeTab === 'professional' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Gig</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewer</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Reviewee</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Ratings</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Comment</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredProfessionalReviews.map(review => (
                <tr key={review.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{review.gig?.title || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewer?.name || review.reviewer?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>{review.reviewee?.name || review.reviewee?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem' }}>
                    {review.ratings && (
                      <div style={{ fontSize: '0.85rem' }}>
                        <div>Overall: {review.ratings.overall}/5</div>
                        <div>Sound: {review.ratings.sound_quality}/5</div>
                        <div>Hospitality: {review.ratings.hospitality}/5</div>
                      </div>
                    )}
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

