import React, { useEffect, useState } from 'react';
import supabase from '../../../supabase';
import { createNotification } from '../../../utils/notifications';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';

export default function FanActions({ gig, currentUser }) {
  const { language } = useLanguage();
  const [attending, setAttending] = useState(false);
  const [togglingAttend, setTogglingAttend] = useState(false);
  const [showMessage, setShowMessage] = useState(false);

  useEffect(() => {
    async function checkAttendance() {
      try {
        const { data } = await supabase
          .from('attendances')
          .select('id')
          .match({ gig_id: gig.id, fan_id: currentUser.id })
          .single();
        setAttending(!!data);
      } catch {
        setAttending(false);
      }
    }
    checkAttendance();
  }, [gig.id, currentUser.id]);

  async function handleToggleAttend() {
    setTogglingAttend(true);
    try {
      if (!attending) {
        await supabase.from('attendances').insert([{ gig_id: gig.id, fan_id: currentUser.id }]);
        setAttending(true);
        setShowMessage(true);
        setTimeout(() => setShowMessage(false), 3000); // Hide after 3 seconds

        // Create notification for the fan
        await createNotification({
          userId: currentUser.id,
          type: 'gig_attendance',
          content: `You're now attending "${gig.title}"`,
          relatedId: gig.id,
          actionUrl: `/gigs/${gig.id}`,
          priority: 'normal'
        });
      } else {
        await supabase.from('attendances').delete().match({ gig_id: gig.id, fan_id: currentUser.id });
        setAttending(false);
        // Optionally, you could show a different message here if you want
      }
    } catch (err) {
      alert(t(language, 'gigs.attendanceError') + ': ' + err.message);
    } finally {
      setTogglingAttend(false);
    }
  }

  return (
    <>
      <button
        className={`gig-card-button ${attending ? 'not-attending' : 'attend'}`}
        onClick={handleToggleAttend}
        disabled={togglingAttend}
      >
        {togglingAttend ? t(language, 'common.updating') : attending ? t(language, 'gigs.notAttending') : t(language, 'gigs.attend')}
      </button>

      {showMessage && (
        <div className="fan-action-message">
          {t(language, 'gigs.savedToGigList')}
        </div>
      )}
    </>
  );
}
