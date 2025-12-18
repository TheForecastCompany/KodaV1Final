import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import supabase from '../../supabase';
import { createNotification } from '../../utils/notifications';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import ReportModal from '../reports/ReportModal';
import './ConversationView.css';

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '👏', '🎉'];

export default function ConversationView() {
  const { conversationId } = useParams();
  const { language } = useLanguage();
  const { formatTime } = useDateTimeFormat();
  const [messages, setMessages] = useState([]);
  const [reactionsMap, setReactionsMap] = useState({}); // { messageId: [{user_id, emoji, id}, ...] }
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [showReactionsFor, setShowReactionsFor] = useState(null);
  const [, setReactionPickerPosition] = useState({}); // { messageId: 'above' | 'below' }
  const [replyTo, setReplyTo] = useState(null); // The message object being replied to
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [showSafetyTip, setShowSafetyTip] = useState(true);
  const messagesEndRef = useRef(null);
  const messageRefs = useRef({});

  // Define checkReactionPickerPosition early so it can be used in useEffects
  const checkReactionPickerPosition = useCallback((messageId) => {
    const messageElement = messageRefs.current[messageId];
    if (!messageElement) return;

    const rect = messageElement.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceAbove = rect.top;
    const spaceBelow = viewportHeight - rect.bottom;
    const pickerHeight = 60; // Approximate height of reaction picker

    // If there's not enough space above but enough below, position it below
    if (spaceAbove < pickerHeight + 20 && spaceBelow >= pickerHeight + 20) {
      setReactionPickerPosition(prev => ({ ...prev, [messageId]: 'below' }));
    } else {
      setReactionPickerPosition(prev => ({ ...prev, [messageId]: 'above' }));
    }
  }, []);

  // Check if safety tip was dismissed
  useEffect(() => {
    const dismissed = localStorage.getItem('messages_safety_tip_dismissed');
    if (dismissed === 'true') {
      setShowSafetyTip(false);
    }
  }, []);

  // Update reaction picker position on scroll/resize when picker is open
  useEffect(() => {
    if (!showReactionsFor) return;

    function updatePosition() {
      checkReactionPickerPosition(showReactionsFor);
    }

    const conversationBody = document.querySelector('.conversation-body');
    if (conversationBody) {
      conversationBody.addEventListener('scroll', updatePosition);
      window.addEventListener('resize', updatePosition);
      return () => {
        conversationBody.removeEventListener('scroll', updatePosition);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [showReactionsFor, checkReactionPickerPosition]);

  const handleDismissSafetyTip = () => {
    setShowSafetyTip(false);
    localStorage.setItem('messages_safety_tip_dismissed', 'true');
  };

  // Fetch logged-in user
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!error) setCurrentUser(data?.user || null);
    })();
  }, []);

  // Fetch participants
  useEffect(() => {
    if (!conversationId) return;
    (async () => {
      console.log('[DEBUG] Fetching participants for conversation:', conversationId);
      const { data, error } = await supabase
        .from('conversation_participants')
        .select('user_id, profiles(name, profile_picture_url)')
        .eq('conversation_id', conversationId);
      
      console.log('[DEBUG] Participants fetch result:', {
        hasData: !!data,
        dataLength: data?.length,
        error: error ? {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
          fullError: JSON.stringify(error, Object.getOwnPropertyNames(error))
        } : null
      });
      
      if (error) {
        console.error('[DEBUG] Error fetching participants:', error);
        if (error.message && error.message.includes('users')) {
          console.error('[DEBUG] ⚠️ PARTICIPANTS QUERY ERROR MENTIONS "users"!');
        }
      } else {
        setParticipants(data || []);
      }
    })();
  }, [conversationId]);

  // Fetch messages
  useEffect(() => {
    if (!conversationId) return;
    (async () => {
      console.log('[DEBUG] Fetching messages for conversation:', conversationId);
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('id, content, sender_id, created_at, reply_to')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true });

        console.log('[DEBUG] Messages fetch result:', {
          hasData: !!data,
          dataLength: data?.length,
          error: error ? {
            message: error.message,
            details: error.details,
            hint: error.hint,
            code: error.code,
            fullError: JSON.stringify(error, Object.getOwnPropertyNames(error))
          } : null
        });

        if (error) {
          console.error('[DEBUG] Error fetching messages:', error);
          if (error.message && error.message.includes('users')) {
            console.error('[DEBUG] ⚠️ MESSAGES QUERY ERROR MENTIONS "users"!');
          }
        } else if (data) {
          setMessages(data);
          await fetchReactionsForMessages(data.map(m => m.id));
        }
      } finally {
        setLoading(false);
        scrollToBottom();
      }
    })();
  }, [conversationId]);

  function scrollToBottom() {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function fetchReactionsForMessages(messageIds) {
    if (messageIds.length === 0) return;

    const { data, error } = await supabase
      .from('message_reactions')
      .select('id, message_id, user_id, emoji')
      .in('message_id', messageIds);

    if (!error && data) {
      const map = {};
      data.forEach(r => {
        if (!map[r.message_id]) map[r.message_id] = [];
        map[r.message_id].push({ user_id: r.user_id, emoji: r.emoji, id: r.id });
      });
      setReactionsMap(prev => ({ ...prev, ...map }));
    }
  }

  const fetchNewMessages = useCallback(async () => {
    if (!messages.length) return;
    const lastTimestamp = messages[messages.length - 1]?.created_at;

    const { data, error } = await supabase
      .from('messages')
      .select('id, content, sender_id, created_at, reply_to')
      .eq('conversation_id', conversationId)
      .gt('created_at', lastTimestamp)
      .order('created_at', { ascending: true });

    if (!error && data?.length) {
      setMessages(prev => {
        const newMessages = [...prev, ...data];
        fetchReactionsForMessages(data.map(m => m.id));
        return newMessages;
      });
      scrollToBottom();
    }
  }, [messages, conversationId]);

  // Poll for new messages and reactions every 15s
  useEffect(() => {
    const interval = setInterval(() => {
      fetchNewMessages();
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchNewMessages]);

  async function handleSend(e) {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    console.log('[DEBUG] handleSend - START', {
      timestamp: new Date().toISOString(),
      conversationId,
      messageLength: newMessage.trim().length,
      hasReplyTo: !!replyTo?.id
    });

    setSending(true);
    setError(null);
    try {
      console.log('[DEBUG] Step 1: Getting current user...');
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      console.log('[DEBUG] Step 1 Result:', {
        hasUser: !!user,
        userId: user?.id,
        userError: userError ? {
          message: userError.message,
          status: userError.status,
          name: userError.name
        } : null
      });

      if (userError) {
        console.error('[DEBUG] User fetch error:', userError);
        throw new Error(`User fetch failed: ${userError.message}`);
      }
      
      if (!user) {
        console.error('[DEBUG] No user found');
        throw new Error('Not logged in');
      }

      const insertObj = {
        conversation_id: conversationId,
        sender_id: user.id,
        content: newMessage.trim(),
      };
      if (replyTo?.id) insertObj.reply_to = replyTo.id;

      console.log('[DEBUG] Step 2: Preparing insert object:', {
        conversation_id: insertObj.conversation_id,
        sender_id: insertObj.sender_id,
        content_length: insertObj.content.length,
        has_reply_to: !!insertObj.reply_to,
        fullInsertObj: insertObj
      });

      console.log('[DEBUG] Step 3: Executing Supabase insert...');
      const { data: insertedData, error } = await supabase
        .from('messages')
        .insert([insertObj])
        .select();

      console.log('[DEBUG] Step 3 Result:', {
        hasData: !!insertedData,
        dataLength: insertedData?.length,
        firstItem: insertedData?.[0],
        error: error ? {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
          status: error.status,
          statusText: error.statusText,
          name: error.name,
          stack: error.stack,
          fullError: JSON.stringify(error, Object.getOwnPropertyNames(error))
        } : null
      });

      if (error) {
        console.error('[DEBUG] Insert error details:', {
          errorType: typeof error,
          errorConstructor: error?.constructor?.name,
          errorKeys: error ? Object.keys(error) : [],
          errorString: String(error),
          errorJSON: JSON.stringify(error, null, 2),
          errorFull: error
        });
        
        // Check if error message contains "users"
        if (error.message && error.message.includes('users')) {
          console.error('[DEBUG] ⚠️ ERROR MENTIONS "users" TABLE!');
          console.error('[DEBUG] Full error object:', error);
          console.error('[DEBUG] Error stack:', error.stack);
        }
        
        throw new Error(error.message || 'Failed to send message');
      }

      if (!insertedData || insertedData.length === 0) {
        console.error('[DEBUG] No data returned from insert');
        throw new Error('Message was not created');
      }

      console.log('[DEBUG] Step 4: Message created successfully:', insertedData[0]);
      const newMsg = insertedData[0];
      setMessages(prev => [...prev, newMsg]);
      setNewMessage('');
      setReplyTo(null);
      scrollToBottom();

      // Create notification for the recipient(s)
      const otherParticipants = participants
        .filter(p => p.user_id !== user.id)
        .map(p => p.user_id);

      // Get sender's name
      const { data: senderProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();

      const senderName = senderProfile?.name || 'Someone';

      for (const recipientId of otherParticipants) {
        await createNotification({
          userId: recipientId,
          type: 'new_message',
          content: `New message from ${senderName}`,
          relatedId: newMsg.id,
          actionUrl: `/messages/${conversationId}`,
          priority: 'normal',
          metadata: { conversation_id: conversationId, sender_id: user.id }
        });
      }

      console.log('[DEBUG] handleSend - SUCCESS');
    } catch (err) {
      console.error('[DEBUG] handleSend - ERROR CAUGHT:', {
        errorType: typeof err,
        errorConstructor: err?.constructor?.name,
        message: err.message,
        name: err.name,
        stack: err.stack,
        fullError: err,
        errorString: String(err),
        errorJSON: JSON.stringify(err, Object.getOwnPropertyNames(err), 2)
      });
      
      // Check if error message contains "users"
      if (err.message && err.message.includes('users')) {
        console.error('[DEBUG] ⚠️ ERROR MESSAGE CONTAINS "users"!');
        console.error('[DEBUG] This suggests a database trigger, function, or RLS policy is referencing a "users" table');
      }
      
      setError(err.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
      console.log('[DEBUG] handleSend - END');
    }
  }

  function handleShowReactions(messageId) {
    if (showReactionsFor === messageId) {
      setShowReactionsFor(null);
    } else {
      setShowReactionsFor(messageId);
      // Check position after a brief delay to ensure DOM is updated
      setTimeout(() => checkReactionPickerPosition(messageId), 10);
    }
  }

  async function toggleReaction(messageId, emoji) {
    if (!currentUser) return;

    const currentReactions = reactionsMap[messageId] || [];
    const existingReaction = currentReactions.find(
      r => r.user_id === currentUser.id && r.emoji === emoji
    );

    if (existingReaction) {
      const { error } = await supabase
        .from('message_reactions')
        .delete()
        .eq('id', existingReaction.id);

      if (!error) {
        setReactionsMap(prev => {
          const updated = { ...prev };
          updated[messageId] = updated[messageId].filter(r => r.id !== existingReaction.id);
          return updated;
        });
      }
    } else {
      const { data, error } = await supabase
        .from('message_reactions')
        .insert([{ message_id: messageId, user_id: currentUser.id, emoji }])
        .select();

      if (!error && data?.length) {
        const newReaction = data[0];
        setReactionsMap(prev => {
          const updated = { ...prev };
          updated[messageId] = [...(updated[messageId] || []), newReaction];
          return updated;
        });
      }
    }
    setShowReactionsFor(null);
  }

  function renderReactions(messageId) {
    const reactions = reactionsMap[messageId] || [];
    if (reactions.length === 0) return null;

    // Group reactions by emoji and track user info
    const grouped = {};
    reactions.forEach(({ emoji, user_id }) => {
      if (!grouped[emoji]) {
        grouped[emoji] = { count: 0, users: [] };
      }
      grouped[emoji].count++;
      grouped[emoji].users.push(user_id);
    });

    return (
      <div className="message-reactions-container">
        {Object.entries(grouped).map(([emoji, { count, users }]) => {
          const hasUserReaction = users.includes(currentUser?.id);
          return (
            <button
              key={emoji}
              type="button"
              className={`message-reaction-badge ${hasUserReaction ? 'user-reacted' : ''}`}
              onClick={() => toggleReaction(messageId, emoji)}
              title={`${count} ${count === 1 ? 'reaction' : 'reactions'}`}
              aria-label={`${emoji} reaction (${count})`}
            >
              <span className="reaction-emoji">{emoji}</span>
              {count > 1 && <span className="reaction-count">{count}</span>}
            </button>
          );
        })}
      </div>
    );
  }

  // Find a message by ID for showing the replied-to content
  function findMessageById(id) {
    return messages.find(m => m.id === id);
  }

  const otherParticipants = participants.filter(p => p.user_id !== currentUser?.id);

  if (loading) {
    return (
      <div className="conversation-loading">
        <div className="spinner" />
        <p>{t(language, 'messages.loadingConversation')}</p>
      </div>
    );
  }

  return (
    <div className="conversation-wrapper">
      <header className="conversation-header">
        {otherParticipants.length === 1 && (() => {
          const participant = otherParticipants[0];
          const profile = Array.isArray(participant.profiles) ? participant.profiles[0] : participant.profiles;
          const name = profile?.name || 'Unknown';
          return (
            <img
              src={profile?.profile_picture_url || '/default-avatar.png'}
              alt={name}
              className="conversation-avatar"
              onError={(e) => {
                e.target.src = '/default-avatar.png';
              }}
            />
          );
        })()}
        <div className="header-info">
          <div className="participant-names">
            {otherParticipants.length > 0
              ? otherParticipants.map(p => {
                  const profile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
                  return profile?.name || 'Unknown';
                }).join(', ')
              : 'Conversation'}
          </div>
          {otherParticipants.length === 1 && (
            <button
              type="button"
              className="conversation-report-btn"
              onClick={() => setIsReportOpen(true)}
            >
              {t(language, 'profile.report')}
            </button>
          )}
        </div>
      </header>

      <main className="conversation-body">
        {messages.map(msg => {
          const participant = participants.find(p => p.user_id === msg.sender_id);
          const isCurrentUser = msg.sender_id === currentUser?.id;
          const repliedMsg = msg.reply_to ? findMessageById(msg.reply_to) : null;

          return (
            <div
              key={msg.id}
              ref={(el) => { if (el) messageRefs.current[msg.id] = el; }}
              className={`message-block ${isCurrentUser ? 'sent' : 'received'}`}
            >
              {!isCurrentUser && participant && (() => {
                const profile = Array.isArray(participant.profiles) ? participant.profiles[0] : participant.profiles;
                const avatarUrl = profile?.profile_picture_url || '/default-avatar.png';
                const name = profile?.name || 'Unknown';
                return (
                  <img
                    src={avatarUrl}
                    alt={name}
                    className="message-avatar"
                    onError={(e) => {
                      e.target.src = '/default-avatar.png';
                    }}
                  />
                );
              })()}
              <div className="message-content">
                {!isCurrentUser && (() => {
                  const profile = participant ? (Array.isArray(participant.profiles) ? participant.profiles[0] : participant.profiles) : null;
                  const name = profile?.name || 'Unknown';
                  return (
                    <div className="message-meta">
                      <span className="message-author">{name}</span>
                    <span className="message-time">
                      {formatTime(msg.created_at, { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  );
                })()}

                {/* Show replied-to message preview if any */}
                {repliedMsg && (
                  <div className="message-reply-preview">
                    <strong>{t(language, 'messages.replyingTo')}:</strong> {repliedMsg.content.length > 50
                      ? repliedMsg.content.slice(0, 50) + '…'
                      : repliedMsg.content}
                  </div>
                )}

                <div className="message-bubble-wrapper">
                  <div className="message-bubble">{msg.content}</div>
                  {renderReactions(msg.id)}
                </div>

                <div className="message-actions-row">
                  {showReactionsFor === msg.id && (
                    <div className="reaction-picker">
                      {EMOJI_LIST.map(emoji => {
                        const hasReaction = (reactionsMap[msg.id] || []).some(
                          r => r.user_id === currentUser?.id && r.emoji === emoji
                        );
                        return (
                          <button
                            key={emoji}
                            className={`reaction-picker-btn ${hasReaction ? 'active' : ''}`}
                            type="button"
                            onClick={() => toggleReaction(msg.id, emoji)}
                            aria-label={`React with ${emoji}`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="message-actions">
                    <button
                      type="button"
                      className="reaction-toggle-btn subtle"
                      onClick={() => handleShowReactions(msg.id)}
                      aria-label={t(language, 'messages.addReaction')}
                      title={t(language, 'messages.addReaction')}
                    >
                      +
                    </button>

                    <button
                      type="button"
                      className="reply-btn subtle"
                      onClick={() => setReplyTo(msg)}
                      aria-label={t(language, 'messages.reply')}
                      title={t(language, 'messages.reply')}
                      style={{ marginLeft: '8px' }}
                    >
                      ↩
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </main>

      <footer className="conversation-footer">
        {showSafetyTip && (
          <div className="conversation-safety-tip">
            <span>{t(language, 'messages.safetyTip')}</span>
            <button
              type="button"
              className="safety-tip-dismiss"
              onClick={handleDismissSafetyTip}
              aria-label={t(language, 'common.dismiss') || 'Dismiss'}
              title={t(language, 'common.dismiss') || 'Dismiss'}
            >
              ×
            </button>
          </div>
        )}
        {/* Show error message if any */}
        {error && (
          <div className="message-error">
            <span>{error}</span>
            <button
              type="button"
              className="message-error-dismiss"
              onClick={() => setError(null)}
              aria-label={t(language, 'common.dismissError')}
            >
              ✕
            </button>
          </div>
        )}

        {/* Show reply preview above input if replying */}
        {replyTo && (
          <div className="replying-to-preview">
            {t(language, 'messages.reply')}: {replyTo.content.length > 100
              ? replyTo.content.slice(0, 100) + '…'
              : replyTo.content}
            <button
              type="button"
              className="cancel-reply-btn"
              onClick={() => setReplyTo(null)}
              aria-label={t(language, 'common.cancel')}
              title={t(language, 'common.cancel')}
            >
              ✕
            </button>
          </div>
        )}

        <form className="message-form" onSubmit={handleSend}>
          <input
            type="text"
            className="message-input"
            placeholder={t(language, 'messages.typeMessage')}
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            disabled={sending}
          />
          <button className="message-send-btn" type="submit" disabled={sending}>
            ➤
          </button>
        </form>
      </footer>

      {isReportOpen && otherParticipants[0] && (() => {
        const target = otherParticipants[0];
        const profile = Array.isArray(target.profiles) ? target.profiles[0] : target.profiles;
        const name = profile?.name || t(language, 'common.user');
        return (
          <ReportModal
            isOpen={isReportOpen}
            onClose={() => setIsReportOpen(false)}
            reportedUserId={target.user_id}
            reportedUserName={name}
          />
        );
      })()}
    </div>
  );
}
