import React, { useState } from 'react';
import supabase from '../../../supabase';
import { createNotification } from '../../../utils/notifications';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './MusicianApplyForm.css';

export default function MusicianApplyForm({ gig, currentUser, onUpdate }) {
  const { language } = useLanguage();
  const [proposedPrice, setProposedPrice] = useState('');
  const [message, setMessage] = useState('');
  const [applying, setApplying] = useState(false);

  async function handleApply(e) {
    e.preventDefault();

    const now = new Date();
    const gigDate = new Date(gig.datetime);
    if (gigDate < now) {
      alert(t(language, 'gigs.gigPast'));
      return;
    }

    const price = Number(proposedPrice) || gig.min_price;
    if (price < gig.min_price || price > gig.max_price) {
      alert(t(language, 'gigs.priceRangeError', { min: gig.min_price, max: gig.max_price }));
      return;
    }

    try {
      setApplying(true);
      const { data: applicationData, error: insertError } = await supabase
        .from('applications')
        .insert([{
          gig_id: gig.id,
          musician_id: currentUser.id,
          status: 'pending',
          applied_at: new Date().toISOString(),
          proposed_price: price,
          message: message.trim() || null,
        }])
        .select()
        .single();

      if (insertError) throw insertError;

      // Get venue owner to notify them
      const { data: venueData } = await supabase
        .from('venues')
        .select('owner_id')
        .eq('id', gig.venue_id)
        .single();

      // Get musician name for notification
      const { data: musicianProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', currentUser.id)
        .single();

      // Create notification for the venue owner
      if (venueData?.owner_id) {
        await createNotification({
          userId: venueData.owner_id,
          type: 'application_received',
          content: `${musicianProfile?.name || 'A musician'} applied for "${gig.title}"`,
          relatedId: gig.id,
          actionUrl: `/gigs/${gig.id}`,
          priority: 'normal',
          metadata: { application_id: applicationData.id, musician_id: currentUser.id }
        });
      }

      alert(t(language, 'gigs.applicationSubmitted'));
      setProposedPrice('');
      setMessage('');
      await onUpdate();
    } catch (err) {
      alert(t(language, 'gigs.applicationError') + ': ' + err.message);
    } finally {
      setApplying(false);
    }
  }

  return (
    <form onSubmit={handleApply} className="gig-card-apply">
      <div className="gig-apply-header">
        <h3>{t(language, 'gigs.applyForGig')}</h3>
        <p className="gig-apply-subtitle">{t(language, 'gigs.applySubtitle')}</p>
      </div>
      
      <div className="gig-apply-form-group">
        <label htmlFor="proposed-price">
          <span className="label-icon">💰</span>
          {t(language, 'gigs.proposedPrice')}
          <span className="label-required">*</span>
        </label>
        <div className="gig-apply-input-wrapper">
          <span className="gig-apply-currency">$</span>
          <input
            type="number"
            id="proposed-price"
            placeholder={t(language, 'gigs.proposePrice', { min: gig.min_price })}
            value={proposedPrice}
            min={gig.min_price}
            max={gig.max_price}
            onChange={(e) => setProposedPrice(e.target.value)}
            required
            className="gig-apply-price-input"
          />
        </div>
        <p className="gig-apply-hint">
          {t(language, 'gigs.priceRange')}: ${gig.min_price} - ${gig.max_price}
        </p>
      </div>

      <div className="gig-apply-form-group">
        <label htmlFor="application-message">
          <span className="label-icon">💬</span>
          {t(language, 'gigs.applicationMessage')}
        </label>
        <textarea
          id="application-message"
          placeholder={t(language, 'gigs.messagePlaceholder')}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          maxLength={1000}
          className="gig-apply-message-input"
        />
        <div className="gig-apply-char-count">
          {message.length}/1000 {t(language, 'common.characters')}
        </div>
      </div>

      <button type="submit" disabled={applying} className="gig-card-button">
        {applying ? (
          <>
            <span className="button-spinner"></span>
            {t(language, 'gigs.applying')}
          </>
        ) : (
          <>
            <span className="button-icon">✓</span>
            {t(language, 'gigs.apply')}
          </>
        )}
      </button>
    </form>
  );
}
