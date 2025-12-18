import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './VenueProfile.css';
import axios from 'axios';

const GENRE_OPTIONS = [
  'Rock', 'Jazz', 'Classical', 'Electronic', 'Pop',
  'Hip-Hop', 'Country', 'Blues', 'Folk', 'Reggae',
];

// Your LocationIQ API key here
const LOCATIONIQ_API_KEY = 'pk.5e4bb3df2653d808710e5e36828eef9b';

async function geocodeAddress(address) {
  try {
    const url = `https://us1.locationiq.com/v1/search.php?key=${LOCATIONIQ_API_KEY}&q=${encodeURIComponent(address)}&format=json`;
    const res = await axios.get(url);
    const result = res.data?.[0];
    if (!result) return null;
    return {
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
    };
  } catch (err) {
    console.error('Geocoding failed:', err);
    return null;
  }
}

export default function VenueProfile() {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [email, setEmail] = useState('');
  const [profile, setProfile] = useState({
    venue_name: '', bio: '',
    profile_picture_url: '', capacity: '', genres: [], phone: '',
    street_address: '', city: '', state: '', zip_code: '', country: '',
    latitude: null,
    longitude: null,
  });

  const [venue, setVenue] = useState({
    id: null, address: '', description: '', images: [],
  });

  const [formData, setFormData] = useState({
    venue_name: '', bio: '',
    profile_picture_url: '', capacity: '', genres: [], phone: '',
    street_address: '', city: '', state: '', zip_code: '', country: '',
  });

  const [venueFormData, setVenueFormData] = useState({
    address: '', description: '', images: []
  });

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
    async function fetchVenueProfile() {
      setLoading(true);
      setError(null);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user) throw new Error('Not logged in');

        setEmail(user.email);

        const { data: profileData, error: profileErr } = await supabase
          .from('profiles')
          .select('venue_name, bio, profile_picture_url, capacity, genres, phone, role, street_address, city, state, zip_code, country, latitude, longitude')
          .eq('id', user.id)
          .single();

        if (profileErr) throw profileErr;
        if (profileData.role !== 'venue') throw new Error(t(language, 'profile.accessDeniedVenue'));


        const { data: venueData, error: venueErr } = await supabase
          .from('venues')
          .select('id, address, description, images')
          .eq('owner_id', user.id)
          .single();

        if (venueErr && venueErr.code !== 'PGRST116') throw venueErr;

        setProfile(profileData);
        setVenue(venueData || {
          id: null, address: '', description: '', images: [],
        });

        // Fetch videos
        await fetchVideos(user.id);

        setFormData({
          venue_name: profileData.venue_name || '',
          bio: profileData.bio || '',
          profile_picture_url: profileData.profile_picture_url || '',
          capacity: profileData.capacity || '',
          genres: profileData.genres || [],
          phone: profileData.phone || '',
          street_address: profileData.street_address || '',
          city: profileData.city || '',
          state: profileData.state || '',
          zip_code: profileData.zip_code || '',
          country: profileData.country || '',
          latitude: profileData.latitude || null,
          longitude: profileData.longitude || null,
        });

        setVenueFormData({
          address: venueData?.address || '',
          description: venueData?.description || profileData.bio || '',
          images: venueData?.images || (profileData.profile_picture_url ? [profileData.profile_picture_url] : []),
        });

      } catch (err) {
        setError(err.message || t(language, 'profile.failedToLoadVenueProfile'));
      }
      setLoading(false);
    }

    fetchVenueProfile();
  }, [saving, language]);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleGenreChange(e) {
    const { value, checked } = e.target;
    setFormData((prev) => {
      const newGenres = checked
        ? [...prev.genres, value]
        : prev.genres.filter((g) => g !== value);
      return { ...prev, genres: newGenres };
    });
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      // Construct full address for geocoding
      const fullAddress = [
        formData.street_address,
        formData.city,
        formData.state,
        formData.zip_code,
        formData.country
      ].filter(Boolean).join(', ');

      // Geocode the address using LocationIQ
      const coords = await geocodeAddress(fullAddress);

      // Prepare profile updates with coordinates if available
      const updates = {
        id: user.id,
        ...formData,
        latitude: coords?.latitude || null,
        longitude: coords?.longitude || null,
        updated_at: new Date().toISOString(),
      };

      const { error: profileUpdateError } = await supabase
        .from('profiles')
        .upsert(updates);
      if (profileUpdateError) throw profileUpdateError;

      // Compose address summary for venues table
      const addressSummary = fullAddress;

      if (!venue.id) {
        const { error: venueInsertError } = await supabase
          .from('venues')
          .insert({
            owner_id: user.id,
            name: formData.venue_name,
            address: venueFormData.address || addressSummary,
            description: venueFormData.description || formData.bio,
            images: venueFormData.images.length > 0 ? venueFormData.images : (formData.profile_picture_url ? [formData.profile_picture_url] : []),
          });
        if (venueInsertError) throw venueInsertError;
      } else {
        const { error: venueUpdateError } = await supabase
          .from('venues')
          .update({
            name: formData.venue_name,
            address: venueFormData.address || addressSummary,
            description: venueFormData.description || formData.bio,
            images: venueFormData.images.length > 0 ? venueFormData.images : (formData.profile_picture_url ? [formData.profile_picture_url] : []),
          })
          .eq('id', venue.id);
        if (venueUpdateError) throw venueUpdateError;
      }

      setIsEditing(false);
    } catch (err) {
      console.error('Save error:', err);
      setError(err.message || t(language, 'profile.failedToSave'));
    } finally {
      setSaving(false);
    }
  }

  async function fetchVideos(userId) {
    const { data, error } = await supabase
      .from('videos')
      .select('id, title, src, api_video_id, thumbnail_url, duration, view_count, description, created_at')
      .eq('musician_id', userId) // Note: venue videos also use musician_id field in your schema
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

  if (loading) return <p className="loading-text">{t(language, 'profile.loadingVenueProfile')}</p>;
  if (error) return <p className="error-text">{error}</p>;

  const formattedAddress = [
    profile.street_address,
    profile.city,
    profile.state,
    profile.zip_code,
    profile.country
  ].filter(Boolean).join(', ');

  return (
    <div className="venue-profile-wrapper">
      <div className="venue-profile-card">
        {profile.profile_picture_url && (
          <img
            src={profile.profile_picture_url}
            alt={t(language, 'common.profile')}
            className="venue-profile-photo"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        )}

        {!isEditing ? (
          <div className="venue-profile-info">
            <div className="venue-profile-header-row">
              <h2>{profile.venue_name || t(language, 'profile.noVenueName')}</h2>
              {(profile.is_verified || profile.verification_status === 'verified_venue') && (
                <span className="trust-badge trust-badge--venue">
                  {t(language, 'trust.verifiedVenue')}
                </span>
              )}
            </div>
            <p className="venue-email">{email}</p>
            <p><strong>{t(language, 'common.address')}:</strong> {formattedAddress || t(language, 'profile.notSet')}</p>
            <p><strong>{t(language, 'profile.bio')}:</strong> {profile.bio || t(language, 'profile.notSet')}</p>
            <p><strong>{t(language, 'profile.venueCapacity')}:</strong> {profile.capacity || t(language, 'common.unknown')}</p>
            <p><strong>{t(language, 'profile.genres')}:</strong> {profile.genres?.length > 0 ? profile.genres.join(', ') : t(language, 'profile.any')}</p>
            <p><strong>{t(language, 'common.phone')}:</strong> {profile.phone || t(language, 'profile.notProvided')}</p>
            <button className="edit-btn" onClick={() => setIsEditing(true)}>{t(language, 'profile.editProfile')}</button>

            <div className="media-section">
              {/* Videos Section */}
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

              {/* Photos Section */}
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
          </div>
        ) : (
          <div className="venue-edit-form">
            <input name="venue_name" value={formData.venue_name} onChange={handleChange} placeholder={t(language, 'profile.venueName')} disabled={saving} />
            <input name="street_address" value={formData.street_address} onChange={handleChange} placeholder={t(language, 'profile.streetAddress')} disabled={saving} />
            <input name="city" value={formData.city} onChange={handleChange} placeholder={t(language, 'profile.city')} disabled={saving} />
            <input name="state" value={formData.state} onChange={handleChange} placeholder={t(language, 'profile.state')} disabled={saving} />
            <input name="zip_code" value={formData.zip_code} onChange={handleChange} placeholder={t(language, 'profile.zipCode')} disabled={saving} />
            <input name="country" value={formData.country} onChange={handleChange} placeholder={t(language, 'profile.country')} disabled={saving} />
            <textarea name="bio" value={formData.bio} onChange={handleChange} rows={4} placeholder={t(language, 'profile.bio')} disabled={saving} />
            <label>
              {t(language, 'profile.profilePicture') || 'Profile Picture'}:<br />
              <input
                type="file"
                accept="image/*"
                onChange={handleProfilePictureUpload}
                disabled={saving || uploadingPicture}
                className="input"
              />
              {uploadingPicture && <p style={{ fontSize: '0.9rem', color: '#666' }}>Uploading...</p>}
              {formData.profile_picture_url && (
                <div style={{ marginTop: '10px' }}>
                  <img 
                    src={formData.profile_picture_url} 
                    alt={t(language, 'profile.venuePreview')} 
                    className="img-preview"
                    style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '8px', marginTop: '8px' }}
                  />
                </div>
              )}
            </label>
            <input name="capacity" value={formData.capacity} onChange={handleChange} placeholder={t(language, 'profile.venueCapacity')} disabled={saving} />
            <input name="phone" value={formData.phone} onChange={handleChange} placeholder={t(language, 'common.phone')} disabled={saving} />

            <fieldset className="genre-checkboxes">
              <legend>{t(language, 'profile.genres')}:</legend>
              {GENRE_OPTIONS.map((genre) => (
                <label key={genre}>
                  <input
                    type="checkbox"
                    value={genre}
                    checked={formData.genres.includes(genre)}
                    onChange={handleGenreChange}
                    disabled={saving}
                  /> {genre}
                </label>
              ))}
            </fieldset>

            {formData.profile_picture_url && (
              <img src={formData.profile_picture_url} alt={t(language, 'profile.venuePreview')} className="img-preview" />
            )}

            <div className="button-group">
              <button onClick={handleSave} disabled={saving}>{saving ? t(language, 'common.saving') : t(language, 'common.save')}</button>
              <button onClick={() => setIsEditing(false)} disabled={saving}>{t(language, 'common.cancel')}</button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
