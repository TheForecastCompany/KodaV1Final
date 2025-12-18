import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useDateTimeFormat } from '../utils/dateTimeFormat';
import { t } from '../utils/translations';
import NextBestActionPanel from './onboarding/NextBestActionPanel';
import './GigList.css';

export default function GigList() {
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { formatDate, formatTime } = useDateTimeFormat();

  useEffect(() => {
    async function fetchAttendingGigs() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          setLoading(false);
          return;
        }


        const { data, error } = await supabase
          .from('attendances')
          .select(`
            id,
            gig_id,
            gig: gigs ( 
              id, 
              title, 
              description,
              datetime, 
              min_price,
              max_price,
              duration,
              created_at,
              venue_id,
              applications!applications_gig_id_fkey (
                id,
                status,
                profiles!applications_musician_id_fkey (
                  name,
                  profile_picture_url
                )
              ),
              venues ( 
                name,
                owner_id
              )
            )
          `)
          .eq('fan_id', user.id);

        if (error) {
          console.error('Error fetching attending gigs:', error.message);
          setLoading(false);
          return;
        }

        const attendingGigs = data
          .map((entry) => entry.gig)
          .filter((gig) => gig !== null);

        // Fetch venue profile pictures separately
        const ownerIds = [...new Set(attendingGigs.map(gig => gig.venues?.owner_id).filter(Boolean))];
        const venueProfileMap = {};
        
        if (ownerIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, profile_picture_url')
            .in('id', ownerIds);
          
          if (profiles) {
            profiles.forEach(profile => {
              venueProfileMap[profile.id] = profile.profile_picture_url;
            });
          }
        }

        // Attach profile pictures to gigs
        const gigsWithVenuePics = attendingGigs.map(gig => ({
          ...gig,
          venue_profile_pic: gig.venues?.owner_id ? venueProfileMap[gig.venues.owner_id] : null
        }));

        setGigs(gigsWithVenuePics);
      } catch (err) {
        console.error('Unexpected error:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchAttendingGigs();
  }, []);

  const handleKeyPress = (e, gigId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigate(`/gigs/${gigId}`);
    }
  };

  // Use the date/time formatting hook with relative date support
  const formatDateWithRelative = (dateString) => {
    return formatDate(dateString, { relative: true, t, language });
  };

  const formatPrice = (minPrice, maxPrice) => {
    if (!minPrice && !maxPrice) return 'Free';
    if (minPrice === maxPrice) return `$${minPrice}`;
    return `$${minPrice || 0} - $${maxPrice || 0}`;
  };

  if (loading) {
    return (
      <div className="gig-list-container">
        <h2>{t(language, 'gigs.gigsYoureAttending')}</h2>
        <p className="loading-text">{t(language, 'gigs.loadingGigs')}</p>
      </div>
    );
  }

  return (
    <div className="gig-list-container">
      <h2>{t(language, 'gigs.gigsYoureAttending')}</h2>
      {gigs.length === 0 ? (
        <>
          <div className="empty-state">
            <p>{t(language, 'gigs.noGigsAttending')}</p>
          </div>
          <NextBestActionPanel locationKey="gigList" />
        </>
      ) : (
        <div className="gig-feed">
          {gigs.map((gig) => {
            // Safely handle venues - could be object or array
            const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
            const venueProfilePic = gig.venue_profile_pic;
            const venueName = venue?.name || t(language, 'common.unknownVenue');
            const gigTitle = gig?.title || t(language, 'gigs.untitledGig');
            const gigDescription = gig?.description || '';
            const gigDateTime = gig?.datetime || '';
            
            return (
              <div
                key={gig.id}
                className="gig-post-card"
                tabIndex="0"
                onClick={() => navigate(`/gigs/${gig.id}`)}
                onKeyDown={(e) => handleKeyPress(e, gig.id)}
              >
                {/* Header with venue info */}
                <div className="gig-post-header">
                  <div className="gig-post-avatar">
                    <img
                      src={venueProfilePic || '/default-avatar.png'}
                      alt={venueName}
                    />
                  </div>
                  <div className="gig-post-header-info">
                    <div className="gig-post-venue-name">{venueName}</div>
                    <div className="gig-post-time">
                      {formatDateWithRelative(gig.datetime)} • {formatTime(gig.datetime)}
                    </div>
                  </div>
                </div>

                {/* Gig Title */}
                <div className="gig-post-title">{gigTitle}</div>

                {/* Description */}
                {gigDescription && (
                  <div className="gig-post-description">
                    {gigDescription.length > 200
                      ? `${gigDescription.substring(0, 200)}...`
                      : gigDescription}
                  </div>
                )}

                {/* Event Details Box */}
                <div className="gig-post-details">
                  {gigDateTime && (
                    <>
                      <div className="gig-detail-item">
                        <span className="gig-detail-icon">📅</span>
                        <span className="gig-detail-text">
                          {formatDate(gigDateTime)}
                        </span>
                      </div>
                      <div className="gig-detail-item">
                        <span className="gig-detail-icon">🕐</span>
                        <span className="gig-detail-text">{formatTime(gigDateTime)}</span>
                      </div>
                    </>
                  )}
                    {(() => {
                    const acceptedApplications = (gig.applications || []).filter(
                      app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
                    );
                    const musicians = acceptedApplications
                      .map(app => ({
                        name: app.profiles?.name,
                        picture: app.profiles?.profile_picture_url,
                        id: app.profiles?.id || app.musician_id
                      }))
                      .filter(m => m.name);
                    
                    if (musicians.length > 0) {
                      return (
                        <div className="gig-detail-item">
                          <span className="gig-detail-icon">🎤</span>
                          <span className="gig-detail-text">
                            <strong>{t(language, 'gigs.performing')}:</strong>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', marginTop: '6px' }}>
                              {musicians.map((musician, idx) => (
                                <div key={musician.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  {musician.picture && (
                                    <img
                                      src={musician.picture}
                                      alt={musician.name}
                                      style={{
                                        width: '24px',
                                        height: '24px',
                                        borderRadius: '50%',
                                        objectFit: 'cover',
                                        border: '1.5px solid var(--brand-orange)'
                                      }}
                                      onError={(e) => {
                                        e.target.style.display = 'none';
                                      }}
                                    />
                                  )}
                                  <span>{musician.name}</span>
                                  {idx < musicians.length - 1 && <span>,</span>}
                                </div>
                              ))}
                            </div>
                          </span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {gig.duration && (
                    <div className="gig-detail-item">
                      <span className="gig-detail-icon">⏱️</span>
                      <span className="gig-detail-text">
                        {typeof gig.duration === 'string' 
                          ? gig.duration 
                          : `${gig.duration} ${t(language, 'search.minutes')}`}
                      </span>
                    </div>
                  )}
                  <div className="gig-detail-item">
                    <span className="gig-detail-icon">💰</span>
                    <span className="gig-detail-text">{formatPrice(gig.min_price, gig.max_price)}</span>
                  </div>
                </div>

                {/* Footer */}
                <div className="gig-post-footer">
                  <span className="gig-post-attending">✓ {t(language, 'gigs.attending')}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

