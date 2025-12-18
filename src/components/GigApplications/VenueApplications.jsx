import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import supabase from '../../supabase';
import { createNotification } from '../../utils/notifications';
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';
import './VenueApplications.css';

export default function VenueApplications() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [gigs, setGigs] = useState([]);
  const [gigTitle, setGigTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [duration, setDuration] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [venueId, setVenueId] = useState(null);

  const fetchGigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const user = session?.user;
      if (!user) throw new Error('Not logged in');

      const { data: venueData, error: venueError } = await supabase
        .from('venues')
        .select('id')
        .eq('owner_id', user.id)
        .maybeSingle();

      if (venueError) throw venueError;
      if (!venueData) {
        throw new Error(t(language, 'applications.noVenueFound'));
      }

      setVenueId(venueData.id);

      // Check if venue has location coordinates set
      const { data: venueProfile, error: profileCheckError } = await supabase
        .from('profiles')
        .select('latitude, longitude, venue_name, street_address, city, state, zip_code, country')
        .eq('id', user.id)
        .single();

      if (profileCheckError) {
        console.warn('Could not check venue profile:', profileCheckError);
      } else {
        if (!venueProfile?.latitude || !venueProfile?.longitude) {
          const addressParts = [
            venueProfile?.street_address,
            venueProfile?.city,
            venueProfile?.state,
            venueProfile?.zip_code,
            venueProfile?.country
          ].filter(Boolean);
          
          if (addressParts.length > 0) {
            console.warn('⚠️ Venue location not geocoded. Please save your venue profile again to update location.');
            setError(t(language, 'applications.venueLocationNotSet'));
          } else {
            console.warn('⚠️ Venue address not complete. Please add your address in your Venue Profile.');
            setError(t(language, 'applications.venueAddressNotComplete'));
          }
        } else {
          console.log('✅ Venue location is set:', {
            latitude: venueProfile.latitude,
            longitude: venueProfile.longitude
          });
        }
      }

      const { data: gigsData, error: gigsError } = await supabase
        .from('gigs')
        .select(`
          id,
          title,
          description,
          datetime,
          min_price,
          max_price,
          duration,
            applications (
              id,
              proposed_price,
              musician_id,
              profiles!applications_musician_id_fkey (
                name,
                profile_picture_url
              )
            )
        `)
        .eq('venue_id', venueData.id)
        .order('datetime', { ascending: true });

      if (gigsError) throw gigsError;
      setGigs(gigsData || []);
    } catch (err) {
      setError(err.message);
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    fetchGigs();
  }, [fetchGigs]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!gigTitle || !description || !dateTime || !minPrice || !maxPrice || !duration) {
      setError(t(language, 'applications.fillAllFields'));
      return;
    }
    if (Number(minPrice) > Number(maxPrice)) {
      setError(t(language, 'gigs.minPriceGreaterThanMax'));
      return;
    }
    if (Number(duration) <= 0) {
      setError(t(language, 'applications.durationMustBePositive'));
      return;
    }
    if (!venueId) {
      setError(t(language, 'applications.venueIdNotFound'));
      return;
    }

    setLoading(true);
    try {
      const { data: newGig, error: insertError } = await supabase
        .from('gigs')
        .insert([
          {
            venue_id: venueId,
            title: gigTitle.trim(),
            description: description.trim(),
            datetime: dateTime,
            min_price: Number(minPrice),
            max_price: Number(maxPrice),
            duration: `${duration} minutes`,
          },
        ])
        .select()
        .single();

      if (insertError) throw insertError;

      // Get venue owner to create notification for them
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await createNotification({
          userId: user.id,
          type: 'gig_created',
          content: `You published a new gig: "${gigTitle.trim()}"`,
          relatedId: newGig.id,
          actionUrl: `/gigs/${newGig.id}`,
          priority: 'normal'
        });
      }

      // Clear form
      setGigTitle('');
      setDescription('');
      setDateTime('');
      setMinPrice('');
      setMaxPrice('');
      setDuration('');

      // Refresh gigs list
      fetchGigs();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="venue-app-container">
      <h2>{t(language, 'gigs.publishNewGig')}</h2>

      {error && <p className="venue-error">{error}</p>}

      <form onSubmit={handleSubmit} className="venue-form">
        <div className="venue-field">
          <label>{t(language, 'gigs.titleLabel')}:</label>
          <input
            className="venue-input"
            type="text"
            value={gigTitle}
            onChange={(e) => setGigTitle(e.target.value)}
            placeholder={t(language, 'gigs.titleLabel')}
            required
          />
        </div>

        <div className="venue-field">
          <label>{t(language, 'common.description')}:</label>
          <textarea
            className="venue-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(language, 'gigs.gigDetailsPlaceholder')}
            required
          />
        </div>

        <div className="venue-field">
          <label>{t(language, 'gigs.dateTime')}:</label>
          <input
            className="venue-input"
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            required
          />
        </div>

        <div className="venue-inline-fields">
          <div className="venue-field">
            <label>{t(language, 'gigs.minPrice')} ($):</label>
            <input
              className="venue-input"
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              required
              min="0"
            />
          </div>

          <div className="venue-field">
            <label>{t(language, 'gigs.maxPrice')} ($):</label>
            <input
              className="venue-input"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              required
              min="0"
            />
          </div>

          <div className="venue-field">
            <label>{t(language, 'gigs.durationMinutes')}:</label>
            <input
              className="venue-input"
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              required
              min="1"
            />
          </div>
        </div>

        <button type="submit" className="venue-submit-btn" disabled={loading}>
          {loading ? t(language, 'gigs.publishing') : t(language, 'gigs.publishGig')}
        </button>
      </form>

      <h2>{t(language, 'applications.yourPublishedGigs')}</h2>

      {loading && <p className="loading">{t(language, 'gigs.loadingGig')}</p>}
      {!loading && gigs.length === 0 && <p className="no-gigs">{t(language, 'applications.noGigsPublished')}</p>}

      <div className="gig-list">
        {gigs.map((gig) => {
          // Safely handle applications array
          const applications = Array.isArray(gig.applications) ? gig.applications : [];
          const prices = applications
            .map((a) => {
              // Handle both object and direct property access
              if (typeof a === 'object' && a !== null) {
                return a.proposed_price;
              }
              return null;
            })
            .filter((p) => p != null && typeof p === 'number');

          const minApp = prices.length ? Math.min(...prices) : 'N/A';
          const maxApp = prices.length ? Math.max(...prices) : 'N/A';
          const durText =
            typeof gig.duration === 'string'
              ? gig.duration
              : gig.duration
              ? `${gig.duration} ${t(language, 'search.minutes')}`
              : t(language, 'gigs.durationUnknown');

          return (
            <Link to={`/gigs/${gig.id}`} key={gig.id} className="gig-card-link">
              <div className="gig-card">
                <p className="gig-title"><strong>{t(language, 'common.title')}:</strong> {gig.title || t(language, 'gigs.untitledGig')}</p>
                <p className="gig-description"><strong>{t(language, 'common.description')}:</strong> {gig.description || t(language, 'common.noDescription')}</p>
                <p className="gig-date"><strong>{t(language, 'common.date')}:</strong> {gig.datetime ? formatDateTime(gig.datetime) : t(language, 'search.dateTBD')}</p>
                <p className="gig-pay"><strong>{t(language, 'common.price')}:</strong> ${gig.min_price || 0} – ${gig.max_price || 0}</p>
                <p className="gig-duration"><strong>{t(language, 'gigs.duration')}:</strong> {durText}</p>
                <p className="gig-applicants"><strong>{t(language, 'gigs.applicants')}:</strong> {applications.length}</p>
                <p className="gig-app-price-range"><strong>{t(language, 'applications.appPriceRange')}:</strong> {minApp === 'N/A' ? 'N/A' : `$${minApp} – $${maxApp}`}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
