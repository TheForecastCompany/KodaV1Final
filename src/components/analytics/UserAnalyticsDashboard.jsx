import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useSession } from '../../contexts/SessionContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './UserAnalyticsDashboard.css';

const CARD_COLORS = ['#4caf50', '#2196f3', '#ff9800', '#e91e63'];

function SummaryCard({ label, value, helper, color }) {
  return (
    <div className="ua-card" style={{ borderColor: color }}>
      <div className="ua-card-label">{label}</div>
      <div className="ua-card-value">{value}</div>
      {helper && <div className="ua-card-helper">{helper}</div>}
    </div>
  );
}

function BarRow({ label, value, maxValue, color }) {
  const safeMax = Math.max(maxValue || 0, 1);
  const percent = Math.min(100, (value / safeMax) * 100);

  return (
    <div className="ua-bar-row">
      <div className="ua-bar-label">
        <span>{label}</span>
        <span className="ua-bar-value">{value}</span>
      </div>
      <div className="ua-bar-track">
        <div className="ua-bar-fill" style={{ width: `${percent}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function UserAnalyticsDashboard() {
  const { user, userRole } = useSession();
  const { language } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [musicianStats, setMusicianStats] = useState(null);
  const [venueStats, setVenueStats] = useState(null);
  const [fanStats, setFanStats] = useState(null);

  useEffect(() => {
    if (!user || !userRole) return;

    setLoading(true);
    setError(null);

    async function load() {
      try {
        if (userRole === 'musician' || userRole === 'artist') {
          await loadMusicianAnalytics(user.id, setMusicianStats);
        } else if (userRole === 'venue') {
          await loadVenueAnalytics(user.id, setVenueStats);
        } else if (userRole === 'fan') {
          await loadFanAnalytics(user.id, setFanStats);
        }
      } catch (err) {
        console.error('Error loading analytics:', err);
        setError(err.message || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user, userRole]);

  if (!user) {
    return (
      <div className="ua-container">
        <p>{t(language, 'common.error')}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="ua-container">
        <p>{t(language, 'common.loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ua-container">
        <p className="ua-error">{error}</p>
      </div>
    );
  }

  return (
    <div className="ua-container">
      {userRole === 'musician' || userRole === 'artist' ? (
        <MusicianAnalytics stats={musicianStats} language={language} />
      ) : null}

      {userRole === 'venue' ? (
        <VenueAnalytics stats={venueStats} language={language} />
      ) : null}

      {userRole === 'fan' ? (
        <FanAnalytics stats={fanStats} language={language} />
      ) : null}
    </div>
  );
}

function MusicianAnalytics({ stats, language }) {
  if (!stats) {
    return <p>{t(language, 'analytics.noData', { defaultValue: 'No analytics available yet.' })}</p>;
  }

  const maxRevenue = Math.max(...(stats.revenueByMonth || []).map(m => m.amount), 0);
  const maxFollowers = Math.max(...(stats.followersByMonth || []).map(m => m.count), 0);

  return (
    <div className="ua-section">
      <h1 className="ua-title">
        {t(language, 'analytics.musicianTitle', { defaultValue: 'Your performance analytics' })}
      </h1>

      <div className="ua-card-grid">
        <SummaryCard
          label={t(language, 'analytics.profileViews', { defaultValue: 'Profile views (all time)' })}
          value={stats.profileViews ?? 0}
          helper={t(language, 'analytics.profileViewsHelper', {
            defaultValue: 'Total number of times your profile has been viewed.',
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.applications', { defaultValue: 'Gig applications' })}
          value={`${stats.totalApplications} total`}
          helper={t(language, 'analytics.acceptanceRate', {
            defaultValue: 'Acceptance rate: {{rate}}%',
          }).replace('{{rate}}', (stats.acceptanceRate || 0).toFixed(1))}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.revenuePerMonth', { defaultValue: 'Average revenue / month' })}
          value={`$${(stats.averageMonthlyRevenue || 0).toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`}
          helper={t(language, 'analytics.revenuePerMonthHelper', {
            defaultValue: 'Based on completed payments received.',
          })}
          color={CARD_COLORS[2]}
        />
        <SummaryCard
          label={t(language, 'analytics.followers', { defaultValue: 'Followers' })}
          value={stats.totalFollowers || 0}
          helper={t(language, 'analytics.followerGrowth', {
            defaultValue: 'Growth over time shown below.',
          })}
          color={CARD_COLORS[3]}
        />
        <SummaryCard
          label={t(language, 'analytics.totalRevenue', { defaultValue: 'Total revenue' })}
          value={`$${(stats.totalRevenue || 0).toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`}
          helper={t(language, 'analytics.totalRevenueHelper', {
            defaultValue: 'All-time earnings from completed payments.',
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.bookings', { defaultValue: 'Confirmed bookings' })}
          value={`${stats.confirmedBookings || 0} / ${stats.totalBookings || 0}`}
          helper={t(language, 'analytics.bookingsHelper', {
            defaultValue: 'Total confirmed and completed gigs.',
          })}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.reviews', { defaultValue: 'Reviews received' })}
          value={stats.totalReviews || 0}
          helper={t(language, 'analytics.averageRating', {
            defaultValue: 'Average rating: {{rating}}/5',
          }).replace('{{rating}}', (stats.averageRating || 0).toFixed(1))}
          color={CARD_COLORS[2]}
        />
        <SummaryCard
          label={t(language, 'analytics.videos', { defaultValue: 'Videos uploaded' })}
          value={stats.totalVideos || 0}
          helper={t(language, 'analytics.videoViews', {
            defaultValue: 'Total views: {{views}}',
          }).replace('{{views}}', (stats.totalVideoViews || 0).toLocaleString())}
          color={CARD_COLORS[3]}
        />
      </div>

      {stats.totalEvents > 0 && (
        <div className="ua-chart" style={{ marginTop: '24px' }}>
          <h2>{t(language, 'analytics.activityEvents', { defaultValue: 'Activity Events' })}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>
            {t(language, 'analytics.totalEvents', { defaultValue: 'Total events tracked: {{count}}' }).replace('{{count}}', stats.totalEvents)}
          </p>
          {stats.eventTypeCounts && Object.keys(stats.eventTypeCounts).length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {Object.entries(stats.eventTypeCounts).map(([type, count], idx) => (
                <BarRow
                  key={type}
                  label={type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  value={count}
                  maxValue={Math.max(...Object.values(stats.eventTypeCounts))}
                  color={CARD_COLORS[idx % CARD_COLORS.length]}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="ua-charts">
        <div className="ua-chart">
          <h2>{t(language, 'analytics.revenueTimeline', { defaultValue: 'Revenue by month' })}</h2>
          {(stats.revenueByMonth || []).length === 0 ? (
            <p>{t(language, 'analytics.noRevenueData', { defaultValue: 'No revenue data yet.' })}</p>
          ) : (
            stats.revenueByMonth.map((row, idx) => (
              <BarRow
                key={row.month}
                label={row.month}
                value={row.amount}
                maxValue={maxRevenue}
                color={CARD_COLORS[idx % CARD_COLORS.length]}
              />
            ))
          )}
        </div>

        <div className="ua-chart">
          <h2>{t(language, 'analytics.followersTimeline', { defaultValue: 'Followers by month' })}</h2>
          {(stats.followersByMonth || []).length === 0 ? (
            <p>{t(language, 'analytics.noFollowersData', { defaultValue: 'No followers yet.' })}</p>
          ) : (
            stats.followersByMonth.map((row, idx) => (
              <BarRow
                key={row.month}
                label={row.month}
                value={row.count}
                maxValue={maxFollowers}
                color={CARD_COLORS[idx % CARD_COLORS.length]}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function VenueAnalytics({ stats, language }) {
  if (!stats) {
    return <p>{t(language, 'analytics.noData', { defaultValue: 'No analytics available yet.' })}</p>;
  }

  return (
    <div className="ua-section">
      <h1 className="ua-title">
        {t(language, 'analytics.venueTitle', { defaultValue: 'Your venue analytics' })}
      </h1>

      <div className="ua-card-grid">
        <SummaryCard
          label={t(language, 'analytics.profileViews', { defaultValue: 'Profile views' })}
          value={stats.profileViews ?? 0}
          helper={t(language, 'analytics.profileViewsHelper', {
            defaultValue: 'Total profile views.',
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.totalGigs', { defaultValue: 'Total gigs posted' })}
          value={stats.totalGigs || 0}
          helper={t(language, 'analytics.activeGigs', {
            defaultValue: '{{active}} currently active',
          }).replace('{{active}}', (stats.activeGigs || 0).toString())}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.applicationsPerGig', { defaultValue: 'Applications per gig' })}
          value={(stats.applicationsPerGig || 0).toFixed(1)}
          helper={t(language, 'analytics.totalApplications', {
            defaultValue: '{{total}} total applications',
          }).replace('{{total}}', (stats.totalApplications || 0).toString())}
          color={CARD_COLORS[2]}
        />
        <SummaryCard
          label={t(language, 'analytics.conversionToBooked', { defaultValue: 'Conversion to booked' })}
          value={`${(stats.conversionRate || 0).toFixed(1)}%`}
          helper={t(language, 'analytics.totalBookings', {
            defaultValue: '{{bookings}} total bookings',
          }).replace('{{bookings}}', (stats.totalBookings || 0).toString())}
          color={CARD_COLORS[3]}
        />
        <SummaryCard
          label={t(language, 'analytics.averagePay', { defaultValue: 'Average pay per gig' })}
          value={`$${(stats.averagePay || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
          helper={t(language, 'analytics.totalRevenuePaid', {
            total: (stats.totalRevenuePaid || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.repeatArtists', { defaultValue: 'Repeat artists' })}
          value={stats.repeatArtists || 0}
          helper={t(language, 'analytics.repeatArtistsHelper', {
            defaultValue: 'Musicians who have played more than one booked gig.',
          })}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.reviews', { defaultValue: 'Reviews received' })}
          value={stats.totalReviews || 0}
          helper={t(language, 'analytics.averageRating', {
            defaultValue: 'Average rating: {{rating}}/5',
          }).replace('{{rating}}', (stats.averageRating || 0).toFixed(1))}
          color={CARD_COLORS[2]}
        />
      </div>
    </div>
  );
}

function FanAnalytics({ stats, language }) {
  if (!stats) {
    return <p>{t(language, 'analytics.noData', { defaultValue: 'No analytics available yet.' })}</p>;
  }

  const maxHours = Math.max(...(stats.hoursByMonth || []).map(m => m.hours), 0);

  return (
    <div className="ua-section">
      <h1 className="ua-title">
        {t(language, 'analytics.fanTitle', { defaultValue: 'Your listening insights' })}
      </h1>

      <div className="ua-card-grid">
        <SummaryCard
          label={t(language, 'analytics.profileViews', { defaultValue: 'Profile views' })}
          value={stats.profileViews ?? 0}
          helper={t(language, 'analytics.profileViewsHelper', {
            defaultValue: 'Total profile views.',
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.hoursOfMusic', { defaultValue: 'Hours of live music attended' })}
          value={(stats.totalHours || 0).toFixed(1)}
          helper={t(language, 'analytics.totalAttendances', {
            defaultValue: '{{count}} gigs attended',
          }).replace('{{count}}', (stats.totalAttendances || 0).toString())}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.topGenres', { defaultValue: 'Top genres' })}
          value={
            (stats.topGenres || []).length > 0
              ? stats.topGenres
                  .slice(0, 3)
                  .map(([genre]) => genre)
                  .join(', ')
              : '—'
          }
          helper={t(language, 'analytics.topGenresHelper', {
            defaultValue: 'Derived from venues and artists you have seen live.',
          })}
          color={CARD_COLORS[2]}
        />
        <SummaryCard
          label={t(language, 'analytics.citiesListenedIn', { defaultValue: "Cities you've listened in" })}
          value={stats.citiesCount || 0}
          helper={(stats.citiesPreview || []).length > 0 ? stats.citiesPreview.join(' • ') : ''}
          color={CARD_COLORS[3]}
        />
        <SummaryCard
          label={t(language, 'analytics.savedGigs', { defaultValue: 'Saved gigs' })}
          value={stats.savedGigsCount || 0}
          helper={t(language, 'analytics.savedGigsHelper', {
            defaultValue: 'Gigs you have saved for later.',
          })}
          color={CARD_COLORS[0]}
        />
        <SummaryCard
          label={t(language, 'analytics.reviewsGiven', { defaultValue: 'Reviews given' })}
          value={stats.totalReviews || 0}
          helper={t(language, 'analytics.reviewsGivenHelper', {
            defaultValue: 'Reviews you have written.',
          })}
          color={CARD_COLORS[1]}
        />
        <SummaryCard
          label={t(language, 'analytics.following', { defaultValue: 'Following' })}
          value={stats.totalFollowing || 0}
          helper={t(language, 'analytics.followingHelper', {
            defaultValue: 'Artists and venues you follow.',
          })}
          color={CARD_COLORS[2]}
        />
      </div>

      <div className="ua-charts">
        <div className="ua-chart">
          <h2>{t(language, 'analytics.hoursTimeline', { defaultValue: 'Listening hours by month' })}</h2>
          {(stats.hoursByMonth || []).length === 0 ? (
            <p>{t(language, 'analytics.noHoursData', { defaultValue: 'No attendance data yet.' })}</p>
          ) : (
            stats.hoursByMonth.map((row, idx) => (
              <BarRow
                key={row.month}
                label={row.month}
                value={Number(row.hours.toFixed(1))}
                maxValue={maxHours}
                color={CARD_COLORS[idx % CARD_COLORS.length]}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- DATA LOADERS ----------

function monthKey(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

async function loadMusicianAnalytics(userId, setStats) {
  // Applications
  const { data: applications, error: applicationsError } = await supabase
    .from('applications')
    .select('id, status, applied_at, gig_id')
    .eq('musician_id', userId);

  if (applicationsError) throw applicationsError;

  const totalApplications = applications?.length || 0;
  const acceptedStatuses = ['accepted', 'confirmed', 'offered', 'booked'];
  const acceptedCount = (applications || []).filter(a =>
    a.status && acceptedStatuses.includes(String(a.status).toLowerCase())
  ).length;
  const acceptanceRate = totalApplications > 0 ? (acceptedCount / totalApplications) * 100 : 0;

  // Payments where musician is payee
  const { data: payments, error: paymentsError } = await supabase
    .from('payments')
    .select('amount, status, created_at, payee_id, currency')
    .eq('payee_id', userId);

  if (paymentsError) throw paymentsError;

  const successfulPayments = (payments || []).filter(p => {
    if (!p.status) return true;
    const s = String(p.status).toLowerCase();
    return ['succeeded', 'paid', 'completed'].includes(s);
  });

  const revenueByMonthMap = new Map();
  for (const p of successfulPayments) {
    const mk = monthKey(p.created_at);
    if (!mk) continue;
    const prev = revenueByMonthMap.get(mk) || 0;
    revenueByMonthMap.set(mk, prev + (p.amount || 0));
  }

  const revenueByMonth = Array.from(revenueByMonthMap.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, amount]) => ({ month, amount }));

  const totalRevenue = revenueByMonth.reduce((sum, r) => sum + r.amount, 0);
  const averageMonthlyRevenue =
    revenueByMonth.length > 0 ? totalRevenue / revenueByMonth.length : 0;

  // Followers - use actual follows table
  const { data: followers, error: followersError } = await supabase
    .from('follows')
    .select('follower_id, following_id')
    .eq('following_id', userId);

  if (followersError) throw followersError;

  const totalFollowers = followers?.length || 0;

  // Track followers by month using analytics_events for follow events
  const { data: followEvents, error: followEventsError } = await supabase
    .from('analytics_events')
    .select('created_at')
    .eq('user_id', userId)
    .eq('event_type', 'follow');

  const followersByMonthMap = new Map();
  if (followEvents && !followEventsError) {
    for (const event of followEvents) {
      const mk = monthKey(event.created_at);
      if (!mk) continue;
      const prev = followersByMonthMap.get(mk) || 0;
      followersByMonthMap.set(mk, prev + 1);
    }
  }
  const followersByMonth = Array.from(followersByMonthMap.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, count]) => ({ month, count }));

  // Profile views from profiles table
  const { data: profile } = await supabase
    .from('profiles')
    .select('profile_views')
    .eq('id', userId)
    .single();

  const profileViews = profile?.profile_views || 0;

  // Reviews received
  const { data: reviews } = await supabase
    .from('fan_reviews')
    .select('rating, created_at')
    .eq('reviewee_id', userId)
    .eq('reviewee_role', 'musician');

  const totalReviews = reviews?.length || 0;
  const averageRating = totalReviews > 0
    ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / totalReviews
    : 0;

  // Videos uploaded and total views
  const { data: videos } = await supabase
    .from('videos')
    .select('id, view_count, like_count, comment_count')
    .eq('musician_id', userId)
    .eq('is_deleted', false);

  const totalVideos = videos?.length || 0;
  const totalVideoViews = videos?.reduce((sum, v) => sum + (v.view_count || 0), 0) || 0;
  const totalVideoLikes = videos?.reduce((sum, v) => sum + (v.like_count || 0), 0) || 0;

  // Bookings
  const { data: bookings } = await supabase
    .from('bookings')
    .select('id, status, confirmed_at')
    .eq('musician_id', userId);

  const totalBookings = bookings?.length || 0;
  const confirmedBookings = (bookings || []).filter(b => 
    b.status && ['confirmed', 'completed'].includes(String(b.status).toLowerCase())
  ).length;

  // Analytics events - get event counts by type
  const { data: analyticsEvents } = await supabase
    .from('analytics_events')
    .select('event_type, created_at')
    .eq('user_id', userId);

  // Get event type counts
  const eventTypeCounts = new Map();
  if (analyticsEvents) {
    analyticsEvents.forEach(event => {
      const type = event.event_type || 'unknown';
      eventTypeCounts.set(type, (eventTypeCounts.get(type) || 0) + 1);
    });
  }

  setStats({
    profileViews,
    totalApplications,
    acceptedApplications: acceptedCount,
    acceptanceRate,
    revenueByMonth,
    averageMonthlyRevenue,
    totalRevenue,
    totalFollowers,
    followersByMonth,
    totalEvents: analyticsEvents?.length || 0,
    eventTypeCounts: Object.fromEntries(eventTypeCounts),
    totalReviews,
    averageRating,
    totalVideos,
    totalVideoViews,
    totalVideoLikes,
    totalBookings,
    confirmedBookings,
  });
}

async function loadVenueAnalytics(userId, setStats) {
  // Find venue for this owner
  const { data: venue, error: venueError } = await supabase
    .from('venues')
    .select('id')
    .eq('owner_id', userId)
    .maybeSingle();

  if (venueError) throw venueError;
  if (!venue) {
    setStats(null);
    return;
  }

  const venueId = venue.id;

  // Gigs hosted by this venue
  const { data: gigs, error: gigsError } = await supabase
    .from('gigs')
    .select('id, title, datetime, status, created_at')
    .eq('venue_id', venueId);

  if (gigsError) throw gigsError;

  // Get profile views for venue owner
  const { data: profile } = await supabase
    .from('profiles')
    .select('profile_views')
    .eq('id', userId)
    .single();

  const profileViews = profile?.profile_views || 0;

  const gigIds = (gigs || []).map(g => g.id);
  const totalGigs = gigIds.length;
  const activeGigs = (gigs || []).filter(g => 
    g.status && ['open', 'active'].includes(String(g.status).toLowerCase())
  ).length;

  if (gigIds.length === 0) {
    // Get analytics events even if no gigs
    const { data: analyticsEvents } = await supabase
      .from('analytics_events')
      .select('event_type, created_at')
      .eq('user_id', userId);

    // Get reviews even if no gigs
    const { data: reviews } = await supabase
      .from('fan_reviews')
      .select('rating')
      .eq('reviewee_id', userId)
      .eq('reviewee_role', 'venue');

    const totalReviews = reviews?.length || 0;
    const averageRating = totalReviews > 0
      ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / totalReviews
      : 0;

    setStats({
      applicationsPerGig: 0,
      conversionRate: 0,
      averagePay: 0,
      repeatArtists: 0,
      profileViews,
      totalEvents: analyticsEvents?.length || 0,
      totalGigs: 0,
      activeGigs: 0,
      totalApplications: 0,
      totalBookings: 0,
      totalRevenuePaid: 0,
      totalReviews,
      averageRating,
    });
    return;
  }

  // Applications to those gigs
  const { data: applications, error: applicationsError } = await supabase
    .from('applications')
    .select('id, status, gig_id, musician_id, applied_at')
    .in('gig_id', gigIds);

  if (applicationsError) throw applicationsError;

  const totalApplications = applications?.length || 0;

  // Bookings for those gigs
  const { data: bookings } = await supabase
    .from('bookings')
    .select('id, status, gig_id, musician_id, confirmed_at')
    .in('gig_id', gigIds);


  const totalBookings = bookings?.length || 0;

  // Conversion = bookings / applications
  const conversionRate =
    totalApplications > 0 ? (totalBookings / totalApplications) * 100 : 0;

  const applicationsPerGig =
    gigIds.length > 0 ? totalApplications / gigIds.length : 0;

  // Payments for those gigs (venue is payer)
  const { data: payments, error: paymentsError } = await supabase
    .from('payments')
    .select('id, amount, status, gig_id, payer_id')
    .in('gig_id', gigIds)
    .eq('payer_id', userId);

  if (paymentsError) throw paymentsError;

  const successfulPayments = (payments || []).filter(p => {
    if (!p.status) return true;
    const s = String(p.status).toLowerCase();
    return ['succeeded', 'paid', 'completed'].includes(s);
  });

  const totalRevenuePaid = successfulPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const averagePay =
    successfulPayments.length > 0 ? totalRevenuePaid / successfulPayments.length : 0;

  // Repeat artists – musicians with bookings > 1
  const countsByMusician = new Map();
  for (const b of bookings || []) {
    if (!b.musician_id) continue;
    countsByMusician.set(
      b.musician_id,
      (countsByMusician.get(b.musician_id) || 0) + 1
    );
  }
  const repeatArtists = Array.from(countsByMusician.values()).filter(c => c > 1)
    .length;

  // Reviews received
  const { data: reviews } = await supabase
    .from('fan_reviews')
    .select('rating, created_at')
    .eq('reviewee_id', userId)
    .eq('reviewee_role', 'venue');

  const totalReviews = reviews?.length || 0;
  const averageRating = totalReviews > 0
    ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / totalReviews
    : 0;

  // Get analytics events for venue
  const { data: analyticsEvents } = await supabase
    .from('analytics_events')
    .select('event_type, created_at')
    .eq('user_id', userId);

  const totalEvents = analyticsEvents?.length || 0;

  setStats({
    applicationsPerGig,
    conversionRate,
    averagePay,
    repeatArtists,
    profileViews,
    totalEvents,
    totalGigs,
    activeGigs,
    totalApplications,
    totalBookings,
    totalRevenuePaid,
    totalReviews,
    averageRating,
  });
}

async function loadFanAnalytics(userId, setStats) {
  // Get profile views
  const { data: profile } = await supabase
    .from('profiles')
    .select('profile_views, saved_gigs')
    .eq('id', userId)
    .single();

  const profileViews = profile?.profile_views || 0;
  const savedGigsCount = (profile?.saved_gigs || []).length;

  // Attendance records for this fan
  const { data: attendances, error: attendancesError } = await supabase
    .from('attendances')
    .select('id, created_at, gig_id')
    .eq('fan_id', userId);

  if (attendancesError) throw attendancesError;

  const totalAttendances = attendances?.length || 0;

  // Get gig details for attended gigs
  const gigIds = (attendances || []).map(a => a.gig_id).filter(Boolean);
  let gigs = [];
  if (gigIds.length > 0) {
    const { data: gigsData, error: gigsError } = await supabase
      .from('gigs')
      .select('id, duration, genre, venue_id, datetime')
      .in('id', gigIds);

    if (!gigsError && gigsData) {
      gigs = gigsData;
    }
  }

  // Get venue details for genre/city info
  const venueIds = Array.from(new Set(gigs.map(g => g.venue_id).filter(Boolean)));
  let venues = [];
  if (venueIds.length > 0) {
    const { data: venuesData, error: venuesError } = await supabase
      .from('venues')
      .select('id, owner_id')
      .in('id', venueIds);

    if (!venuesError && venuesData) {
      venues = venuesData;
    }
  }

  const ownerIds = Array.from(new Set(venues.map(v => v.owner_id).filter(Boolean)));

  // Hours of music from gig durations
  let totalMinutes = 0;
  const hoursByMonthMap = new Map();

  for (const attendance of attendances || []) {
    const gig = gigs.find(g => g.id === attendance.gig_id);
    if (!gig || !gig.duration) continue;
    
    // Duration is stored as interval, need to parse it
    // For now, assume it's stored as minutes or parse interval
    let minutes = 0;
    if (typeof gig.duration === 'number') {
      minutes = gig.duration;
    } else if (typeof gig.duration === 'string') {
      // Try to parse interval format (e.g., "2 hours" or "120 minutes")
      const match = gig.duration.match(/(\d+)/);
      if (match) {
        // Assume it's in minutes if it's a reasonable number, otherwise hours
        const num = parseInt(match[1]);
        minutes = num < 24 ? num * 60 : num; // If < 24, assume hours
      }
    }

    if (!minutes) continue;
    totalMinutes += minutes;

    const mk = monthKey(attendance.created_at || gig.datetime);
    if (!mk) continue;
    const prev = hoursByMonthMap.get(mk) || 0;
    hoursByMonthMap.set(mk, prev + minutes / 60);
  }

  const totalHours = totalMinutes / 60;
  const hoursByMonth = Array.from(hoursByMonthMap.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, hours]) => ({ month, hours }));

  // Get cities and genres from venue owner profiles
  let cities = [];
  let genres = [];

  if (ownerIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, city, state, country, genres')
      .in('id', ownerIds);

    if (!profilesError && profiles) {
      cities = profiles
        .map(p => {
          const parts = [p.city, p.state, p.country].filter(Boolean);
          return parts.join(', ');
        })
        .filter(Boolean);

      const genreCounts = new Map();
      profiles.forEach(p => {
        (p.genres || []).forEach(g => {
          const key = String(g);
          genreCounts.set(key, (genreCounts.get(key) || 0) + 1);
        });
      });

      // Also count genres from gigs
      gigs.forEach(g => {
        if (g.genre) {
          const key = String(g.genre);
          genreCounts.set(key, (genreCounts.get(key) || 0) + 1);
        }
      });

      genres = Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1]);
    }
  }

  const uniqueCities = Array.from(new Set(cities));

  // Reviews given by this fan
  const { data: reviews } = await supabase
    .from('fan_reviews')
    .select('id, rating, created_at')
    .eq('reviewer_id', userId);

  const totalReviews = reviews?.length || 0;

  // Following count
  const { data: following } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', userId);

  const totalFollowing = following?.length || 0;

  // Get analytics events
  const { data: analyticsEvents } = await supabase
    .from('analytics_events')
    .select('event_type, created_at')
    .eq('user_id', userId);

  const totalEvents = analyticsEvents?.length || 0;

  setStats({
    totalHours,
    hoursByMonth,
    topGenres: genres,
    citiesCount: uniqueCities.length,
    citiesPreview: uniqueCities.slice(0, 3),
    profileViews,
    totalEvents,
    totalAttendances,
    savedGigsCount,
    totalReviews,
    totalFollowing,
  });
}



