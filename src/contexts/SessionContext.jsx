// src/contexts/SessionContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import supabase from "../supabase";

const SessionContext = createContext();

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);

  const setUserAndRole = useCallback(async (u) => {
    setUser(u);
    if (!u) {
      setUserRole(null);
      return;
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", u.id)
      .single();

    if (error) {
      console.error(error);
      setUserRole(null);
    } else {
      const role = profile.role?.toLowerCase();
      setUserRole(role === "admin" ? "admin" : role);
    }
  }, []);

  const fetchSession = useCallback(async () => {
    try {
      await supabase.auth.getSessionFromUrl();
    } catch {}
    const { data, error } = await supabase.auth.getSession();
    if (error) console.error(error);
    await setUserAndRole(data.session?.user ?? null);
    setLoadingSession(false);
  }, [setUserAndRole]);

  useEffect(() => {
    (async () => {
      await fetchSession();
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      setUserAndRole(session?.user ?? null);
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [fetchSession, setUserAndRole]);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) console.error(error);
    setUser(null);
    setUserRole(null);
  };

  return (
    <SessionContext.Provider value={{ user, userRole, loadingSession, fetchSession, handleLogout }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
