import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './AvailabilityInfoModal.css';

export default function AvailabilityInfoModal({ isOpen, onClose, userRole }) {
  const { language } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="availability-modal-overlay" onClick={onClose}>
      <div className="availability-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="availability-modal-header">
          <h3>{t(language, 'calendar.availabilityInfoTitle') || 'Availability & Blocked Time'}</h3>
          <button className="availability-modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="availability-modal-body">
          <div className="info-section">
            <h4>{t(language, 'calendar.howItWorks') || 'How It Works'}</h4>
            <p>{t(language, 'calendar.availabilityExplanation') || 'Mark time slots on your calendar as "Available" or "Blocked" to help manage your schedule.'}</p>
          </div>

          {(userRole === 'musician' || userRole === 'artist' || userRole === 'fan') && (
            <>
              <div className="info-section">
                <h4>{t(language, 'calendar.blockedZones') || 'Blocked Time Zones'}</h4>
                <p>{t(language, 'calendar.blockedExplanation') || 'Gigs that fall within your blocked time zones will be hidden from your calendar. This helps you focus on gigs you can actually attend.'}</p>
                <ul>
                  <li>{t(language, 'calendar.blockedBenefit1') || 'Gigs in blocked zones are automatically filtered out'}</li>
                  <li>{t(language, 'calendar.blockedBenefit2') || 'Helps you avoid scheduling conflicts'}</li>
                  <li>{t(language, 'calendar.blockedBenefit3') || 'Keeps your calendar clean and focused'}</li>
                </ul>
              </div>

              <div className="info-section">
                <h4>{t(language, 'calendar.availableZones') || 'Available Time Zones'}</h4>
                <p>{t(language, 'calendar.availableExplanation') || 'Gigs that fall within your available time zones are highlighted and emphasized on your calendar.'}</p>
                <ul>
                  <li>{t(language, 'calendar.availableBenefit1') || 'Gigs in available zones are visually emphasized'}</li>
                  <li>{t(language, 'calendar.availableBenefit2') || 'Makes it easy to spot opportunities you can take'}</li>
                  <li>{t(language, 'calendar.availableBenefit3') || 'Helps you quickly identify the best gigs for your schedule'}</li>
                </ul>
              </div>
            </>
          )}

          <div className="info-section">
            <h4>{t(language, 'calendar.howToUse') || 'How to Use'}</h4>
            <ol>
              <li>{t(language, 'calendar.step1') || 'Click and drag on the calendar to select a time slot'}</li>
              <li>{t(language, 'calendar.step2') || 'Choose "Available" or "Blocked" when prompted'}</li>
              <li>{t(language, 'calendar.step3') || 'Click on availability blocks to remove them'}</li>
              <li>{t(language, 'calendar.step4') || 'Your calendar will automatically filter and emphasize gigs based on your availability'}</li>
            </ol>
          </div>
        </div>

        <div className="availability-modal-footer">
          <button className="availability-modal-button" onClick={onClose}>
            {t(language, 'common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

