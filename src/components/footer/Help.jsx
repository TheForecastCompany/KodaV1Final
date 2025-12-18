import React from "react";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './Help.css';

export default function Help() {
  const { language } = useLanguage();
  
  return (
    <div className="footer-page-container">
      <div className="footer-page-content">
        <div className="footer-page-header">
          <h1 className="footer-page-title">{t(language, 'footer.helpTitle')}</h1>
          <p className="footer-page-subtitle">{t(language, 'footer.helpSubtitle')}</p>
        </div>

        <div className="footer-page-card">
          <div className="footer-page-body">
            <p>
              {t(language, 'footer.helpWelcome')}
            </p>

            <div className="footer-section">
              <h2>{t(language, 'footer.faqs')}</h2>
              <dl>
                <dt><strong>{t(language, 'footer.howCreateAccount')}</strong></dt>
                <dd>{t(language, 'footer.createAccountAnswer')}</dd>

                <dt><strong>{t(language, 'footer.howConnect')}</strong></dt>
                <dd>{t(language, 'footer.connectAnswer')}</dd>

                <dt id="how-payouts-work"><strong>{t(language, 'footer.howPayments')}</strong></dt>
                <dd>{t(language, 'footer.paymentsAnswer')}</dd>

                <dt><strong>{t(language, 'footer.howUpdateProfile')}</strong></dt>
                <dd>{t(language, 'footer.updateProfileAnswer')}</dd>

                <dt><strong>{t(language, 'footer.forgotPassword')}</strong></dt>
                <dd>{t(language, 'footer.forgotPasswordAnswer')}</dd>

                <dt><strong>{t(language, 'footer.howReport')}</strong></dt>
                <dd>{t(language, 'footer.reportAnswer')}</dd>
              </dl>
            </div>

            <div className="footer-section" id="review-guidelines">
              <h2>{t(language, 'footer.reviewGuidelinesTitle')}</h2>
              <ul>
                <li>{t(language, 'footer.reviewGuidelinesRespectful')}</li>
                <li>{t(language, 'footer.reviewGuidelinesHonest')}</li>
                <li>{t(language, 'footer.reviewGuidelinesRelevant')}</li>
              </ul>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.safetyTitle')}</h2>
              <dl>
                <dt><strong>{t(language, 'footer.safetyPayments')}</strong></dt>
                <dd>{t(language, 'footer.safetyPaymentsAnswer')}</dd>

                <dt><strong>{t(language, 'footer.safetyMessaging')}</strong></dt>
                <dd>{t(language, 'footer.safetyMessagingAnswer')}</dd>

                <dt><strong>{t(language, 'footer.safetyDisputes')}</strong></dt>
                <dd>{t(language, 'footer.safetyDisputesAnswer')}</dd>
              </dl>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.contactSupport')}</h2>
              <p>
                {t(language, 'footer.contactSupportDesc')} <a href="/contact">{t(language, 'footer.contactUs')}</a> {t(language, 'footer.contactSupportDesc2')} <a href="mailto:KodaMusicGroup@gmail.com" className="footer-email-link">KodaMusicGroup@gmail.com</a> {t(language, 'footer.contactSupportDesc3')}
              </p>
            </div>

            <div className="footer-section">
              <h2>{t(language, 'footer.troubleshootingTips')}</h2>
              <ul>
                <li>{t(language, 'footer.checkInternetConnection')}</li>
                <li>{t(language, 'footer.clearCacheCookies')}</li>
                <li>{t(language, 'footer.updateApp')}</li>
                <li>{t(language, 'footer.restartDevice')}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
