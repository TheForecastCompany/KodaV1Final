import React from 'react';
import { FaInfoCircle } from 'react-icons/fa';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useSession } from '../../../contexts/SessionContext';
import { t } from '../../../utils/translations';
import './CalendarLegend.css';

export default function CalendarLegend({ onShowInfo }) {
  const { language } = useLanguage();
  const { userRole } = useSession();

  const showInfoButton = userRole === 'musician' || userRole === 'artist' || userRole === 'fan';

  return (
    <div className="calendar-legend">
      <div className="legend-header">
        <span className="legend-title">{t(language, 'calendar.legend') || 'Legend'}</span>
        {showInfoButton && (
          <button
            className="legend-info-button"
            onClick={onShowInfo}
            title={t(language, 'calendar.learnMore') || 'Learn more about availability'}
            aria-label={t(language, 'calendar.learnMore')}
          >
            <FaInfoCircle />
          </button>
        )}
      </div>
      <div className="legend-items">
        {(userRole === 'musician' || userRole === 'artist') && (
          <LegendItem
            color="#28a745"
            label={t(language, 'calendar.acceptedGig')}
          />
        )}
        {(userRole === 'musician' || userRole === 'artist') && (
          <LegendItem
            color="#6c757d"
            label={t(language, 'calendar.pendingGig')}
          />
        )}
        {userRole === 'venue' && (
          <>
            <LegendItem
              color="#28a745"
              label={t(language, 'calendar.bookedGig')}
            />
            <LegendItem
              color="#ffc107"
              label={t(language, 'calendar.openGig')}
            />
          </>
        )}
        <LegendItem
          color="#17a2b8"
          label={t(language, 'calendar.available')}
        />
        <LegendItem
          color="#dc3545"
          label={t(language, 'calendar.blocked')}
        />
      </div>
    </div>
  );
}

function LegendItem({ color, label }) {
  return (
    <div className="legend-item">
      <span className="legend-color" style={{ backgroundColor: color }}></span>
      <span className="legend-label">{label}</span>
    </div>
  );
}

