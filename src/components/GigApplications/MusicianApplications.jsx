import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './MusicianApplications.css';

export default function MusicianApplications() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [venueProfiles, setVenueProfiles] = useState({});
  const [activeTab, setActiveTab] = useState('active');
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchApplications() {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error('User not authenticated');

        const { data, error } = await supabase
          .from('applications')
          .select(`
            id, proposed_price, status, gig_id, message, applied_at,
            gigs (title, datetime, venue_id, venues (name, owner_id))
          `)
          .eq('musician_id', user.id)
          .order('applied_at', { ascending: false });

        if (error) throw error;

        // Fetch venue profile pictures
        const ownerIds = [...new Set(
          data
            .map(app => {
              const venue = Array.isArray(app.gigs?.venues) ? app.gigs.venues[0] : app.gigs?.venues;
              return venue?.owner_id;
            })
            .filter(Boolean)
        )];

        const venueProfileMap = {};
        if (ownerIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, profile_picture_url, venue_name')
            .in('id', ownerIds);
          
          if (profiles) {
            profiles.forEach(profile => {
              venueProfileMap[profile.id] = profile;
            });
          }
        }

        setVenueProfiles(venueProfileMap);
        setApplications(data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchApplications();
  }, []);

  // Separate active and completed applications
  const { activeApplications, completedApplications } = useMemo(() => {
    const now = new Date();
    const active = [];
    const completed = [];

    applications
      .filter((app) => app.gigs) // Filter out applications with null/undefined gigs
      .forEach((app) => {
        const gig = app.gigs;
        const gigDate = gig?.datetime ? new Date(gig.datetime) : null;
        
        // If gig date has passed, it's completed
        if (gigDate && gigDate < now) {
          completed.push(app);
        } else {
          active.push(app);
        }
      });

    // Sort active applications: accepted at top, rejected at bottom
    active.sort((a, b) => {
      const aStatus = (a.status || '').toLowerCase();
      const bStatus = (b.status || '').toLowerCase();
      
      // Accepted/confirmed/booked statuses go to top
      const acceptedStatuses = ['accepted', 'confirmed', 'booked', 'offered'];
      const rejectedStatuses = ['rejected'];
      
      const aIsAccepted = acceptedStatuses.includes(aStatus);
      const bIsAccepted = acceptedStatuses.includes(bStatus);
      const aIsRejected = rejectedStatuses.includes(aStatus);
      const bIsRejected = rejectedStatuses.includes(bStatus);
      
      if (aIsAccepted && !bIsAccepted) return -1;
      if (!aIsAccepted && bIsAccepted) return 1;
      if (aIsRejected && !bIsRejected) return 1;
      if (!aIsRejected && bIsRejected) return -1;
      
      // For same status, maintain original order (most recent first)
      return 0;
    });

    // Sort completed by date (most recent first)
    completed.sort((a, b) => {
      const aDate = a.gigs?.datetime ? new Date(a.gigs.datetime) : new Date(0);
      const bDate = b.gigs?.datetime ? new Date(b.gigs.datetime) : new Date(0);
      return bDate - aDate;
    });

    return { activeApplications: active, completedApplications: completed };
  }, [applications]);

  function renderApplicationCard(app) {
    const gig = app.gigs;
    // Handle venues - could be object or array
    const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
    const venueName = venue?.name || t(language, 'gigs.unknownVenue');
    const gigTitle = gig?.title || t(language, 'gigs.unknownGig');
    const gigDateTime = gig?.datetime ? formatDateTime(gig.datetime) : t(language, 'gigs.dateTBD');
    
    const venueOwnerId = venue?.owner_id;
    const venueProfile = venueOwnerId ? venueProfiles[venueOwnerId] : null;

    const statusText = 
      app.status === 'accepted' ? t(language, 'gigs.statusAccepted') :
      app.status === 'pending' ? t(language, 'gigs.statusPending') :
      app.status === 'rejected' ? t(language, 'gigs.statusRejected') :
      app.status === 'confirmed' ? t(language, 'gigs.statusConfirmed') :
      app.status === 'booked' ? t(language, 'gigs.statusBooked') :
      app.status === 'offered' ? t(language, 'gigs.statusOffered') :
      app.status || t(language, 'gigs.statusPending');

    const statusClass = 
      app.status === 'accepted' || app.status === 'confirmed' || app.status === 'booked' ? 'accepted' :
      app.status === 'rejected' ? 'rejected' :
      'pending';

    return (
      <li key={app.id} className={`musician-application-card ${statusClass}`}>
        {venueProfile?.profile_picture_url && (
          <div className="musician-application-venue-picture">
            <img
              src={venueProfile.profile_picture_url}
              alt={venueName}
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
        )}
        <h3>{gigTitle}</h3>
        <p><strong>{t(language, 'gigs.venue')}:</strong> {venueName}</p>
        <p><strong>{t(language, 'gigs.dateTime')}:</strong> {gigDateTime}</p>
        <p><strong>{t(language, 'gigs.proposedPrice')}:</strong> ${app.proposed_price || 0}</p>
        <p className={`application-status status-${statusClass}`}>
          <strong>{t(language, 'common.status')}:</strong> {statusText}
        </p>
        {app.message && (
          <div className="musician-application-message">
            <div className="application-message-header">
              <span className="message-icon">💬</span>
              <strong>{t(language, 'gigs.applicationMessage')}:</strong>
            </div>
            <p className="application-message-text">{app.message}</p>
          </div>
        )}
        <button
          className="musician-application-details-button"
          onClick={() => navigate(`/gigs/${app.gig_id}`)}
        >
          {t(language, 'applications.viewGigDetails')}
        </button>
      </li>
    );
  }

  if (loading) return <p>{t(language, 'applications.loading')}</p>;
  if (error) return <p>{t(language, 'common.error', { error })}</p>;

  return (
    <div className="musician-applications-container">
      <h2>{t(language, 'applications.yourApplications')}</h2>
      
      {/* Tabs */}
      <div className="applications-tabs">
        <button
          className={`applications-tab ${activeTab === 'active' ? 'active' : ''}`}
          onClick={() => setActiveTab('active')}
        >
          {t(language, 'applications.activeApplications')} ({activeApplications.length})
        </button>
        <button
          className={`applications-tab ${activeTab === 'completed' ? 'active' : ''}`}
          onClick={() => setActiveTab('completed')}
        >
          {t(language, 'applications.completedGigs')} ({completedApplications.length})
        </button>
      </div>

      {/* Active Applications Tab */}
      {activeTab === 'active' && (
        <div className="applications-tab-content">
          {activeApplications.length === 0 ? (
            <p className="no-applications-message">{t(language, 'applications.noApplications')}</p>
          ) : (
            <ul className="musician-applications-list">
              {activeApplications.map(renderApplicationCard)}
            </ul>
          )}
        </div>
      )}

      {/* Completed Gigs Tab */}
      {activeTab === 'completed' && (
        <div className="applications-tab-content">
          {completedApplications.length === 0 ? (
            <p className="no-applications-message">{t(language, 'applications.noCompletedGigs')}</p>
          ) : (
            <ul className="musician-applications-list">
              {completedApplications.map(renderApplicationCard)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}


