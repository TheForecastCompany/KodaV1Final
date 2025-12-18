import React, { useState, useEffect } from 'react';
import supabase from '../../../supabase';
import FanProfileView from './FanProfileView';
import FanProfileEdit from './FanProfileEdit';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './FanProfile.css';

const LOCATIONIQ_API_KEY = 'pk.5e4bb3df2653d808710e5e36828eef9b';

export default function FanProfile() {
  const { language } = useLanguage();
  const [profile, setProfile] = useState({
    name: '',
    bio: '',
    favorite_genres: [],
    street_address: '',
    city: '',
    state: '',
    zip_code: '',
    country: '',
    latitude: null,
    longitude: null,
    profile_picture_url: '',
  });

  const [followingArtists, setFollowingArtists] = useState([]);
  const [followingVenues, setFollowingVenues] = useState([]);

  const [formData, setFormData] = useState({ ...profile });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [videos, setVideos] = useState([]);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoError, setVideoError] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoDescription, setPhotoDescription] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoError, setPhotoError] = useState(null);
  const [uploadingPicture, setUploadingPicture] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);

      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setError(t(language, 'common.mustBeLoggedIn'));
        setLoading(false);
        return;
      }

      // Load basic profile info including address & lat/lon
      const { data, error: err } = await supabase
        .from('profiles')
        .select('role, name, bio, favorite_genres, street_address, city, state, zip_code, country, latitude, longitude, profile_picture_url')
        .eq('id', user.id)
        .single();


      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }

      if (data.role !== 'fan') {
        setError(t(language, 'profile.accessDeniedFan'));
        setLoading(false);
        return;
      }

      setProfile({
        name: data.name || '',
        bio: data.bio || '',
        favorite_genres: data.favorite_genres || [],
        street_address: data.street_address || '',
        city: data.city || '',
        state: data.state || '',
        zip_code: data.zip_code || '',
        country: data.country || '',
        latitude: data.latitude,
        longitude: data.longitude,
        profile_picture_url: data.profile_picture_url || '',
      });

      setFormData({
        name: data.name || '',
        bio: data.bio || '',
        favorite_genres: data.favorite_genres || [],
        street_address: data.street_address || '',
        city: data.city || '',
        state: data.state || '',
        zip_code: data.zip_code || '',
        country: data.country || '',
        latitude: data.latitude,
        longitude: data.longitude,
        profile_picture_url: data.profile_picture_url || '',
      });

      await fetchFollowedProfiles(user.id);
      await fetchVideos(user.id);

      setLoading(false);
    }

    async function fetchFollowedProfiles(userId) {
      try {
        const { data: follows, error } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', userId);

        if (error) {
          console.error('Error fetching follows:', error.message);
          return;
        }

        if (!follows || follows.length === 0) {
          setFollowingArtists([]);
          setFollowingVenues([]);
          return;
        }

        const followingIds = follows.map(f => f.following_id);

        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, role')
          .in('id', followingIds);

        if (profilesError) {
          console.error('Error fetching followed profiles:', profilesError.message);
          return;
        }

        const artists = profiles.filter(p => p.role === 'musician' || p.role === 'artist');
        const venues = profiles.filter(p => p.role === 'venue');

        setFollowingArtists(artists);
        setFollowingVenues(venues);
      } catch (err) {
        console.error('Unexpected error fetching followed profiles:', err.message);
      }
    }

    load();
  }, [saving, language]);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData(f => ({ ...f, [name]: value }));
  }

  function handleGenreChange(e) {
    const genre = e.target.value;
    setFormData(prev => ({
      ...prev,
      favorite_genres: prev.favorite_genres.includes(genre)
        ? prev.favorite_genres.filter(g => g !== genre)
        : [...prev.favorite_genres, genre],
    }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      setError('You must be logged in.');
      setSaving(false);
      return;
    }

    if (!formData.name.trim()) {
      setError(t(language, 'profile.nameCannotBeEmpty'));
      setSaving(false);
      return;
    }

    try {
      const fullAddress = [
        formData.street_address,
        formData.city,
        formData.state,
        formData.zip_code,
        formData.country,
      ].filter(Boolean).join(', ');

      let lat = null, lon = null;
      if (fullAddress) {
        const url = `https://us1.locationiq.com/v1/search.php?key=${LOCATIONIQ_API_KEY}&q=${encodeURIComponent(fullAddress)}&format=json`;
        const res = await fetch(url);
        const data = await res.json();
        if (!data || data.error || !data[0]) throw new Error('Failed to geocode address');
        lat = parseFloat(data[0].lat);
        lon = parseFloat(data[0].lon);
      }

      const updates = {
        id: user.id,
        name: formData.name.trim(),
        bio: formData.bio.trim(),
        favorite_genres: formData.favorite_genres,
        street_address: formData.street_address,
        city: formData.city,
        state: formData.state,
        zip_code: formData.zip_code,
        country: formData.country,
        latitude: lat,
        longitude: lon,
        profile_picture_url: formData.profile_picture_url,
      };

      const { error: err } = await supabase.from('profiles').upsert(updates);
      if (err) {
        setError(err.message);
      } else {
        setIsEditing(false);
        setProfile(updates);
        setFormData(updates);
      }
    } catch (err) {
      setError(err.message || t(language, 'profile.failedToSave'));
    }

    setSaving(false);
  }

  async function fetchVideos(userId) {
    const { data, error } = await supabase
      .from('videos')
      .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
      .eq('musician_id', userId) // Using musician_id field for all user types
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading videos:', error);
      setVideos([]);
    } else {
      setVideos(data || []);
    }
  }

  async function fetchPhotos(userId) {
    const { data, error } = await supabase
      .from('photos')
      .select('id, title, description, photo_url, created_at')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading photos:', error);
      setPhotos([]);
    } else {
      setPhotos(data || []);
    }
  }

  async function handleVideoUpload(e) {
    e.preventDefault();
    setVideoError(null);
    if (!videoFile || !videoTitle.trim()) {
      setVideoError(t(language, 'profile.selectVideoFile'));
      return;
    }
    setUploadingVideo(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      // Upload to api.video via server endpoint
      const formData = new FormData();
      formData.append('video', videoFile);
      formData.append('title', videoTitle.trim());
      formData.append('description', videoDescription.trim());
      formData.append('musicianId', user.id);

      const response = await fetch('/api/videos/upload', {
        method: 'POST',
        body: formData,
      });

      // Check if response is actually JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Non-JSON response:', text.substring(0, 200));
        throw new Error(`Server returned ${response.status}: ${response.statusText}. Make sure the server is running on port 3001.`);
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `Failed to upload video (${response.status})`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error('Upload failed');
      }

      fetchVideos(user.id);
      setVideoTitle('');
      setVideoDescription('');
      setVideoFile(null);
      alert(t(language, 'profile.videoUploaded'));
    } catch (err) {
      setVideoError(err.message || 'Failed to upload video');
    }
    setUploadingVideo(false);
  }

  async function handlePhotoUpload(e) {
    e.preventDefault();
    setPhotoError(null);
    if (!photoFile || !photoTitle.trim()) {
      setPhotoError(t(language, 'profile.selectPhotoFile'));
      return;
    }
    setUploadingPhoto(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      // Validate file type
      if (!photoFile.type.startsWith('image/')) {
        throw new Error('Please select an image file');
      }

      // Validate file size (10MB max)
      if (photoFile.size > 10 * 1024 * 1024) {
        throw new Error('Image must be less than 10MB');
      }

      // Generate unique filename
      const fileExt = photoFile.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(filePath, photoFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        if (uploadError.message?.includes('Bucket not found') || uploadError.message?.includes('does not exist')) {
          throw new Error('Storage bucket "photos" not found. Please create it in Supabase Dashboard: Storage > Buckets > New Bucket (name: photos, public: true)');
        }
        throw uploadError;
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('photos')
        .getPublicUrl(filePath);

      const publicUrl = urlData.publicUrl;

      // Insert photo record into database
      const { error: insertError } = await supabase
        .from('photos')
        .insert([
          {
            user_id: user.id,
            title: photoTitle.trim(),
            description: photoDescription.trim() || null,
            photo_url: publicUrl,
          }
        ]);

      if (insertError) throw insertError;

      fetchPhotos(user.id);
      setPhotoTitle('');
      setPhotoDescription('');
      setPhotoFile(null);
      alert(t(language, 'profile.photoUploaded'));
    } catch (err) {
      setPhotoError(err.message || 'Failed to upload photo');
    }
    setUploadingPhoto(false);
  }

  async function handlePhotoDelete(photoId) {
    if (!window.confirm(t(language, 'profile.confirmDeletePhoto'))) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');
      const { error } = await supabase
        .from('photos')
        .update({ is_deleted: true })
        .eq('id', photoId)
        .eq('user_id', user.id);
      if (error) throw error;
      fetchPhotos(user.id);
      alert(t(language, 'profile.photoDeleted'));
    } catch (err) {
      alert(t(language, 'common.error') + ': ' + err.message);
    }
  }

  async function handleVideoDelete(videoId) {
    if (!window.confirm(t(language, 'profile.confirmDeleteVideo'))) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      const { error } = await supabase
        .from('videos')
        .delete()
        .eq('id', videoId)
        .eq('musician_id', user.id);
      if (error) throw error;
      fetchVideos(user.id);
      fetchPhotos(user.id);
      alert(t(language, 'profile.videoDeleted'));
    } catch (err) {
      alert(t(language, 'common.error') + ': ' + err.message);
    }
  }

  async function handleProfilePictureUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be less than 5MB');
      return;
    }

    setUploadingPicture(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      // Delete old profile picture if it exists
      if (formData.profile_picture_url) {
        try {
          const oldPath = formData.profile_picture_url.split('/profile-pictures/')[1];
          if (oldPath) {
            await supabase.storage
              .from('profile-pictures')
              .remove([`${user.id}/${oldPath}`]);
          }
        } catch (err) {
          console.error('Error deleting old picture:', err);
          // Continue anyway
        }
      }

      // Generate unique filename
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('profile-pictures')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        if (uploadError.message?.includes('Bucket not found') || uploadError.message?.includes('does not exist')) {
          throw new Error('Storage bucket "profile-pictures" not found. Please create it in Supabase Dashboard: Storage > Buckets > New Bucket (name: profile-pictures, public: true)');
        }
        throw uploadError;
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('profile-pictures')
        .getPublicUrl(filePath);

      const publicUrl = urlData.publicUrl;

      // Update form data with new URL
      setFormData(prev => ({ ...prev, profile_picture_url: publicUrl }));
      setProfile(prev => ({ ...prev, profile_picture_url: publicUrl }));

      // Update in database
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ profile_picture_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

    } catch (err) {
      console.error('Error uploading profile picture:', err);
      setError(err.message || 'Failed to upload profile picture');
    } finally {
      setUploadingPicture(false);
    }
  }

  if (loading) return <p>{t(language, 'profile.loadingFanProfile')}</p>;
  if (error && !isEditing) return <p className="error">{error}</p>;

  return (
    <section className="fan-profile">
      <h2 className="fan-title">{t(language, 'profile.fanProfile')}</h2>

      {!isEditing ? (
        <>
          <FanProfileView
            profile={profile}
            followingArtists={followingArtists}
            followingVenues={followingVenues}
            onEdit={() => setIsEditing(true)}
            saving={saving}
            error={error}
          />

          <div className="media-section">
            {/* Videos Section */}
            <div className="videos">
              <h3 className="fan-title" style={{ marginBottom: '1rem' }}>{t(language, 'profile.yourVideos')}</h3>
              {videos.length === 0 && <p>{t(language, 'profile.noVideosUploaded')}</p>}
              {videos.length > 0 && (
                <div className="videos-grid">
                  {videos.map(v => (
                    <div key={v.id} className="video-item">
                      <div className="video-item-header">
                        <strong>{v.title}</strong>
                        <button 
                          className="button cancel" 
                          onClick={() => handleVideoDelete(v.id)}
                          style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        >
                          {t(language, 'common.delete')}
                        </button>
                      </div>
                      {v.api_video_id ? (
                        <div className="video-preview">
                          <img 
                            src={v.thumbnail_url || `https://vod.api.video/vod/${v.api_video_id}/thumbnail.jpg`} 
                            alt={v.title}
                            className="video-thumbnail"
                          />
                          <span className="video-badge">api.video</span>
                        </div>
                      ) : v.src ? (
                        <video src={v.src} controls className="video-player" />
                      ) : (
                        <div className="video-placeholder-small">{t(language, 'videoFeed.noVideoAvailable')}</div>
                      )}
                      {v.description && <p className="video-item-description">{v.description}</p>}
                      {v.view_count !== null && v.view_count !== undefined && (
                        <p className="video-item-meta">
                          {v.view_count} {v.view_count === 1 ? 'view' : 'views'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Photos Section */}
            <div className="photos">
              <h3 className="fan-title" style={{ marginBottom: '1rem' }}>{t(language, 'profile.yourPhotos')}</h3>
              {photos.length === 0 && <p>{t(language, 'profile.noPhotosUploaded')}</p>}
              {photos.length > 0 && (
                <div className="photos-grid">
                  {photos.map(p => (
                    <div key={p.id} className="photo-item">
                      <div className="photo-item-header">
                        <strong>{p.title}</strong>
                        <button 
                          className="button cancel" 
                          onClick={() => handlePhotoDelete(p.id)}
                          style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        >
                          {t(language, 'common.delete')}
                        </button>
                      </div>
                      <img 
                        src={p.photo_url} 
                        alt={p.title}
                        className="photo-preview"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                      {p.description && <p className="photo-item-description">{p.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Upload Forms Row */}
          <div className="upload-forms-row">
            <div className="upload-form">
              <h3>{t(language, 'profile.uploadNewVideo')}</h3>
              <form onSubmit={handleVideoUpload}>
                <input 
                  type="text" 
                  placeholder={t(language, 'profile.videoTitle')} 
                  value={videoTitle} 
                  onChange={(e) => setVideoTitle(e.target.value)}
                  className="input"
                  required
                />
                <textarea
                  placeholder={t(language, 'profile.videoDescription') || 'Video description (optional)'}
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  rows={3}
                  className="input"
                />
                <input 
                  type="file" 
                  accept="video/*" 
                  onChange={(e) => setVideoFile(e.target.files[0])}
                  className="input"
                  required
                />
                <button 
                  type="submit" 
                  disabled={uploadingVideo}
                  className="button"
                >
                  {uploadingVideo ? t(language, 'profile.uploading') : t(language, 'profile.uploadVideo')}
                </button>
                {videoError && <p className="error">{videoError}</p>}
              </form>
            </div>

            <div className="upload-form">
              <h3>{t(language, 'profile.uploadNewPhoto')}</h3>
              <form onSubmit={handlePhotoUpload}>
                <input 
                  type="text" 
                  placeholder={t(language, 'profile.photoTitle')} 
                  value={photoTitle} 
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  className="input"
                  required
                />
                <textarea
                  placeholder={t(language, 'profile.photoDescription') || 'Photo description (optional)'}
                  value={photoDescription}
                  onChange={(e) => setPhotoDescription(e.target.value)}
                  rows={3}
                  className="input"
                />
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={(e) => setPhotoFile(e.target.files[0])}
                  className="input"
                  required
                />
                <button 
                  type="submit" 
                  disabled={uploadingPhoto}
                  className="button"
                >
                  {uploadingPhoto ? t(language, 'profile.uploading') : t(language, 'profile.uploadPhoto')}
                </button>
                {photoError && <p className="error">{photoError}</p>}
              </form>
            </div>
          </div>
        </>
      ) : (
        <FanProfileEdit
          formData={formData}
          onChange={handleChange}
          onGenreChange={handleGenreChange}
          onSave={handleSave}
          onCancel={() => {
            setIsEditing(false);
            setFormData(profile);
            setError(null);
          }}
          onPictureUpload={handleProfilePictureUpload}
          uploadingPicture={uploadingPicture}
          saving={saving}
          error={error}
        />
      )}

    </section>
  );
}
