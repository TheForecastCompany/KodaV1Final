import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import { format, startOfDay, addHours, setHours, setMinutes } from 'date-fns';
import supabase from '../../supabase';
import { useSession } from '../../contexts/SessionContext';
import './DayAvailabilityModal.css';

export default function DayAvailabilityModal({ isOpen, onClose, selectedDate, onSave }) {
  const { language } = useLanguage();
  const { user, userRole } = useSession();
  const [isAllDay, setIsAllDay] = useState(true);
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [loading, setLoading] = useState(false);

  // Reset times when toggling all day
  useEffect(() => {
    if (isAllDay) {
      setStartTime('00:00');
      setEndTime('23:59');
    }
  }, [isAllDay]);

  const loadExistingSlots = useCallback(async () => {
    if (!user || !selectedDate) return;

    try {
      const dayStart = startOfDay(selectedDate);
      const dayEnd = addHours(dayStart, 24);

      const { data, error } = await supabase
        .from('availabilities')
        .select('id, start_time, end_time, type')
        .eq('user_id', user.id)
        .gte('start_time', dayStart.toISOString())
        .lt('start_time', dayEnd.toISOString())
        .eq('type', 'blocked')
        .order('start_time', { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        // Check if there's an all-day block
        const allDayBlock = data.find(slot => {
          const start = new Date(slot.start_time);
          const end = new Date(slot.end_time);
          const startHour = start.getHours();
          const startMin = start.getMinutes();
          const endHour = end.getHours();
          const endMin = end.getMinutes();
          return startHour === 0 && startMin === 0 && endHour === 23 && endMin === 59;
        });

        if (allDayBlock) {
          setIsAllDay(true);
          setStartTime('00:00');
          setEndTime('23:59');
        } else {
          // Use the first blocked slot's times
          const firstSlot = data[0];
          const start = new Date(firstSlot.start_time);
          const end = new Date(firstSlot.end_time);
          setIsAllDay(false);
          setStartTime(formatTime(start));
          setEndTime(formatTime(end));
        }
      } else {
        // No existing blocks, default to all day
        setIsAllDay(true);
        setStartTime('00:00');
        setEndTime('23:59');
      }
    } catch (err) {
      console.error('Error loading existing slots:', err);
      // Default to all day on error
      setIsAllDay(true);
      setStartTime('00:00');
      setEndTime('23:59');
    }
  }, [user, selectedDate]);

  useEffect(() => {
    if (isOpen && selectedDate) {
      loadExistingSlots();
    }
  }, [isOpen, selectedDate, loadExistingSlots]);

  // Reset times when toggling all day
  useEffect(() => {
    if (isAllDay) {
      setStartTime('00:00');
      setEndTime('23:59');
    }
  }, [isAllDay]);

  const formatTime = (date) => {
    return format(date, 'HH:mm');
  };

  const handleSave = async () => {
    if (!user || !selectedDate) return;

    setLoading(true);
    try {
      const dayStart = startOfDay(selectedDate);
      const dayEnd = addHours(dayStart, 24);

      // Delete existing blocked slots for this day
      const { error: deleteError } = await supabase
        .from('availabilities')
        .delete()
        .eq('user_id', user.id)
        .eq('type', 'blocked')
        .gte('start_time', dayStart.toISOString())
        .lt('start_time', dayEnd.toISOString());

      if (deleteError) throw deleteError;

      // Determine start and end times
      let startDateTime, endDateTime;
      
      if (isAllDay) {
        startDateTime = setHours(setMinutes(dayStart, 0), 0);
        endDateTime = setHours(setMinutes(dayStart, 59), 23);
      } else {
        const [startHour, startMin] = startTime.split(':').map(Number);
        const [endHour, endMin] = endTime.split(':').map(Number);
        startDateTime = setHours(setMinutes(dayStart, startMin), startHour);
        endDateTime = setHours(setMinutes(dayStart, endMin), endHour);
      }

      // Insert the blocked slot
      const { error: insertError } = await supabase
        .from('availabilities')
        .insert([{
          user_id: user.id,
          role: userRole,
          start_time: startDateTime.toISOString(),
          end_time: endDateTime.toISOString(),
          type: 'blocked',
        }]);

      if (insertError) throw insertError;

      if (onSave) onSave();
      onClose();
    } catch (err) {
      console.error('Error saving unavailable time:', err);
      alert(t(language, 'calendar.availabilitySaveError'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    if (!user || !selectedDate) return;

    setLoading(true);
    try {
      const dayStart = startOfDay(selectedDate);
      const dayEnd = addHours(dayStart, 24);

      // Delete all blocked slots for this day
      const { error: deleteError } = await supabase
        .from('availabilities')
        .delete()
        .eq('user_id', user.id)
        .eq('type', 'blocked')
        .gte('start_time', dayStart.toISOString())
        .lt('start_time', dayEnd.toISOString());

      if (deleteError) throw deleteError;

      if (onSave) onSave();
      onClose();
    } catch (err) {
      console.error('Error removing unavailable time:', err);
      alert(t(language, 'calendar.availabilitySaveError'));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !selectedDate) return null;

  const formattedDate = format(selectedDate, 'EEEE, MMMM d, yyyy');

  return (
    <div className="day-modal-overlay" onClick={onClose}>
      <div className="day-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="day-modal-header">
          <h3>{t(language, 'calendar.customizeDay') || 'Customize Time Slots'}</h3>
          <button className="day-modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="day-modal-body">
          <div className="day-date-info">
            <p className="day-date-label">{formattedDate}</p>
          </div>

          <div className="day-unavailable-container">
            <div className="day-all-day-toggle">
              <label className="day-toggle-label">
                <input
                  type="checkbox"
                  checked={isAllDay}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsAllDay(checked);
                    if (!checked && startTime === '00:00' && endTime === '23:59') {
                      // Set default times when unchecking all day
                      setStartTime('09:00');
                      setEndTime('17:00');
                    }
                  }}
                />
                <span>{t(language, 'calendar.allDayUnavailable') || 'Unavailable all day'}</span>
              </label>
            </div>

            {!isAllDay && (
              <div className="day-time-range">
                <div className="day-time-input-group">
                  <label>{t(language, 'calendar.unavailableFrom') || 'Unavailable from'}</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <span className="day-time-separator">→</span>
                <div className="day-time-input-group">
                  <label>{t(language, 'calendar.unavailableUntil') || 'Until'}</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="day-modal-footer">
          <button className="day-modal-button remove" onClick={handleRemove} disabled={loading}>
            {t(language, 'calendar.removeUnavailable') || 'Remove Unavailable Time'}
          </button>
          <div className="day-footer-right">
            <button className="day-modal-button cancel" onClick={onClose} disabled={loading}>
              {t(language, 'common.cancel')}
            </button>
            <button className="day-modal-button save" onClick={handleSave} disabled={loading}>
              {loading ? t(language, 'common.saving') || 'Saving...' : t(language, 'common.save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

