// /components/ReviewForm.js
import { useState } from 'react'
import { Link } from 'react-router-dom'
import supabase from '../../supabase'
import { useLanguage } from '../../contexts/LanguageContext'
import { t } from '../../utils/translations'

export default function ReviewForm({ revieweeId, revieweeRole, gigId }) {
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
    const { data, error } = await supabase.from('reviews').insert([{
      reviewer_id: (await supabase.auth.getUser()).data.user.id,
      reviewee_id: revieweeId,
      reviewee_role: revieweeRole,
      gig_id: gigId || null,
      ratings,
      comment,
      tags,
    }])
    if (error) console.error(error)
    else alert(t(language, 'reviews.reviewSubmitted'))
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
          <label>{t(language, 'reviews.' + key.replace(/_([a-z])/g, (g) => g[1].toUpperCase()))}</label>
          <input type="number" min="1" max="5" value={value} onChange={e => setRatings({ ...ratings, [key]: +e.target.value })} />
        </div>
      ))}
      <textarea placeholder={t(language, 'reviews.optionalComment')} value={comment} onChange={e => setComment(e.target.value)} />
      {/* You can add tag checkboxes here */}
      <button type="submit">{t(language, 'reviews.submit')}</button>
    </form>
  )
}
