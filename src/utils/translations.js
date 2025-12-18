import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import de from '../locales/de.json';
import ar from '../locales/ar.json';
import zh from '../locales/zh.json';
import hi from '../locales/hi.json';
import pt from '../locales/pt.json';
import ru from '../locales/ru.json';
import ja from '../locales/ja.json';
import ko from '../locales/ko.json';
import it from '../locales/it.json';
import tr from '../locales/tr.json';

const translations = {
  en,
  es,
  fr,
  de,
  ar,
  zh,
  hi,
  pt,
  ru,
  ja,
  ko,
  it,
  tr
};

/**
 * Get translation for a key path
 * @param {string} language - Language code (en, es, fr, de)
 * @param {string} keyPath - Dot-separated path to the translation key (e.g., "common.home")
 * @param {object} params - Optional parameters for string interpolation
 * @returns {string} Translated string or the key path if not found
 */
export function t(language, keyPath, params = {}) {
  const lang = language || 'en';
  const keys = keyPath.split('.');
  let value = translations[lang] || translations.en;

  for (const key of keys) {
    if (value && typeof value === 'object') {
      value = value[key];
    } else {
      // Fallback to English if translation not found
      value = translations.en;
      for (const fallbackKey of keys) {
        if (value && typeof value === 'object') {
          value = value[fallbackKey];
        } else {
          return keyPath; // Return key path if even English translation is missing
        }
      }
      break;
    }
  }

  if (typeof value !== 'string') {
    // Fallback to English
    value = translations.en;
    for (const key of keys) {
      if (value && typeof value === 'object') {
        value = value[key];
      } else {
        return keyPath;
      }
    }
  }

  // Simple parameter replacement
  if (params && typeof value === 'string') {
    return value.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return params[key] !== undefined ? params[key] : match;
    });
  }

  return value || keyPath;
}

/**
 * Hook to use translations in components
 * @param {string} language - Current language code
 * @returns {function} Translation function
 */
export function useTranslation(language) {
  return (keyPath, params) => t(language, keyPath, params);
}

export default translations;

