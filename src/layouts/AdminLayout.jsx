import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "../contexts/SessionContext";
import AdminSidebar from "../components/admin/AdminSidebar";
import AdminNotificationsProvider from "../contexts/AdminNotificationsProvider";

// Admin pages
import DashboardPage from "../components/admin/AdminDashboardPage";
import AdminUsersPage from "../components/admin/AdminUsersPage";
import AdminGigsPage from "../components/admin/AdminGigsPage";
import ManageAdmins from "../components/admin/ManageAdmins";
import ContentPage from "../components/admin/AdminContentPage";
import TransactionsPage from "../components/admin/AdminTransactionsPage";
import MyAccountPage from "../components/admin/AdminAccountPage";
import SupportPage from "../components/admin/AdminSupportPage";
import AdminSettings from "../components/admin/AdminSettings";
import AdminMarketplacePage from "../components/admin/AdminMarketplacePage";
import AdminMediaPage from "../components/admin/AdminMediaPage";
import AdminSecurityPage from "../components/admin/AdminSecurityPage";

export default function AdminLayout() {
  const { handleLogout } = useSession();

  return (
    <AdminNotificationsProvider>
      <div className="admin-dashboard">
        <AdminSidebar onLogout={handleLogout} />
        <main className="admin-dashboard__main">
          <Routes>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="usersadmin" element={<AdminUsersPage />} />
            <Route path="gigs" element={<AdminGigsPage />} />
            <Route path="gigsadmin" element={<AdminGigsPage />} />
            <Route path="marketplace" element={<AdminMarketplacePage />} />
            <Route path="media" element={<AdminMediaPage />} />
            <Route path="content" element={<ContentPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="security" element={<AdminSecurityPage />} />
            <Route path="manageadmins" element={<ManageAdmins />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="myaccount" element={<MyAccountPage />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </AdminNotificationsProvider>
  );
}
  
