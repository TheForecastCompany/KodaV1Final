import React from 'react';
import ConversationsList from './ConversationsList';
import ConversationView from './ConversationView';
import { useParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './MessagesPage.css';

export default function MessagesPage() {
  const { conversationId } = useParams();
  const { language } = useLanguage();

  return (
    <div className="messages-page">
      <div className="messages-sidebar">
        <ConversationsList />
      </div>
      <div className="messages-main">
        {conversationId ? (
          <ConversationView />
        ) : (
          <div className="no-conversation-selected">
            {t(language, 'messages.noConversation')}
          </div>
        )}
      </div>
    </div>
  );
}
