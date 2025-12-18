// components/FanReviewForm.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './FanReviewForm.css';

export default function FanReviewForm({ revieweeId, revieweeRole }) {
  const { language } = useLanguage();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const user = (await supabase.auth.getUser()).data.user;

    const { error } = await supabase.from('fan_reviews').insert([{
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      reviewee_role: revieweeRole,
      rating,
      comment,
      tags,
    }]);

    setLoading(false);

    if (error) {
      console.error('Error submitting fan review:', error);
    } else {
      alert(t(language, 'reviews.fanReviewSubmitted'));
      setRating(0);
      setComment('');
      setTags([]);
    }
  };

  return (
    <form className="fan-review-form" onSubmit={handleSubmit}>
      <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
        <Link to="/help#review-guidelines">
          {t(language, 'reviews.reviewGuidelinesLink')}
        </Link>
      </p>
      <label>{t(language, 'reviews.overallRating')}</label>
      <div className="star-rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            className={`star ${star <= (hover || rating) ? 'filled' : ''}`}
            onClick={() => setRating(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
          >
            ★
          </span>
        ))}
      </div>

      <textarea
        placeholder={t(language, 'reviews.optionalComment')}
        value={comment}
        onChange={e => setComment(e.target.value)}
      />

      <button type="submit" disabled={loading || rating === 0}>
        {loading ? t(language, 'reviews.submitting') : t(language, 'reviews.submitFanReview')}
      </button>
    </form>
  );
}