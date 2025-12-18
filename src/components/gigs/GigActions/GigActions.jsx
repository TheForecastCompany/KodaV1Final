import React from 'react';
import VenueActions from './VenueActions';
import FanActions from './FanActions';
import MusicianApplyForm from './MusicianApplyForm';
import MessageVenueButton from './MessageVenueButton';
import './GigActions.css';

export default function GigActions({ gig, currentUser, onEdit, onUpdate, navigate }) {
  const userRole = currentUser?.role?.toLowerCase();
  const isVenueOwner = currentUser && gig.venues?.owner_id === currentUser.id;
  const isMusician = userRole === 'musician';
  const isFan = userRole === 'fan';

  return (
    <div className="gig-actions">
      {isVenueOwner && (
        <VenueActions gig={gig} onEdit={onEdit} onUpdate={onUpdate} />
      )}
      {!isVenueOwner && currentUser && (
        <>
          {isFan && <FanActions gig={gig} currentUser={currentUser} />}
          {isMusician && gig.applications_open && (
            <MusicianApplyForm gig={gig} currentUser={currentUser} onUpdate={onUpdate} />
          )}
          <MessageVenueButton gig={gig} currentUser={currentUser} navigate={navigate} />
        </>
      )}
    </div>
  );
}
