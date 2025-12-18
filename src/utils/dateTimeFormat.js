import { useDateFormat } from '../contexts/DateFormatContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDate as formatDateUtil, formatTime as formatTimeUtil, formatDateTime as formatDateTimeUtil, formatDateRelative, formatDateLocale } from './dateFormatting';
import { t } from './translations';

/**
 * Custom hook for formatting dates and times based on user preferences
 * @returns {Object} Object containing formatDate and formatTime functions
 */
export function useDateTimeFormat() {
  const { dateFormat, timeFormat } = useDateFormat();
  const { language } = useLanguage();
  
  /**
   * Formats a date string according to user preferences
   * @param {string} dateString - ISO date string
   * @param {Object} options - Additional formatting options
   *   - relative: boolean - Show relative dates (Today, Tomorrow, etc.)
   *   - locale: boolean - Use locale-aware formatting (short month names, etc.)
   * @returns {string} Formatted date string
   */
  const formatDate = (dateString, options = {}) => {
    if (!dateString) return '';
    
    // Handle relative dates if requested
    if (options.relative) {
      return formatDateRelative(dateString, dateFormat, t, language);
    }
    
    // Handle locale-aware formatting
    if (options.locale) {
      return formatDateLocale(dateString, dateFormat, options);
    }
    
    // Standard formatting
    return formatDateUtil(dateString, dateFormat);
  };
  
  /**
   * Formats a time string according to user preferences
   * @param {string} dateString - ISO date string
   * @param {Object} options - Additional formatting options
   * @returns {string} Formatted time string
   */
  const formatTime = (dateString, options = {}) => {
    if (!dateString) return '';
    return formatTimeUtil(dateString, timeFormat);
  };
  
  /**
   * Formats both date and time together
   * @param {string} dateString - ISO date string
   * @param {Object} options - Additional formatting options
   * @returns {string} Formatted date and time string
   */
  const formatDateTime = (dateString, options = {}) => {
    if (!dateString) return '';
    return formatDateTimeUtil(dateString, dateFormat, timeFormat);
  };
  
  return {
    formatDate,
    formatTime,
    formatDateTime,
    timeFormat,
    dateFormat
  };
}








