import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminPhotosPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchPhotos();
  }, []);

  const fetchPhotos = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('photos')
        .select(`
          *,
          user:profiles!photos_user_id_fkey(id, name, email)
        `)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPhotos(data || []);
    } catch (error) {
      console.error('Error fetching photos:', error);
    } finally {
      setLoading(false);
    }
  };

  const deletePhoto = async (photoId) => {
    if (!window.confirm(t(language, 'admin.confirmDeletePhoto') || 'Delete this photo?')) return;

    try {
      const { error } = await supabase
        .from('photos')
        .update({ is_deleted: true })
        .eq('id', photoId);

      if (error) throw error;
      await fetchPhotos();
    } catch (error) {
      console.error('Error deleting photo:', error);
      alert(t(language, 'admin.errorDeletingPhoto') || 'Error deleting photo');
    }
  };

  const filteredPhotos = photos.filter(photo => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      photo.title?.toLowerCase().includes(query) ||
      photo.description?.toLowerCase().includes(query) ||
      photo.user?.name?.toLowerCase().includes(query) ||
      photo.user?.email?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.photos') || 'Photos Management'}
      </h1>

      <input
        type="text"
        placeholder={t(language, 'admin.searchPhotos') || 'Search photos...'}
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
        {filteredPhotos.map(photo => (
          <div 
            key={photo.id}
            style={{
              background: 'var(--bg-elevated)',
              borderRadius: '12px',
              border: '1px solid var(--border-color)',
              padding: '1rem',
              boxShadow: '0 2px 8px var(--shadow)'
            }}
          >
            {photo.photo_url && (
              <img 
                src={photo.photo_url} 
                alt={photo.title || 'Photo'}
                style={{
                  width: '100%',
                  height: '200px',
                  objectFit: 'cover',
                  borderRadius: '8px',
                  marginBottom: '1rem'
                }}
              />
            )}
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 'bold' }}>
              {photo.title || 'Untitled'}
            </h3>
            <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              {photo.user?.name || photo.user?.email || 'Unknown User'}
            </p>
            {photo.description && (
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {photo.description.length > 100 ? photo.description.slice(0, 100) + '...' : photo.description}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {formatDateTime(photo.created_at)}
              </span>
              <button
                onClick={() => deletePhoto(photo.id)}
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
        ))}
      </div>
    </div>
  );
}

