import { useEffect } from 'react';
import { useSession } from '../contexts/SessionContext';
import { useAppearance } from '../contexts/AppearanceContext';

export default function AppearanceInitializer() {
  const { user } = useSession();
  const { fetchAppearanceSettings } = useAppearance();

  useEffect(() => {
    if (user) {
      fetchAppearanceSettings(user.id);
    }
  }, [user, fetchAppearanceSettings]);

  return null;
}








