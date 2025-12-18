import React, { useState, useEffect } from 'react';
import supabase from '../../../supabase';
import ProfileList from './ProfileList';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';

export default function FollowersPage() {
  const { language } = useLanguage();
  const [followersProfiles, setFollowersProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchFollowers() {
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
        // Get IDs of users that follow current user
        const { data: followers, error: followersError } = await supabase
          .from('follows')
          .select('follower_id')
          .eq('following_id', user.id);

        if (followersError) {
          setError(followersError.message);
          setLoading(false);
          return;
        }

        if (!followers || followers.length === 0) {
          setFollowersProfiles([]);
          setLoading(false);
          return;
        }

        const followerIds = followers.map(f => f.follower_id);

        // Get profiles for those follower IDs
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, role, profile_picture_url, bio')
          .in('id', followerIds);

        if (profilesError) {
          setError(profilesError.message);
          setLoading(false);
          return;
        }

        setFollowersProfiles(profiles);
      } catch (err) {
        setError(t(language, 'common.error', { error: err.message }));
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchFollowers();
  }, [language]);

  if (loading) return <p>{t(language, 'follow.loadingFollowers')}</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <section className="follow-page">
      <h2 className="follow-page-title">{t(language, 'follow.followers')}</h2>
      {followersProfiles.length > 0 ? (
        <ProfileList profiles={followersProfiles} />
      ) : (
        <p className="empty-message">{t(language, 'follow.noFollowers')}</p>
      )}
    </section>
  );
}
