import React, { useEffect, useState } from 'react';
import {
  FiHome,
  FiSearch,
  FiMessageCircle,
  FiCalendar,
  FiUser,
  FiVideo,
  FiMusic,
  FiClipboard,
  FiLogOut,
  FiSettings,
  FiBell,
  FiShoppingBag,
} from 'react-icons/fi';
import { useNavigate, useLocation } from 'react-router-dom';
import supabase from '../supabase';
import wordedLogo from '../icons/worded_logo-removebg.png';
import { useLanguage } from '../contexts/LanguageContext';
import { t } from '../utils/translations';
import './navbar.css';

export default function Navbar({ activeTab, setActiveTab, userRole, onLogout, user }) {
  const role = userRole?.toLowerCase();
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = useLanguage();

  // Update active tab based on current route
  useEffect(() => {
    const path = location.pathname;
    if (path === '/' || path.startsWith('/home')) {
      setActiveTab('home');
    } else if (path.startsWith('/videofeed')) {
      setActiveTab('videofeed');
    } else if (path.startsWith('/marketplace')) {
      setActiveTab('marketplace');
    } else if (path.startsWith('/calendar')) {
      setActiveTab('calendar');
    } else if (path.startsWith('/profile')) {
      setActiveTab('profile');
    } else if (path.startsWith('/universalsearch')) {
      setActiveTab('universalsearch');
    } else if (path.startsWith('/venue/applications')) {
      setActiveTab('venueapplications');
    } else if (path.startsWith('/musician/applications')) {
      setActiveTab('applications');
    } else if (path.startsWith('/fan/gigs')) {
      setActiveTab('giglist');
    }
  }, [location.pathname, setActiveTab]);

  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    // Fetch unread notifications count
    async function fetchUnreadNotifications() {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (!error) setUnreadNotificationsCount(count || 0);
      else console.error('Error fetching notifications:', error);
    }

    // Fetch unread messages count
    async function fetchUnreadMessages() {
      // Get conversations for user
      const { data: conversations, error: convError } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', user.id);

      if (convError) {
        console.error('Error fetching conversations:', convError);
        setUnreadMessagesCount(0);
        return;
      }

      const conversationIds = conversations?.map(c => c.conversation_id) || [];
      if (conversationIds.length === 0) {
        setUnreadMessagesCount(0);
        return;
      }

      // Query messages in those conversations that are unread by user and not sent by user
      const { count, error: unreadError } = await supabase
        .from('messages')
        .select('id', { count: 'exact' })
        .in('conversation_id', conversationIds)
        .not(
          'id',
          'in',
          supabase.from('message_reads').select('message_id').eq('user_id', user.id)
        )
        .neq('sender_id', user.id);

      if (!unreadError) setUnreadMessagesCount(count || 0);
      else {
        console.error('Error fetching unread messages:', unreadError);
        setUnreadMessagesCount(0);
      }
    }

    fetchUnreadNotifications();
    fetchUnreadMessages();

    // Subscribe to new notifications for this user
    const notificationsChannel = supabase
      .channel(`notifications-user-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => fetchUnreadNotifications()
      )
      .subscribe();

    // Subscribe to new messages in conversations user participates in
    const messagesChannel = supabase
      .channel(`messages-user-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        async (payload) => {
          const newMessage = payload.new;
          if (!newMessage || newMessage.sender_id === user.id) return;

          // Check if user is participant in the conversation
          const { data: participants } = await supabase
            .from('conversation_participants')
            .select('*')
            .eq('conversation_id', newMessage.conversation_id)
            .eq('user_id', user.id);

          if (participants?.length > 0) fetchUnreadMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notificationsChannel);
      supabase.removeChannel(messagesChannel);
    };
  }, [user]);

  // Navigation handlers
  function openProfile() {
    setActiveTab('profile');
    navigate('/profile');
  }

  function openMessages() {
    navigate('/messages');
  }

  function openSettings() {
    navigate('/settings');
  }

  function openNotifications() {
    setActiveTab('notifications');
    navigate('/notifications');
  }

  // Tabs based on role
  const tabs = [
    { key: 'home', icon: <FiHome size={20} />, label: t(language, 'common.home'), path: '/' },
    ...(role ? [{ key: 'videofeed', icon: <FiVideo size={20} />, label: 'Soundbyte', path: '/videofeed' }] : []),
    { key: 'marketplace', icon: <FiShoppingBag size={20} />, label: t(language, 'common.marketplace'), path: '/marketplace' },
    { key: 'calendar', icon: <FiCalendar size={20} />, label: 'Calendar', path: '/calendar' },
    { key: 'universalsearch', icon: <FiSearch size={20} />, label: t(language, 'common.search'), path: '/universalsearch' },
  ];

  if (role === 'venue') {
    tabs.push({ key: 'venueapplications', icon: <FiClipboard size={20} />, label: t(language, 'gigs.applications'), path: '/venue/applications' });
  }

  if (role === 'musician') {
    tabs.push({ key: 'applications', icon: <FiClipboard size={20} />, label: t(language, 'gigs.applications'), path: '/musician/applications' });
  }

  if (role === 'fan') {
    tabs.push({ key: 'giglist', icon: <FiMusic size={20} />, label: t(language, 'gigs.title'), path: '/fan/gigs' });
  }

  return (
    <nav className="navbar">
      <div className="navbar-top">
        <div className="navbar-left">
          <button onClick={openProfile} aria-label={t(language, 'common.profile')} className="icon-button">
            <FiUser size={24} />
          </button>

          <button onClick={openSettings} aria-label={t(language, 'common.settings')} className="icon-button" style={{ marginLeft: 8 }}>
            <FiSettings size={24} />
          </button>

          {role && (
            <button onClick={openMessages} aria-label={t(language, 'common.messages')} className="icon-button" style={{ marginLeft: 8 }}>
              <FiMessageCircle size={24} />
              {unreadMessagesCount > 0 && (
                <span className="notification-badge">{unreadMessagesCount}</span>
              )}
            </button>
          )}
        </div>

        <div className="navbar-center">
          <img src={wordedLogo} alt={t(language, 'common.kodaLogo')} className="worded-logo" />
        </div>

        <div className="navbar-right">
          {user && (
            <button
              onClick={openNotifications}
              aria-label={t(language, 'common.notifications')}
              className="icon-button notifications"
            >
              <FiBell size={22} />
              {unreadNotificationsCount > 0 && (
                <span className="notification-badge">{unreadNotificationsCount}</span>
              )}
            </button>
          )}

          <button onClick={onLogout} className="logout-button">
            <FiLogOut size={16} style={{ marginRight: 0, marginLeft: -6 }} />
            {t(language, 'common.logOut')}
          </button>
        </div>
      </div>

      <ul className="navbar-tablist">
        {tabs.map(({ key, icon, label, path }) => (
          <li key={key}>
            <button
              className={`navbar-tab ${activeTab === key ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(key);
                navigate(path);
              }}
            >
              {icon}
              <span style={{ marginLeft: 6 }}>{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
