import React from "react";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './Terms.css';

export default function TermsOfService() {
  const { language } = useLanguage();
  
  return (
    <div className="footer-page-container">
      <div className="footer-page-content">
        <div className="footer-page-header">
          <h1 className="footer-page-title">{t(language, 'admin.termsOfService')}</h1>
          <p className="footer-page-subtitle">{t(language, 'admin.termsSubtitle')}</p>
        </div>

        <div className="footer-page-card">
          <div className="footer-page-body">
            <p><strong>{t(language, 'admin.lastUpdated', { date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) })}</strong></p>
            <p>
              {t(language, 'admin.termsDescription')}
            </p>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection1Title')}</h2>
              <p>
                {t(language, 'footer.termsSection1Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection2Title')}</h2>
              <p>
                {t(language, 'footer.termsSection2Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection3Title')}</h2>
              <p>
                {t(language, 'footer.termsSection3Intro')}
              </p>
              <ul>
                <li>{t(language, 'footer.termsSection3Item1')}</li>
                <li>{t(language, 'footer.termsSection3Item2')}</li>
                <li>{t(language, 'footer.termsSection3Item3')}</li>
                <li>{t(language, 'footer.termsSection3Item4')}</li>
                <li>{t(language, 'footer.termsSection3Item5')}</li>
                <li>{t(language, 'footer.termsSection3Item6')}</li>
                <li>{t(language, 'footer.termsSection3Item7')}</li>
                <li>{t(language, 'footer.termsSection3Item8')}</li>
                <li>{t(language, 'footer.termsSection3Item9')}</li>
              </ul>
              <p>
                {t(language, 'footer.termsSection3Outro')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection4Title')}</h2>
              <ul>
                <li>{t(language, 'footer.termsSection4Item1')}</li>
                <li>{t(language, 'footer.termsSection4Item2')}</li>
                <li>{t(language, 'footer.termsSection4Item3')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection5Title')}</h2>
              <ul>
                <li>{t(language, 'footer.termsSection5Item1')}</li>
                <li>{t(language, 'footer.termsSection5Item2')}</li>
                <li>{t(language, 'footer.termsSection5Item3')}</li>
                <li>{t(language, 'footer.termsSection5Item4')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection6Title')}</h2>
              <ul>
                <li>{t(language, 'footer.termsSection6Item1')}</li>
                <li>{t(language, 'footer.termsSection6Item2')}</li>
                <li>{t(language, 'footer.termsSection6Item3')}</li>
                <li>{t(language, 'footer.termsSection6Item4')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection7Title')}</h2>
              <p>
                {t(language, 'footer.termsSection7Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection8Title')}</h2>
              <p>
                {t(language, 'footer.termsSection8Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection9Title')}</h2>
              <ul>
                <li>{t(language, 'footer.termsSection9Item1')}</li>
                <li>{t(language, 'footer.termsSection9Item2')}</li>
                <li>{t(language, 'footer.termsSection9Item3')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection10Title')}</h2>
              <p>
                {t(language, 'footer.termsSection10Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection11Title')}</h2>
              <ul>
                <li>{t(language, 'footer.termsSection11Item1')}</li>
                <li>{t(language, 'footer.termsSection11Item2')}</li>
                <li>{t(language, 'footer.termsSection11Item3')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.termsSection12Title')}</h2>
              <p>
                {t(language, 'footer.termsSection12Text')}
              </p>
              <p>
                <a href="mailto:KodaMusicGroup@gmail.com" className="footer-email-link">KodaMusicGroup@gmail.com</a>
              </p>
              <p>
                <strong>Koda</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
