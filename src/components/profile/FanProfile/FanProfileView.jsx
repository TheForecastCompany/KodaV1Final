import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';

export default function FanProfileView({ profile, followingArtists, followingVenues, onEdit, saving, error }) {
  const { language } = useLanguage();
  const navigate = useNavigate();

  const followingCount = (followingArtists?.length || 0) + (followingVenues?.length || 0);

  return (
    <>
      {profile.profile_picture_url && (
        <div style={{ marginBottom: '1rem' }}>
          <img 
            src={profile.profile_picture_url} 
            alt={t(language, 'common.profile')} 
            style={{ 
              width: '150px', 
              height: '150px', 
              borderRadius: '50%', 
              objectFit: 'cover',
              border: '2px solid #ddd'
            }}
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>
      )}
      <p><strong>{t(language, 'common.name')}:</strong> {profile.name || t(language, 'profile.notSet')}</p>
      <p><strong>{t(language, 'profile.bio')}:</strong> {profile.bio || t(language, 'profile.noBioSet')}</p>

      <div className="section">
        <strong>{t(language, 'profile.favoriteGenres')}:</strong>{' '}
        {profile.favorite_genres.length
          ? profile.favorite_genres.join(', ')
          : t(language, 'profile.noneSelected')}
      </div>

      <div className="section">
        <strong>{t(language, 'common.address')}:</strong>{' '}
        {[profile.street_address, profile.city, profile.state, profile.zip_code, profile.country]
          .filter(Boolean)
          .join(', ') || t(language, 'profile.notSet')}
      </div>

      <div className="section">
        <strong>{t(language, 'profile.followingMusicians')}:</strong>{' '}
        {followingArtists.length > 0
          ? followingArtists.map((a) => <div key={a.id}>{a.name}</div>)
          : t(language, 'profile.notFollowingMusicians')}
      </div>

      <div className="section">
        <strong>{t(language, 'profile.followingVenues')}:</strong>{' '}
        {followingVenues.length > 0
          ? followingVenues.map((v) => <div key={v.id}>{v.name}</div>)
          : t(language, 'profile.notFollowingVenues')}
      </div>

      <div className="profile-actions-container">
        <button 
          className="profile-action-button" 
          onClick={() => navigate('/profile/following')} 
          disabled={saving}
        >
          {t(language, 'follow.following')} ({followingCount})
        </button>
        <button
          className="profile-action-button"
          onClick={() => navigate('/profile/followers')}
          disabled={saving}
        >
          {t(language, 'follow.followers')}
        </button>
        <button 
          className="profile-action-button profile-action-button-primary" 
          onClick={onEdit} 
          disabled={saving}
        >
          {t(language, 'profile.editProfile')}
        </button>
      </div>

      {error && <div className="error">{error}</div>}
    </>
  );
}

