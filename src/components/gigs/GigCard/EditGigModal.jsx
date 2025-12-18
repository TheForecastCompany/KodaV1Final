import React, { useState, useEffect } from 'react';
import supabase from '../../../supabase';
import { useLanguage } from '../../../contexts/LanguageContext';
import { t } from '../../../utils/translations';
import './EditGigModal.css';


export default function EditGigModal({ gig, onClose, onUpdate }) {
  const { language } = useLanguage();
  const [formData, setFormData] = useState({
    title: '',
    datetime: '',
    min_price: '',
    max_price: '',
    duration: '',
    description: '',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Initialize formData when gig prop changes (safe guard)
  useEffect(() => {
    if (gig) {
      setFormData({
        title: gig.title || '',
        datetime: gig.datetime ? new Date(gig.datetime).toISOString().slice(0, 16) : '',
        min_price: gig.min_price || '',
        max_price: gig.max_price || '',
        duration: gig.duration || '',
        description: gig.description || '',
      });
    }
  }, [gig]);

  function handleChange(e) {
    const { name, value } = e.target;

    // Prevent min_price or max_price from being negative or invalid strings
    if ((name === 'min_price' || name === 'max_price' || name === 'duration') && value !== '') {
      if (!/^\d*\.?\d*$/.test(value)) {
        return; // Ignore invalid input
      }
    }

    setFormData(prev => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    // Validation: min_price <= max_price
    if (Number(formData.min_price) > Number(formData.max_price)) {
      setError(t(language, 'gigs.minPriceError'));
      setSaving(false);
      return;
    }

    try {
      if (!gig?.id) throw new Error('Invalid gig ID');

      const { error } = await supabase
        .from('gigs')
        .update({
          title: formData.title.trim(),
          datetime: formData.datetime,
          min_price: Number(formData.min_price),
          max_price: Number(formData.max_price),
          duration: Number(formData.duration),
          description: formData.description.trim(),
        })
        .eq('id', gig.id);

      if (error) throw error;

      alert(t(language, 'gigs.gigUpdated'));
      await onUpdate();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="edit-gig-modal">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {error && (
          <div style={{ color: 'red', marginBottom: 10 }}>
            {error}
          </div>
        )}
        <label>
          {t(language, 'common.title')}:
          <input name="title" value={formData.title} onChange={handleChange} required />
        </label>
        <label>
          {t(language, 'common.date')} & {t(language, 'common.time')}:
          <input
            name="datetime"
            type="datetime-local"
            value={formData.datetime}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          {t(language, 'gigs.minPrice')}:
          <input
            name="min_price"
            type="number"
            value={formData.min_price}
            onChange={handleChange}
            required
            min="0"
            step="0.01"
          />
        </label>
        <label>
          {t(language, 'gigs.maxPrice')}:
          <input
            name="max_price"
            type="number"
            value={formData.max_price}
            onChange={handleChange}
            required
            min={formData.min_price || 0}
            step="0.01"
          />
        </label>
        <label>
          {t(language, 'gigs.durationMinutes')}:
          <input
            name="duration"
            type="number"
            value={formData.duration}
            onChange={handleChange}
            required
            min="1"
          />
        </label>
        <label>
          {t(language, 'common.description')}:
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            rows={4}
          />
        </label>

        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <button type="submit" disabled={saving}>
            {saving ? t(language, 'common.saving') : t(language, 'common.save')}
          </button>
          <button type="button" onClick={onClose} disabled={saving}>
            {t(language, 'common.cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}

