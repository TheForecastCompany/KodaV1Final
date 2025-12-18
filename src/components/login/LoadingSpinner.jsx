import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './LoadingSpinner.css';
import appLogo from '../../icons/worded_logo-removebg.png'; // Adjust the path if needed

export default function LoadingSpinner() {
  const { language } = useLanguage();
  return (
    <div className="loading-spinner-wrapper">
      <div className="logo-spinner">
        <img src={appLogo} alt={t(language, 'common.appLogo')} className="spinner-logo" />
      </div>
    </div>
  );
}

