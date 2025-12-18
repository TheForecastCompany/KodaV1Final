import React, { useEffect, useState, useCallback } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function AdminMessagesPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeTab, setActiveTab] = useState('conversations');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'conversations') {
        const { data, error } = await supabase
          .from('conversations')
          .select('*')
          .order('updated_at', { ascending: false });
        if (error) throw error;
        setConversations(data || []);
      } else if (activeTab === 'messages') {
        const { data, error } = await supabase
          .from('messages')
          .select(`
            *,
            sender:profiles!messages_sender_id_fkey(id, name, email),
            conversation:conversations!messages_conversation_id_fkey(id)
          `)
          .order('created_at', { ascending: false })
          .limit(500);
        if (error) throw error;
        setMessages(data || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredConversations = conversations.filter(conv => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      conv.last_message_preview?.toLowerCase().includes(query) ||
      conv.id?.toLowerCase().includes(query)
    );
  });

  const filteredMessages = messages.filter(msg => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      msg.content?.toLowerCase().includes(query) ||
      msg.sender?.name?.toLowerCase().includes(query) ||
      msg.sender?.email?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem' }}>
        {t(language, 'admin.messages') || 'Messages Management'}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        {['conversations', 'messages'].map(tab => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setSearchQuery('');
            }}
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

      {/* Search */}
      <input
        type="text"
        placeholder={t(language, 'admin.search') || 'Search...'}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          maxWidth: '400px',
          padding: '0.75rem',
          marginBottom: '1.5rem',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          background: 'var(--bg-elevated)',
          color: 'var(--text-primary)'
        }}
      />

      {/* Conversations */}
      {activeTab === 'conversations' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>ID</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Last Message</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Participants</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {filteredConversations.map(conv => (
                <tr key={conv.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{conv.id.slice(0, 8)}...</td>
                  <td style={{ padding: '1rem', maxWidth: '300px' }}>
                    {conv.last_message_preview?.length > 50 ? conv.last_message_preview.slice(0, 50) + '...' : conv.last_message_preview || '-'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {Array.isArray(conv.participants) ? conv.participants.length : 'N/A'} participants
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(conv.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Messages */}
      {activeTab === 'messages' && (
        <div style={{ background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-secondary)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Sender</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Content</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Status</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold', borderBottom: '2px solid var(--border-color)' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredMessages.map(msg => (
                <tr key={msg.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>{msg.sender?.name || msg.sender?.email || 'N/A'}</td>
                  <td style={{ padding: '1rem', maxWidth: '400px' }}>
                    {msg.content?.length > 100 ? msg.content.slice(0, 100) + '...' : msg.content}
                  </td>
                  <td style={{ padding: '1rem' }}>{msg.status || 'sent'}</td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>{formatDateTime(msg.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

