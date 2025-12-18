import React, { useState, useEffect, useRef } from 'react';
import { FiX, FiSend } from 'react-icons/fi';
import supabase from '../../supabase';
import './VideoComments.css';

export default function VideoComments({ videoId, isOpen, onClose, onCommentAdded }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfiles, setUserProfiles] = useState({});
  const commentsEndRef = useRef(null);
  const inputRef = useRef(null);

  // Get current user
  useEffect(() => {
    async function getCurrentUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
      }
    }
    getCurrentUser();
  }, []);

  // Fetch comments
  useEffect(() => {
    if (!videoId || !isOpen) return;

    async function fetchComments() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('video_comments')
          .select('id, comment, created_at, user_id, is_deleted')
          .eq('video_id', videoId)
          .eq('is_deleted', false)
          .order('created_at', { ascending: true });

        if (error) throw error;

        setComments(data || []);

        // Fetch user profiles
        const userIds = [...new Set((data || []).map(c => c.user_id).filter(Boolean))];
        if (userIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, name, profile_picture_url')
            .in('id', userIds);
          
          if (profiles) {
            const profileMap = {};
            profiles.forEach(p => {
              profileMap[p.id] = p;
            });
            setUserProfiles(profileMap);
          }
        }
      } catch (err) {
        console.error('Error fetching comments:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchComments();
  }, [videoId, isOpen]);

  // Auto-scroll to bottom when new comments are added
  useEffect(() => {
    if (commentsEndRef.current) {
      commentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments]);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Handle comment submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !currentUser || submitting) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('video_comments')
        .insert({
          video_id: videoId,
          user_id: currentUser.id,
          comment: newComment.trim(),
        })
        .select()
        .single();

      if (error) throw error;

      // Fetch user profile for new comment
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, name, profile_picture_url')
        .eq('id', currentUser.id)
        .single();

      if (profile) {
        setUserProfiles(prev => ({ ...prev, [profile.id]: profile }));
      }

      setComments(prev => [...prev, data]);
      setNewComment('');
      
      // Notify parent component to update comment count
      if (onCommentAdded) {
        onCommentAdded();
      }
    } catch (err) {
      console.error('Error submitting comment:', err);
      alert('Failed to post comment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Format time ago
  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    // For older dates, show month and day
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    return `${month} ${day}`;
  };

  if (!isOpen) return null;

  return (
    <div className="video-comments-overlay" onClick={onClose}>
      <div className="video-comments-panel" onClick={(e) => e.stopPropagation()}>
        <div className="video-comments-header">
          <h3>Comments</h3>
          <button className="video-comments-close" onClick={onClose}>
            <FiX />
          </button>
        </div>

        <div className="video-comments-list">
          {loading ? (
            <div className="video-comments-loading">
              <p>Loading comments...</p>
            </div>
          ) : comments.length === 0 ? (
            <div className="video-comments-empty">
              <p>No comments yet. Be the first to comment!</p>
            </div>
          ) : (
            comments.map((comment) => {
              const userProfile = userProfiles[comment.user_id];
              return (
                <div key={comment.id} className="video-comment-item">
                  <img
                    src={userProfile?.profile_picture_url || '/default-avatar.png'}
                    alt={userProfile?.name || 'User'}
                    className="video-comment-avatar"
                  />
                  <div className="video-comment-content">
                    <div className="video-comment-header">
                      <span className="video-comment-username">
                        {userProfile?.name || 'Unknown User'}
                      </span>
                      <span className="video-comment-time">
                        {formatTimeAgo(comment.created_at)}
                      </span>
                    </div>
                    <p className="video-comment-text">{comment.comment}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={commentsEndRef} />
        </div>

        {currentUser && (
          <form className="video-comments-input-form" onSubmit={handleSubmit}>
            <img
              src={userProfiles[currentUser.id]?.profile_picture_url || '/default-avatar.png'}
              alt={userProfiles[currentUser.id]?.name || 'You'}
              className="video-comment-input-avatar"
            />
            <input
              ref={inputRef}
              type="text"
              className="video-comment-input"
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              disabled={submitting}
            />
            <button
              type="submit"
              className="video-comment-send-btn"
              disabled={!newComment.trim() || submitting}
            >
              <FiSend />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}



