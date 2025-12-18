import React from 'react';
import { dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './calendar.css';
import { useCalendarEvents } from './hooks/useCalendarEvents';
import { useCalendarHandlers } from './hooks/useCalendarHandlers';
import { exportToICS } from './utils/icsExport';
import CalendarHeader from './components/CalendarHeader';
import CalendarLegend from './components/CalendarLegend';
import CalendarView from './components/CalendarView';
import AvailabilityInfoModal from './AvailabilityInfoModal';
import AvailabilitySlotModal from './AvailabilitySlotModal';
import DayAvailabilityModal from './DayAvailabilityModal';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSession } from '../../contexts/SessionContext';
import { t } from '../../utils/translations';

const locales = {
  'en-US': require('date-fns/locale/en-US'),
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date) => startOfWeek(date, { weekStartsOn: 0 }),
  getDay,
  locales,
});

export default function Calendar() {
  const { language } = useLanguage();
  const { userRole } = useSession();
  const { events, loading, refetch } = useCalendarEvents();
  const {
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
  } = useCalendarHandlers(refetch);

  const handleDownloadIcs = () => {
    try {
      setDownloading(true);
      exportToICS(events, language, t);
    } catch (err) {
      console.error('Error creating ICS export:', err);
      alert(t(language, 'calendar.icsExportError'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="calendar-section">
      <CalendarHeader
        onDownloadIcs={handleDownloadIcs}
        downloading={downloading}
        loading={loading}
      />

      <CalendarLegend onShowInfo={() => setShowInfoModal(true)} />

      <CalendarView
        localizer={localizer}
        events={events}
        loading={loading}
        onEventClick={handleEventClick}
        onSelectSlot={handleSelectSlot}
      />

      <AvailabilityInfoModal
        isOpen={showInfoModal}
        onClose={() => setShowInfoModal(false)}
        userRole={userRole}
      />

      <AvailabilitySlotModal
        isOpen={showSlotModal}
        onClose={() => {
          setShowSlotModal(false);
          setSelectedSlot(null);
        }}
        onConfirm={handleConfirmSlot}
        start={selectedSlot?.start}
        end={selectedSlot?.end}
      />

      <DayAvailabilityModal
        isOpen={showDayModal}
        onClose={() => {
          setShowDayModal(false);
          setSelectedDay(null);
        }}
        selectedDate={selectedDay}
        onSave={refetch}
      />
    </section>
  );
}
