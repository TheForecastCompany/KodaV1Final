import React from 'react';
import supabase from '../../../supabase';
import './MessageVenueButton.css';

export default function MessageVenueButton({ gig, currentUser, navigate }) {
  async function handleMessageVenue() {
    try {
      const targetUserId = gig.venue_id;
      const { data: existingConvos } = await supabase
        .from('conversations')
        .select('id')
        .contains('participants', [currentUser.id, targetUserId]);

      let conversationId;
      if (existingConvos?.length > 0) {
        conversationId = existingConvos[0].id;
      } else {
        const { data: newConvo } = await supabase
          .from('conversations')
          .insert([{
            participants: [currentUser.id, targetUserId],
            last_message_preview: null,
            updated_at: new Date().toISOString(),
          }])
          .select('id')
          .single();
        conversationId = newConvo.id;
      }

      await supabase.from('conversation_participants').upsert([
        { conversation_id: conversationId, user_id: currentUser.id },
        { conversation_id: conversationId, user_id: targetUserId },
      ]);

      navigate(`/messages/${conversationId}`);
    } catch (err) {
      alert('Error starting conversation: ' + err.message);
    }
  }

  return (
    <button className="gig-card-button" onClick={handleMessageVenue}>
      Message Venue
    </button>
  );
}
