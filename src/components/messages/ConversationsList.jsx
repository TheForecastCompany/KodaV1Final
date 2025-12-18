import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './ConversationsList.css';

export default function ConversationsList() {
  const { language } = useLanguage();
  const { formatTime } = useDateTimeFormat();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    async function fetchConversations() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error('Not logged in');
        setUserId(user.id);

        // ✅ Fetch user's conversations from conversation_participants
        const { data: participantConversations, error: participantError } = await supabase
          .from('conversation_participants')
          .select('conversation_id')
          .eq('user_id', user.id);

        if (participantError) throw participantError;

        if (!participantConversations || participantConversations.length === 0) {
          setConversations([]);
          setLoading(false);
          return;
        }

        const conversationIds = participantConversations.map((p) => p.conversation_id);

        // ✅ Fetch conversation details and participants
        const { data, error } = await supabase
          .from('conversations')
          .select(`
            id,
            last_message_preview,
            updated_at,
            conversation_participants!inner(user_id, profiles!inner(name, profile_picture_url))
          `)
          .in('id', conversationIds);

        if (error) throw error;

        const sorted = data.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

        setConversations(sorted);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchConversations();
  }, [language]);

  if (loading) return <p className="conversation-loading">{t(language, 'messages.loadingConversations')}</p>;
  if (error) return <p className="conversation-error">{t(language, 'common.error', { error })}</p>;
  if (conversations.length === 0) return <p className="conversation-empty">{t(language, 'messages.noConversations')}</p>;

  return (
    <div className="conversation-list-container">
      <h2 className="conversation-list-title">{t(language, 'messages.messagesTitle')}</h2>
      <ul className="conversation-list">
        {conversations.map((conv) => {
          const otherParticipants = conv.conversation_participants.filter((p) => p.user_id !== userId);
          const displayName = otherParticipants.map((p) => p.profiles.name).join(', ') || t(language, 'common.you');
          const avatar = otherParticipants[0]?.profiles.profile_picture_url || '/default-avatar.png';

          return (
            <li key={conv.id} className="conversation-item">
              <Link to={`/messages/${conv.id}`} className="conversation-link">
                <img src={avatar} alt={displayName} className="conversation-avatar" />
                <div className="conversation-info">
                  <div className="conversation-top">
                    <span className="conversation-name">{displayName}</span>
                    <span className="conversation-time">
                      {conv.updated_at ? formatTime(conv.updated_at, { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                  <p className="conversation-preview">{conv.last_message_preview || t(language, 'messages.noMessagesYet')}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}



