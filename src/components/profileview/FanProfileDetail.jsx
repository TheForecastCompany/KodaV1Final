import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import supabase from '../../supabase';
import { createNotification } from '../../utils/notifications';
import ReportModal from '../reports/ReportModal';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './FanProfileDetail.css';

const isValidUUID = (uuid) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid);

export default function FanProfileDetail({ fanId }) {
  const { id: urlId } = useParams(); // Fan ID from URL (for backward compatibility)
  const navigate = useNavigate();
  const id = fanId || urlId; // Use prop if provided, otherwise use URL param
  const { language } = useLanguage();

  const [profile, setProfile] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false); // for messaging button
  const [showReportModal, setShowReportModal] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [videos, setVideos] = useState([]);

  // Get current user ID on mount
  useEffect(() => {
    async function getCurrentUser() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const me = session?.user?.id;
        if (me) {
          setCurrentUserId(me);
        }
      } catch (err) {
        // Silently fail - user just won't see report button
        console.log('Could not get current user:', err);
      }
    }
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (!id) {
      setError('No profile ID provided');
      setLoading(false);
      return;
    }

    if (!isValidUUID(id)) {
      setError('Invalid profile ID format');
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);

      try {
        // Fetch fan profile excluding address for privacy
        const { data: prof, error: profErr } = await supabase
          .from('profiles')
          .select('id, name, bio, favorite_genres, profile_picture_url, role')
          .eq('id', id)
          .single();
        if (profErr) throw profErr;

        setProfile(prof);

        // Fetch videos
        const { data: videosData, error: videosError } = await supabase
          .from('videos')
          .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
          .eq('musician_id', id) // Using musician_id field for all user types
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(12);

        if (!videosError && videosData) {
          setVideos(videosData);
        }

        // Check follow status if user is logged in
        if (currentUserId) {
          const { data: followData, error: followErr } = await supabase
            .from('follows')
            .select('follower_id, following_id')
            .eq('follower_id', currentUserId)
            .eq('following_id', id)
            .maybeSingle();
          if (followErr && followErr.code !== 'PGRST116') {
            // Only log if it's not a "not found" error
            console.error('Error checking follow status:', followErr);
          }
          setIsFollowing(!!followData);
        }
      } catch (err) {
        console.error(err);
        setError(err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, currentUserId]);

  async function toggleFollow() {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const me = session?.user?.id;
      if (!me) throw new Error('Not logged in');

      if (isFollowing) {
        const { error: deleteError } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', me)
          .eq('following_id', id);
        
        if (deleteError) throw deleteError;
      } else {
        const { error: insertError } = await supabase
          .from('follows')
          .insert({ follower_id: me, following_id: id });
        
        if (insertError) {
          // If it's a duplicate key error, that's okay - just set following to true
          if (insertError.code === '23505' || insertError.message?.includes('duplicate') || insertError.message?.includes('unique')) {
            setIsFollowing(true);
            return;
          }
          throw insertError;
        }

        // Get follower name for notification
        const { data: followerProfile } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', me)
          .single();

        // Create notification for the person being followed
        await createNotification({
          userId: id,
          type: 'new_follower',
          content: `${followerProfile?.name || 'Someone'} started following you`,
          relatedId: me,
          actionUrl: `/fan/${me}`,
          priority: 'normal',
          metadata: { follower_id: me }
        });
      }

      setIsFollowing(!isFollowing);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error updating follow status');
    } finally {
      setLoading(false);
    }
  }

  async function handleMessageFan() {
    if (!id) return;
    console.log('[DEBUG] handleMessageFan - START', {
      timestamp: new Date().toISOString(),
      fanId: id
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
        fanId: id
      });

      const { data: existingConvos, error: convoError } = await supabase
        .from('conversations')
        .select('id')
        .contains('participants', [user.id, id]);

      console.log('[DEBUG] Step 2 Result:', {
        hasData: !!existingConvos,
        dataLength: existingConvos?.length,
        error: convoError ? {
          message: convoError.message,
          details: convoError.details,
          hint: convoError.hint,
          code: convoError.code,
          fullError: JSON.stringify(convoError, Object.getOwnPropertyNames(convoError))
        } : null
      });

      if (convoError) {
        console.error('[DEBUG] Error checking existing conversations:', convoError);
        if (convoError.message && convoError.message.includes('users')) {
          console.error('[DEBUG] ⚠️ EXISTING CONVOS QUERY ERROR MENTIONS "users"!');
        }
        throw convoError;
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
          .insert([
            {
              participants: [user.id, id],
              last_message_preview: null,
              updated_at: new Date().toISOString(),
            },
          ])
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
      }

      console.log('[DEBUG] Step 4: Checking existing participants...');
      const { data: existingParticipants, error: participantsError } = await supabase
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conversationId);

      console.log('[DEBUG] Step 4 Result:', {
        hasData: !!existingParticipants,
        dataLength: existingParticipants?.length,
        existingUserIds: existingParticipants?.map((p) => p.user_id),
        error: participantsError ? {
          message: participantsError.message,
          details: participantsError.details,
          hint: participantsError.hint,
          code: participantsError.code,
          fullError: JSON.stringify(participantsError, Object.getOwnPropertyNames(participantsError))
        } : null
      });

      if (participantsError) {
        console.error('[DEBUG] Error checking participants:', participantsError);
        if (participantsError.message && participantsError.message.includes('users')) {
          console.error('[DEBUG] ⚠️ CHECK PARTICIPANTS ERROR MENTIONS "users"!');
        }
        throw participantsError;
      }

      const existingUserIds = existingParticipants.map((p) => p.user_id);
      const newParticipants = [];

      if (!existingUserIds.includes(user.id)) {
        newParticipants.push({ conversation_id: conversationId, user_id: user.id });
      }
      if (!existingUserIds.includes(id)) {
        newParticipants.push({ conversation_id: conversationId, user_id: id });
      }

      if (newParticipants.length > 0) {
        console.log('[DEBUG] Step 5: Adding new participants...', newParticipants);
        const { error: insertError } = await supabase
          .from('conversation_participants')
          .insert(newParticipants);

        console.log('[DEBUG] Step 5 Result:', {
          error: insertError ? {
            message: insertError.message,
            details: insertError.details,
            hint: insertError.hint,
            code: insertError.code,
            fullError: JSON.stringify(insertError, Object.getOwnPropertyNames(insertError))
          } : null
        });

        if (insertError) {
          console.error('[DEBUG] Error inserting participants:', insertError);
          if (insertError.message && insertError.message.includes('users')) {
            console.error('[DEBUG] ⚠️ INSERT PARTICIPANTS ERROR MENTIONS "users"!');
          }
          throw insertError;
      }

        console.log('[DEBUG] Participants added successfully');
      } else {
        console.log('[DEBUG] Step 5: All participants already exist, skipping insert');
      }

      console.log('[DEBUG] handleMessageFan - SUCCESS, navigating to:', `/messages/${conversationId}`);
      navigate(`/messages/${conversationId}`);
    } catch (err) {
      console.error('[DEBUG] handleMessageFan - ERROR CAUGHT:', {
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
      
      setError(err.message || 'Failed to start conversation');
    } finally {
      setCreating(false);
      console.log('[DEBUG] handleMessageFan - END');
    }
  }

  // Redirect if invalid UUID (check after all hooks)
  if (id && !isValidUUID(id)) {
    return <Navigate to="/" replace />;
  }

  if (loading) return <p className="loading-text">{t(language, 'common.loading')}</p>;
  if (error) return <p className="error-text">{t(language, 'common.error')}: {error}</p>;
  if (!profile) return <p className="error-text">Fan not found.</p>;

  return (
    <div className="fan-profile-container">
      <h2 className="fan-profile-name">{profile.name}</h2>
      <img
        src={profile.profile_picture_url || '/default-avatar.png'}
        alt={profile.name}
        className="fan-profile-avatar"
      />
      <p><strong>📝 {t(language, 'profile.bio')}:</strong> {profile.bio || t(language, 'profile.noBio')}</p>
      <p><strong>🎵 {t(language, 'profile.favoriteGenres')}:</strong> {profile.favorite_genres?.length ? profile.favorite_genres.join(', ') : '—'}</p>

        <button
          className="fan-follow-button"
          onClick={toggleFollow}
          disabled={loading}
        >
        {loading ? t(language, 'common.loading') : isFollowing ? t(language, 'profile.unfollow') : t(language, 'profile.follow')}
        </button>

        <button
          className="fan-message-button"
          onClick={handleMessageFan}
          disabled={creating}
        >
          {creating ? t(language, 'common.loading') : t(language, 'profile.message')}
        </button>

        <button
          className="fan-followers-button"
          onClick={() => navigate(`/fan/${id}/followers`)}
          disabled={loading}
        >
          {t(language, 'profile.followers')}
        </button>

        <button
          className="fan-following-button"
          onClick={() => navigate(`/fan/${id}/following`)}
          disabled={loading}
        >
          {t(language, 'profile.following')}
        </button>

        {/* Report Button - Only show if user is logged in and not viewing their own profile */}
        {currentUserId && currentUserId !== id && (
          <button
            className="fan-report-button"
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
          reportedUserName={profile?.name || 'User'}
        />

        {/* Videos Section */}
        {videos.length > 0 && (
          <section className="profile-videos-section" style={{ marginTop: '2rem' }}>
            <h3>{profile.name}'s Videos</h3>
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






