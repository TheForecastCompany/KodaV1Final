/**
 * Get styling for calendar events based on their status and properties
 */
export function getEventStyle(event) {
  const baseStyle = {
    color: '#fff',
    borderRadius: '6px',
    padding: '4px',
    border: 'none',
    fontSize: '0.9rem',
  };

  // Enhanced styling for gigs in available zones
  if (event.inAvailableZone && !event.isAvailability) {
    return {
      className: 'rbc-event in-available-zone',
      style: {
        ...baseStyle,
        backgroundColor: '#28a745',
        border: '3px solid #17a2b8',
        boxShadow: '0 0 12px rgba(23, 162, 184, 0.6), 0 4px 8px rgba(0, 0, 0, 0.2)',
        fontWeight: 'bold',
        zIndex: 10,
      },
    };
  }

  // Regular event styling based on status
  const statusColors = {
    booked: '#28a745',
    accepted: '#28a745',
    pending: '#6c757d',
    open: '#ffc107',
    blocked: '#dc3545',
    available: '#17a2b8',
    attending: '#007bff',
  };

  return {
    style: {
      ...baseStyle,
      backgroundColor: statusColors[event.status] || '#007bff',
    },
  };
}

