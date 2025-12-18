import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import { FiPlay, FiX } from 'react-icons/fi';

export default function AdminVideosPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('videos')
        .select(`
          *,
          musician:profiles!videos_musician_id_fkey(id, name, email)
        `)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setVideos(data || []);
    } catch (error) {
      console.error('Error fetching videos:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteVideo = async (videoId) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteVideo') || 'Delete this video?')) return;

    try {
      const { error } = await supabase
        .from('videos')
        .update({ is_deleted: true })
        .eq('id', videoId);

      if (error) throw error;
      await fetchVideos();
      setSelectedVideo(null);
    } catch (error) {
      console.error('Error deleting video:', error);
      alert(t(language, 'admin.errorDeletingVideo') || 'Error deleting video');
    }
  };

  const filteredVideos = videos.filter(video => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      video.title?.toLowerCase().includes(query) ||
      video.description?.toLowerCase().includes(query) ||
      video.musician?.name?.toLowerCase().includes(query) ||
      video.musician?.email?.toLowerCase().includes(query)
    );
  });

  const getVideoUrl = (video) => {
    return video.video_url || video.src || video.url || null;
  };

  const getThumbnailUrl = (video) => {
    return video.thumbnail_url || video.thumbnail || null;
  };

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.videos') || 'Videos Management'}
      </h1>

      <input
        type="text"
        placeholder={t(language, 'admin.searchVideos') || 'Search videos...'}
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

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', 
        gap: '1rem' 
      }}>
        {filteredVideos.map(video => {
          const videoUrl = getVideoUrl(video);
          const thumbnailUrl = getThumbnailUrl(video);
          
          return (
            <div 
              key={video.id}
              style={{
                background: 'var(--bg-elevated)',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                padding: '1rem',
                boxShadow: '0 2px 8px var(--shadow)'
              }}
            >
              <div
                onClick={() => videoUrl && setSelectedVideo(video)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '200px',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  cursor: videoUrl ? 'pointer' : 'default',
                  overflow: 'hidden',
                  background: 'var(--bg-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {thumbnailUrl ? (
                  <>
                    <img 
                      src={thumbnailUrl} 
                      alt={video.title || 'Video thumbnail'}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover'
                      }}
                    />
                    {videoUrl && (
                      <div style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        background: 'rgba(0, 0, 0, 0.7)',
                        borderRadius: '50%',
                        width: '60px',
                        height: '60px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s ease'
                      }}>
                        <FiPlay size={24} color="white" />
                      </div>
                    )}
                  </>
                ) : videoUrl ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: 'var(--text-secondary)'
                  }}>
                    <div style={{
                      background: 'rgba(0, 0, 0, 0.7)',
                      borderRadius: '50%',
                      width: '60px',
                      height: '60px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <FiPlay size={24} color="white" />
                    </div>
                    <span style={{ fontSize: '0.85rem' }}>Click to play</span>
                  </div>
                ) : (
                  <div style={{
                    color: 'var(--text-secondary)',
                    fontSize: '0.9rem'
                  }}>
                    No preview available
                  </div>
                )}
              </div>
              <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 'bold' }}>
                {video.title || 'Untitled'}
              </h3>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {video.musician?.name || video.musician?.email || 'Unknown User'}
              </p>
              {video.description && (
                <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {video.description.length > 100 ? video.description.slice(0, 100) + '...' : video.description}
                </p>
              )}
              <div style={{ 
                display: 'flex', 
                gap: '1rem', 
                marginTop: '0.5rem',
                fontSize: '0.85rem',
                color: 'var(--text-secondary)'
              }}>
                <span>👁️ {video.view_count || 0}</span>
                <span>❤️ {video.like_count || 0}</span>
                <span>💬 {video.comment_count || 0}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {formatDateTime(video.created_at)}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteVideo(video.id);
                  }}
                  style={{
                    padding: '0.5rem 1rem',
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '0.85rem'
                  }}
                >
                  {t(language, 'common.delete')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Video Player Modal */}
      {selectedVideo && (
        <div
          onClick={() => setSelectedVideo(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '2rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '900px',
              background: 'var(--bg-elevated)',
              borderRadius: '12px',
              padding: '1rem',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
            }}
          >
            <button
              onClick={() => setSelectedVideo(null)}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'rgba(0, 0, 0, 0.7)',
                border: 'none',
                borderRadius: '50%',
                width: '40px',
                height: '40px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                zIndex: 10001,
                color: 'white'
              }}
            >
              <FiX size={20} />
            </button>
            <div style={{ marginBottom: '1rem' }}>
              <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.5rem', fontWeight: 'bold' }}>
                {selectedVideo.title || 'Untitled Video'}
              </h2>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {selectedVideo.musician?.name || selectedVideo.musician?.email || 'Unknown User'}
              </p>
            </div>
            {getVideoUrl(selectedVideo) ? (
              <video
                controls
                autoPlay
                style={{
                  width: '100%',
                  maxHeight: '70vh',
                  borderRadius: '8px',
                  background: 'black'
                }}
                src={getVideoUrl(selectedVideo)}
              />
            ) : (
              <div style={{
                width: '100%',
                height: '400px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-secondary)',
                borderRadius: '8px',
                color: 'var(--text-secondary)'
              }}>
                Video URL not available
              </div>
            )}
            {selectedVideo.description && (
              <p style={{ marginTop: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {selectedVideo.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

