/**
 * Export calendar events to ICS format
 */
export function exportToICS(events, language, t) {
  const now = new Date();
  const gigEvents = events.filter(
    (ev) => !ev.isAvailability && ev.start instanceof Date && ev.start >= now
  );

  if (!gigEvents.length) {
    alert(t(language, 'calendar.noUpcomingGigsForExport'));
    return;
  }

  const formatDateToIcs = (date) => {
    const pad = (n) => String(n).padStart(2, '0');
    const year = date.getUTCFullYear();
    const month = pad(date.getUTCMonth() + 1);
    const day = pad(date.getUTCDate());
    const hour = pad(date.getUTCHours());
    const minute = pad(date.getUTCMinutes());
    const second = pad(date.getUTCSeconds());
    return `${year}${month}${day}T${hour}${minute}${second}Z`;
  };

  const escapeIcsText = (text) =>
    (text || '').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gig Finder//Calendar Export//EN',
  ];

  gigEvents.forEach((ev, index) => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:gig-${ev.id || index}@gig-finder`);
    lines.push(`DTSTAMP:${formatDateToIcs(new Date())}`);
    lines.push(`DTSTART:${formatDateToIcs(ev.start)}`);
    lines.push(`DTEND:${formatDateToIcs(ev.end || ev.start)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'gigs_calendar.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

