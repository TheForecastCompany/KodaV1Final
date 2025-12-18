import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSession } from '../../contexts/SessionContext';
import { t } from '../../utils/translations';
import FanProfile from './FanProfile/FanProfile';
import MusicianProfile from './MusicianProfile';
import VenueProfile from './VenueProfile';
import UserAnalyticsDashboard from '../analytics/UserAnalyticsDashboard';
import Receipts from '../analytics/Receipts';
import './ProfileContainer.css';

export default function ProfileContainer() {
  const { language } = useLanguage();
  const { userRole } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSubTab, setActiveSubTab] = useState('profile');

  // Determine active sub-tab from URL
  useEffect(() => {
    const path = location.pathname;
    if (path.includes('/profile/receipts')) {
      setActiveSubTab('receipts');
    } else if (path.includes('/profile/analytics')) {
      setActiveSubTab('analytics');
    } else {
      setActiveSubTab('profile');
    }
  }, [location.pathname]);

  function handleSubTabChange(tab) {
    setActiveSubTab(tab);
    if (tab === 'profile') {
      // Navigate to role-specific profile
      if (userRole === 'musician') {
        navigate('/profile');
      } else if (userRole === 'venue') {
        navigate('/profile');
      } else if (userRole === 'fan') {
        navigate('/profile');
      }
    } else if (tab === 'analytics') {
      navigate('/profile/analytics');
    } else if (tab === 'receipts') {
      navigate('/profile/receipts');
    }
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <h1>{t(language, 'common.profile')}</h1>
      </div>

      <div className="profile-subtabs">
        <button
          className={`profile-subtab ${activeSubTab === 'profile' ? 'active' : ''}`}
          onClick={() => handleSubTabChange('profile')}
        >
          {t(language, 'profile.profile')}
        </button>
        <button
          className={`profile-subtab ${activeSubTab === 'analytics' ? 'active' : ''}`}
          onClick={() => handleSubTabChange('analytics')}
        >
          {t(language, 'analytics.analytics')}
        </button>
        <button
          className={`profile-subtab ${activeSubTab === 'receipts' ? 'active' : ''}`}
          onClick={() => handleSubTabChange('receipts')}
        >
          {t(language, 'analytics.receipts')}
        </button>
      </div>

      <div className="profile-content">
        {activeSubTab === 'profile' && (
          <>
            {userRole === 'musician' && <MusicianProfile />}
            {userRole === 'venue' && <VenueProfile />}
            {(userRole === 'fan' || !userRole) && <FanProfile />}
          </>
        )}
        {activeSubTab === 'analytics' && <UserAnalyticsDashboard />}
        {activeSubTab === 'receipts' && <Receipts />}
      </div>
    </div>
  );
}







