import React from "react";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './About.css';

export default function About() {
  const { language } = useLanguage();
  
  return (
    <div className="footer-page-container">
      <div className="footer-page-content">
        <div className="footer-page-header">
          <h1 className="footer-page-title">{t(language, 'footer.aboutTitle')}</h1>
          <p className="footer-page-subtitle">{t(language, 'footer.aboutSubtitle')}</p>
        </div>

        <div className="footer-page-card">
          <div className="footer-page-body">
            <p dangerouslySetInnerHTML={{ __html: t(language, 'footer.welcomeToKoda') }} />
            <p>{t(language, 'footer.aboutDescription')}</p>

            <div className="footer-section">
              <h2>{t(language, 'footer.ourValues')}</h2>
              <ul>
                <li><strong>{t(language, 'footer.community')}:</strong> {t(language, 'footer.communityDesc')}</li>
                <li><strong>{t(language, 'footer.transparency')}:</strong> {t(language, 'footer.transparencyDesc')}</li>
                <li><strong>{t(language, 'footer.innovation')}:</strong> {t(language, 'footer.innovationDesc')}</li>
                <li><strong>{t(language, 'footer.support')}:</strong> {t(language, 'footer.supportDesc')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.contactUs')}</h2>
              <p>
                {t(language, 'footer.contactDescription')} <a href="mailto:KodaMusicGroup@gmail.com" className="footer-email-link">KodaMusicGroup@gmail.com</a>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
