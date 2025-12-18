import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiHeart, FiMessageCircle, FiShare2 } from 'react-icons/fi';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import ApiVideoPlayer from '@api.video/react-player';
import { extractVideoId } from '../../services/apiVideo';
import LoadingSpinner from '../login/LoadingSpinner';
import VideoComments from './VideoComments';
import VideoShareModal from './VideoShareModal';
import './VideoFeed.css';

export default function VideoFeed() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [likedVideos, setLikedVideos] = useState(new Set());
  const [userProfiles, setUserProfiles] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  const [selectedVideoTitle, setSelectedVideoTitle] = useState(null);
  const videoRefs = useRef({});
  const observerRef = useRef(null);
  const lastVideoIdRef = useRef(null);

  // Get current user and liked videos
  useEffect(() => {
    async function getCurrentUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
        // Fetch user's liked videos
        const { data: likes } = await supabase
          .from('video_likes')
          .select('video_id')
          .eq('user_id', session.user.id);
        if (likes) {
          setLikedVideos(new Set(likes.map(l => l.video_id)));
        }
      }
    }
    getCurrentUser();
  }, []);

  // Fetch initial videos
  useEffect(() => {
    async function fetchVideos() {
      setLoading(true);
      setError(null);
      try {
        // Get only non-deleted videos
        let data, error;
        const { data: dataWithOr, error: errorWithOr } = await supabase
          .from('videos')
          .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, like_count, comment_count, share_count, musician_id, description, created_at, is_deleted')
          .or('is_deleted.eq.false,is_deleted.is.null')
          .order('created_at', { ascending: false })
          .limit(20);
        
        if (errorWithOr) {
          // Fallback to simple filter
          const { data: dataSimple, error: errorSimple } = await supabase
            .from('videos')
            .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, like_count, comment_count, share_count, musician_id, description, created_at, is_deleted')
            .eq('is_deleted', false)
            .order('created_at', { ascending: false })
            .limit(20);
          data = dataSimple;
          error = errorSimple;
        } else {
          data = dataWithOr;
          error = errorWithOr;
        }

        if (error) {
          console.error('[VideoFeed] Database error:', error);
          throw error;
        }
        
        // If still no data, try without any filter (might be RLS issue)
        if (!data || data.length === 0) {
          const { data: dataNoFilter } = await supabase
            .from('videos')
            .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, like_count, comment_count, share_count, musician_id, description, created_at, is_deleted')
            .order('created_at', { ascending: false })
            .limit(20);
          
          if (dataNoFilter && dataNoFilter.length > 0) {
            // Filter in code
            data = dataNoFilter.filter(v => v.is_deleted === false || v.is_deleted === null);
          }
        }

        // Process videos to determine video source
        const processedVideos = (data || []).map(video => {
          const apiVideoId = video.api_video_id || extractVideoId(video.src);
          const videoUrl = video.src;
          const isApiVideo = !!video.api_video_id || (apiVideoId && apiVideoId.startsWith('vi'));
          
          return {
            ...video,
            apiVideoId: video.api_video_id || apiVideoId,
            isApiVideo,
            videoUrl,
          };
        });
        setVideos(processedVideos);
        setHasMore(data.length === 20);
        if (data.length > 0) {
          lastVideoIdRef.current = data[data.length - 1].id;
          // Fetch user profiles for videos
          const userIds = [...new Set(processedVideos.map(v => v.musician_id).filter(Boolean))];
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
              setUserProfiles(prev => ({ ...prev, ...profileMap }));
            }
          }
        }
      } catch (err) {
        console.error('[VideoFeed] Error fetching videos:', err);
        setError(err.message);
      }
      setLoading(false);
    }

    fetchVideos();
  }, []);

  // Load more videos (infinite scroll)
  const loadMoreVideos = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    try {
      const { data, error } = await supabase
        .from('videos')
        .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, like_count, comment_count, share_count, musician_id, description, created_at')
        .eq('is_deleted', false)
        .lt('id', lastVideoIdRef.current)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      if (data && data.length > 0) {
        const processedVideos = data.map(video => {
          const apiVideoId = video.api_video_id || extractVideoId(video.src);
          const videoUrl = video.src;
          const isApiVideo = !!video.api_video_id || (apiVideoId && apiVideoId.startsWith('vi'));
          
          return {
            ...video,
            apiVideoId: video.api_video_id || apiVideoId,
            isApiVideo,
            videoUrl,
          };
        });

        setVideos(prev => [...prev, ...processedVideos]);
        setHasMore(data.length === 20);
        lastVideoIdRef.current = data[data.length - 1].id;
        
        // Fetch user profiles for new videos
        const userIds = [...new Set(processedVideos.map(v => v.musician_id).filter(Boolean))];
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
            setUserProfiles(prev => ({ ...prev, ...profileMap }));
          }
        }
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error('Error loading more videos:', err);
    }
    setLoadingMore(false);
  }, [loadingMore, hasMore]);

  // Track view count when video becomes visible
  const trackView = useCallback(async (videoId) => {
    if (!videoId) return;
    
    try {
      await supabase.rpc('increment_video_view', { video_id: videoId }).catch(() => {
        // Fallback if function doesn't exist - update directly
        supabase
          .from('videos')
          .update({ view_count: supabase.raw('COALESCE(view_count, 0) + 1') })
          .eq('id', videoId)
          .then(() => {});
      });
    } catch (err) {
      console.error('Error tracking view:', err);
    }
  }, []);

  // Handle like/unlike
  const handleLike = useCallback(async (videoId, isLiked) => {
    if (!currentUser) {
      alert('Please log in to like videos');
      return;
    }

    try {
      if (isLiked) {
        // Unlike
        const { error } = await supabase
          .from('video_likes')
          .delete()
          .eq('video_id', videoId)
          .eq('user_id', currentUser.id);
        if (error) throw error;
        setLikedVideos(prev => {
          const newSet = new Set(prev);
          newSet.delete(videoId);
          return newSet;
        });
      } else {
        // Like
        const { error } = await supabase
          .from('video_likes')
          .insert({ video_id: videoId, user_id: currentUser.id });
        if (error) throw error;
        setLikedVideos(prev => new Set([...prev, videoId]));
      }
    } catch (err) {
      console.error('Error toggling like:', err);
    }
  }, [currentUser]);

  // Handle share - open share modal
  const handleShare = useCallback((videoId, videoTitle) => {
    setSelectedVideoId(videoId);
    setSelectedVideoTitle(videoTitle);
    setShareOpen(true);
  }, []);

  // Intersection Observer for better scroll detection (with infinite loop support)
  useEffect(() => {
    if (!containerRef.current || videos.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          // Lower threshold to trigger earlier - video should play when it's mostly visible
          if (entry.isIntersecting && entry.intersectionRatio > 0.3) {
            const videoId = entry.target.dataset.videoId;
            const index = parseInt(entry.target.dataset.index);
            
            // Wrap index for infinite loop
            const wrappedIndex = index % videos.length;
            
            if (wrappedIndex !== currentIndex) {
              setCurrentIndex(wrappedIndex);
              // Track view
              if (videoId) {
                trackView(parseInt(videoId));
              }
            }
          }
        });
      },
      {
        threshold: [0.3, 0.5, 0.7], // Multiple thresholds for better detection
        rootMargin: '0px',
      }
    );

    const videoCards = containerRef.current.querySelectorAll('.video-card');
    videoCards.forEach((card) => observer.observe(card));

    observerRef.current = observer;

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [videos, currentIndex, trackView]);

  // Scroll-based video switching for more reliable detection with infinite loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container || videos.length === 0) return;

    let scrollTimeout;
    let isLooping = false;
    
    const handleScroll = () => {
      clearTimeout(scrollTimeout);
      
      // Debounce scroll to avoid too many calculations
      scrollTimeout = setTimeout(() => {
        if (isLooping) return; // Prevent recursive loops
        
        const videoHeight = window.innerHeight - 160;
        const scrollTop = container.scrollTop;
        const scrollHeight = container.scrollHeight;
        const clientHeight = container.clientHeight;
        
        // Check if we've scrolled past the last video (with some threshold)
        if (scrollTop + clientHeight >= scrollHeight - 10) {
          // Loop back to the beginning
          isLooping = true;
          setCurrentIndex(0);
          container.scrollTo({
            top: 0,
            behavior: 'smooth',
          });
          
          // Track view for first video
          if (videos[0]?.id) {
            trackView(videos[0].id);
          }
          
          setTimeout(() => {
            isLooping = false;
          }, 500);
          return;
        }
        
        // Calculate which video should be playing based on scroll position
        const newIndex = Math.round(scrollTop / videoHeight);
        const wrappedIndex = newIndex % videos.length;
        
        if (wrappedIndex >= 0 && wrappedIndex < videos.length && wrappedIndex !== currentIndex) {
          setCurrentIndex(wrappedIndex);
          // Track view for the new video
          if (videos[wrappedIndex]?.id) {
            trackView(videos[wrappedIndex].id);
          }
        }
      }, 100);
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    
    return () => {
      container.removeEventListener('scroll', handleScroll);
      clearTimeout(scrollTimeout);
    };
  }, [videos, currentIndex, trackView]);

  // Play/pause videos based on current index
  useEffect(() => {
    // Handle regular HTML5 video elements
    Object.values(videoRefs.current).forEach((videoEl, idx) => {
      if (videoEl && videoEl.tagName === 'VIDEO') {
        if (idx === currentIndex) {
          // Play current video
          videoEl.currentTime = 0; // Reset to start
          videoEl.play().catch((err) => {
            console.log('Video play error:', err);
          });
        } else {
          // Pause other videos
          videoEl.pause();
          videoEl.currentTime = 0;
        }
      }
    });

    // Note: api.video players use autoplay prop which should handle play/pause
    // But we'll force a re-render to ensure autoplay updates
  }, [currentIndex, videos]);

  // Keyboard navigation (arrow keys)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const videoHeight = window.innerHeight - 160; // Account for navbar and footer
      
      if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (currentIndex > 0) {
          const prevIndex = currentIndex - 1;
          setCurrentIndex(prevIndex);
          const container = containerRef.current;
          if (container) {
            container.scrollTo({
              top: prevIndex * videoHeight,
              behavior: 'smooth',
            });
          }
        }
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        const container = containerRef.current;
        if (!container || videos.length === 0) return;
        
        if (currentIndex < videos.length - 1) {
          const nextIndex = currentIndex + 1;
          setCurrentIndex(nextIndex);
          container.scrollTo({
            top: nextIndex * videoHeight,
            behavior: 'smooth',
          });
        } else {
          // Loop back to the first video
          setCurrentIndex(0);
          container.scrollTo({
            top: 0,
            behavior: 'smooth',
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, videos.length, hasMore, loadingMore, loadMoreVideos]);

  // Infinite scroll - load more when near bottom (but allow looping if no more videos)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
      const videoHeight = window.innerHeight - 160; // Account for navbar and footer
      
      // Load more when within 2 video heights of bottom (only if there are more videos)
      if (distanceFromBottom < videoHeight * 2 && hasMore && !loadingMore) {
        loadMoreVideos();
      }
      // If no more videos and we're at the bottom, the scroll handler will loop back
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasMore, loadingMore, loadMoreVideos]);

  // Format large numbers (e.g., 1000 -> 1K, 1000000 -> 1M)
  const formatCount = (count) => {
    if (!count) return '0';
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  return (
    <section
      className="feed-container"
      ref={containerRef}
    >
      {loading && (
        <div className="video-loading-state">
          <LoadingSpinner />
        </div>
      )}
      
      {error && (
        <div className="video-error-state">
          <p>{t(language, 'common.error')}: {error}</p>
        </div>
      )}

      {!loading && videos.length === 0 && (
        <div className="video-empty-state">
          <p>{t(language, 'videoFeed.noVideosFound')}</p>
        </div>
      )}


      {!loading && videos.length > 0 && (
        <>
          {/* Render all videos normally */}
          {videos.map((video, index) => {
            const isLiked = likedVideos.has(video.id);
            const userProfile = userProfiles[video.musician_id];
            const isCurrentVideo = index === currentIndex;
            
            return (
              <article 
                key={`video-${video.id}-${index}`} 
                className="video-card"
                data-video-id={video.id}
                data-index={index}
              >
                {video.isApiVideo && video.apiVideoId ? (
                  <div className="api-video-wrapper">
                    <ApiVideoPlayer
                      key={`${video.apiVideoId}-${index}-${currentIndex}`}
                      video={{ id: video.apiVideoId }}
                      style={{
                        height: 'calc(100vh - 160px)',
                        width: '100%',
                        objectFit: 'cover',
                      }}
                      autoplay={isCurrentVideo}
                      muted={true}
                      loop={true}
                      chromeless={true}
                    />
                  </div>
                ) : video.videoUrl ? (
                  <video
                    ref={(el) => {
                      if (el) {
                        videoRefs.current[index] = el;
                        // Ensure video plays if it's the current one
                        if (isCurrentVideo) {
                          el.currentTime = 0;
                          el.play().catch(() => {});
                        }
                      }
                    }}
                    src={video.videoUrl}
                    muted
                    loop
                    playsInline
                    preload="auto"
                    controls={false}
                    poster={video.thumbnail_url}
                    autoPlay={isCurrentVideo}
                  />
                ) : (
                  <div className="video-placeholder">{t(language, 'videoFeed.noVideoAvailable')}</div>
                )}
                
                {/* Action Buttons (Right Side - TikTok Style) */}
                <div className="video-actions">
                  {/* User Avatar */}
                  {userProfile && (
                    <div 
                      className="video-action-button"
                      onClick={() => navigate(`/musician/${video.musician_id}`)}
                      style={{ marginBottom: '8px' }}
                    >
                      <img 
                        src={userProfile.profile_picture_url || '/default-avatar.png'} 
                        alt={userProfile.name}
                        className="video-user-avatar"
                      />
                    </div>
                  )}

                  {/* Like Button */}
                  <button 
                    className={`video-action-button ${isLiked ? 'liked' : ''}`}
                    onClick={() => handleLike(video.id, isLiked)}
                  >
                    <div className="video-action-icon">
                      <FiHeart style={{ fill: isLiked ? '#ff3040' : 'none' }} />
                    </div>
                    <span className="video-action-count">{formatCount(video.like_count || 0)}</span>
                  </button>

                  {/* Comment Button */}
                  <button 
                    className="video-action-button"
                    onClick={() => {
                      setSelectedVideoId(video.id);
                      setCommentsOpen(true);
                    }}
                  >
                    <div className="video-action-icon">
                      <FiMessageCircle />
                    </div>
                    <span className="video-action-count">{formatCount(video.comment_count || 0)}</span>
                  </button>

                  {/* Share Button */}
                  <button 
                    className="video-action-button"
                    onClick={() => handleShare(video.id, video.title)}
                  >
                    <div className="video-action-icon">
                      <FiShare2 />
                    </div>
                    <span className="video-action-count">{formatCount(video.share_count || 0)}</span>
                  </button>
                </div>

                {/* Video Info (Left Side - TikTok Style) */}
                <div className="video-info">
                  {userProfile && (
                    <div 
                      className="video-username"
                      onClick={() => navigate(`/musician/${video.musician_id}`)}
                    >
                      @{userProfile.name}
                    </div>
                  )}
                  <div className="video-title">{video.title}</div>
                  {video.description && (
                    <div className="video-description">{video.description}</div>
                  )}
                  <div className="video-meta">
                    {video.view_count !== null && video.view_count !== undefined && (
                      <span className="video-views">
                        {formatCount(video.view_count)} {video.view_count === 1 ? 'view' : 'views'}
                      </span>
                    )}
                    {video.duration && (
                      <span className="video-duration">
                        {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          
          {/* Duplicate first video at the end for seamless infinite loop */}
          {videos.length > 0 && videos[0] && (
            <article 
              key={`video-${videos[0].id}-loop`} 
              className="video-card"
              data-video-id={videos[0].id}
              data-index={0}
            >
              {videos[0].isApiVideo && videos[0].apiVideoId ? (
                <div className="api-video-wrapper">
                  <ApiVideoPlayer
                    key={`${videos[0].apiVideoId}-loop-${currentIndex}`}
                    video={{ id: videos[0].apiVideoId }}
                    style={{
                      height: 'calc(100vh - 160px)',
                      width: '100%',
                      objectFit: 'cover',
                    }}
                    autoplay={currentIndex === 0 && videos.length === 1}
                    muted={true}
                    loop={true}
                    chromeless={true}
                  />
                </div>
              ) : videos[0].videoUrl ? (
                <video
                  ref={(el) => {
                    if (el && currentIndex === 0) {
                      videoRefs.current[0] = el;
                      el.currentTime = 0;
                      el.play().catch(() => {});
                    }
                  }}
                  src={videos[0].videoUrl}
                  muted
                  loop
                  playsInline
                  preload="auto"
                  controls={false}
                  poster={videos[0].thumbnail_url}
                  autoPlay={currentIndex === 0}
                />
              ) : (
                <div className="video-placeholder">{t(language, 'videoFeed.noVideoAvailable')}</div>
              )}
              
              {/* Action Buttons */}
              <div className="video-actions">
                {userProfiles[videos[0].musician_id] && (
                  <div 
                    className="video-action-button"
                    onClick={() => navigate(`/musician/${videos[0].musician_id}`)}
                    style={{ marginBottom: '8px' }}
                  >
                    <img 
                      src={userProfiles[videos[0].musician_id].profile_picture_url || '/default-avatar.png'} 
                      alt={userProfiles[videos[0].musician_id].name}
                      className="video-user-avatar"
                    />
                  </div>
                )}
                <button 
                  className={`video-action-button ${likedVideos.has(videos[0].id) ? 'liked' : ''}`}
                  onClick={() => handleLike(videos[0].id, likedVideos.has(videos[0].id))}
                >
                  <div className="video-action-icon">
                    <FiHeart style={{ fill: likedVideos.has(videos[0].id) ? '#ff3040' : 'none' }} />
                  </div>
                  <span className="video-action-count">{formatCount(videos[0].like_count || 0)}</span>
                </button>
                <button 
                  className="video-action-button"
                  onClick={() => {
                    setSelectedVideoId(videos[0].id);
                    setCommentsOpen(true);
                  }}
                >
                  <div className="video-action-icon"><FiMessageCircle /></div>
                  <span className="video-action-count">{formatCount(videos[0].comment_count || 0)}</span>
                </button>
                <button 
                  className="video-action-button" 
                  onClick={() => handleShare(videos[0].id, videos[0].title)}
                >
                  <div className="video-action-icon"><FiShare2 /></div>
                  <span className="video-action-count">{formatCount(videos[0].share_count || 0)}</span>
                </button>
              </div>
              
              {/* Video Info */}
              <div className="video-info">
                {userProfiles[videos[0].musician_id] && (
                  <div className="video-username" onClick={() => navigate(`/musician/${videos[0].musician_id}`)}>
                    @{userProfiles[videos[0].musician_id].name}
                  </div>
                )}
                <div className="video-title">{videos[0].title}</div>
                {videos[0].description && <div className="video-description">{videos[0].description}</div>}
                <div className="video-meta">
                  {videos[0].view_count !== null && (
                    <span className="video-views">
                      {formatCount(videos[0].view_count)} {videos[0].view_count === 1 ? 'view' : 'views'}
                    </span>
                  )}
                  {videos[0].duration && (
                    <span className="video-duration">
                      {Math.floor(videos[0].duration / 60)}:{(videos[0].duration % 60).toString().padStart(2, '0')}
                    </span>
                  )}
                </div>
              </div>
            </article>
          )}
        </>
      )}
      
      {loadingMore && (
        <div className="video-loading-more">
          <LoadingSpinner />
        </div>
      )}

      {/* Comments Panel */}
      <VideoComments
        videoId={selectedVideoId}
        isOpen={commentsOpen}
        onClose={() => {
          setCommentsOpen(false);
          setSelectedVideoId(null);
        }}
        onCommentAdded={async () => {
          // Refresh comment counts for all videos
          if (selectedVideoId) {
            const { data } = await supabase
              .from('videos')
              .select('comment_count')
              .eq('id', selectedVideoId)
              .single();
            
            if (data) {
              setVideos(prev => prev.map(v => 
                v.id === selectedVideoId 
                  ? { ...v, comment_count: data.comment_count }
                  : v
              ));
            }
          }
        }}
      />

      {/* Share Modal */}
      <VideoShareModal
        videoId={selectedVideoId}
        isOpen={shareOpen}
        onClose={() => {
          setShareOpen(false);
          setSelectedVideoId(null);
          setSelectedVideoTitle(null);
        }}
        videoTitle={selectedVideoTitle}
      />
    </section>
  );
}




