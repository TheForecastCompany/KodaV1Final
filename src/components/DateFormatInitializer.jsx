import { useEffect } from 'react';
import { useSession } from '../contexts/SessionContext';
import { useDateFormat } from '../contexts/DateFormatContext';

export default function DateFormatInitializer() {
  const { user } = useSession();
  const { fetchUserPreferences } = useDateFormat();

  useEffect(() => {
    if (user) {
      fetchUserPreferences(user.id);
    }
  }, [user, fetchUserPreferences]);

  return null;
}








