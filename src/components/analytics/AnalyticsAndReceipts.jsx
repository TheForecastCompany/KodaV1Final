import React, { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import UserAnalyticsDashboard from './UserAnalyticsDashboard';
import Receipts from './Receipts';
import './AnalyticsAndReceipts.css';
import '../analytics/Receipts.css';

export default function AnalyticsAndReceipts() {
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState('analytics');

  return (
    <div className="analytics-receipts-container">
      <div className="analytics-receipts-header">
        <h1>{t(language, 'analytics.title')}</h1>
      </div>

      <div className="analytics-receipts-tabs">
        <button
          className={`analytics-receipts-tab ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          {t(language, 'analytics.analytics')}
        </button>
        <button
          className={`analytics-receipts-tab ${activeTab === 'receipts' ? 'active' : ''}`}
          onClick={() => setActiveTab('receipts')}
        >
          {t(language, 'analytics.receipts')}
        </button>
      </div>

      <div className="analytics-receipts-content">
        {activeTab === 'analytics' ? (
          <UserAnalyticsDashboard />
        ) : (
          <Receipts />
        )}
      </div>
    </div>
  );
}

