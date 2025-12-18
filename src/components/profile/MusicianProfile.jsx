import React, { useState, useEffect } from 'react';
import supabase from '../../supabase';
import FanReviewForm from '../reviews/FanReviewForm';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './MusicianProfile.css';

const GENRE_OPTIONS = [
  'Rock', 'Jazz', 'Classical', 'Electronic', 'Pop', 'Hip-Hop', 'Country', 'Blues', 'Folk', 'Reggae',
];
const INSTRUMENT_OPTIONS = [
  'Guitar', 'Vocals', 'Drums', 'Bass', 'Keyboard', 'Violin', 'Saxophone', 'Trumpet', 'Other',
];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const STAR_FULL = '★';
const STAR_EMPTY = '☆';

function renderStars(avg) {
  const fullStars = Math.round(avg);
  return Array.from({ length: 5 }, (_, i) => (i < fullStars ? STAR_FULL : STAR_EMPTY)).join('');
}

export default function MusicianProfile() {
  const { language } = useLanguage();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({
    name: '', bio: '', email: '', genres: [], instruments: [],
    spotify_url: '', soundcloud_url: '', youtube_url: '',
    availability: {}, profile_picture_url: '', hourly_rate: '',
    street_address: '', city: '', state: '', zip_code: '', country: '',
    latitude: null, longitude: null,
  });   
  const [bioInput, setBioInput] = useState('');
  const [loading, setLoading] = useState(false);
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
  const [fanReviews, setFanReviews] = useState([]);
  const [professionalReviews, setProfessionalReviews] = useState([]);
  const [uploadingPicture, setUploadingPicture] = useState(false);

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function fetchProfile(userId, email) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error loading profile:', error);
      setProfile((p) => ({ ...p, email }));
      setBioInput('');
    } else {
      setProfile({ ...data, email });
      setBioInput(data.bio || '');
    }
  }

  async function fetchVideos(userId) {
    const { data, error } = await supabase
      .from('videos')
      .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
      .eq('musician_id', userId)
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

  async function fetchReviews(userId) {
    const { data: fanData, error: fanError } = await supabase
      .from('fan_reviews')
      .select('rating, comment, tags, created_at, reviewer_id')
      .eq('reviewee_id', userId)
      .order('created_at', { ascending: false });
    if (fanError) console.error('Error loading fan reviews:', fanError);
    else setFanReviews(fanData);

    const { data: profData, error: profError } = await supabase
      .from('professional_reviews')
      .select('ratings')
      .eq('reviewee_id', userId);
    if (profError) console.error('Error loading professional reviews:', profError);
    else setProfessionalReviews(profData);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const u = session.user;
        setUser(u);
        fetchProfile(u.id, u.email);
        fetchVideos(u.id);
        fetchReviews(u.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const u = session.user;
        setUser(u);
        fetchProfile(u.id, u.email);
        fetchVideos(u.id);
        fetchReviews(u.id);
      } else {
        setUser(null);
        setProfile({
          name: '', bio: '', email: '', genres: [], instruments: [],
          spotify_url: '', soundcloud_url: '', youtube_url: '',
          availability: {}, profile_picture_url: '', hourly_rate: ''
        });
        setBioInput('');
        setIsEditing(false);
        setVideos([]);
        setPhotos([]);
        setFanReviews([]);
        setProfessionalReviews([]);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleProfileSave(e) {
    e.preventDefault();
    if (!profile.name.trim() || !bioInput.trim()) {
      alert(t(language, 'profile.nameAndBioRequired'));
      return;
    }
    setLoading(true);
  
    try {
      const fullAddress = `${profile.street_address}, ${profile.city}, ${profile.state}, ${profile.zip_code}, ${profile.country}`;
      const encodedAddress = encodeURIComponent(fullAddress);
      const apiKey = 'pk.5e4bb3df2653d808710e5e36828eef9b';
      const url = `https://us1.locationiq.com/v1/search.php?key=${apiKey}&q=${encodedAddress}&format=json`;
  
      const response = await fetch(url);
      const data = await response.json();
  
      if (!data || data.error || !data[0]) {
        throw new Error('Unable to geocode address');
      }
  
      const lat = parseFloat(data[0].lat);
      const lon = parseFloat(data[0].lon);
  
      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        ...profile,
        bio: bioInput.trim(),
        hourly_rate: profile.hourly_rate ? parseFloat(profile.hourly_rate) : null,
        latitude: lat,
        longitude: lon,
      });
  
      if (error) throw error;

      alert(t(language, 'profile.profileUpdated'));
      setIsEditing(false);
      fetchProfile(user.id, user.email);
    } catch (err) {
      alert(t(language, 'profile.errorUpdatingProfile') + ': ' + err.message);
    } finally {
      setLoading(false);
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

  async function handleProfilePictureUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be less than 5MB');
      return;
    }

    setUploadingPicture(true);

    try {
      if (!user) throw new Error('Not logged in');

      // Delete old profile picture if it exists
      if (profile.profile_picture_url) {
        try {
          const oldPath = profile.profile_picture_url.split('/profile-pictures/')[1];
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

      // Update profile state
      setProfile(prev => ({ ...prev, profile_picture_url: publicUrl }));

      // Update in database
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ profile_picture_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

    } catch (err) {
      console.error('Error uploading profile picture:', err);
      alert(err.message || 'Failed to upload profile picture');
    } finally {
      setUploadingPicture(false);
    }
  }

  async function handleVideoDelete(videoId) {
    if (!window.confirm(t(language, 'profile.confirmDeleteVideo'))) return;
    try {
      const { error } = await supabase.from('videos').delete().eq('id', videoId).eq('musician_id', user.id);
      if (error) throw error;
      fetchVideos(user.id);
      alert(t(language, 'profile.videoDeleted'));
    } catch (err) {
      alert(t(language, 'common.error') + ': ' + err.message);
    }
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

  function toggleMultiSelect(field, value) {
    setProfile((p) => ({
      ...p,
      [field]: p[field].includes(value) ? p[field].filter((v) => v !== value) : [...p[field], value],
    }));
  }

  function toggleAvailability(day) {
    setProfile((p) => ({
      ...p,
      availability: {
        ...p.availability,
        [day]: !p.availability?.[day],
      },
    }));
  }

  function handleCancelEdit() {
    setBioInput(profile.bio || '');
    setIsEditing(false);
  }

  const avgFanRating = fanReviews.length
    ? fanReviews.reduce((sum, r) => sum + r.rating, 0) / fanReviews.length
    : 0;

  const categoryAverages = {};
  if (professionalReviews.length) {
    const totals = {};
    professionalReviews.forEach(({ ratings }) => {
      Object.entries(ratings).forEach(([key, value]) => {
        totals[key] = (totals[key] || 0) + value;
      });
    });
    Object.entries(totals).forEach(([key, sum]) => {
      categoryAverages[key] = sum / professionalReviews.length;
    });
  }

  if (!user) {
    return (
      <div className="musician-profile-wrapper">
        <div className="musician-profile-card">
          <h2>{t(language, 'profile.notLoggedIn')}</h2>
          <p>{t(language, 'profile.pleaseLogIn')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="musician-profile-wrapper">
      <div className="musician-profile-card">
        {profile.profile_picture_url && (
          <img
            src={profile.profile_picture_url}
            alt={t(language, 'common.profile')}
            className="musician-profile-photo"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        )}

        {!isEditing ? (
          <div className="musician-profile-info">
            <div className="musician-profile-header-row">
              <h2>{profile.name || profile.email}</h2>
              {(profile.is_verified || profile.verification_status === 'verified_musician') && (
                <span className="trust-badge trust-badge--musician">
                  {t(language, 'trust.verifiedMusician')}
                </span>
              )}
            </div>
            <p className="musician-email">{profile.email}</p>
            {profile.street_address || profile.city || profile.state ? (
              <p><strong>{t(language, 'common.address')}:</strong> {[profile.street_address, profile.city, profile.state, profile.zip_code, profile.country].filter(Boolean).join(', ') || t(language, 'profile.notSet')}</p>
            ) : null}
            <p><strong>{t(language, 'profile.bio')}:</strong> {profile.bio || t(language, 'profile.noBioSetYet')}</p>
            <p><strong>{t(language, 'profile.genres')}:</strong> {profile.genres?.length > 0 ? profile.genres.join(', ') : t(language, 'profile.notSpecified')}</p>
            <p><strong>{t(language, 'profile.instruments')}:</strong> {profile.instruments?.length > 0 ? profile.instruments.join(', ') : t(language, 'profile.notSpecified')}</p>
            {profile.spotify_url && <p><strong>{t(language, 'profile.spotify')}:</strong> <a href={profile.spotify_url} target="_blank" rel="noreferrer">{profile.spotify_url}</a></p>}
            {profile.soundcloud_url && <p><strong>{t(language, 'profile.soundcloud')}:</strong> <a href={profile.soundcloud_url} target="_blank" rel="noreferrer">{profile.soundcloud_url}</a></p>}
            {profile.youtube_url && <p><strong>{t(language, 'profile.youtube')}:</strong> <a href={profile.youtube_url} target="_blank" rel="noreferrer">{profile.youtube_url}</a></p>}
            <p><strong>{t(language, 'profile.availability')}:</strong> {WEEKDAYS.filter(day => profile.availability?.[day]).join(', ') || t(language, 'profile.notSpecified')}</p>
            <p><strong>{t(language, 'profile.hourlyRate')}:</strong> {profile.hourly_rate ? `$${profile.hourly_rate}` : t(language, 'profile.notSpecified')}</p>

            <div className="review-summary">
              <h3>{t(language, 'profile.fanRating')}</h3>
              <div className="stars">{renderStars(avgFanRating)} ({avgFanRating.toFixed(1)})</div>

              {Object.keys(categoryAverages).length > 0 && (
                <>
                  <h3>{t(language, 'profile.professionalRatings')}</h3>
                  <ul className="category-ratings">
                    {Object.entries(categoryAverages).map(([key, avg]) => (
                      <li key={key}>
                        <strong>{t(language, 'reviews.' + key.replace(/_([a-z])/g, (g) => g[1].toUpperCase()))}:</strong> {renderStars(avg)} ({avg.toFixed(1)})
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            {user && (
              <div className="fan-review-form">
                <h3>{t(language, 'profile.leaveFanReview')}</h3>
                <FanReviewForm revieweeId={user.id} revieweeRole="musician" />
              </div>
            )}

            {fanReviews.length > 0 && (
              <div className="fan-reviews-list">
                <h3>{t(language, 'profile.fanReviews')}</h3>
                {fanReviews.map((r, i) => (
                  <div key={i} className="fan-review-item">
                    <div className="stars">{renderStars(r.rating)}</div>
                    {r.comment && <p>{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}

            <button className="edit-btn" onClick={() => setIsEditing(true)}>{t(language, 'profile.editProfile')}</button>

            <div className="media-section">
              <div className="videos">
                <h3>{t(language, 'profile.yourVideos')}</h3>
                {videos.length === 0 && <p>{t(language, 'profile.noVideosUploaded')}</p>}
                {videos.length > 0 && (
                  <div className="videos-grid">
                    {videos.map(v => (
                      <div key={v.id} className="video-item">
                        <div className="video-item-header">
                          <strong>{v.title}</strong>
                          <button 
                            className="delete-btn" 
                            onClick={() => handleVideoDelete(v.id)}
                            aria-label={t(language, 'common.delete')}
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

              <div className="photos">
                <h3>{t(language, 'profile.yourPhotos')}</h3>
                {photos.length === 0 && <p>{t(language, 'profile.noPhotosUploaded')}</p>}
                {photos.length > 0 && (
                  <div className="photos-grid">
                    {photos.map(p => (
                      <div key={p.id} className="photo-item">
                        <div className="photo-item-header">
                          <strong>{p.title}</strong>
                          <button 
                            className="delete-btn" 
                            onClick={() => handlePhotoDelete(p.id)}
                            aria-label={t(language, 'common.delete')}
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

            <div className="upload-forms-row">
              <div className="upload-form">
                <h3>{t(language, 'profile.uploadNewVideo')}</h3>
                <form onSubmit={handleVideoUpload}>
                  <input 
                    type="text" 
                    placeholder={t(language, 'profile.videoTitle')} 
                    value={videoTitle} 
                    onChange={(e) => setVideoTitle(e.target.value)}
                    required
                  />
                  <textarea
                    placeholder={t(language, 'profile.videoDescription') || 'Video description (optional)'}
                    value={videoDescription}
                    onChange={(e) => setVideoDescription(e.target.value)}
                    rows={3}
                  />
                  <input 
                    type="file" 
                    accept="video/*" 
                    onChange={(e) => setVideoFile(e.target.files[0])}
                    required
                  />
                  <button type="submit" disabled={uploadingVideo}>{uploadingVideo ? t(language, 'profile.uploading') : t(language, 'profile.uploadVideo')}</button>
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
                    required
                  />
                  <textarea
                    placeholder={t(language, 'profile.photoDescription') || 'Photo description (optional)'}
                    value={photoDescription}
                    onChange={(e) => setPhotoDescription(e.target.value)}
                    rows={3}
                  />
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={(e) => setPhotoFile(e.target.files[0])}
                    required
                  />
                  <button type="submit" disabled={uploadingPhoto}>{uploadingPhoto ? t(language, 'profile.uploading') : t(language, 'profile.uploadPhoto')}</button>
                  {photoError && <p className="error">{photoError}</p>}
                </form>
              </div>
            </div>

            <button onClick={handleLogout} className="logout-btn">{t(language, 'common.logOut')}</button>
          </div>
        ) : (
          <form className="musician-edit-form" onSubmit={handleProfileSave}>
            <input type="text" placeholder={t(language, 'common.name')} required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            <textarea placeholder={t(language, 'profile.bio')} required value={bioInput} onChange={(e) => setBioInput(e.target.value)} />
            <label>{t(language, 'profile.genres')}:</label>
            <div className="checkbox-group">
              {GENRE_OPTIONS.map(g => (
                <label key={g}><input type="checkbox" checked={profile.genres.includes(g)} onChange={() => toggleMultiSelect('genres', g)} /> {g}</label>
              ))}
            </div>
            <label>{t(language, 'profile.instruments')}:</label>
            <div className="checkbox-group">
              {INSTRUMENT_OPTIONS.map(i => (
                <label key={i}><input type="checkbox" checked={profile.instruments.includes(i)} onChange={() => toggleMultiSelect('instruments', i)} /> {i}</label>
              ))}
            </div>
            <input type="url" placeholder={t(language, 'profile.spotify') + ' URL'} value={profile.spotify_url} onChange={(e) => setProfile({ ...profile, spotify_url: e.target.value })} />
            <input type="url" placeholder={t(language, 'profile.soundcloud') + ' URL'} value={profile.soundcloud_url} onChange={(e) => setProfile({ ...profile, soundcloud_url: e.target.value })} />
            <input type="url" placeholder={t(language, 'profile.youtube') + ' URL'} value={profile.youtube_url} onChange={(e) => setProfile({ ...profile, youtube_url: e.target.value })} />
            <input type="text" placeholder={t(language, 'profile.streetAddress')} value={profile.street_address} onChange={(e) => setProfile({ ...profile, street_address: e.target.value })} />
            <input type="text" placeholder={t(language, 'profile.city')} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />
            <input type="text" placeholder={t(language, 'profile.state')} value={profile.state} onChange={(e) => setProfile({ ...profile, state: e.target.value })} />
            <input type="text" placeholder={t(language, 'profile.zipCode')} value={profile.zip_code} onChange={(e) => setProfile({ ...profile, zip_code: e.target.value })} />
            <input type="text" placeholder={t(language, 'profile.country')} value={profile.country} onChange={(e) => setProfile({ ...profile, country: e.target.value })} />
            <label>{t(language, 'profile.availability')}:</label>
            <div className="checkbox-group">
              {WEEKDAYS.map(day => {
                const dayLabel = t(language, `common.${day}`);
                return (
                <label key={day}><input type="checkbox" checked={profile.availability?.[day] || false} onChange={() => toggleAvailability(day)} /> {dayLabel}</label>
                );
              })}
            </div>
            <label>
              {t(language, 'profile.profilePicture') || 'Profile Picture'}:<br />
              <input
                type="file"
                accept="image/*"
                onChange={handleProfilePictureUpload}
                disabled={loading || uploadingPicture}
                className="input"
              />
              {uploadingPicture && <p style={{ fontSize: '0.9rem', color: '#666' }}>Uploading...</p>}
              {profile.profile_picture_url && (
                <div style={{ marginTop: '10px' }}>
                  <img 
                    src={profile.profile_picture_url} 
                    alt={t(language, 'profile.profilePreview')} 
                    className="img-preview"
                    style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '8px', marginTop: '8px' }}
                  />
                </div>
              )}
            </label>
            <input type="number" placeholder={t(language, 'profile.hourlyRate')} min="0" step="0.01" value={profile.hourly_rate} onChange={(e) => setProfile({ ...profile, hourly_rate: e.target.value })} />
            <div className="button-group">
              <button type="submit" disabled={loading}>{loading ? t(language, 'common.saving') : t(language, 'common.save')}</button>
              <button type="button" onClick={handleCancelEdit} disabled={loading}>{t(language, 'common.cancel')}</button>
            </div>
          </form>
        )}
      </div>

    </div>
  );
}






