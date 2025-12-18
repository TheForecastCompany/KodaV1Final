import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import supabase from "../supabase";

const UserNotificationsContext = createContext();

export function useUserNotifications() {
  return useContext(UserNotificationsContext);
}

export default function UserNotificationsProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async (userId) => {
    if (!userId) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching user notifications:", error);
    } else {
      setNotifications(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let userId;

    // Get initial user
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      userId = session?.user?.id;
      await fetchNotifications(userId);
    })();

    // Subscribe to changes
    const channel = supabase
      .channel("user-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        async (payload) => {
          // Only handle notifications for current user
          if (payload.new?.user_id === userId) {
            await fetchNotifications(userId);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications]);

  const markAsRead = async (id) => {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", id);

    if (error) {
      console.error("Error marking notification as read:", error);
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
      await fetchNotifications(session?.user?.id);
    },
  };

  return (
    <UserNotificationsContext.Provider value={value}>
      {children}
    </UserNotificationsContext.Provider>
  );
}
