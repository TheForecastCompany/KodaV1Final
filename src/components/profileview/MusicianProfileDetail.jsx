import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import supabase from '../../supabase';
import { createNotification } from '../../utils/notifications';
import FanReviewForm from '../reviews/FanReviewForm';
import ReportModal from '../reports/ReportModal';
import TipModal from '../payment/TipModal';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './MusicianProfileDetail.css';

const isValidUUID = (uuid) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid);

export default function MusicianProfileDetail({ musicianId }) {
  const { id: urlId } = useParams(); // Musician ID from URL (for backward compatibility)
  const navigate = useNavigate();
  const id = musicianId || urlId; // Use prop if provided, otherwise use URL param
  const { language } = useLanguage();
  const { formatDate } = useDateTimeFormat();

  const [musician, setMusician] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState(0);

  const [followingArtists, setFollowingArtists] = useState([]);
  const [followingVenues, setFollowingVenues] = useState([]);

  const [user, setUser] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followProcessing, setFollowProcessing] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const [videos, setVideos] = useState([]);

  useEffect(() => {
    if (!id) {
      setError('No musician ID provided');
      setLoading(false);
      return;
    }

    if (!isValidUUID(id)) {
      setError('Invalid musician ID format');
      setLoading(false);
      return;
    }

    async function loadData() {
      setLoading(true);
      setError(null);

      // Get current user
      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) {
        console.error('Error getting user:', userError.message);
      }
      setUser(currentUser);

      try {
        // Fetch musician profile
        const { data: musicianData, error: musicianError } = await supabase
          .from('profiles')
          .select(`
            id,
            name,
            bio,
            genres,
            instruments,
            availability,
            hourly_rate,
            profile_picture_url
          `)
          .eq('id', id)
          .eq('role', 'musician')
          .single();

        if (musicianError) throw musicianError;
        setMusician(musicianData);

        // Fetch videos
        const { data: videosData, error: videosError } = await supabase
          .from('videos')
          .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
          .eq('musician_id', id)
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(12);

        if (!videosError && videosData) {
          setVideos(videosData);
        }

        // Fetch reviews
        const { data: reviewsData, error: reviewsError } = await supabase
          .from('fan_reviews')
          .select('rating, comment, created_at')
          .eq('reviewee_id', id)
          .eq('reviewee_role', 'musician');

        if (!reviewsError && reviewsData) {
          setReviews(reviewsData);
          if (reviewsData.length > 0) {
            const avg = reviewsData.reduce((sum, r) => sum + r.rating, 0) / reviewsData.length;
            setAvgRating(avg.toFixed(1));
          } else {
            setAvgRating(0);
          }
        }

        // Fetch followed profiles by this musician
        const { data: follows, error: followsError } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', id);

        if (!followsError && follows && follows.length > 0) {
          const followingIds = follows.map(f => f.following_id);

          const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('id, name, role')
            .in('id', followingIds);

          if (!profilesError && profiles) {
            setFollowingArtists(profiles.filter(p => p.role === 'artist'));
            setFollowingVenues(profiles.filter(p => p.role === 'venue'));
          }
        } else {
          setFollowingArtists([]);
          setFollowingVenues([]);
        }

        // Check if current user follows this musician
        if (currentUser) {
          const { data, error: followCheckError } = await supabase
            .from('follows')
            .select('follower_id, following_id')
            .eq('follower_id', currentUser.id)
            .eq('following_id', id)
            .maybeSingle();

          if (followCheckError && followCheckError.code !== 'PGRST116') {
            console.error('Error checking follow status:', followCheckError);
          }
          setIsFollowing(!!data);
        } else {
          setIsFollowing(false);
        }
      } catch (err) {
        setError(err.message || 'Failed to load musician profile');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  async function handleFollowToggle() {
    if (!user) {
      alert(t(language, 'common.error'));
      return;
    }
  
    setFollowProcessing(true);
  
    try {
      if (isFollowing) {
        // Unfollow
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', id);
  
        if (error) {
          console.error('Unfollow error:', error);
          throw error;
        }
        setIsFollowing(false);
      } else {
        // Insert follow record
        const { error } = await supabase
          .from('follows')
          .insert({ follower_id: user.id, following_id: id });
  
        if (error) {
          // If it's a duplicate key error, that's okay - just set following to true
          if (error.code === '23505' || error.message?.includes('duplicate') || error.message?.includes('unique')) {
            setIsFollowing(true);
          } else {
            console.error('Follow error:', error);
            throw error;
          }
        } else {
          setIsFollowing(true);
        }

        // Get follower name for notification
        const { data: followerProfile } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', user.id)
          .single();

        // Create notification for the musician
        await createNotification({
          userId: id,
          type: 'new_follower',
          content: `${followerProfile?.name || 'Someone'} started following you`,
          relatedId: user.id,
          actionUrl: `/fan/${user.id}`,
          priority: 'normal',
          metadata: { follower_id: user.id }
        });
      }
    } catch (err) {
      console.error('Error toggling follow:', err);
      alert(`Failed to update follow status: ${err.message}`);
    } finally {
      setFollowProcessing(false);
    }
  }  

  // Tip modal handler - just opens the modal
  function handleTip() {
    setShowTipModal(true);
  }

  async function handleMessageMusician() {
    if (!id) return;
    setCreating(true);

    try {
      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !currentUser) throw new Error('User not authenticated');

      const { data: existingConvos } = await supabase
        .from('conversations')
        .select('id')
        .contains('participants', [currentUser.id, id]);

      let conversationId;
      if (existingConvos && existingConvos.length > 0) {
        conversationId = existingConvos[0].id;
      } else {
        const { data: newConvo } = await supabase
          .from('conversations')
          .insert([{ participants: [currentUser.id, id], updated_at: new Date() }])
          .select('id')
          .single();

        conversationId = newConvo.id;
      }

      navigate(`/messages/${conversationId}`);
    } catch (err) {
      console.error('Error starting conversation:', err.message);
    } finally {
      setCreating(false);
    }
  }

  // Redirect if invalid UUID (check after all hooks)
  if (id && !isValidUUID(id)) {
    return <Navigate to="/" replace />;
  }

  if (loading) return <p className="loading-text">{t(language, 'common.loading')}</p>;
  if (error) return <p className="error-text">{error}</p>;
  if (!musician) return <p className="error-text">{t(language, 'profile.musicianNotFound')}</p>;

  return (
    <div className="musician-profile">
        <h2>{musician.name}</h2>

        {musician.profile_picture_url && (
          <div className="musician-profile-picture-container">
            <img
              src={musician.profile_picture_url}
              alt={`${musician.name}'s profile`}
              className="musician-profile-picture"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
        )}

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

      <p><strong>📝 {t(language, 'profile.bio')}:</strong> {musician.bio || t(language, 'profile.noBio')}</p>
      <p><strong>🎵 {t(language, 'profile.genres')}:</strong> {musician.genres?.join(', ') || t(language, 'profile.notSpecified')}</p>
      <p><strong>🎸 {t(language, 'profile.instruments')}:</strong> {musician.instruments?.join(', ') || t(language, 'profile.noInstruments')}</p>
      <p><strong>💰 {t(language, 'profile.hourlyRate')}:</strong> {musician.hourly_rate ? `$${musician.hourly_rate.toFixed(2)}` : t(language, 'profile.notSpecified')}</p>

      <p>
        <strong>📅 {t(language, 'profile.availability')}:</strong>
          {musician.availability ? (
            <ul>
              {Object.entries(musician.availability).map(([day, available]) => (
                <li key={day}>
                  {day.charAt(0).toUpperCase() + day.slice(1)}: {available ? t(language, 'profile.available') : t(language, 'profile.notAvailable')}
                </li>
              ))}
            </ul>
          ) : (
          ' ' + t(language, 'profile.notSpecified')
          )}
      </p>

      <p>
        <strong>{t(language, 'profile.followingArtistsLabel')}</strong>{' '}
          {followingArtists.length > 0
          ? followingArtists.map(a => a.name).join(', ')
            : t(language, 'profile.notFollowingArtists')}
      </p>

      <p>
        <strong>{t(language, 'profile.followingVenuesLabel')}</strong>{' '}
          {followingVenues.length > 0
          ? followingVenues.map(v => v.name).join(', ')
            : t(language, 'profile.notFollowingVenues')}
      </p>

        {/* FOLLOW / UNFOLLOW BUTTON */}
        {user && user.id !== id && (
          <button
            className="follow-button"
            onClick={handleFollowToggle}
            disabled={followProcessing}
          >
            {followProcessing
              ? t(language, 'common.loading')
              : isFollowing
              ? t(language, 'profile.unfollow')
              : t(language, 'profile.follow')}
          </button>
        )}

        <button
          className="message-button"
          onClick={handleMessageMusician}
          disabled={creating}
        >
          {creating ? t(language, 'common.loading') : t(language, 'profile.message')}
        </button>

        {/* Virtual Tip Jar Button */}
        <button
          className="tip-button"
          onClick={handleTip}
        >
          {t(language, 'profile.virtualTipJar')}
        </button>

        {/* Report Button - Only show if user is logged in and not viewing their own profile */}
        {user && user.id !== id && (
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
          reportedUserId={id}
          reportedUserName={musician?.name || 'Musician'}
        />

        {/* Tip Modal */}
        <TipModal
          isOpen={showTipModal}
          onClose={() => setShowTipModal(false)}
          musicianId={id}
          musicianName={musician?.name || 'Musician'}
        />

      {/* Fan Review Form */}
      <section className="fan-review-section">
        <h3>{t(language, 'profile.leaveReview', { name: musician.name })}</h3>
        <FanReviewForm
          revieweeId={musician.id}
          revieweeRole="musician"
        />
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
          <h3>{musician.name}'s Videos</h3>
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
