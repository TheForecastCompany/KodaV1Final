import React from "react";
import {
  FiBarChart,
  FiUsers,
  FiShield,
  FiUser,
  FiHelpCircle,
  FiLogOut,
  FiCreditCard,
  FiShoppingBag,
  FiImage,
  FiCalendar,
  FiLock,
} from "react-icons/fi";
import { FaPenNib } from "react-icons/fa";
import { useNavigate, useLocation } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import { t } from "../../utils/translations";
import wordedLogo from "../../icons/worded_logo.png";
import "./AdminSidebar.css";

export default function AdminSidebar({ onLogout }) {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  // Sidebar tabs without My Account or Settings
  const tabs = [
    { key: "dashboard", icon: <FiBarChart />, label: t(language, 'admin.dashboard'), path: "dashboard" },
    { key: "users", icon: <FiUsers />, label: t(language, 'admin.users'), path: "users" },
    { key: "gigs", icon: <FiCalendar />, label: t(language, 'admin.gigs') || 'Gigs', path: "gigs" },
    { key: "marketplace", icon: <FiShoppingBag />, label: t(language, 'admin.marketplace') || 'Marketplace', path: "marketplace" },
    { key: "media", icon: <FiImage />, label: t(language, 'admin.media') || 'Media', path: "media" },
    { key: "content", icon: <FaPenNib />, label: t(language, 'admin.content'), path: "content" },
    { key: "transactions", icon: <FiCreditCard />, label: t(language, 'admin.transactions'), path: "transactions" },
    { key: "security", icon: <FiLock />, label: t(language, 'admin.securityEvents') || 'Security', path: "security" },
    { key: "manageadmins", icon: <FiShield />, label: t(language, 'admin.manageAdmins'), path: "manageadmins" },
    { key: "support", icon: <FiHelpCircle />, label: t(language, 'admin.support'), path: "support" },
  ];

  const handleTabClick = (path) => {
    navigate(`/admin/${path}`);
  };

  // Top-left actions now: My Account + Logout only
  const openMyAccount = () => {
    navigate("/admin/myaccount");
  };

  return (
    <aside className="admin-dashboard__sidebar">
      <div className="admin-dashboard__logo-container">
        <img src={wordedLogo} alt={t(language, 'common.kodaLogo')} className="admin-dashboard__logo" />
      </div>

      <div className="admin-dashboard__actions">
        <button
          onClick={openMyAccount}
          aria-label={t(language, 'admin.myAccount')}
          className="admin-dashboard__action-btn"
          title={t(language, 'admin.myAccount')}
        >
          <FiUser size={20} />
        </button>
        <button
          onClick={onLogout}
          aria-label={t(language, 'common.logOut')}
          className="admin-dashboard__action-btn"
          title={t(language, 'common.logOut')}
        >
          <FiLogOut size={20} />
        </button>
      </div>

      <nav className="admin-dashboard__nav">
        <ul className="admin-dashboard__nav-list">
          {tabs.map(({ key, icon, label, path }) => {
            const active = location.pathname === `/admin/${path}` || location.pathname.endsWith(`/${path}`);
            return (
              <li key={key} className="admin-dashboard__nav-item">
                <button
                  className={`admin-dashboard__nav-btn ${active ? "admin-dashboard__nav-btn--active" : ""}`}
                  onClick={() => handleTabClick(path)}
                >
                  <span className="admin-dashboard__nav-icon">{icon}</span>
                  <span className="admin-dashboard__nav-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
