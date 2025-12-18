// components/ProfessionalReviewForm.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import supabase from '../../supabase'
import { useLanguage } from '../../contexts/LanguageContext'
import { t } from '../../utils/translations'

export default function ProfessionalReviewForm({ revieweeId, revieweeRole, gigId }) {
  const { language } = useLanguage()
  const [ratings, setRatings] = useState({
    sound_quality: 0,
    hospitality: 0,
    load_in: 0,
    communication: 0,
    overall: 0,
  })
  const [comment, setComment] = useState('')
  const [tags, setTags] = useState([])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const user = (await supabase.auth.getUser()).data.user
    const { error } = await supabase.from('professional_reviews').insert([{
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      reviewee_role: revieweeRole,
      gig_id: gigId,
      ratings,
      comment,
      tags,
    }])
    if (error) {
      console.error('Error submitting review:', error)
    } else {
      alert(t(language, 'reviews.reviewSubmitted'))
    }
  }

  const getRatingLabel = (key) => {
    const labels = {
      sound_quality: t(language, 'reviews.soundQuality'),
      hospitality: t(language, 'reviews.hospitality'),
      load_in: t(language, 'reviews.loadIn'),
      communication: t(language, 'reviews.communication'),
      overall: t(language, 'reviews.overall')
    }
    return labels[key] || t(language, 'reviews.' + key.replace(/_([a-z])/g, (g) => g[1].toUpperCase()))
  }

  return (
    <form onSubmit={handleSubmit}>
      <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
        <Link to="/help#review-guidelines">
          {t(language, 'reviews.reviewGuidelinesLink')}
        </Link>
      </p>
      {Object.entries(ratings).map(([key, value]) => (
        <div key={key}>
          <label>{getRatingLabel(key)}</label>
          <input
            type="number"
            min="1"
            max="5"
            value={value}
            onChange={e => setRatings({ ...ratings, [key]: +e.target.value })}
          />
        </div>
      ))}
      <textarea
        placeholder={t(language, 'reviews.optionalComment')}
        value={comment}
        onChange={e => setComment(e.target.value)}
      />
      {/* Optional: tag checkboxes */}
      <button type="submit">{t(language, 'reviews.submit')}</button>
    </form>
  )
}
