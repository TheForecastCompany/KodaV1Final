import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import supabase from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { t } from '../utils/translations';
import './EditGig.css';

export default function EditGig() {
  const { language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const [gig, setGig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchGig() {
      try {
        const { data, error } = await supabase
          .from('gigs')
          .select('*')
          .eq('id', id)
          .single();

        if (error) throw error;
        setGig(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchGig();
  }, [id]);

  async function handleUpdate(e) {
    e.preventDefault();
    if (!gig) return;

    try {
      setSaving(true);
      const { error } = await supabase
        .from('gigs')
        .update({
          title: gig.title,
          description: gig.description,
          datetime: gig.datetime,
          min_price: gig.min_price,
          max_price: gig.max_price,
          duration: gig.duration
        })
        .eq('id', id);

      if (error) throw error;

      alert(t(language, 'gigs.gigUpdatedSuccess'));
      navigate(`/gig/${id}`); // Redirect back to the gig detail page
    } catch (err) {
      console.error('Error updating gig:', err.message);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>{t(language, 'common.loading')}</p>;
  if (error) return <p>{t(language, 'common.error')}: {error}</p>;
  if (!gig) return <p>{t(language, 'gigs.gigNotFound')}</p>;

  return (
    <div className="edit-gig-container">
      <h2>{t(language, 'gigs.editGig')}</h2>
      <form className="edit-gig-form" onSubmit={handleUpdate}>
        <label>
          {t(language, 'common.title')}:
          <input
            type="text"
            value={gig.title}
            onChange={(e) => setGig({ ...gig, title: e.target.value })}
            required
          />
        </label>

        <label>
          {t(language, 'common.description')}:
          <textarea
            value={gig.description}
            onChange={(e) => setGig({ ...gig, description: e.target.value })}
            required
          />
        </label>

        <label>
          {t(language, 'common.date')} & {t(language, 'common.time')}:
          <input
            type="datetime-local"
            value={gig.datetime ? new Date(gig.datetime).toISOString().slice(0,16) : ''}
            onChange={(e) => setGig({ ...gig, datetime: e.target.value })}
            required
          />
        </label>

        <label>
          {t(language, 'gigs.minPrice')}:
          <input
            type="number"
            value={gig.min_price}
            onChange={(e) => setGig({ ...gig, min_price: e.target.value })}
            required
          />
        </label>

        <label>
          {t(language, 'gigs.maxPrice')}:
          <input
            type="number"
            value={gig.max_price}
            onChange={(e) => setGig({ ...gig, max_price: e.target.value })}
            required
          />
        </label>

        <label>
          {t(language, 'gigs.durationMinutes')}:
          <input
            type="number"
            value={gig.duration}
            onChange={(e) => setGig({ ...gig, duration: e.target.value })}
            required
          />
        </label>

        <button type="submit" disabled={saving}>
          {saving ? t(language, 'common.saving') : t(language, 'gigs.updateGig')}
        </button>
      </form>
    </div>
  );
}
