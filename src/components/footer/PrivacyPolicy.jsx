import React from "react";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './PrivacyPolicy.css';

export default function PrivacyPolicy() {
  const { language } = useLanguage();
  
  return (
    <div className="footer-page-container">
      <div className="footer-page-content">
        <div className="footer-page-header">
          <h1 className="footer-page-title">{t(language, 'admin.privacyPolicy')}</h1>
          <p className="footer-page-subtitle">{t(language, 'admin.privacySubtitle')}</p>
        </div>

        <div className="footer-page-card">
          <div className="footer-page-body">
            <p><strong>{t(language, 'admin.lastUpdated', { date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) })}</strong></p>
            <p>
              {t(language, 'admin.privacyDescription')}
            </p>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection1Title')}</h2>
              <h3>{t(language, 'footer.privacySection1Subtitle1')}</h3>
              <ul>
                <li>{t(language, 'footer.privacySection1Item1')}</li>
                <li>{t(language, 'footer.privacySection1Item2')}</li>
                <li>{t(language, 'footer.privacySection1Item3')}</li>
              </ul>

              <h3>{t(language, 'footer.privacySection1Subtitle2')}</h3>
              <p dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection1PaymentText') }} />

              <h3>{t(language, 'footer.privacySection1Subtitle3')}</h3>
              <p>{t(language, 'footer.privacySection1UsageText')}</p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection2Title')}</h2>
              <ul>
                <li>{t(language, 'footer.privacySection2Item1')}</li>
                <li>{t(language, 'footer.privacySection2Item2')}</li>
                <li>{t(language, 'footer.privacySection2Item3')}</li>
                <li>{t(language, 'footer.privacySection2Item4')}</li>
                <li>{t(language, 'footer.privacySection2Item5')}</li>
                <li>{t(language, 'footer.privacySection2Item6')}</li>
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection2Item7') }} />
              </ul>

              <h3>{t(language, 'footer.privacySection2Subtitle')}</h3>
              <p>
                {t(language, 'footer.privacySection2AlgoText')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection3Title')}</h2>
              <ul>
                <li>{t(language, 'footer.privacySection3Item1')}</li>
                <li>{t(language, 'footer.privacySection3Item2')}</li>
                <li>{t(language, 'footer.privacySection3Item3')}</li>
                <li>{t(language, 'footer.privacySection3Item4')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection4Title')}</h2>
              <ul>
                <li>{t(language, 'footer.privacySection4Item1')}</li>
                <li>{t(language, 'footer.privacySection4Item2')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection5Title')}</h2>
              <p>
                {t(language, 'footer.privacySection5Text1')}
              </p>
              <p>
                {t(language, 'footer.privacySection5Text2')}
              </p>
              <p>
                {t(language, 'footer.privacySection5Text3')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection6Title')}</h2>
              <p>
                {t(language, 'footer.privacySection6Intro')}
              </p>
              <ul>
                <li>{t(language, 'footer.privacySection6Item1')}</li>
                <li>{t(language, 'footer.privacySection6Item2')}</li>
                <li>{t(language, 'footer.privacySection6Item3')}</li>
                <li>{t(language, 'footer.privacySection6Item4')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection7Title')}</h2>
              <ul>
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item1') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item2') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item3') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item4') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item5') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item6') }} />
                <li dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection7Item7') }} />
              </ul>
              <p>{t(language, 'footer.privacySection7Outro')} <a href="mailto:KodaMusicGroup@gmail.com" className="footer-email-link">KodaMusicGroup@gmail.com</a>.</p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection8Title')}</h2>
              <p>
                {t(language, 'footer.privacySection8Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection9Title')}</h2>
              <p dangerouslySetInnerHTML={{ __html: t(language, 'footer.privacySection9Text') }} />
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection10Title')}</h2>
              <p>
                {t(language, 'footer.privacySection10Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection11Title')}</h2>
              <p>
                {t(language, 'footer.privacySection11Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection12Title')}</h2>
              <p>
                {t(language, 'footer.privacySection12Text')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.privacySection13Title')}</h2>
              <p>
                {t(language, 'footer.privacySection13Text')}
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
