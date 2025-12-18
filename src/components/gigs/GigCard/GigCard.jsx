import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import supabase from '../../../supabase';
import GigDetails from './GigDetails';
import GigActions from '../GigActions/GigActions';
import EditGigModal from './EditGigModal';
import MusicianApplyForm from '../GigActions/MusicianApplyForm';
import FanActions from '../GigActions/FanActions';  // <-- Imported FanActions
import DisclaimerModal from '../../payment/PaymentModal';  // Import DisclaimerModal
import { loadStripe } from '@stripe/stripe-js';  // Import loadStripe
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './GigCard.css';

// Initialize stripePromise with your public key
const stripePromise = loadStripe('pk_test_51S3NlcLLdu8F6YV8kZFUr34CKklRdDOdc7G4LAdcEwiMkOJlmTexSDwmVQkK6eWkE1houg56UmB7GfG0TVi13MN500qUU1sLQH');

const isValidUUID = (uuid) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuid);

export default function GigCard() {
  const { language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();

  const [gig, setGig] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // States for the disclaimer modal
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = useState(false);
  const [gigIdForPayment, setGigIdForPayment] = useState(null);

  useEffect(() => {
    if (!id || !isValidUUID(id)) {
      setError('Invalid gig ID format');
      setLoading(false);
      return;
    }

    async function fetchData() {
      try {
        setLoading(true);

        // Get logged-in user
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        setCurrentUser(user);

        // Fetch user profile role
        if (user) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single();

          if (profileError) throw profileError;
          setUserRole(profile.role.toLowerCase());
        }

        // Fetch gig details
        const { data, error: gigError } = await supabase
          .from('gigs')
          .select(`
            id, title, description, datetime, min_price, max_price, duration, venue_id, applications_open,
            applications (
              id, proposed_price, musician_id, status, message,
              profiles!applications_musician_id_fkey ( name, profile_picture_url )
            ),
            venues (name, owner_id)
          `)
          .eq('id', id)
          .maybeSingle();

        if (gigError) throw gigError;
        if (!data) {
          setError('Gig not found');
          return;
        }

        // Fetch venue owner's profile to get address and location
        if (data.venues?.owner_id) {
          const { data: venueProfile, error: venueProfileError } = await supabase
            .from('profiles')
            .select('street_address, city, state, zip_code, country, latitude, longitude, venue_location, profile_picture_url')
            .eq('id', data.venues.owner_id)
            .single();

          if (!venueProfileError && venueProfile) {
            // Add venue address and profile picture to gig data
            data.venue_address = {
              street: venueProfile.street_address,
              city: venueProfile.city,
              state: venueProfile.state,
              zip: venueProfile.zip_code,
              country: venueProfile.country,
              location: venueProfile.venue_location,
              latitude: venueProfile.latitude,
              longitude: venueProfile.longitude,
            };
            data.venue_profile_picture_url = venueProfile.profile_picture_url;
          }
        }

        setGig(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [id]);

  if (!id || !isValidUUID(id)) {
    return <Navigate to="/" replace />;
  }

  async function refreshGig() {
    try {
      const { data, error } = await supabase
        .from('gigs')
        .select(`
          id, title, description, datetime, min_price, max_price, duration, venue_id, applications_open,
          applications (
            id, proposed_price, musician_id, status, message,
            profiles!applications_musician_id_fkey ( name )
          ),
          venues (name, owner_id)
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      
      // Fetch venue owner's profile to get address and location
      if (data?.venues?.owner_id) {
        const { data: venueProfile, error: venueProfileError } = await supabase
          .from('profiles')
          .select('street_address, city, state, zip_code, country, latitude, longitude, venue_location, profile_picture_url')
          .eq('id', data.venues.owner_id)
          .single();

        if (!venueProfileError && venueProfile) {
          // Add venue address to gig data
          data.venue_address = {
            street: venueProfile.street_address,
            city: venueProfile.city,
            state: venueProfile.state,
            zip: venueProfile.zip_code,
            country: venueProfile.country,
            location: venueProfile.venue_location,
            latitude: venueProfile.latitude,
            longitude: venueProfile.longitude,
          };
        }
      }
      
      setGig(data);
    } catch (err) {
      console.error('Error refreshing gig:', err.message);
    }
  }

  // Open the disclaimer modal
  const openDisclaimerModal = (gigId) => {
    setGigIdForPayment(gigId);
    setIsDisclaimerModalOpen(true);
  };

  // Close the disclaimer modal
  const closeDisclaimerModal = () => {
    setIsDisclaimerModalOpen(false); // This hides the modal
  };

  // Proceed to payment after accepting the disclaimer
  const handleAcceptAndProceed = async () => {
    closeDisclaimerModal(); // Close the disclaimer modal
    await handlePayment(gigIdForPayment); // Proceed with the payment flow
  };

  // Handle payment through Stripe
  const handlePayment = async (gigId) => {
    const stripe = await stripePromise;

    const response = await fetch('/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gigId }),
    });

    if (!response.ok) {
      console.error('Failed to create checkout session');
      return;
    }

    const session = await response.json();

    const { error } = await stripe.redirectToCheckout({
      sessionId: session.id,
    });

    if (error) {
      console.error('Error redirecting to Stripe Checkout:', error);
    }
  };

  if (loading) return <p>{t(language, 'common.loading')}</p>;
  if (error) return <p>{t(language, 'common.error')}: {error}</p>;
  if (!gig) return <p>{t(language, 'gigs.gigNotFound')}</p>;

  return (
    <div className="gig-card-container">
      <GigDetails gig={gig} />

      <GigActions
        gig={gig}
        currentUser={currentUser}
        onEdit={() => setIsEditing(true)}
        onUpdate={refreshGig}
        navigate={navigate}
      />

      {/* Fan Attend Button */}
      {userRole === 'fan' && currentUser && (
        <FanActions gig={gig} currentUser={currentUser} />
      )}

      {/* Musician Apply Form */}
      {userRole === 'musician' && currentUser && (
        <MusicianApplyForm gig={gig} currentUser={currentUser} onUpdate={refreshGig} />
      )}

      {/* Edit Gig Modal */}
      {isEditing && (
        <EditGigModal gig={gig} onClose={() => setIsEditing(false)} onUpdate={refreshGig} />
      )}

      {/* Send Payment Button - Only shows if user is a venue and applications are accepted */}
      {userRole === 'venue' && gig.applications && gig.applications.some((app) => app.status === 'accepted') && (
        <button
          onClick={() => openDisclaimerModal(gig.id)} // Open the disclaimer modal
          style={{
            backgroundColor: '#28a745',
            color: '#fff',
            marginLeft: '10px',
            padding: '10px 20px',
            fontSize: '1rem', /* Scales with appearance setting */
          }}
        >
          {t(language, 'gigs.sendPayment')}
        </button>
      )}

      {/* Disclaimer Modal */}
      <DisclaimerModal
        isOpen={isDisclaimerModalOpen}
        onClose={closeDisclaimerModal}
        onAccept={handleAcceptAndProceed}
        gigId={gigIdForPayment}
      />
    </div>
  );
}

