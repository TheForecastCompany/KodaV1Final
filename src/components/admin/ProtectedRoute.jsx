// src/components/admin/ProtectedRoute.jsx
import { useEffect, useState } from 'react';
import supabase from '../../supabase';
import NotAuthorized from './NotAuthorized';

export default function ProtectedRoute({ children }) {
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(null); // null = unknown, true = ok, false = not allowed

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setIsAuthorized(false);
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      setIsAuthorized(profile?.role === 'admin');
      setLoading(false);
    };

    checkAuth();
  }, []);

  if (loading) return <div>Loading...</div>;
  if (isAuthorized === false) return <NotAuthorized />;

  return children;
}
