import React from 'react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../../utils/dateTimeFormat';
import { t } from '../../../utils/translations';
import './GigDetails.css';

export default function GigDetails({ gig }) {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const gigDate = gig.datetime ? formatDateTime(gig.datetime) : t(language, 'gigs.dateTBD');

  // Format venue address
  const formatAddress = () => {
    if (!gig.venue_address) return null;
    
    const addr = gig.venue_address;
    const parts = [];
    
    if (addr.street) parts.push(addr.street);
    if (addr.city) parts.push(addr.city);
    if (addr.state) parts.push(addr.state);
    if (addr.zip) parts.push(addr.zip);
    if (addr.country) parts.push(addr.country);
    
    if (parts.length === 0 && addr.location) {
      return addr.location;
    }
    
    return parts.length > 0 ? parts.join(', ') : null;
  };

  const address = formatAddress();

  return (
    <>
      {gig.venue_profile_picture_url && (
        <div className="gig-details-venue-picture">
          <img
            src={gig.venue_profile_picture_url}
            alt={(() => {
              const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
              return venue?.name || t(language, 'gigs.unknownVenue');
            })()}
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>
      )}
      <h2 className="gig-card-header">{gig.title}</h2>
      <p className="gig-card-info"><strong>{t(language, 'common.date')} & {t(language, 'common.time')}:</strong> {gigDate}</p>
      <p className="gig-card-info"><strong>{t(language, 'home.priceRange')}:</strong> ${gig.min_price} – ${gig.max_price}</p>
      <p className="gig-card-info"><strong>{t(language, 'home.duration')}:</strong> {gig.duration}</p>
      <p className="gig-card-description">{gig.description}</p>
      <p className="gig-card-venue">
        <strong>{t(language, 'home.venue')}:</strong> {
          (() => {
            const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
            return venue?.name || t(language, 'gigs.unknownVenue');
          })()
        }
      </p>
      {address && (
        <p className="gig-card-venue-address">
          <strong>{t(language, 'profile.address')}:</strong> {address}
        </p>
      )}
      {!address && (
        <p className="gig-card-venue-address" style={{ color: '#d9534f', fontStyle: 'italic' }}>
          ⚠️ {t(language, 'gigs.venueAddressNotAvailable')}
        </p>
      )}
      {!gig.applications_open && (
        <p className="gig-applications-closed">
          <strong>{t(language, 'gigs.applicationsClosed')}</strong>
        </p>
      )}
      {(() => {
        // Get accepted musician names and profile pictures from applications
        const acceptedApplications = (gig.applications || []).filter(
          app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
        );
        const musicians = acceptedApplications
          .map(app => ({
            name: app.profiles?.name,
            picture: app.profiles?.profile_picture_url,
            id: app.musician_id
          }))
          .filter(m => m.name);
        
        if (musicians.length > 0) {
          return (
            <div className="gig-performing-musicians">
              <p className="gig-performing-musicians-header">
                <strong>{t(language, 'gigs.performing')}:</strong>
              </p>
              <div className="gig-performing-musicians-list">
                {musicians.map((musician, idx) => (
                  <div key={musician.id || idx} className="gig-musician-item">
                    {musician.picture && (
                      <img
                        src={musician.picture}
                        alt={musician.name}
                        className="gig-musician-picture"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    )}
                    <span className="gig-musician-names">
                      {musician.name}
                    </span>
                    {idx < musicians.length - 1 && <span className="gig-musician-separator">,</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        }
        return null;
      })()}
    </>
  );
}

