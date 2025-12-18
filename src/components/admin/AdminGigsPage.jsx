import React, { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import GigsAdmin from './GigsAdmin';
import AdminApplicationsPage from './AdminApplicationsPage';

export default function AdminGigsPage() {
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState('gigs');

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.gigs') || 'Gigs Management'}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        {['gigs', 'applications'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '0.75rem 1.5rem',
              background: activeTab === tab ? 'var(--brand-orange)' : 'transparent',
              color: activeTab === tab ? 'white' : 'var(--text-primary)',
              border: 'none',
              borderBottom: activeTab === tab ? '3px solid var(--brand-orange)' : '3px solid transparent',
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'all 0.2s ease'
            }}
          >
            {t(language, `admin.${tab}`) || tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ padding: '0' }}>
        {activeTab === 'gigs' && <GigsAdmin />}
        {activeTab === 'applications' && <AdminApplicationsPage />}
      </div>
    </div>
  );
}

