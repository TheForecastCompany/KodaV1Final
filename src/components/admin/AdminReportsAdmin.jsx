// src/components/admin/AdminReportsAdmin.jsx
import { useEffect, useState, useCallback } from "react";
import supabase from "../../supabase";
import { useLanguage } from "../../contexts/LanguageContext";
import { useDateTimeFormat } from "../../utils/dateTimeFormat";
import { t } from "../../utils/translations";
import './AdminReportsAdmin.css';

export default function ReportsAdmin() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [reports, setReports] = useState([]);
  const [filteredReports, setFilteredReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);
  const [reportActions, setReportActions] = useState({}); // { reportId: [actions] }
  const [reportEvidence, setReportEvidence] = useState({}); // { reportId: [evidence] }
  const [moderationCases, setModerationCases] = useState({}); // { reportId: case }
  const [adminNotes, setAdminNotes] = useState("");
  const [actionType, setActionType] = useState("");
  const [actionDescription, setActionDescription] = useState("");
  const [currentAdmin, setCurrentAdmin] = useState(null);

  const getCurrentAdmin = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setCurrentAdmin(user.id);
    }
  };

  const fetchReports = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("reports")
      .select(`
        id,
        created_at,
        updated_at,
        reason,
        status,
        reported_user_id,
        reporter_id,
        description,
        severity,
        additional_info,
        admin_notes,
        assigned_to,
        action_taken,
        reported_user:profiles!reports_reported_user_id_fkey ( id, name, email, role, is_banned ),
        reporter:profiles!reports_reporter_id_fkey ( id, name, email )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching reports:", error);
    } else {
      setReports(data || []);
      
      // Fetch related data for all reports
      if (data && data.length > 0) {
        const reportIds = data.map(r => r.id);
        
        // Fetch report actions
        const { data: actionsData } = await supabase
          .from("report_actions")
          .select("*, taken_by:profiles!report_actions_taken_by_fkey(id, name, email)")
          .in("report_id", reportIds)
          .order("taken_at", { ascending: false });
        
        if (actionsData) {
          const actionsByReport = {};
          actionsData.forEach(action => {
            if (!actionsByReport[action.report_id]) {
              actionsByReport[action.report_id] = [];
            }
            actionsByReport[action.report_id].push(action);
          });
          setReportActions(actionsByReport);
        }

        // Fetch report evidence
        const { data: evidenceData } = await supabase
          .from("report_evidence")
          .select("*")
          .in("report_id", reportIds)
          .order("created_at", { ascending: false });
        
        if (evidenceData) {
          const evidenceByReport = {};
          evidenceData.forEach(evidence => {
            if (!evidenceByReport[evidence.report_id]) {
              evidenceByReport[evidence.report_id] = [];
            }
            evidenceByReport[evidence.report_id].push(evidence);
          });
          setReportEvidence(evidenceByReport);
        }

        // Fetch moderation cases
        const { data: casesData } = await supabase
          .from("moderation_cases")
          .select("*, created_by:profiles!moderation_cases_created_by_fkey(id, name), assigned_to:profiles!moderation_cases_assigned_to_fkey(id, name)")
          .in("report_id", reportIds);
        
        if (casesData) {
          const casesByReport = {};
          casesData.forEach(caseItem => {
            casesByReport[caseItem.report_id] = caseItem;
          });
          setModerationCases(casesByReport);
        }
      }
    }

    setLoading(false);
  };

  const filterReports = useCallback(() => {
    let filtered = [...reports];

    if (statusFilter !== "all") {
      filtered = filtered.filter((r) => r.status === statusFilter);
    }

    if (severityFilter !== "all") {
      filtered = filtered.filter((r) => r.severity === severityFilter);
    }

    setFilteredReports(filtered);
  }, [reports, statusFilter, severityFilter]);

  useEffect(() => {
    fetchReports();
    getCurrentAdmin();
  }, []);

  useEffect(() => {
    filterReports();
  }, [filterReports]);

  const updateReportStatus = async (reportId, newStatus, actionTaken = null) => {
    const updateData = {
      status: newStatus,
      updated_at: new Date().toISOString(),
    };

    if (actionTaken) {
      updateData.action_taken = actionTaken;
    }

    if (adminNotes) {
      updateData.admin_notes = adminNotes;
    }

    if (currentAdmin) {
      updateData.assigned_to = currentAdmin;
    }

    const { error } = await supabase
      .from("reports")
      .update(updateData)
      .eq("id", reportId);

    if (error) {
      console.error("Error updating report:", error);
      alert(t(language, 'admin.failedToUpdateReport') + ": " + error.message);
      return false;
    }

    // Log admin action
    if (actionType && actionDescription && currentAdmin) {
      await supabase.from("admin_audit_logs").insert({
        admin_id: currentAdmin,
        action: actionType,
        report_id: reportId,
        reason: actionDescription,
        metadata: { status: newStatus },
      });
    }

    // Log report action if action was taken
    if (actionType && actionDescription && currentAdmin) {
      await supabase.from("report_actions").insert({
        report_id: reportId,
        action_type: actionType,
        action_description: actionDescription,
        taken_by: currentAdmin,
        metadata: { status: newStatus },
      });

      // Create or update moderation case
      const { data: existingCase } = await supabase
        .from("moderation_cases")
        .select("id")
        .eq("report_id", reportId)
        .maybeSingle();

      if (existingCase) {
        await supabase
          .from("moderation_cases")
          .update({
            status: newStatus === 'resolved' ? 'resolved' : 'open',
            assigned_to: currentAdmin,
            notes: adminNotes || actionDescription,
          })
          .eq("id", existingCase.id);
      } else {
        await supabase.from("moderation_cases").insert({
          report_id: reportId,
          created_by: currentAdmin,
          assigned_to: currentAdmin,
          status: newStatus === 'resolved' ? 'resolved' : 'open',
          notes: adminNotes || actionDescription,
        });
      }
    }

    setSelectedReport(null);
    setAdminNotes("");
    setActionType("");
    setActionDescription("");
    fetchReports();
    return true;
  };

  const banUser = async (userId, reportId) => {
    if (!window.confirm(t(language, 'admin.confirmBanUser'))) {
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        is_banned: true,
        banned_at: new Date().toISOString(),
        ban_reason: `Banned due to report: ${selectedReport?.reason || "N/A"}`,
      })
      .eq("id", userId);

    if (error) {
      console.error("Error banning user:", error);
      alert(t(language, 'admin.failedToBanUser') + ": " + error.message);
      return;
    }

    await updateReportStatus(reportId, "resolved", t(language, 'admin.userBanned'));
    alert(t(language, 'admin.userBannedSuccessfully'));
  };

  const dismissReport = async (reportId) => {
    if (!window.confirm(t(language, 'admin.confirmDismissReport'))) {
      return;
    }

    await updateReportStatus(reportId, "dismissed", t(language, 'admin.reportDismissedByAdmin'));
  };

  const resolveReport = async (reportId) => {
    if (!actionType || !actionDescription) {
      alert(t(language, 'admin.selectActionTypeAndDescription'));
      return;
    }

    await updateReportStatus(reportId, "resolved", actionDescription);
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "pending":
        return "status-badge pending";
      case "reviewed":
        return "status-badge reviewed";
      case "resolved":
        return "status-badge resolved";
      case "dismissed":
        return "status-badge dismissed";
      default:
        return "status-badge";
    }
  };

  const getSeverityBadgeClass = (severity) => {
    switch (severity) {
      case "critical":
        return "severity-badge critical";
      case "high":
        return "severity-badge high";
      case "medium":
        return "severity-badge medium";
      case "low":
        return "severity-badge low";
      default:
        return "severity-badge";
    }
  };

  if (loading) {
    return (
      <div className="admin-reports-container">
        <div className="admin-reports-loading">
          <p>{t(language, 'admin.loadingReports')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-reports-container">
      <div className="admin-reports-header">
        <h1>{t(language, 'admin.reportsAdministration')}</h1>
        <p className="admin-reports-subtitle">
          {t(language, 'admin.manageAndReviewReports', { count: filteredReports.length })}
        </p>
      </div>

      {/* Filters */}
      <div className="admin-reports-filters">
        <div className="filter-group">
          <label htmlFor="status-filter">{t(language, 'common.status')}:</label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">{t(language, 'admin.allStatuses')}</option>
            <option value="pending">{t(language, 'admin.pending')}</option>
            <option value="reviewed">{t(language, 'admin.reviewed')}</option>
            <option value="resolved">{t(language, 'admin.resolved')}</option>
            <option value="dismissed">{t(language, 'admin.dismissed')}</option>
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="severity-filter">{t(language, 'reports.severity')}:</label>
          <select
            id="severity-filter"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="all">{t(language, 'admin.allSeverities')}</option>
            <option value="critical">{t(language, 'reports.critical')}</option>
            <option value="high">{t(language, 'reports.high')}</option>
            <option value="medium">{t(language, 'reports.medium')}</option>
            <option value="low">{t(language, 'reports.low')}</option>
          </select>
        </div>

        <button
          className="refresh-btn"
          onClick={fetchReports}
          title={t(language, 'admin.refreshReports')}
        >
          🔄 {t(language, 'common.refresh')}
        </button>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="admin-reports-empty">
          <p>{t(language, 'admin.noReportsMatchingFilters')}</p>
        </div>
      ) : (
        <div className="admin-reports-list">
          {filteredReports.map((report) => (
            <div key={report.id} className="admin-report-card">
              <div className="report-card-header">
                <div className="report-card-meta">
                  <span className={getStatusBadgeClass(report.status)}>
                    {report.status || "pending"}
                  </span>
                  <span className={getSeverityBadgeClass(report.severity)}>
                    {report.severity || "medium"}
                  </span>
                  <span className="report-date">
                    {formatDateTime(report.created_at)}
                  </span>
                </div>
              </div>

              <div className="report-card-body">
                <div className="report-section">
                  <h3>{t(language, 'reports.reason')}</h3>
                  <p>{report.reason}</p>
                </div>

                {report.description && (
                  <div className="report-section">
                    <h3>{t(language, 'reports.description')}</h3>
                    <p>{report.description}</p>
                  </div>
                )}

                {report.additional_info && (
                  <div className="report-section">
                    <h3>{t(language, 'reports.additionalInfo')}</h3>
                    <p>{report.additional_info}</p>
                  </div>
                )}

                <div className="report-users">
                  <div className="report-user-info">
                    <strong>{t(language, 'admin.reporter')}:</strong> {report.reporter?.name || t(language, 'common.unknown')} ({report.reporter?.email || t(language, 'common.unknown')})
                  </div>
                  {report.reported_user_id && (
                    <div className="report-user-info">
                      <strong>{t(language, 'admin.reportedUser')}:</strong> {report.reported_user?.name || t(language, 'common.unknown')} ({report.reported_user?.email || t(language, 'common.unknown')})
                      {report.reported_user?.is_banned && (
                        <span className="banned-badge">{t(language, 'admin.banned')}</span>
                      )}
                    </div>
                  )}
                </div>

                {report.admin_notes && (
                  <div className="report-section">
                    <h3>{t(language, 'admin.adminNotes')}</h3>
                    <p>{report.admin_notes}</p>
                  </div>
                )}

                {report.action_taken && (
                  <div className="report-section">
                    <h3>{t(language, 'admin.actionTaken')}</h3>
                    <p>{report.action_taken}</p>
                  </div>
                )}

                {/* Show Report Actions History */}
                {reportActions[report.id] && reportActions[report.id].length > 0 && (
                  <div className="report-section">
                    <h3>{t(language, 'admin.actionsHistory') || 'Actions History'}</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {reportActions[report.id].map((action) => (
                        <div key={action.id} style={{
                          padding: '0.75rem',
                          background: 'var(--bg-secondary)',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)'
                        }}>
                          <div style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>
                            {action.action_type} - {formatDateTime(action.taken_at)}
                          </div>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                            {action.action_description}
                          </div>
                          {action.taken_by && (
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                              By: {action.taken_by.name || action.taken_by.email || 'Unknown'}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Show Report Evidence */}
                {reportEvidence[report.id] && reportEvidence[report.id].length > 0 && (
                  <div className="report-section">
                    <h3>{t(language, 'admin.evidence') || 'Evidence'}</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {reportEvidence[report.id].map((evidence) => (
                        <div key={evidence.id} style={{
                          padding: '0.75rem',
                          background: 'var(--bg-secondary)',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)'
                        }}>
                          <a 
                            href={evidence.file_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            style={{ color: 'var(--brand-orange)', textDecoration: 'none', fontWeight: 'bold' }}
                          >
                            {evidence.file_type} ({evidence.file_size ? `${(evidence.file_size / 1024).toFixed(2)} KB` : 'Unknown size'})
                          </a>
                          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                            Uploaded: {formatDateTime(evidence.created_at)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Show Moderation Case */}
                {moderationCases[report.id] && (
                  <div className="report-section">
                    <h3>{t(language, 'admin.moderationCase') || 'Moderation Case'}</h3>
                    <div style={{
                      padding: '0.75rem',
                      background: 'var(--bg-secondary)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)'
                    }}>
                      <div style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>
                        Status: {moderationCases[report.id].status}
                      </div>
                      {moderationCases[report.id].assigned_to && (
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                          Assigned to: {moderationCases[report.id].assigned_to?.name || 'Unknown'}
                        </div>
                      )}
                      {moderationCases[report.id].notes && (
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                          Notes: {moderationCases[report.id].notes}
                        </div>
                      )}
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                        Created: {formatDateTime(moderationCases[report.id].created_at)}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="report-card-actions">
                {report.status === "pending" && (
                  <>
                    <button
                      className="action-btn review-btn"
                      onClick={() => updateReportStatus(report.id, "reviewed")}
                    >
                      {t(language, 'admin.markAsReviewed')}
                    </button>
                    <button
                      className="action-btn resolve-btn"
                      onClick={() => setSelectedReport(report)}
                    >
                      {t(language, 'admin.resolveReport')}
                    </button>
                    <button
                      className="action-btn dismiss-btn"
                      onClick={() => dismissReport(report.id)}
                    >
                      {t(language, 'admin.dismiss')}
                    </button>
                    {report.reported_user_id && !report.reported_user?.is_banned && (
                      <button
                        className="action-btn ban-btn"
                        onClick={() => banUser(report.reported_user_id, report.id)}
                      >
                        {t(language, 'admin.banUser')}
                      </button>
                    )}
                  </>
                )}
                {report.status === "reviewed" && (
                  <>
                    <button
                      className="action-btn resolve-btn"
                      onClick={() => setSelectedReport(report)}
                    >
                      {t(language, 'admin.resolveReport')}
                    </button>
                    <button
                      className="action-btn dismiss-btn"
                      onClick={() => dismissReport(report.id)}
                    >
                      {t(language, 'admin.dismiss')}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action Modal */}
      {selectedReport && (
        <div className="action-modal-overlay" onClick={() => setSelectedReport(null)}>
          <div className="action-modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{t(language, 'admin.resolveReport')}</h2>
            <div className="action-form">
              <div className="form-group">
                <label htmlFor="action-type">{t(language, 'admin.actionType')} *</label>
                <select
                  id="action-type"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                  required
                >
                  <option value="">{t(language, 'admin.selectAction')}</option>
                  <option value="warning">{t(language, 'admin.warning')}</option>
                  <option value="suspension">{t(language, 'admin.suspension')}</option>
                  <option value="ban">{t(language, 'admin.ban')}</option>
                  <option value="content_removal">{t(language, 'admin.contentRemoval')}</option>
                  <option value="no_action">{t(language, 'admin.noAction')}</option>
                  <option value="investigation">{t(language, 'admin.investigation')}</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="action-description">{t(language, 'admin.actionDescription')} *</label>
                <textarea
                  id="action-description"
                  value={actionDescription}
                  onChange={(e) => setActionDescription(e.target.value)}
                  placeholder={t(language, 'admin.describeActionTaken')}
                  rows={4}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-notes">{t(language, 'admin.adminNotes')} ({t(language, 'common.optional')})</label>
                <textarea
                  id="admin-notes"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={t(language, 'admin.addAdditionalNotes')}
                  rows={3}
                />
              </div>

              <div className="action-modal-buttons">
                <button
                  className="cancel-btn"
                  onClick={() => {
                    setSelectedReport(null);
                    setAdminNotes("");
                    setActionType("");
                    setActionDescription("");
                  }}
                >
                  {t(language, 'common.cancel')}
                </button>
                <button
                  className="submit-btn"
                  onClick={() => resolveReport(selectedReport.id)}
                >
                  {t(language, 'admin.resolveReport')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
