import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import supabase from '../../supabase';
import { createNotification } from '../../utils/notifications';
import FanReviewForm from '../reviews/FanReviewForm';
import ReportModal from '../reports/ReportModal';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './VenueProfileDetail.css';

const isValidUUID = (uuid) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid);

export default function VenueProfileDetail({ venueId }) {
  const { id: urlId } = useParams(); // Venue ID from URL (for backward compatibility)
  const navigate = useNavigate();
  const id = venueId || urlId; // Use prop if provided, otherwise use URL param
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();
  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [videos, setVideos] = useState([]);

  // Fetch venue details & reviews on mount
  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    if (!isValidUUID(id)) {
      setError('Invalid venue ID format');
      setLoading(false);
      return;
    }

    async function fetchVenue() {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .eq('role', 'venue')
        .single();

      if (error) {
        console.error('Error fetching venue profile:', error.message);
        setVenue(null);
      } else {
        setVenue(data);
        checkIfFollowing(data.id);
      }
      setLoading(false);
    }

    async function fetchReviews() {
      const { data, error } = await supabase
        .from('fan_reviews')
        .select('rating, comment, created_at')
        .eq('reviewee_id', id)
        .eq('reviewee_role', 'venue');

      if (!error && data) {
        setReviews(data);
        if (data.length > 0) {
          const avg = data.reduce((sum, r) => sum + r.rating, 0) / data.length;
          setAvgRating(avg.toFixed(1));
        } else {
          setAvgRating(0);
        }
      }
    }

    async function fetchVideos() {
      const { data, error } = await supabase
        .from('videos')
        .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
        .eq('musician_id', id) // Using musician_id field for all user types
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(12);

      if (!error && data) {
        setVideos(data);
      }
    }

    if (id) {
      fetchVenue();
      fetchReviews();
      fetchVideos();
    }
  }, [id]);

  // Check if current user follows this venue
  async function checkIfFollowing(followingId) {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setIsFollowing(false);
        setCurrentUser(null);
        return;
      }

      setCurrentUser(user);

      const { data, error: followCheckError } = await supabase
        .from('follows')
        .select('follower_id, following_id')
        .eq('follower_id', user.id)
        .eq('following_id', followingId)
        .maybeSingle();

      if (followCheckError && followCheckError.code !== 'PGRST116') {
        console.error('Error checking follow status:', followCheckError);
      }
      setIsFollowing(!!data);
    } catch (err) {
      console.error('Error checking follow status:', err.message);
      setIsFollowing(false);
    }
  }

  // Follow venue
  async function handleFollow() {
    if (!venue) return;
    setFollowLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) throw new Error('User not authenticated');

      // Insert follow record
      const { error } = await supabase.from('follows').insert({
        follower_id: user.id,
        following_id: venue.id,
      });

      if (error) throw error;

      setIsFollowing(true);

      // Get follower name for notification
      const { data: followerProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();

      // Create notification for the venue owner
      await createNotification({
        userId: venue.id,
        type: 'new_follower',
        content: `${followerProfile?.name || 'Someone'} started following you`,
        relatedId: user.id,
        actionUrl: `/fan/${user.id}`,
        priority: 'normal',
        metadata: { follower_id: user.id }
      });
    } catch (err) {
      console.error('Error following venue:', err.message);
      // Optionally, show user feedback here
    } finally {
      setFollowLoading(false);
    }
  }

  // Unfollow venue
  async function handleUnfollow() {
    if (!venue) return;
    setFollowLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) throw new Error('User not authenticated');

      // Delete follow record
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', venue.id);

      if (error) throw error;

      setIsFollowing(false);
    } catch (err) {
      console.error('Error unfollowing venue:', err.message);
      // Optionally, show user feedback here
    } finally {
      setFollowLoading(false);
    }
  }

  // Existing message venue handler
  async function handleMessageVenue() {
    if (!id) {
      console.log('[DEBUG] handleMessageVenue - No venue ID provided');
      return;
    }
    
    console.log('[DEBUG] handleMessageVenue - START', {
      timestamp: new Date().toISOString(),
      venueId: id
    });
    
    setCreating(true);

    try {
      console.log('[DEBUG] Step 1: Getting current user...');
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      console.log('[DEBUG] Step 1 Result:', {
        hasUser: !!user,
        userId: user?.id,
        userError: userError ? {
          message: userError.message,
          status: userError.status,
          name: userError.name
        } : null
      });

      if (userError || !user) {
        console.error('[DEBUG] User authentication failed');
        throw new Error('User not authenticated');
      }

      console.log('[DEBUG] Step 2: Checking for existing conversations...', {
        userId: user.id,
        venueId: id
      });
      
      const { data: existingConvos, error: existingConvosError } = await supabase
        .from('conversations')
        .select('id')
        .contains('participants', [user.id, id]);

      console.log('[DEBUG] Step 2 Result:', {
        hasData: !!existingConvos,
        dataLength: existingConvos?.length,
        existingConvos: existingConvos,
        error: existingConvosError ? {
          message: existingConvosError.message,
          details: existingConvosError.details,
          hint: existingConvosError.hint,
          code: existingConvosError.code,
          fullError: JSON.stringify(existingConvosError, Object.getOwnPropertyNames(existingConvosError))
        } : null
      });

      if (existingConvosError) {
        console.error('[DEBUG] Error checking existing conversations:', existingConvosError);
        if (existingConvosError.message && existingConvosError.message.includes('users')) {
          console.error('[DEBUG] ⚠️ EXISTING CONVOS QUERY ERROR MENTIONS "users"!');
        }
        throw existingConvosError;
      }

      let conversationId;
      if (existingConvos && existingConvos.length > 0) {
        conversationId = existingConvos[0].id;
        console.log('[DEBUG] Step 3: Using existing conversation:', conversationId);
      } else {
        console.log('[DEBUG] Step 3: Creating new conversation...', {
          participants: [user.id, id]
        });
        
        const { data: newConvo, error: newConvoError } = await supabase
          .from('conversations')
          .insert([{ participants: [user.id, id], updated_at: new Date() }])
          .select('id')
          .single();

        console.log('[DEBUG] Step 3 Result:', {
          hasData: !!newConvo,
          conversationId: newConvo?.id,
          error: newConvoError ? {
            message: newConvoError.message,
            details: newConvoError.details,
            hint: newConvoError.hint,
            code: newConvoError.code,
            status: newConvoError.status,
            statusText: newConvoError.statusText,
            name: newConvoError.name,
            stack: newConvoError.stack,
            fullError: JSON.stringify(newConvoError, Object.getOwnPropertyNames(newConvoError))
          } : null
        });

        if (newConvoError) {
          console.error('[DEBUG] Error creating conversation:', newConvoError);
          if (newConvoError.message && newConvoError.message.includes('users')) {
            console.error('[DEBUG] ⚠️ CREATE CONVERSATION ERROR MENTIONS "users"!');
            console.error('[DEBUG] This suggests a database trigger or RLS policy is referencing a "users" table');
          }
          throw newConvoError;
        }

        if (!newConvo || !newConvo.id) {
          console.error('[DEBUG] No conversation ID returned');
          throw new Error('Failed to create conversation');
        }

        conversationId = newConvo.id;
        console.log('[DEBUG] Conversation created successfully:', conversationId);
        
        // Now add participants
        console.log('[DEBUG] Step 4: Adding conversation participants...');
        const { error: participantsError } = await supabase
          .from('conversation_participants')
          .insert([
            { conversation_id: conversationId, user_id: user.id },
            { conversation_id: conversationId, user_id: id }
          ]);

        console.log('[DEBUG] Step 4 Result:', {
          error: participantsError ? {
            message: participantsError.message,
            details: participantsError.details,
            hint: participantsError.hint,
            code: participantsError.code,
            fullError: JSON.stringify(participantsError, Object.getOwnPropertyNames(participantsError))
          } : null
        });

        if (participantsError) {
          console.error('[DEBUG] Error adding participants:', participantsError);
          if (participantsError.message && participantsError.message.includes('users')) {
            console.error('[DEBUG] ⚠️ ADD PARTICIPANTS ERROR MENTIONS "users"!');
          }
          throw participantsError;
        }
        
        console.log('[DEBUG] Participants added successfully');
      }

      console.log('[DEBUG] handleMessageVenue - SUCCESS, navigating to:', `/messages/${conversationId}`);
      navigate(`/messages/${conversationId}`);
    } catch (err) {
      console.error('[DEBUG] handleMessageVenue - ERROR CAUGHT:', {
        errorType: typeof err,
        errorConstructor: err?.constructor?.name,
        message: err.message,
        name: err.name,
        stack: err.stack,
        fullError: err,
        errorString: String(err),
        errorJSON: JSON.stringify(err, Object.getOwnPropertyNames(err), 2)
      });
      
      if (err.message && err.message.includes('users')) {
        console.error('[DEBUG] ⚠️ ERROR MESSAGE CONTAINS "users"!');
        console.error('[DEBUG] This suggests a database trigger, function, or RLS policy is referencing a "users" table');
      }
    } finally {
      setCreating(false);
      console.log('[DEBUG] handleMessageVenue - END');
    }
  }

  // Redirect if invalid UUID (check after all hooks)
  if (id && !isValidUUID(id)) {
    return <Navigate to="/" replace />;
  }

  if (loading) return <p className="loading-text">{t(language, 'common.loading')}</p>;
  if (error) return <p className="error-text">{error}</p>;
  if (!venue) return <p className="error-text">{t(language, 'profile.venueNotFound')}</p>;

  return (
    <div className="venue-profile">
      {venue.profile_picture_url && (
        <div className="venue-profile-picture-container">
          <img
            src={venue.profile_picture_url}
            alt={venue.name || t(language, 'profile.unnamedVenue')}
            className="venue-profile-picture"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>
      )}
      <h2 className="venue-name">{venue.venue_name || venue.name || t(language, 'profile.unnamedVenue')}</h2>
      <p><strong>📍 {t(language, 'profile.location')}:</strong> {venue.location || 'N/A'}</p>
      <p><strong>📝 {t(language, 'profile.bio')}:</strong> {venue.bio || t(language, 'profile.noBio')}</p>
      <p><strong>👥 {t(language, 'profile.venueCapacity')}:</strong> {venue.capacity || t(language, 'profile.unknown')}</p>
      <p><strong>🎵 {t(language, 'profile.genres')}:</strong> {venue.genres || 'Any'}</p>
      <p><strong>📞 {t(language, 'profile.contact')}:</strong> {venue.contact || t(language, 'profile.noContact')}</p>

      {/* Follow/Unfollow Button */}
      <button
        className={`follow-button ${isFollowing ? 'following' : ''}`}
        onClick={isFollowing ? handleUnfollow : handleFollow}
        disabled={followLoading}
        aria-pressed={isFollowing}
      >
        {followLoading ? t(language, 'common.loading') : isFollowing ? t(language, 'profile.following') : t(language, 'profile.follow')}
      </button>

      {/* Rating Summary */}
      <div className="rating-summary">
        {reviews.length > 0 ? (
          <>
            <span className="avg-stars">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={i <= Math.round(avgRating) ? 'star filled' : 'star'}>
                  ★
                </span>
              ))}
            </span>
            <p>{avgRating} {t(language, 'reviews.totalReviews', { count: reviews.length })}</p>
          </>
        ) : (
          <p>{t(language, 'reviews.noReviews')}</p>
        )}
      </div>

      <button
        className="message-button"
        onClick={handleMessageVenue}
        disabled={creating}
      >
        {creating ? t(language, 'common.loading') : t(language, 'profile.message')}
      </button>

      {/* Report Button - Only show if user is logged in and not viewing their own profile */}
      {currentUser && currentUser.id !== venue?.id && (
        <button
          className="report-button"
          onClick={() => setShowReportModal(true)}
        >
          {t(language, 'profile.report')}
        </button>
      )}

      {/* Report Modal */}
      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        reportedUserId={venue?.id}
        reportedUserName={venue?.name || 'Venue'}
      />

      {/* Fan Review Form */}
      <section className="fan-review-section">
        <h3>{t(language, 'profile.leaveReview', { name: venue.name })}</h3>
        <FanReviewForm revieweeId={venue.id} revieweeRole="venue" />
      </section>

      {/* Fan Reviews */}
      <section className="fan-reviews-section">
        <h3>{t(language, 'profile.fanReviews')}</h3>
        {reviews.length > 0 ? (
          <ul>
            {reviews.map((review, index) => (
              <li key={index} className="fan-review">
                <div className="review-rating">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span key={i} className={i <= review.rating ? 'star filled' : 'star'}>
                      ★
                    </span>
                  ))}
                </div>
                <p><strong>{t(language, 'profile.comment')}:</strong> {review.comment || t(language, 'profile.noComment')}</p>
                <p><small>{t(language, 'profile.reviewedOn', { date: formatDate(review.created_at) })}</small></p>
              </li>
            ))}
          </ul>
        ) : (
          <p>{t(language, 'profile.noFanReviews')}</p>
        )}
      </section>

      {/* Videos Section */}
      {videos.length > 0 && (
        <section className="profile-videos-section" style={{ marginTop: '2rem' }}>
          <h3>{venue.name || t(language, 'profile.unnamedVenue')}'s Videos</h3>
          <div className="videos-grid">
            {videos.map(v => (
              <div key={v.id} className="video-item">
                <strong>{v.title}</strong>
                {v.api_video_id ? (
                  <div className="video-preview">
                    <img 
                      src={v.thumbnail_url || `https://vod.api.video/vod/${v.api_video_id}/thumbnail.jpg`} 
                      alt={v.title}
                      className="video-thumbnail"
                      onClick={() => window.open(`/videofeed`, '_blank')}
                      style={{ cursor: 'pointer' }}
                    />
                    <span className="video-badge">api.video</span>
                  </div>
                ) : v.src ? (
                  <video src={v.src} controls className="video-player" />
                ) : null}
                {v.description && <p className="video-item-description">{v.description}</p>}
                {v.view_count !== null && v.view_count !== undefined && (
                  <p className="video-item-meta">
                    {v.view_count} {v.view_count === 1 ? 'view' : 'views'}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

