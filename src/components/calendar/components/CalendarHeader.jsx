import React from 'react';
import { FaCalendarPlus } from 'react-icons/fa';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './CalendarHeader.css';

export default function CalendarHeader({ onDownloadIcs, downloading, loading }) {
  const { language } = useLanguage();

  return (
    <div className="calendar-header">
      <div className="calendar-header-left">
        <FaCalendarPlus className="calendar-header-icon" />
        <h2 className="calendar-header-title">{t(language, 'calendar.title')}</h2>
      </div>
      <button
        type="button"
        className="calendar-download-button"
        onClick={onDownloadIcs}
        disabled={downloading || loading}
      >
        {downloading
          ? t(language, 'calendar.downloadingIcs')
          : t(language, 'calendar.downloadIcs')}
      </button>
    </div>
  );
}

