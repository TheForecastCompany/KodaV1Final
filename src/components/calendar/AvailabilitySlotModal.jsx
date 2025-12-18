import React, { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './AvailabilitySlotModal.css';

export default function AvailabilitySlotModal({ isOpen, onClose, onConfirm, start, end }) {
  const { language } = useLanguage();
  const [selectedType, setSelectedType] = useState('available');

  if (!isOpen) return null;

  const formatDateTime = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  };

  const handleConfirm = () => {
    onConfirm(selectedType);
    onClose();
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="slot-modal-header">
          <h3>{t(language, 'calendar.markTimeSlot') || 'Mark Time Slot'}</h3>
          <button className="slot-modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="slot-modal-body">
          <div className="slot-time-info">
            <p className="slot-time-label">{t(language, 'calendar.selectedTime') || 'Selected Time'}:</p>
            <p className="slot-time-range">
              {start && formatDateTime(start)} → {end && formatDateTime(end)}
            </p>
          </div>

          <div className="slot-type-selector">
            <label 
              className={`slot-type-option ${selectedType === 'available' ? 'selected' : ''}`}
              onClick={() => setSelectedType('available')}
            >
              <input
                type="radio"
                name="slotType"
                value="available"
                checked={selectedType === 'available'}
                onChange={() => setSelectedType('available')}
              />
              <span className="slot-type-color" style={{ backgroundColor: '#17a2b8' }}></span>
              <div className="slot-type-info">
                <strong>{t(language, 'calendar.available')}</strong>
                <span>{t(language, 'calendar.availableDescription') || 'Mark this time as available for gigs'}</span>
              </div>
            </label>

            <label 
              className={`slot-type-option ${selectedType === 'blocked' ? 'selected' : ''}`}
              onClick={() => setSelectedType('blocked')}
            >
              <input
                type="radio"
                name="slotType"
                value="blocked"
                checked={selectedType === 'blocked'}
                onChange={() => setSelectedType('blocked')}
              />
              <span className="slot-type-color" style={{ backgroundColor: '#dc3545' }}></span>
              <div className="slot-type-info">
                <strong>{t(language, 'calendar.blocked')}</strong>
                <span>{t(language, 'calendar.blockedDescription') || 'Block this time - gigs here will be hidden'}</span>
              </div>
            </label>
          </div>
        </div>

        <div className="slot-modal-footer">
          <button className="slot-modal-button cancel" onClick={onClose}>
            {t(language, 'common.cancel')}
          </button>
          <button className="slot-modal-button confirm" onClick={handleConfirm}>
            {t(language, 'common.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

