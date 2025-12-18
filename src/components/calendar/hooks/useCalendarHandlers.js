import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../../supabase';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useSession } from '../../../contexts/SessionContext';
import { t } from '../../../utils/translations';

export function useCalendarHandlers(refetchEvents) {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { user, userRole } = useSession();
  
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [showDayModal, setShowDayModal] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const handleEventClick = (event) => {
    if (event.isAvailability) {
      handleRemoveAvailability(event);
      return;
    }
    navigate(`/gigs/${event.id}`);
  };

  const handleRemoveAvailability = async (event) => {
    const rawId = typeof event.id === 'string' && event.id.startsWith('availability-')
      ? event.id.replace('availability-', '')
      : event.id;

    if (window.confirm(t(language, 'calendar.removeAvailabilityConfirm'))) {
      try {
        await supabase
          .from('availabilities')
          .delete()
          .eq('id', rawId);
        refetchEvents();
      } catch (err) {
        console.error('Failed to remove availability:', err.message);
      }
    }
  };

  const handleSelectSlot = ({ start, end }) => {
    if (!user) return;
    
    const timeDiff = Math.abs(end.getTime() - start.getTime());
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    const daysDiff = timeDiff / (1000 * 60 * 60 * 24);
    const startDay = start.getDate();
    const endDay = end.getDate();
    const isDifferentDays = startDay !== endDay;
    
    // Day click detection
    if (hoursDiff >= 20 || hoursDiff < 1 || (isDifferentDays && daysDiff <= 1.2)) {
      setSelectedDay(start);
      setShowDayModal(true);
      return;
    }
    
    // Drag selection
    setSelectedSlot({ start, end });
    setShowSlotModal(true);
  };

  const handleConfirmSlot = async (type) => {
    try {
      if (!user || !selectedSlot) return;

      const { error } = await supabase.from('availabilities').insert([
        {
          user_id: user.id,
          role: userRole,
          start_time: selectedSlot.start.toISOString(),
          end_time: selectedSlot.end.toISOString(),
          type: type,
        },
      ]);

      if (error) throw error;
      refetchEvents();
      setSelectedSlot(null);
    } catch (err) {
      console.error('Error creating availability slot:', err.message);
      alert(t(language, 'calendar.availabilitySaveError'));
    }
  };

  const handleDownloadIcs = () => {
    // This will be implemented in the main component
  };

  return {
    showInfoModal,
    showSlotModal,
    showDayModal,
    selectedSlot,
    selectedDay,
    downloading,
    setShowInfoModal,
    setShowSlotModal,
    setShowDayModal,
    setSelectedSlot,
    setSelectedDay,
    setDownloading,
    handleEventClick,
    handleSelectSlot,
    handleConfirmSlot,
    handleDownloadIcs,
  };
}

