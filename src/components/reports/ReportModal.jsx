import React, { useState, useEffect } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './ReportModal.css';

export default function ReportModal({ isOpen, onClose, reportedUserId, reportedUserName }) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  // const [reportTemplates, setReportTemplates] = useState([]);
  const { language } = useLanguage();

  // Common report reasons
  const commonReasons = [
    t(language, 'reports.inappropriateContent'),
    t(language, 'reports.harassment'),
    t(language, 'reports.spam'),
    t(language, 'reports.fakeProfile'),
    t(language, 'reports.copyright'),
    t(language, 'reports.violence'),
    t(language, 'reports.hateSpeech'),
    t(language, 'reports.other')
  ];

  useEffect(() => {
    if (isOpen) {
      // Fetch report templates if available
      fetchReportTemplates();
    }
  }, [isOpen]);

  const fetchReportTemplates = async () => {
    try {
      await supabase
        .from('report_templates')
        .select('*')
        .eq('is_active', true)
        .order('category');

      // Templates loaded but not used in current implementation
      // if (!error && data) {
      //   setReportTemplates(data);
      // }
    } catch (err) {
      console.error('Error fetching report templates:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError(t(language, 'reports.selectReasonError'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error(t(language, 'reports.mustBeLoggedIn'));
      }

      if (user.id === reportedUserId) {
        throw new Error(t(language, 'reports.cannotReportSelf'));
      }

      // Check if user has already reported this person recently (prevent spam)
      const { data: recentReport } = await supabase
        .from('reports')
        .select('id')
        .eq('reporter_id', user.id)
        .eq('reported_user_id', reportedUserId)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .single();

      if (recentReport) {
        throw new Error(t(language, 'reports.alreadyReported'));
      }

      // Submit the report
      const { error: reportError } = await supabase
        .from('reports')
        .insert([
          {
            reporter_id: user.id,
            reported_user_id: reportedUserId,
            reason: reason,
            description: description || null,
            severity: severity,
            additional_info: additionalInfo || null,
            status: 'pending',
          },
        ])
        .select()
        .single();

      if (reportError) throw reportError;

      setSuccess(true);
      
      // Reset form after 2 seconds and close modal
      setTimeout(() => {
        setSuccess(false);
        setReason('');
        setDescription('');
        setSeverity('medium');
        setAdditionalInfo('');
        onClose();
      }, 2000);
    } catch (err) {
      console.error('Error submitting report:', err);
      setError(err.message || t(language, 'reports.reportFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="report-modal-overlay" onClick={onClose}>
      <div className="report-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="report-modal-header">
          <h2>{t(language, 'reports.title')}</h2>
          <button className="report-modal-close" onClick={onClose} aria-label={t(language, 'common.close')}>
            ×
          </button>
        </div>

        <div className="report-modal-body">
          <p className="report-modal-subtitle">
            {t(language, 'reports.reporting')}: <strong>{reportedUserName || t(language, 'common.user')}</strong>
          </p>

          {success ? (
            <div className="report-success">
              <p>✓ {t(language, 'reports.reportSubmitted')}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="report-form-group">
                <label htmlFor="reason">
                  {t(language, 'reports.reason')} <span className="required">*</span>
                </label>
                <select
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">{t(language, 'reports.selectReason')}</option>
                  {commonReasons.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="report-form-group">
                <label htmlFor="severity">{t(language, 'reports.severity')}</label>
                <select
                  id="severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  disabled={loading}
                >
                  <option value="low">{t(language, 'reports.low')}</option>
                  <option value="medium">{t(language, 'reports.medium')}</option>
                  <option value="high">{t(language, 'reports.high')}</option>
                  <option value="critical">{t(language, 'reports.critical')}</option>
                </select>
              </div>

              <div className="report-form-group">
                <label htmlFor="description">{t(language, 'reports.description')}</label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(language, 'reports.descriptionPlaceholder')}
                  rows={4}
                  disabled={loading}
                />
              </div>

              <div className="report-form-group">
                <label htmlFor="additionalInfo">{t(language, 'reports.additionalInfo')} ({t(language, 'common.optional')})</label>
                <textarea
                  id="additionalInfo"
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder={t(language, 'reports.additionalInfoPlaceholder')}
                  rows={3}
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="report-error">
                  <p>{error}</p>
                </div>
              )}

              <div className="report-modal-actions">
                <button
                  type="button"
                  className="report-btn-cancel"
                  onClick={onClose}
                  disabled={loading}
                >
                  {t(language, 'common.cancel')}
                </button>
                <button
                  type="submit"
                  className="report-btn-submit"
                  disabled={loading || !reason.trim()}
                >
                  {loading ? t(language, 'common.loading') : t(language, 'reports.submit')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}



