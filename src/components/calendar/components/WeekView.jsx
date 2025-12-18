import React from 'react';
import { format, startOfWeek, addDays, addHours, isToday } from 'date-fns';
import { useDateTimeFormat } from '../../../utils/dateTimeFormat';
import { getEventStyle } from '../utils/eventStyling';
import './WeekView.css';

export default function WeekView({ events, currentDate, onEventClick, onSelectSlot }) {
  const { formatTime } = useDateTimeFormat();
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const getEventsForSlot = (day, hour) => {
    const slotStart = addHours(day, hour);
    const slotEnd = addHours(day, hour + 1);
    
    return events.filter(event => {
      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      return (
        (eventStart >= slotStart && eventStart < slotEnd) ||
        (eventEnd > slotStart && eventEnd <= slotEnd) ||
        (eventStart <= slotStart && eventEnd >= slotEnd)
      );
    });
  };

  const handleSlotClick = (day, hour) => {
    if (!onSelectSlot) return;
    const dayStart = new Date(day);
    dayStart.setHours(0, 0, 0, 0);
    const slotStart = addHours(dayStart, hour);
    const slotEnd = addHours(slotStart, 1);
    onSelectSlot({ start: slotStart, end: slotEnd });
  };

  return (
    <div className="week-view-container">
      <div className="week-view-header">
        <div className="week-time-header"></div>
        {days.map((day, idx) => (
          <div
            key={idx}
            className={`week-day-header ${isToday(day) ? 'today' : ''}`}
          >
            <div className="week-day-name">{format(day, 'EEE')}</div>
            <div className="week-day-number">{format(day, 'd')}</div>
          </div>
        ))}
      </div>

      <div className="week-view-body">
        <div className="week-time-column">
          {hours.map((hour) => {
            const referenceDate = new Date(weekStart);
            referenceDate.setHours(0, 0, 0, 0);
            const timeForHour = addHours(referenceDate, hour);
            return (
              <div key={hour} className="week-time-label">
                {formatTime(timeForHour)}
              </div>
            );
          })}
        </div>

        <div className="week-days-container">
          {days.map((day, dayIdx) => (
            <div
              key={dayIdx}
              className={`week-day-column ${isToday(day) ? 'today' : ''}`}
            >
              {hours.map((hour) => {
                const slotEvents = getEventsForSlot(day, hour);
                return (
                  <div
                    key={`${dayIdx}-${hour}`}
                    className="week-time-slot"
                    onClick={() => handleSlotClick(day, hour)}
                    style={{ height: '60px', minHeight: '60px', maxHeight: '60px' }}
                  >
                    {slotEvents.map((event, eventIdx) => {
                      const eventStyle = getEventStyle(event);
                      const eventStart = new Date(event.start);
                      const dayStart = new Date(day);
                      dayStart.setHours(0, 0, 0, 0);
                      const slotStart = addHours(dayStart, hour);
                      
                      // Calculate position and height
                      const minutesFromSlotStart = (eventStart - slotStart) / (1000 * 60);
                      const eventEnd = new Date(event.end);
                      const eventDuration = (eventEnd - eventStart) / (1000 * 60);
                      const topPercent = Math.max(0, (minutesFromSlotStart / 60) * 100);
                      const heightPercent = Math.min((eventDuration / 60) * 100, 100 - topPercent);
                      
                      return (
                        <div
                          key={eventIdx}
                          className={`week-event ${eventStyle.className || ''}`}
                          style={{
                            ...eventStyle.style,
                            top: `${topPercent}%`,
                            height: `${Math.max(heightPercent, 15)}%`,
                            position: 'absolute',
                            left: '2px',
                            right: '2px',
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEventClick(event);
                          }}
                          title={event.title}
                        >
                          <div className="week-event-time">
                            {formatTime(event.start)}
                          </div>
                          <div className="week-event-title">
                            {event.originalTitle || event.title.split(' (')[0]}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

