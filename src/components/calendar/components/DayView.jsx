import React from 'react';
import { format, addHours, isToday } from 'date-fns';
import { useDateTimeFormat } from '../../../utils/dateTimeFormat';
import { getEventStyle } from '../utils/eventStyling';
import './DayView.css';

export default function DayView({ events, currentDate, onEventClick, onSelectSlot }) {
  const { formatTime } = useDateTimeFormat();
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const isCurrentDay = isToday(currentDate);

  const getEventsForHour = (hour) => {
    const dayStart = new Date(currentDate);
    dayStart.setHours(0, 0, 0, 0);
    const hourStart = addHours(dayStart, hour);
    const hourEnd = addHours(hourStart, 1);
    
    return events.filter(event => {
      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      return (
        (eventStart >= hourStart && eventStart < hourEnd) ||
        (eventEnd > hourStart && eventEnd <= hourEnd) ||
        (eventStart <= hourStart && eventEnd >= hourEnd)
      );
    });
  };

  const handleSlotClick = (hour) => {
    if (!onSelectSlot) return;
    const dayStart = new Date(currentDate);
    dayStart.setHours(0, 0, 0, 0);
    const slotStart = addHours(dayStart, hour);
    const slotEnd = addHours(slotStart, 1);
    onSelectSlot({ start: slotStart, end: slotEnd });
  };

  const getCurrentHour = () => {
    if (!isCurrentDay) return null;
    const now = new Date();
    return now.getHours() + (now.getMinutes() / 60);
  };

  const currentHour = getCurrentHour();

  return (
    <div className="day-view-container">
      <div className="day-view-header">
        <div className="day-header-content">
          <div className="day-header-date">
            <div className="day-header-day-name">{format(currentDate, 'EEEE')}</div>
            <div className="day-header-date-number">{format(currentDate, 'MMMM d, yyyy')}</div>
          </div>
        </div>
      </div>

      <div className="day-view-body">
        <div className="day-time-column">
          {hours.map((hour) => {
            const dayStart = new Date(currentDate);
            dayStart.setHours(0, 0, 0, 0);
            const timeForHour = addHours(dayStart, hour);
            return (
              <div key={hour} className="day-time-label">
                {formatTime(timeForHour)}
              </div>
            );
          })}
        </div>

        <div className="day-events-column">
          {hours.map((hour) => {
            const hourEvents = getEventsForHour(hour);
            const isCurrentHourSlot = currentHour !== null && currentHour >= hour && currentHour < hour + 1;
            const currentMinute = currentHour !== null ? (currentHour - hour) * 100 : null;
            
            return (
              <div
                key={hour}
                className={`day-time-slot ${isCurrentHourSlot ? 'current-hour' : ''}`}
                onClick={() => handleSlotClick(hour)}
                style={{ height: '80px', minHeight: '80px', maxHeight: '80px' }}
              >
                {isCurrentHourSlot && currentMinute !== null && (
                  <div 
                    className="day-current-time-indicator"
                    style={{ top: `${currentMinute}%` }}
                  >
                    <div className="current-time-dot"></div>
                    <div className="current-time-line"></div>
                  </div>
                )}
                {hourEvents.map((event, eventIdx) => {
                  const eventStyle = getEventStyle(event);
                  const eventStart = new Date(event.start);
                  const eventEnd = new Date(event.end);
                  const eventStartMinute = eventStart.getMinutes();
                  const eventDuration = (eventEnd - eventStart) / (1000 * 60); // minutes
                  const topOffset = (eventStartMinute / 60) * 100;
                  const heightPercent = (eventDuration / 60) * 100;
                  
                  return (
                    <div
                      key={eventIdx}
                      className={`day-event ${eventStyle.className || ''}`}
                      style={{
                        ...eventStyle.style,
                        top: `${topOffset}%`,
                        height: `${Math.max(heightPercent, 8)}%`,
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick(event);
                      }}
                      title={event.title}
                    >
                      <div className="day-event-time">
                        {formatTime(event.start)} - {formatTime(event.end)}
                      </div>
                      <div className="day-event-title">
                        {event.originalTitle || event.title.split(' (')[0]}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

