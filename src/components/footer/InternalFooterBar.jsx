// src/components/footer/InternalFooterBar.jsx
// Footer component for logged-in users (identical to FooterBar but without login/admin links)
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './InternalFooterBar.css';

export default function InternalFooterBar() {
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
      </nav>
    </footer>
  );
}

