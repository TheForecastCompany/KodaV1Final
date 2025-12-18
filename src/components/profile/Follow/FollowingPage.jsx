import React, { useState, useEffect } from 'react';
import supabase from '../../../supabase';
import ProfileList from './ProfileList';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';

export default function FollowingPage() {
  const { language } = useLanguage();
  const [followingProfiles, setFollowingProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchFollowing() {
      setLoading(true);
      setError(null);

      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setError(t(language, 'common.mustBeLoggedIn'));
        setLoading(false);
        return;
      }

      try {
        // Get IDs that current user follows
        const { data: follows, error: followsError } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', user.id);

        if (followsError) {
          setError(followsError.message);
          setLoading(false);
          return;
        }

        if (!follows || follows.length === 0) {
          setFollowingProfiles([]);
          setLoading(false);
          return;
        }

        const followingIds = follows.map(f => f.following_id);

        // Get profiles for those IDs
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, role, profile_picture_url, bio')
          .in('id', followingIds);

        if (profilesError) {
          setError(profilesError.message);
          setLoading(false);
          return;
        }

        setFollowingProfiles(profiles);
      } catch (err) {
        setError(t(language, 'common.error', { error: err.message }));
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchFollowing();
  }, [language]);

  if (loading) return <p>{t(language, 'follow.loadingFollowing')}</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <section className="follow-page">
      <h2 className="follow-page-title">{t(language, 'follow.following')}</h2>
      {followingProfiles.length > 0 ? (
        <ProfileList profiles={followingProfiles} />
      ) : (
        <p className="empty-message">{t(language, 'follow.noFollowing')}</p>
      )}
    </section>
  );
}
