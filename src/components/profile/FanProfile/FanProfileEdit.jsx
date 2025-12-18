import React from 'react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';

const GENRE_OPTIONS = [
  'Rock', 'Jazz', 'Classical', 'Electronic', 'Pop',
  'Hip‑Hop', 'Country', 'Blues', 'Folk', 'Reggae',
];

export default function FanProfileEdit({
  formData,
  onChange,
  onGenreChange,
  onSave,
  onCancel,
  onPictureUpload,
  uploadingPicture,
  saving,
  error,
}) {
  const { language } = useLanguage();
  
  return (
    <>
      <label>
        {t(language, 'profile.profilePicture') || 'Profile Picture'}:<br />
        <input
          type="file"
          accept="image/*"
          onChange={onPictureUpload}
          disabled={saving || uploadingPicture}
          className="input"
        />
        {uploadingPicture && <p style={{ fontSize: '0.9rem', color: '#666' }}>Uploading...</p>}
        {formData.profile_picture_url && (
          <div style={{ marginTop: '10px' }}>
            <img 
              src={formData.profile_picture_url} 
              alt="Profile preview" 
              style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '8px', marginTop: '8px' }}
            />
          </div>
        )}
      </label>

      <label>
        {t(language, 'common.name')}:<br />
        <input
          type="text"
          name="name"
          value={formData.name}
          onChange={onChange}
          disabled={saving}
          className="input"
          required
        />
      </label>

      <label>
        {t(language, 'profile.bio')}:<br />
        <textarea
          name="bio"
          value={formData.bio}
          onChange={onChange}
          disabled={saving}
          rows={3}
          className="textarea"
        />
      </label>

      <label>{t(language, 'profile.favoriteGenres')}:</label>
      <div className="checkbox-group">
        {GENRE_OPTIONS.map((genre) => (
          <label key={genre} className="checkbox-label">
            <input
              type="checkbox"
              value={genre}
              checked={formData.favorite_genres.includes(genre)}
              onChange={onGenreChange}
              disabled={saving}
            />
            {genre}
          </label>
        ))}
      </div>

      <label>
        {t(language, 'profile.streetAddress')}:<br />
        <input
          type="text"
          name="street_address"
          value={formData.street_address}
          onChange={onChange}
          disabled={saving}
          className="input"
        />
      </label>

      <label>
        {t(language, 'profile.city')}:<br />
        <input
          type="text"
          name="city"
          value={formData.city}
          onChange={onChange}
          disabled={saving}
          className="input"
        />
      </label>

      <label>
        {t(language, 'profile.state')}:<br />
        <input
          type="text"
          name="state"
          value={formData.state}
          onChange={onChange}
          disabled={saving}
          className="input"
        />
      </label>

      <label>
        {t(language, 'profile.zipCode')}:<br />
        <input
          type="text"
          name="zip_code"
          value={formData.zip_code}
          onChange={onChange}
          disabled={saving}
          className="input"
        />
      </label>

      <label>
        {t(language, 'profile.country')}:<br />
        <input
          type="text"
          name="country"
          value={formData.country}
          onChange={onChange}
          disabled={saving}
          className="input"
        />
      </label>

      <div className="button-group">
        <button className="button" onClick={onSave} disabled={saving}>
          {saving ? t(language, 'common.saving') : t(language, 'common.save')}
        </button>
        <button
          className="button cancel"
          onClick={onCancel}
          disabled={saving}
        >
          {t(language, 'common.cancel')}
        </button>
      </div>

      {error && <div className="error">{error}</div>}
    </>
  );
}
