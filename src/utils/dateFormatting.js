/**
 * Format a date according to the user's preferred date format
 * @param {string|Date} dateInput - Date string or Date object
 * @param {string} dateFormat - Format string (MM/DD/YYYY, DD/MM/YYYY, YYYY-MM-DD)
 * @returns {string} Formatted date string
 */
export function formatDate(dateInput, dateFormat = 'MM/DD/YYYY') {
  if (!dateInput) return '';
  
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  
  if (isNaN(date.getTime())) {
    return '';
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  switch (dateFormat) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    case 'MM/DD/YYYY':
    default:
      return `${month}/${day}/${year}`;
  }
}

/**
 * Format a time according to the user's preferred time format
 * @param {string|Date} dateInput - Date string or Date object
 * @param {string} timeFormat - Format string (12h or 24h)
 * @returns {string} Formatted time string
 */
export function formatTime(dateInput, timeFormat = '12h') {
  if (!dateInput) return '';
  
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  
  if (isNaN(date.getTime())) {
    return '';
  }

  if (timeFormat === '24h') {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  } else {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }
}

/**
 * Format a date and time together
 * @param {string|Date} dateInput - Date string or Date object
 * @param {string} dateFormat - Format string (MM/DD/YYYY, DD/MM/YYYY, YYYY-MM-DD)
 * @param {string} timeFormat - Format string (12h or 24h)
 * @returns {string} Formatted date and time string
 */
export function formatDateTime(dateInput, dateFormat = 'MM/DD/YYYY', timeFormat = '12h') {
  if (!dateInput) return '';
  
  const dateStr = formatDate(dateInput, dateFormat);
  const timeStr = formatTime(dateInput, timeFormat);
  
  return `${dateStr} ${timeStr}`;
}

/**
 * Format a date with relative time (today, tomorrow, in X days, etc.)
 * @param {string|Date} dateInput - Date string or Date object
 * @param {string} dateFormat - Format string (MM/DD/YYYY, DD/MM/YYYY, YYYY-MM-DD)
 * @param {Function} t - Translation function
 * @param {string} language - Language code
 * @returns {string} Formatted date string with relative time
 */
export function formatDateRelative(dateInput, dateFormat = 'MM/DD/YYYY', t, language = 'en') {
  if (!dateInput) return '';
  
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  
  if (isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const diffTime = date - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t ? t(language, 'common.today') : 'Today';
  if (diffDays === 1) return t ? t(language, 'common.tomorrow') : 'Tomorrow';
  if (diffDays === -1) return t ? t(language, 'common.yesterday') : 'Yesterday';
  if (diffDays > 0 && diffDays <= 7) {
    return t ? t(language, 'common.inDays', { days: diffDays }) : `In ${diffDays} days`;
  }
  
  // For dates further out, use the specified format
  return formatDate(dateInput, dateFormat);
}

/**
 * Format a date with locale-aware formatting (for display in lists, etc.)
 * @param {string|Date} dateInput - Date string or Date object
 * @param {string} dateFormat - Format string (MM/DD/YYYY, DD/MM/YYYY, YYYY-MM-DD)
 * @param {Object} options - Additional formatting options
 * @returns {string} Formatted date string
 */
export function formatDateLocale(dateInput, dateFormat = 'MM/DD/YYYY', options = {}) {
  if (!dateInput) return '';
  
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  
  if (isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const showYear = options.showYear !== false && date.getFullYear() !== now.getFullYear();
  
  // For locale-aware formatting, we can use toLocaleDateString with custom options
  // but we'll respect the user's format preference
  if (dateFormat === 'DD/MM/YYYY') {
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = showYear ? ` ${date.getFullYear()}` : '';
    return `${day} ${month}${year}`;
  } else if (dateFormat === 'YYYY-MM-DD') {
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = showYear ? ` ${date.getFullYear()}` : '';
    return `${month} ${day}${year}`;
  } else {
    // MM/DD/YYYY format
    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = showYear ? `, ${date.getFullYear()}` : '';
    return `${month} ${day}${year}`;
  }
}








