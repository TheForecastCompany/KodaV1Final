import React, { useState } from "react";
import supabase from "../../supabase";
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './Contact.css';

export default function Contact() {
  const { language } = useLanguage();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    const { name, email, message } = formData;

    const { error } = await supabase
      .from("contact_messages")
      .insert([{ name, email, message }]);

    setLoading(false);

    if (error) {
      console.error("Error submitting contact message:", error);
      setStatus({
        type: "error",
        message: t(language, 'footer.messageError')
      });
    } else {
      setStatus({
        type: "success",
        message: t(language, 'footer.messageSent')
      });
      setFormData({ name: "", email: "", message: "" });
    }
  };

  return (
    <div className="footer-page-container">
      <div className="footer-page-content">
        <div className="footer-page-header">
          <h1 className="footer-page-title">{t(language, 'footer.contactTitle')}</h1>
          <p className="footer-page-subtitle">{t(language, 'footer.contactSubtitle')}</p>
        </div>

        <div className="footer-page-card">
          <div className="footer-page-body">
            <p>
              {t(language, 'footer.contactDescription')}
            </p>
            <p>
              {t(language, 'footer.contactSupportDesc')} <a href="mailto:KodaMusicGroup@gmail.com" className="footer-email-link">KodaMusicGroup@gmail.com</a>.
            </p>

            <form onSubmit={handleSubmit} className="footer-contact-form">
              <div className="footer-form-group">
                <label htmlFor="name" className="footer-form-label">{t(language, 'footer.name')}</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="footer-form-input"
                  disabled={loading}
                  placeholder={t(language, 'common.yourName')}
                />
              </div>

              <div className="footer-form-group">
                <label htmlFor="email" className="footer-form-label">{t(language, 'footer.email')}</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="footer-form-input"
                  disabled={loading}
                  placeholder={t(language, 'common.yourEmail')}
                />
              </div>

              <div className="footer-form-group">
                <label htmlFor="message" className="footer-form-label">{t(language, 'footer.message')}</label>
                <textarea
                  id="message"
                  name="message"
                  required
                  rows={6}
                  value={formData.message}
                  onChange={handleChange}
                  className="footer-form-textarea"
                  disabled={loading}
                  placeholder={t(language, 'common.yourMessage')}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="footer-form-button"
              >
                {loading ? t(language, 'footer.sending') : t(language, 'footer.sendMessage')}
              </button>
            </form>

            {status && (
              <div className={`footer-form-status ${status.type}`}>
                {status.message}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
