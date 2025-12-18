import React, { useState } from 'react';
import { Calendar as BigCalendar } from 'react-big-calendar';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import { getEventStyle } from '../utils/eventStyling';
import WeekView from './WeekView';
import DayView from './DayView';
import './CalendarView.css';

export default function CalendarView({
  localizer,
  events,
  loading,
  onEventClick,
  onSelectSlot,
}) {
  const { language } = useLanguage();
  const [currentView, setCurrentView] = useState('month');
  const [currentDate, setCurrentDate] = useState(new Date());

  if (loading) {
    return (
      <div className="calendar-loading">
        <p>{t(language, 'calendar.loadingEvents')}</p>
      </div>
    );
  }

  const handleNavigate = (date) => {
    setCurrentDate(date);
  };

  const handleViewChange = (view) => {
    setCurrentView(view);
  };

  if (currentView === 'week') {
    return (
      <div className="calendar-view-container">
        <div className="calendar-view-controls">
          <button
            className="view-control-button"
            onClick={() => handleViewChange('month')}
          >
            {t(language, 'calendar.monthView') || 'Month'}
          </button>
          <button
            className="view-control-button active"
            onClick={() => handleViewChange('week')}
          >
            {t(language, 'calendar.weekView') || 'Week'}
          </button>
          <button
            className="view-control-button"
            onClick={() => handleViewChange('day')}
          >
            {t(language, 'calendar.dayView') || 'Day'}
          </button>
          <div className="view-navigation">
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date(currentDate.getTime() - 7 * 24 * 60 * 60 * 1000))}
            >
              ←
            </button>
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date())}
            >
              {t(language, 'calendar.today') || 'Today'}
            </button>
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date(currentDate.getTime() + 7 * 24 * 60 * 60 * 1000))}
            >
              →
            </button>
          </div>
        </div>
        <WeekView
          events={events}
          currentDate={currentDate}
          onEventClick={onEventClick}
          onSelectSlot={onSelectSlot}
        />
      </div>
    );
  }

  if (currentView === 'day') {
    return (
      <div className="calendar-view-container">
        <div className="calendar-view-controls">
          <button
            className="view-control-button"
            onClick={() => handleViewChange('month')}
          >
            {t(language, 'calendar.monthView') || 'Month'}
          </button>
          <button
            className="view-control-button"
            onClick={() => handleViewChange('week')}
          >
            {t(language, 'calendar.weekView') || 'Week'}
          </button>
          <button
            className="view-control-button active"
            onClick={() => handleViewChange('day')}
          >
            {t(language, 'calendar.dayView') || 'Day'}
          </button>
          <div className="view-navigation">
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date(currentDate.getTime() - 24 * 60 * 60 * 1000))}
            >
              ←
            </button>
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date())}
            >
              {t(language, 'calendar.today') || 'Today'}
            </button>
            <button
              className="nav-button"
              onClick={() => handleNavigate(new Date(currentDate.getTime() + 24 * 60 * 60 * 1000))}
            >
              →
            </button>
          </div>
        </div>
        <DayView
          events={events}
          currentDate={currentDate}
          onEventClick={onEventClick}
          onSelectSlot={onSelectSlot}
        />
      </div>
    );
  }

  // Custom toolbar component for month view
  const CustomToolbar = ({ label, onNavigate, onView }) => {
    return (
      <div className="rbc-toolbar">
        <div className="rbc-toolbar-label-container">
          <span className="rbc-toolbar-label">{label}</span>
        </div>
        <div className="rbc-btn-group">
          <button type="button" onClick={() => onNavigate('PREV')} className="rbc-btn">
            {t(language, 'calendar.prev') || '‹'}
          </button>
          <button type="button" onClick={() => onNavigate('TODAY')} className="rbc-btn">
            {t(language, 'calendar.today') || 'Today'}
          </button>
          <button type="button" onClick={() => onNavigate('NEXT')} className="rbc-btn">
            {t(language, 'calendar.next') || '›'}
          </button>
        </div>
      </div>
    );
  };

  // Month view uses react-big-calendar
  return (
    <div className="calendar-view-container">
      <div className="calendar-view-controls">
        <button
          className="view-control-button active"
          onClick={() => handleViewChange('month')}
        >
          {t(language, 'calendar.monthView') || 'Month'}
        </button>
        <button
          className="view-control-button"
          onClick={() => handleViewChange('week')}
        >
          {t(language, 'calendar.weekView') || 'Week'}
        </button>
        <button
          className="view-control-button"
          onClick={() => handleViewChange('day')}
        >
          {t(language, 'calendar.dayView') || 'Day'}
        </button>
      </div>
      <BigCalendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        defaultView="month"
        views={['month']}
        selectable
        popup
        className="rbc-calendar"
        eventPropGetter={getEventStyle}
        onSelectEvent={onEventClick}
        onSelectSlot={onSelectSlot}
        onNavigate={handleNavigate}
        date={currentDate}
        components={{
          toolbar: CustomToolbar,
        }}
      />
    </div>
  );
}

