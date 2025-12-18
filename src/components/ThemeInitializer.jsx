import { useEffect } from 'react';
import { useSession } from '../contexts/SessionContext';
import { useTheme } from '../contexts/ThemeContext';

export default function ThemeInitializer() {
  const { user } = useSession();
  const { fetchAppearanceSettings } = useTheme();

  useEffect(() => {
    if (user) {
      fetchAppearanceSettings(user.id);
    }
  }, [user, fetchAppearanceSettings]);

  return null;
}














