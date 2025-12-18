// src/components/GigForm.jsx
import React, { useState } from 'react';
import supabase from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { t } from '../utils/translations';
import './GigForm.css';

export default function GigForm({ onSuccess }) {
  const { language } = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [musicianName, setMusicianName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!title.trim() || !date.trim() || !location.trim()) {
      setError(t(language, 'gigs.fillRequiredFields'));
      setLoading(false);
      return;
    }

    const newGig = {
      title: title.trim(),
      date,
      time: time.trim(),
      location: location.trim(),
      description: description.trim(),
      musician_name: musicianName.trim() || null,
      venue_name: venueName.trim() || null,
    };

    const { data, error } = await supabase.from('gigs').insert([newGig]);

    if (error) {
      setError(t(language, 'gigs.publishFailed'));
    } else {
      setTitle('');
      setDate('');
      setTime('');
      setLocation('');
      setDescription('');
      setMusicianName('');
      setVenueName('');
      if (onSuccess) onSuccess(data[0]);
    }

    setLoading(false);
  };

  return (
    <div className="gig-form-container">
      <h2>{t(language, 'gigs.publishNewGig')}</h2>
      {error && <p className="gig-form-error">{error}</p>}
      <form onSubmit={handleSubmit} className="gig-form">
        <label>
          {t(language, 'common.title')}*:
          <input
            className="gig-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <label>
          {t(language, 'common.date')}*:
          <input
            className="gig-input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>

        <label>
          {t(language, 'common.time')}:
          <input
            className="gig-input"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>

        <label>
          {t(language, 'common.location')}*:
          <input
            className="gig-input"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t(language, 'gigs.venueAddressPlaceholder')}
            required
          />
        </label>

        <label>
          {t(language, 'common.description')}:
          <textarea
            className="gig-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(language, 'gigs.descriptionPlaceholder')}
          />
        </label>

        <label>
          {t(language, 'gigs.musicianName')}:
          <input
            className="gig-input"
            type="text"
            value={musicianName}
            onChange={(e) => setMusicianName(e.target.value)}
            placeholder={t(language, 'common.optional')}
          />
        </label>

        <label>
          {t(language, 'gigs.venueName')}:
          <input
            className="gig-input"
            type="text"
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            placeholder={t(language, 'common.optional')}
          />
        </label>

        <button
          type="submit"
          className="gig-submit-btn"
          disabled={loading}
        >
          {loading ? t(language, 'gigs.publishing') : t(language, 'gigs.publishGig')}
        </button>
      </form>
    </div>
  );
}