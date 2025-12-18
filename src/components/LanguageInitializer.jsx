import { useEffect } from 'react';
import { useSession } from '../contexts/SessionContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function LanguageInitializer() {
  const { user } = useSession();
  const { fetchUserPreferences } = useLanguage();

  useEffect(() => {
    if (user) {
      fetchUserPreferences(user.id);
    }
  }, [user, fetchUserPreferences]);

  return null;
}














