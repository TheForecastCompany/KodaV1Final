// src/components/footer/FooterBar.jsx
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './FooterBar.css';

export default function FooterBar({ user, onAdminLoginToggle }) {
  const { language } = useLanguage();
  
  // Force re-render when language changes
  useEffect(() => {
    // This effect ensures the component re-renders when language changes
  }, [language]);
  
  return (
    <footer className="footer-bar" key={language}>
      <nav className="footer-nav">
        <Link to="/about" className="footer-link">
          {t(language, 'footer.about')}
        </Link>
        <Link to="/privacy" className="footer-link">
          {t(language, 'footer.privacyPolicy')}
        </Link>
        <Link to="/terms" className="footer-link">
          {t(language, 'footer.termsOfService')}
        </Link>
        <Link to="/help" className="footer-link">
          {t(language, 'footer.help')}
        </Link>
        <Link to="/contact" className="footer-link">
          {t(language, 'footer.contact')}
        </Link>

        {!user && (
          <>
            <Link to="/" className="footer-link">
              {t(language, 'footer.login')}
            </Link>

            <span
              onClick={onAdminLoginToggle}
              className="footer-admin-link"
            >
              {t(language, 'footer.adminLogin')}
            </span>
          </>
        )}
      </nav>
    </footer>
  );
}
