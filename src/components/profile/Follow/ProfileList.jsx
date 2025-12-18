// src/components/profile/Follow/ProfileList.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './ProfileList.css';

export default function ProfileList({ profiles }) {
  const { language } = useLanguage();
  
  const getRoleLabel = (role) => {
    const roleLower = (role || '').toLowerCase();
    switch (roleLower) {
      case 'fan':
        return t(language, 'follow.fan');
      case 'musician':
      case 'artist':
        return t(language, 'follow.musician');
      case 'venue':
        return t(language, 'follow.venue');
      default:
        return t(language, 'follow.user');
    }
  };

  const getRoleIcon = (role) => {
    const roleLower = (role || '').toLowerCase();
    switch (roleLower) {
      case 'fan':
        return '👤';
      case 'musician':
      case 'artist':
        return '🎵';
      case 'venue':
        return '🏢';
      default:
        return '👤';
    }
  };

  return (
    <div className="profiles-grid">
      {profiles.map(profile => {
        // Normalize role to lowercase string safely
        const role = (profile.role || '').toLowerCase();

        let basePath;
        switch (role) {
          case 'fan':
            basePath = '/fan';
            break;
          case 'musician':
          case 'artist':
            basePath = '/musician';
            break;
          case 'venue':
            basePath = '/venue';
            break;
          default:
            basePath = '/';
        }

        return (
          <Link
            key={profile.id}
            to={`${basePath}/${profile.id}`}
            className="profile-card"
          >
            <div className="profile-card-image">
              <img
                src={profile.profile_picture_url || '/default-avatar.png'}
                alt={profile.name || t(language, 'follow.profile')}
                className="profile-avatar"
              />
            </div>
            <div className="profile-card-info">
              <h3 className="profile-name">{profile.name || t(language, 'follow.noName')}</h3>
              <div className="profile-role">
                <span className="role-icon">{getRoleIcon(role)}</span>
                <span className="role-label">{getRoleLabel(role)}</span>
              </div>
              {profile.bio && (
                <p className="profile-bio">
                  {profile.bio.length > 100 
                    ? `${profile.bio.substring(0, 100)}...` 
                    : profile.bio}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
