import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import supabase from "../supabase";

const AdminNotificationsContext = createContext();

export function useAdminNotifications() {
  return useContext(AdminNotificationsContext);
}

export default function AdminNotificationsProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAdminNotifications = useCallback(async (adminId) => {
    if (!adminId) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("admin_notifications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching admin notifications:", error);
    } else {
      setNotifications(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let adminId;

    // Get initial user
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      adminId = session?.user?.id;
      await fetchAdminNotifications(adminId);
    })();

    // Subscribe to changes
    const channel = supabase
      .channel("admin-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        async () => {
          await fetchAdminNotifications(adminId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAdminNotifications]);

  const markAsRead = async (id) => {
    const { error } = await supabase
      .from("admin_notifications")
      .update({ read: true })
      .eq("id", id);

    if (error) {
      console.error("Error marking admin notification as read:", error);
    } else {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    }
  };

  const value = {
    notifications,
    loading,
    markAsRead,
    refetch: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      await fetchAdminNotifications(session?.user?.id);
    },
  };

  return (
    <AdminNotificationsContext.Provider value={value}>
      {children}
    </AdminNotificationsContext.Provider>
  );
}
