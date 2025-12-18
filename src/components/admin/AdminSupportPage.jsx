import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

export default function AdminSupportPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedMessage, setSelectedMessage] = useState(null);

  useEffect(() => {
    fetchMessages();
  }, []);

  async function fetchMessages() {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setMessages(data);
    } catch (error) {
      setErrorMsg('Failed to fetch messages: ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
        {t(language, 'admin.adminSupportMessages')}
      </h1>
      
      {errorMsg && (
        <div style={{ 
          padding: '1rem', 
          background: '#ffebee', 
          color: '#c62828', 
          borderRadius: '8px',
          marginBottom: '1rem',
          border: '1px solid #f44336'
        }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {t(language, 'admin.loading')}
        </p>
      ) : messages.length === 0 ? (
        <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {t(language, 'admin.noSupportMessagesFound')}
        </p>
      ) : (
        <div style={{ 
          background: 'var(--bg-elevated)', 
          borderRadius: '12px',
          border: '1px solid var(--border-color)',
          overflow: 'hidden'
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)' }}>
                  <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '2px solid var(--border-color)', fontWeight: 'bold' }}>
                    {t(language, 'common.name')}
                  </th>
                  <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '2px solid var(--border-color)', fontWeight: 'bold' }}>
                    {t(language, 'common.email')}
                  </th>
                  <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '2px solid var(--border-color)', fontWeight: 'bold' }}>
                    {t(language, 'common.message')}
                  </th>
                  <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '2px solid var(--border-color)', fontWeight: 'bold' }}>
                    {t(language, 'admin.createdAt')}
                  </th>
                  <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '2px solid var(--border-color)', fontWeight: 'bold' }}>
                    {t(language, 'common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {messages.map((msg) => (
                  <tr 
                    key={msg.id}
                    style={{ 
                      borderBottom: '1px solid var(--border-color)',
                      cursor: 'pointer',
                      transition: 'background 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    onClick={() => setSelectedMessage(selectedMessage?.id === msg.id ? null : msg)}
                  >
                    <td style={{ padding: '1rem' }}>{msg.name}</td>
                    <td style={{ padding: '1rem' }}>{msg.email}</td>
                    <td style={{ padding: '1rem', maxWidth: '300px' }}>
                      {msg.message.length > 100 ? msg.message.slice(0, 100) + '...' : msg.message}
                    </td>
                    <td style={{ padding: '1rem' }}>{formatDateTime(msg.created_at)}</td>
                    <td style={{ padding: '1rem' }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          window.location.href = `mailto:${msg.email}?subject=Re: Your Support Request`;
                        }}
                        style={{
                          padding: '0.5rem 1rem',
                          background: 'var(--brand-orange)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontWeight: 'bold',
                          fontSize: '0.9rem'
                        }}
                      >
                        {t(language, 'admin.reply') || 'Reply'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Message Detail Modal */}
      {selectedMessage && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '2rem'
          }}
          onClick={() => setSelectedMessage(null)}
        >
          <div 
            style={{
              background: 'var(--bg-elevated)',
              borderRadius: '16px',
              padding: '2rem',
              maxWidth: '600px',
              width: '100%',
              maxHeight: '80vh',
              overflowY: 'auto',
              border: '1px solid var(--border-color)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>
                {t(language, 'admin.messageDetails') || 'Message Details'}
              </h2>
              <button
                onClick={() => setSelectedMessage(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  color: 'var(--text-secondary)',
                  padding: '0.25rem 0.5rem'
                }}
              >
                ×
              </button>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.name')}:</strong>
              <div style={{ color: 'var(--text-primary)', marginTop: '0.25rem' }}>{selectedMessage.name}</div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.email')}:</strong>
              <div style={{ color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                <a href={`mailto:${selectedMessage.email}`} style={{ color: 'var(--brand-orange)' }}>
                  {selectedMessage.email}
                </a>
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.message')}:</strong>
              <div style={{ 
                color: 'var(--text-primary)', 
                marginTop: '0.5rem',
                padding: '1rem',
                background: 'var(--bg-secondary)',
                borderRadius: '8px',
                whiteSpace: 'pre-wrap',
                lineHeight: '1.6'
              }}>
                {selectedMessage.message}
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.createdAt')}:</strong>
              <div style={{ color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                {formatDateTime(selectedMessage.created_at)}
              </div>
            </div>

            <button
              onClick={() => {
                window.location.href = `mailto:${selectedMessage.email}?subject=Re: Your Support Request&body=Hello ${selectedMessage.name},%0D%0A%0D%0A`;
              }}
              style={{
                padding: '0.75rem 1.5rem',
                background: 'var(--brand-orange)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '1rem',
                width: '100%'
              }}
            >
              {t(language, 'admin.replyViaEmail') || 'Reply via Email'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
