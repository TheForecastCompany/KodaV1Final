import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './MessagesList.css';

export default function MessagesList() {
  const { language } = useLanguage();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const navigate = useNavigate();

  // Fetch current user
  useEffect(() => {
    async function fetchUser() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error) {
        console.error('Error fetching user:', error.message);
        return;
      }
      setUserId(user?.id || null);
    }
    fetchUser();
  }, []);

  // Fetch conversations after userId is known
  useEffect(() => {
    async function fetchConversations() {
      if (!userId) return; // wait until userId is ready
      setLoading(true);
      try {
        // Use Postgres array literal + `cs` operator to avoid type inference issues
        const { data, error } = await supabase
          .from('conversations')
          .select('id, participants, last_message_preview, updated_at')
          .filter('participants', 'cs', `{${userId}}`) // ✅ safe cast
          .order('updated_at', { ascending: false });

        if (error) throw error;
        setConversations(data);
      } catch (err) {
        console.error('Error fetching conversations:', err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchConversations();
  }, [userId]);

  return (
    <div className="messages-list-container">
      <h2 className="messages-list-title">{t(language, 'messages.yourConversations')}</h2>
      {loading && <p className="messages-list-loading">{t(language, 'common.loading')}</p>}
      {!loading && conversations.length === 0 && (
        <p className="messages-list-empty">{t(language, 'messages.noConversations')}</p>
      )}

      {!loading && conversations.length > 0 && (
        <ul className="messages-conversations-list">
          {conversations.map((conv) => {
            // Get other participants (excluding the current user)
            const otherParticipants = conv.participants.filter(
              (participant) => participant !== userId
            );

            return (
              <li
                key={conv.id}
                className="messages-conversation-item"
                onClick={() => navigate(`/messages/${conv.id}`)}
              >
                <div className="messages-conversation-participants">
                  {t(language, 'messages.conversationWith', { participants: otherParticipants.join(', ') })}
                </div>
                <p className="messages-conversation-preview">
                  {conv.last_message_preview || t(language, 'messages.noMessagesYet')}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}