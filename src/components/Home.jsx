import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useDateTimeFormat } from '../utils/dateTimeFormat';
import { t } from '../utils/translations';
import { useOnboarding } from '../contexts/OnboardingContext';
import GuidedTour from './onboarding/GuidedTour';
import RoleChecklist from './onboarding/RoleChecklist';
import NextBestActionPanel from './onboarding/NextBestActionPanel';
import './Home.css';

const RADIUS_KM = 50; // Search radius

export default function Home() {
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [nextGig, setNextGig] = useState(null);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [gearListings, setGearListings] = useState([]);
  const [gearLoading, setGearLoading] = useState(false);
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { formatDate, formatTime, formatDateTime } = useDateTimeFormat();
  const { userRole, isChecklistDismissed } = useOnboarding();
  const checklistDismissed = userRole ? isChecklistDismissed(userRole) : false;

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMessage('');

      // 1. Get logged-in user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        console.error('User not authenticated:', userError);
        setErrorMessage('You must be logged in to view gigs.');
        setLoading(false);
        return;
      }

      // 1.5. Get user profile with role and location
      const { data: userProfile, error: profileError } = await supabase
        .from('profiles')
        .select('latitude, longitude, street_address, city, state, zip_code, country, role')
        .eq('id', user.id)
        .single();

      if (profileError) {
        console.error('Error fetching user profile:', profileError);
        setErrorMessage('Failed to load your profile.');
        setLoading(false);
        return;
      }


      // Fetch next gig based on user role
      await fetchNextGig(user.id, userProfile?.role?.toLowerCase());

      // Fetch recent notifications
      await fetchRecentNotifications(user.id);

      // Gear near the user (simple location match on seller profile)
      await fetchGearListings(userProfile);

      if (profileError) {
        console.error('Error fetching user profile:', profileError);
        setErrorMessage('Failed to load your profile location.');
        setLoading(false);
        return;
      }

      // Format user address for logging
      const userAddress = [
        userProfile?.street_address,
        userProfile?.city,
        userProfile?.state,
        userProfile?.zip_code,
        userProfile?.country
      ].filter(Boolean).join(', ');

      console.log('📍 User Profile:', {
        address: userAddress || t(language, 'common.noAddressSet'),
        latitude: userProfile?.latitude,
        longitude: userProfile?.longitude,
        hasLocation: !!(userProfile?.latitude && userProfile?.longitude)
      });

      if (!userProfile?.latitude || !userProfile?.longitude) {
        console.warn('⚠️ User location not set. Please update your profile with your address.');
        setErrorMessage('Please set your location in your profile to see nearby gigs.');
        setLoading(false);
        return;
      }

      // 2. Call the Postgres function, with fallback to manual query
      let gigsData = [];

      try {
        // Try RPC function with explicit user coordinates
        const { data: rpcData, error: rpcError } = await supabase.rpc('get_gigs_near_user', {
          user_id: user.id,
          user_latitude: userProfile.latitude,
          user_longitude: userProfile.longitude,
          radius_meters: RADIUS_KM * 1000,
        });

        if (rpcError) {
          console.warn('Postgres function failed, using fallback query:', rpcError);
          throw rpcError; // Fall through to fallback
        }

        gigsData = rpcData || [];
        console.log('✅ Gigs from Postgres function:', gigsData.length);
      } catch (rpcErr) {
        // Fallback: Manual query with distance calculation
        console.log('Using fallback query to get gigs near user...');
        
        if (!userProfile?.latitude || !userProfile?.longitude) {
          setErrorMessage('Please set your location in your profile to see nearby gigs.');
          setLoading(false);
          return;
        }

        // Get all gigs with their venue locations from venue owner's profile
        const { data: allGigs, error: gigsError } = await supabase
          .from('gigs')
          .select(`
            id,
            title,
            description,
            datetime,
            min_price,
            max_price,
            duration,
            venue_id,
            applications!applications_gig_id_fkey (
              id,
              status,
              musician_id,
              profiles!applications_musician_id_fkey (
                id,
                name,
                profile_picture_url
              )
            ),
            venues!gigs_venue_id_fkey (
              owner_id,
              name,
              profiles!venues_owner_id_fkey (
                latitude,
                longitude,
                is_sponsored,
                street_address,
                city,
                state,
                profile_picture_url,
                zip_code,
                country
              )
            )
          `)
          .order('datetime', { ascending: true });

        if (gigsError) {
          console.error('Error fetching gigs:', gigsError);
          setErrorMessage(`Unable to fetch gigs: ${gigsError.message}`);
          setLoading(false);
          return;
        }

        // Calculate distance for each gig
        const userLat = userProfile.latitude;
        const userLon = userProfile.longitude;
        const radiusMeters = RADIUS_KM * 1000;

        gigsData = (allGigs || [])
          .filter(gig => {
            const venueProfile = gig.venues?.profiles;
            if (!venueProfile?.latitude || !venueProfile?.longitude) {
              // Format venue address for logging
              const venueAddress = [
                venueProfile?.street_address,
                venueProfile?.city,
                venueProfile?.state,
                venueProfile?.zip_code,
                venueProfile?.country
              ].filter(Boolean).join(', ');
              
              console.warn(`⚠️ Gig "${gig.title}" (${gig.id}) has no venue location.`, {
                venue: gig.venues?.name,
                venueAddress: venueAddress || t(language, 'common.noAddressSet'),
                venueOwnerId: gig.venues?.owner_id
              });
              return false;
            }

            // Haversine formula to calculate distance
            const R = 6371000; // Earth radius in meters
            const dLat = (venueProfile.latitude - userLat) * Math.PI / 180;
            const dLon = (venueProfile.longitude - userLon) * Math.PI / 180;
            const a = 
              Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(userLat * Math.PI / 180) * Math.cos(venueProfile.latitude * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            const distanceMeters = R * c;

            return distanceMeters <= radiusMeters;
          })
          .map(gig => {
            const venueProfile = gig.venues?.profiles;
            const userLat = userProfile.latitude;
            const userLon = userProfile.longitude;
            
            // Calculate distance
            const R = 6371000;
            const dLat = (venueProfile.latitude - userLat) * Math.PI / 180;
            const dLon = (venueProfile.longitude - userLon) * Math.PI / 180;
            const a = 
              Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(userLat * Math.PI / 180) * Math.cos(venueProfile.latitude * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            const distanceMeters = R * c;

            // Format venue address for logging
            const venueAddress = [
              venueProfile?.street_address,
              venueProfile?.city,
              venueProfile?.state,
              venueProfile?.zip_code,
              venueProfile?.country
            ].filter(Boolean).join(', ');

            // Safely handle venues - could be object or array
            const venue = Array.isArray(gig.venues) ? gig.venues[0] : gig.venues;
            const venueName = venue?.name || t(language, 'common.unknownVenue');
            
            console.log(`✅ Gig "${gig.title}":`, {
              venue: venueName,
              venueAddress: venueAddress || t(language, 'common.noAddress'),
              venueLocation: `(${venueProfile.latitude}, ${venueProfile.longitude})`,
              userLocation: `(${userLat}, ${userLon})`,
              distanceKm: (distanceMeters / 1000).toFixed(1)
            });

            // Get accepted musician names, IDs, and profile pictures
            const acceptedApplications = (gig.applications || []).filter(
              app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
            );
            const musicianNames = acceptedApplications
              .map(app => app.profiles?.name)
              .filter(Boolean);
            const musicianIds = acceptedApplications
              .map(app => app.profiles?.id || app.musician_id)
              .filter(Boolean);
            const musicianProfiles = acceptedApplications
              .map(app => ({
                name: app.profiles?.name,
                picture: app.profiles?.profile_picture_url,
                id: app.profiles?.id || app.musician_id
              }))
              .filter(m => m.name);

            return {
              gig_id: gig.id,
              title: gig.title,
              description: gig.description,
              datetime: gig.datetime,
              min_price: gig.min_price,
              max_price: gig.max_price,
              duration: gig.duration,
              venue_name: venueName,
              venue_profile_picture_url: venueProfile?.profile_picture_url || null,
              distance_meters: distanceMeters,
              is_sponsored: venueProfile?.is_sponsored || false,
              accepted_musicians: musicianNames,
              accepted_musician_ids: musicianIds,
              accepted_musician_profiles: musicianProfiles,
              applications: gig.applications // Keep applications for genre lookup
            };
          });

        console.log('✅ Gigs from fallback query:', gigsData.length);
      }

      // Debug: Check if any venues have location data
      if (gigsData?.length === 0) {
        console.log('🔍 Debugging: No gigs found. Checking venue locations...');
        
        const { data: venueCheck } = await supabase
          .from('profiles')
          .select('id, venue_name, latitude, longitude, role, street_address, city, state, zip_code, country')
          .eq('role', 'venue')
          .limit(5);
        console.log('Sample venue profiles:', venueCheck?.map(v => {
          const address = [v.street_address, v.city, v.state, v.zip_code, v.country].filter(Boolean).join(', ');
          return {
            name: v.venue_name,
            address: address || t(language, 'common.noAddress'),
            hasLocation: !!(v.latitude && v.longitude),
            lat: v.latitude,
            lon: v.longitude
          };
        }));
        
        // Also check if there are any gigs at all
        const { data: allGigsCheck } = await supabase
          .from('gigs')
          .select('id, title, venue_id, venues!gigs_venue_id_fkey(owner_id, name)')
          .limit(5);
        console.log('Sample gigs:', allGigsCheck);
        
        if (allGigsCheck && allGigsCheck.length > 0) {
          const ownerIds = allGigsCheck.map(g => g.venues?.owner_id).filter(Boolean);
          if (ownerIds.length > 0) {
            const { data: venueOwners } = await supabase
              .from('profiles')
              .select('id, venue_name, latitude, longitude, street_address, city, state, zip_code, country')
              .in('id', ownerIds);
            console.log('Venue owners for sample gigs:', venueOwners?.map(v => {
              const address = [v.street_address, v.city, v.state, v.zip_code, v.country].filter(Boolean).join(', ');
              return {
                name: v.venue_name,
                address: address || t(language, 'common.noAddress'),
                hasLocation: !!(v.latitude && v.longitude),
                lat: v.latitude,
                lon: v.longitude
              };
            }));
          }
        }
        
        console.log('📍 User location being used:', {
          address: userAddress,
          lat: userProfile.latitude,
          lon: userProfile.longitude
        });
      }
      
      console.log('Gigs found:', gigsData?.length || 0);

      // 3. Format results with distance in km
      const gigsWithDistance = (gigsData || []).map(gig => ({
        ...gig,
        distance_km: gig.distance_meters
          ? (gig.distance_meters / 1000).toFixed(1)
          : null,
        distance_km_num: gig.distance_meters ? gig.distance_meters / 1000 : null
      }));

      // 4. Get user's favorite genres for recommendation scoring
      const userFavoriteGenres = (userProfile?.favorite_genres || []).map(g => String(g).toLowerCase());

      // 5. Get gig IDs to fetch ratings and musician genres
      const gigIds = gigsWithDistance.map(g => g.gig_id || g.id).filter(Boolean);
      
      // Fetch ratings for these gigs
      let gigRatingsMap = new Map();
      if (gigIds.length > 0) {
        const { data: reviews } = await supabase
          .from('professional_reviews')
          .select('gig_id, ratings')
          .in('gig_id', gigIds);

        if (reviews) {
          // Calculate average rating per gig
          const ratingsByGig = new Map();
          reviews.forEach(review => {
            if (!review.gig_id || !review.ratings) return;
            const overall = review.ratings?.overall || 0;
            if (!ratingsByGig.has(review.gig_id)) {
              ratingsByGig.set(review.gig_id, []);
            }
            ratingsByGig.get(review.gig_id).push(overall);
          });

          ratingsByGig.forEach((ratings, gigId) => {
            const avg = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
            gigRatingsMap.set(gigId, avg);
          });
        }
      }

      // 6. Get genres from accepted musicians for each gig
      const gigGenresMap = new Map();
      // Collect all unique musician IDs first
      const allMusicianIds = new Set();
      for (const gig of gigsWithDistance) {
        const acceptedApplications = (gig.applications || []).filter(
          app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
        );
        acceptedApplications.forEach(app => {
          const musicianId = app.musician_id || app.profiles?.id;
          if (musicianId) allMusicianIds.add(musicianId);
        });
      }

      // Fetch all musician profiles at once
      let musicianGenresMap = new Map();
      if (allMusicianIds.size > 0) {
        const { data: musicianProfiles } = await supabase
          .from('profiles')
          .select('id, genres')
          .in('id', Array.from(allMusicianIds));

        if (musicianProfiles) {
          musicianProfiles.forEach(profile => {
            musicianGenresMap.set(profile.id, (profile.genres || []).map(g => String(g).toLowerCase()));
          });
        }
      }

      // Map genres to gigs
      for (const gig of gigsWithDistance) {
        const acceptedApplications = (gig.applications || []).filter(
          app => app.status === 'accepted' || app.status === 'confirmed' || app.status === 'offered'
        );
        const allGenres = new Set();
        acceptedApplications.forEach(app => {
          const musicianId = app.musician_id || app.profiles?.id;
          if (musicianId && musicianGenresMap.has(musicianId)) {
            musicianGenresMap.get(musicianId).forEach(genre => allGenres.add(genre));
          }
        });
        gigGenresMap.set(gig.gig_id || gig.id, Array.from(allGenres));
      }

      // 7. Calculate recommendation scores
      const distances = gigsWithDistance.map(g => g.distance_km_num || 0).filter(d => d > 0);
      const maxDistance = distances.length > 0 ? Math.max(...distances) : 1;
      const ratings = Array.from(gigRatingsMap.values());
      const maxRating = ratings.length > 0 ? Math.max(...ratings) : 5;

      const gigsWithScores = gigsWithDistance.map(gig => {
        const gigId = gig.gig_id || gig.id;
        const distance = gig.distance_km_num || maxDistance;
        const rating = gigRatingsMap.get(gigId) || 0;
        const genres = gigGenresMap.get(gigId) || [];

        // Calculate genre match score (0-1)
        let genreMatchScore = 0;
        if (userFavoriteGenres.length > 0 && genres.length > 0) {
          const matches = genres.filter(g => userFavoriteGenres.includes(g)).length;
          genreMatchScore = matches / Math.max(userFavoriteGenres.length, genres.length);
        } else if (genres.length === 0 && userFavoriteGenres.length === 0) {
          genreMatchScore = 0.5; // Neutral if no genre data
        }

        // Normalize scores (0-1 range)
        const distanceScore = maxDistance > 0 ? Math.max(0, 1 - (distance / maxDistance)) : 0.5; // Closer = higher score
        const ratingScore = maxRating > 0 ? (rating / maxRating) : 0; // Higher rating = higher score

        // Weighted recommendation score
        // Distance: 30%, Rating: 40%, Genre: 30%
        const recommendationScore = 
          (distanceScore * 0.3) + 
          (ratingScore * 0.4) + 
          (genreMatchScore * 0.3);

        return {
          ...gig,
          recommendationScore,
          distanceScore,
          ratingScore,
          genreMatchScore,
          rating: rating || null
        };
      });

      // 8. Sort by recommendation score (highest first), then sponsored, then date
      gigsWithScores.sort((a, b) => {
        // First by recommendation score (descending)
        if (Math.abs(b.recommendationScore - a.recommendationScore) > 0.001) {
          return b.recommendationScore - a.recommendationScore;
        }
        // Then by sponsored status
        const aSponsored = a.is_sponsored ? 1 : 0;
        const bSponsored = b.is_sponsored ? 1 : 0;
        if (bSponsored !== aSponsored) return bSponsored - aSponsored;
        // Finally by date ascending
        return new Date(a.datetime) - new Date(b.datetime);
      });

      setGigs(gigsWithScores);
      setLoading(false);
    };

    fetchData();
  }, [language]);

  // Fetch user's next gig based on their role
  const fetchNextGig = async (userId, role) => {
    try {
      let nextGigData = null;
      const now = new Date().toISOString();
      let allUpcomingGigs = [];

      if (role === 'fan') {
        // For fans: get next gig they're attending
        const { data, error } = await supabase
          .from('attendances')
          .select(`
            gig: gigs (
              id,
              title,
              description,
              datetime,
              min_price,
              max_price,
              duration,
              venues (
                name,
                owner_id
              )
            )
          `)
          .eq('fan_id', userId);

        if (!error && data) {
          allUpcomingGigs = data
            .map(a => a.gig)
            .filter(gig => gig && new Date(gig.datetime) > new Date(now))
            .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
        }
      } else if (role === 'musician' || role === 'artist') {
        // For musicians: check both bookings and accepted applications
        const gigsFromBookings = [];
        const gigsFromApplications = [];

        // 1. Check bookings (confirmed gigs)
        const { data: bookingsData, error: bookingsError } = await supabase
          .from('bookings')
          .select(`
            gig: gigs (
              id,
              title,
              description,
              datetime,
              min_price,
              max_price,
              duration,
              venues (
                name,
                owner_id
              )
            )
          `)
          .eq('musician_id', userId)
          .in('status', ['confirmed', 'active']);

        if (!bookingsError && bookingsData) {
          gigsFromBookings.push(...bookingsData.map(b => b.gig).filter(Boolean));
        }

        // 2. Check applications (accepted/confirmed applications)
        const { data: applicationsData, error: applicationsError } = await supabase
          .from('applications')
          .select(`
            gig: gigs (
              id,
              title,
              description,
              datetime,
              min_price,
              max_price,
              duration,
              venues (
                name,
                owner_id
              )
            )
          `)
          .eq('musician_id', userId)
          .in('status', ['accepted', 'confirmed', 'offered']);

        if (!applicationsError && applicationsData) {
          gigsFromApplications.push(...applicationsData.map(a => a.gig).filter(Boolean));
        }

        // Combine and deduplicate by gig id
        const allGigs = [...gigsFromBookings, ...gigsFromApplications];
        const uniqueGigs = Array.from(
          new Map(allGigs.map(gig => [gig.id, gig])).values()
        );

        allUpcomingGigs = uniqueGigs
          .filter(gig => gig && new Date(gig.datetime) > new Date(now))
          .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
      } else if (role === 'venue') {
        // For venues: get next gig they're hosting (published by them)
        const { data: venueData } = await supabase
          .from('venues')
          .select('id')
          .eq('owner_id', userId)
          .maybeSingle();

        if (venueData) {
          const { data, error } = await supabase
            .from('gigs')
            .select(`
              id,
              title,
              description,
              datetime,
              min_price,
              max_price,
              duration,
              venues (
                name,
                owner_id
              )
            `)
            .eq('venue_id', venueData.id)
            .gt('datetime', now)
            .order('datetime', { ascending: true });

          if (!error && data) {
            allUpcomingGigs = data;
          }
        }
      }

      // Get the earliest upcoming gig
      if (allUpcomingGigs.length > 0) {
        nextGigData = allUpcomingGigs[0];
      }

      setNextGig(nextGigData);
    } catch (err) {
      console.error('Error fetching next gig:', err);
    }
  };

  // Fetch recent notifications
  const fetchRecentNotifications = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && data) {
        setRecentNotifications(data);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    }
  };

  // Simple "gear near you" fetch based on seller city/country
  const fetchGearListings = async (userProfile) => {
    try {
      setGearLoading(true);

      if (!userProfile?.city || !userProfile?.country) {
        setGearListings([]);
        return;
      }

      const { data, error } = await supabase
        .from('marketplace_listings')
        .select(`
          id,
          title,
          price,
          currency,
          location,
          status,
          seller:profiles!marketplace_listings_seller_id_fkey (
            city,
            country
          )
        `)
        .eq('status', 'active')
        .limit(6);

      if (error) {
        console.error('Error fetching gear listings:', error);
        setGearListings([]);
        return;
      }

      const city = (userProfile.city || '').toLowerCase();
      const country = (userProfile.country || '').toLowerCase();

      const filtered = (data || []).filter((listing) => {
        const sellerCity = listing.seller?.city?.toLowerCase?.() || '';
        const sellerCountry = listing.seller?.country?.toLowerCase?.() || '';
        return sellerCountry === country && sellerCity === city;
      });

      setGearListings(filtered);
    } catch (err) {
      console.error('Unexpected error fetching gear listings:', err);
      setGearListings([]);
    } finally {
      setGearLoading(false);
    }
  };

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

  return (
    <div className="home-container">
      <div className="home-content">
        {/* Suggested next step stays at the very top until there is nothing left to suggest */}
        <div style={{ marginBottom: '16px' }}>
          <NextBestActionPanel locationKey="home" />
        </div>

        <div className="home-header">
          <h1 className="home-title">{t(language, 'home.title')}</h1>
          <p className="home-subtitle">{t(language, 'home.subtitle')}</p>
        </div>

        {/* Onboarding & dashboard row */}
        <div className="dashboard-boxes">
          <div className="home-left-column">
            {/* Getting started checklist above next gig, styled like other boxes */}
            {!checklistDismissed && (
              <div className="dashboard-box checklist-box">
                <RoleChecklist />
              </div>
            )}

            {/* Your Next Gig Box (made a bit more compact) */}
            <div className="dashboard-box next-gig-box">
              <h3 className="dashboard-box-title">{t(language, 'home.nextGig')}</h3>
              {nextGig ? (
                <div className="next-gig-content" onClick={() => navigate(`/gigs/${nextGig.id}`)}>
                  <h4 className="next-gig-title">{nextGig.title}</h4>
                  <div className="next-gig-details">
                    <p className="next-gig-detail">
                      <span className="next-gig-icon">📅</span>
                      {formatDateWithRelative(nextGig.datetime)} at {formatTime(nextGig.datetime)}
                    </p>
                    <p className="next-gig-detail">
                      <span className="next-gig-icon">📍</span>
                      {(() => {
                        const venue = Array.isArray(nextGig.venues) ? nextGig.venues[0] : nextGig.venues;
                        return venue?.name || t(language, 'common.unknownVenue');
                      })()}
                    </p>
                  </div>
                  <button className="view-gig-button">{t(language, 'home.viewDetails')} →</button>
                </div>
              ) : (
                <div className="next-gig-empty">
                  <p>{t(language, 'home.noUpcomingGigs')}</p>
                </div>
              )}
            </div>

          </div>

          <div className="home-right-column">
            {/* Recent Notifications Box */}
            <div className="dashboard-box notifications-box">
              <h3 className="dashboard-box-title">{t(language, 'home.recentNotifications')}</h3>
              {recentNotifications.length > 0 ? (
                <div className="notifications-list">
                  {recentNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`notification-item ${!notification.is_read ? 'unread' : ''}`}
                      onClick={() => {
                        if (notification.action_url) {
                          navigate(notification.action_url);
                        }
                      }}
                    >
                      <p className="notification-content">{notification.content}</p>
                      <span className="notification-time">
                        {formatDateTime(notification.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="notifications-empty">
                  <p>{t(language, 'home.noNotifications')}</p>
                </div>
              )}
              <button
                className="view-all-button"
                onClick={() => navigate('/notifications')}
              >
                {t(language, 'home.viewAll')} →
              </button>
            </div>

            {/* Gear for sale near you (moved under notifications) */}
            <div className="dashboard-box gear-box">
              <h3 className="dashboard-box-title">Gear for sale near you</h3>
              {gearLoading ? (
                <p className="gear-box-text">Loading nearby gear…</p>
              ) : gearListings.length > 0 ? (
                <ul className="gear-list">
                  {gearListings.map((listing) => (
                    <li
                      key={listing.id}
                      className="gear-item"
                      onClick={() => navigate(`/marketplace/${listing.id}`)}
                    >
                      <div className="gear-item-main">
                        <span className="gear-item-title">{listing.title}</span>
                        {listing.price != null && (
                          <span className="gear-item-price">
                            {new Intl.NumberFormat('en-US', {
                              style: 'currency',
                              currency: listing.currency || 'USD',
                            }).format(listing.price)}
                          </span>
                        )}
                      </div>
                      <div className="gear-item-location">
                        {listing.location || listing.seller?.city || t(language, 'marketplace.nearbySeller')}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="gear-empty">
                  <p>No nearby gear yet.</p>
                  <button
                    className="view-all-button"
                    onClick={() => navigate('/marketplace')}
                  >
                    Browse marketplace →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Gigs Recommended For You Section */}
        <div className="home-header" style={{ marginTop: '40px' }}>
          <h1 className="home-title">{t(language, 'home.gigsRecommendedForYou', { defaultValue: 'Gigs Recommended For You' })}</h1>
          <p className="home-subtitle">{t(language, 'home.discoverLiveMusic')}</p>
        </div>

        {loading && (
          <div className="home-loading">
            <p>{t(language, 'home.loadingGigs')}</p>
          </div>
        )}

        {!loading && errorMessage && (
          <div className="home-error">
            <p>{errorMessage}</p>
          </div>
        )}

        {!loading && !errorMessage && gigs.length > 0 && (
          <div className="gigs-list">
            {gigs.map((gig) => (
              <div
                key={gig.gig_id}
                className="gig-card"
                tabIndex="0"
                onClick={() => navigate(`/gigs/${gig.gig_id}`)}
                onKeyDown={(e) => handleKeyPress(e, gig.gig_id)}
                role="button"
                aria-label={`View gig: ${gig.title}`}
              >
                <div className="gig-card-content">
                  {gig.venue_profile_picture_url && (
                    <div className="gig-card-venue-picture">
                      <img
                        src={gig.venue_profile_picture_url}
                        alt={gig.venue_name || t(language, 'gigs.unknownVenue')}
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                  <div className="gig-card-header">
                    <div className="gig-card-title-section">
                      <h2 className="gig-card-title">{gig.title}</h2>
                      <div className="gig-card-badges">
                        {gig.is_sponsored && (
                          <span className="sponsored-badge" aria-label={t(language, 'home.sponsored')}>
                            {t(language, 'home.sponsored')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="gig-card-details">
                    <div className="gig-detail-row">
                      <span className="gig-detail-icon">📅</span>
                      <span className="gig-detail-text">
                        <span className="gig-detail-label">{t(language, 'home.date')}:</span>
                        {formatDateWithRelative(gig.datetime)} at {formatTime(gig.datetime)}
                      </span>
                    </div>

                    <div className="gig-detail-row">
                      <span className="gig-detail-icon">📍</span>
                      <span className="gig-detail-text">
                        <span className="gig-venue-name">{gig.venue_name || t(language, 'gigs.unknownVenue')}</span>
                        {gig.distance_km !== null && (
                          <span className="gig-distance"> • {t(language, 'home.kmAway', { distance: gig.distance_km })}</span>
                        )}
                      </span>
                    </div>

                    {gig.min_price !== null || gig.max_price !== null ? (
                      <div className="gig-detail-row">
                        <span className="gig-detail-icon">💰</span>
                        <span className="gig-detail-text">
                          <span className="gig-detail-label">{t(language, 'common.price')}:</span>
                          <span className="gig-price">{formatPrice(gig.min_price, gig.max_price)}</span>
                        </span>
                      </div>
                    ) : null}

                    {gig.duration && (
                      <div className="gig-detail-row">
                        <span className="gig-detail-icon">⏱️</span>
                        <span className="gig-detail-text">
                          <span className="gig-detail-label">{t(language, 'home.duration')}:</span>
                          {gig.duration}
                        </span>
                      </div>
                    )}

                    {gig.accepted_musician_profiles && gig.accepted_musician_profiles.length > 0 && (
                      <div className="gig-detail-row">
                        <span className="gig-detail-icon">🎤</span>
                        <span className="gig-detail-text">
                          <span className="gig-detail-label">{t(language, 'gigs.performing')}:</span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginTop: '8px' }}>
                            {gig.accepted_musician_profiles.map((musician, idx) => (
                              <div key={musician.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {musician.picture && (
                                  <img
                                    src={musician.picture}
                                    alt={musician.name}
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      borderRadius: '50%',
                                      objectFit: 'cover',
                                      border: '2px solid var(--brand-orange)'
                                    }}
                                    onError={(e) => {
                                      e.target.style.display = 'none';
                                    }}
                                  />
                                )}
                                <span className="gig-musician-names">{musician.name}</span>
                                {idx < gig.accepted_musician_profiles.length - 1 && <span style={{ color: 'var(--text-secondary)' }}>,</span>}
                              </div>
                            ))}
                          </div>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !errorMessage && gigs.length === 0 && (
          <div className="home-empty">
            <p>{t(language, 'home.noGigsFound', { radius: RADIUS_KM })}</p>
            <p style={{ marginTop: '12px', fontSize: '0.95rem', opacity: 0.8 }}>
              {t(language, 'home.updateLocation')}
            </p>
          </div>
        )}
      </div>
      {/* Lightweight guided tour overlay, first visit only */}
      <GuidedTour pageKey="home" />
    </div>
  );
}





