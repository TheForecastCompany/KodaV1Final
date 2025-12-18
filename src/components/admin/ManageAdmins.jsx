// src/components/admin/ManageAdmins.jsx
import { useState, useEffect, useCallback } from "react";
import supabase from "../../supabase";
import { useLanguage } from "../../contexts/LanguageContext";
import { useDateTimeFormat } from "../../utils/dateTimeFormat";
import { t } from "../../utils/translations";

export default function ManageAdmins() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState({ type: '', text: '' });
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Load all current admins
  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, email, role, is_admin, is_verified, created_at, updated_at, last_active_at")
        .eq("is_admin", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
        setMessage({ type: 'error', text: t(language, 'admin.errorLoadingAdmins') });
      } else {
        setAdmins(data || []);
        setMessage({ type: '', text: '' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: t(language, 'admin.errorLoadingAdmins') });
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  // Promote user to admin
  const handlePromote = async () => {
    if (!email.trim()) {
      setMessage({ type: 'error', text: t(language, 'admin.pleaseEnterEmail') });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      // Find user by email
      const { data: user, error: findError } = await supabase
        .from("profiles")
        .select("id, name, email, is_admin")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (findError) {
        console.error(findError);
        setMessage({ type: 'error', text: t(language, 'admin.errorFindingUser') || 'Error finding user' });
        return;
      }

      if (!user) {
        setMessage({ type: 'error', text: t(language, 'admin.userNotFound') });
        return;
      }

      if (user.is_admin) {
        setMessage({ type: 'info', text: t(language, 'admin.userAlreadyAdmin') || 'User is already an admin' });
        return;
      }

      // Update user to admin
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ 
          is_admin: true,
          role: user.role || 'admin',
          updated_at: new Date().toISOString()
        })
        .eq("id", user.id);

      if (updateError) {
        console.error(updateError);
        setMessage({ type: 'error', text: t(language, 'admin.errorPromotingUser') });
      } else {
        setMessage({ type: 'success', text: t(language, 'admin.userPromotedToAdmin', { email: user.email || email }) });
        setEmail("");
        await fetchAdmins();
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: t(language, 'admin.errorPromotingUser') });
    } finally {
      setLoading(false);
    }
  };

  // Remove admin status (don't delete user)
  const handleRemoveAdmin = async (id, currentEmail) => {
    if (!window.confirm(t(language, 'admin.confirmRemoveAdmin') || `Remove admin status from ${currentEmail}?`)) {
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ 
          is_admin: false,
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (updateError) {
        console.error(updateError);
        setMessage({ type: 'error', text: t(language, 'admin.errorRemovingAdmin') || 'Error removing admin status' });
      } else {
        setMessage({ type: 'success', text: t(language, 'admin.adminStatusRemoved') || `Admin status removed from ${currentEmail}` });
        await fetchAdmins();
      }
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: t(language, 'admin.errorRemovingAdmin') || 'Error removing admin status' });
    } finally {
      setLoading(false);
    }
  };

  // Delete admin completely (optional - more dangerous)
  const handleDelete = async (id, currentEmail) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteAdmin') || `Permanently delete ${currentEmail}? This cannot be undone.`)) {
      return;
    }

    setLoading(true);
    try {
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", id);

      if (profileError) throw profileError;

      setMessage({ type: 'success', text: t(language, 'admin.userDeletedFromSite', { email: currentEmail }) });
      await fetchAdmins();
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: t(language, 'admin.errorDeletingAdmin') });
    } finally {
      setLoading(false);
    }
  };

  const filteredAdmins = admins.filter(admin => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    
    const email = (admin.email || '').toLowerCase();
    const name = (admin.name || '').toLowerCase();
    const id = (admin.id || '').toLowerCase();
    
    return email.includes(query) || name.includes(query) || id.includes(query);
  });

  return (
    <div style={{ fontFamily: 'var(--appearance-font-family)', padding: '2rem', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem', color: 'var(--text-primary)' }}>
        {t(language, 'admin.manageAdmins')}
      </h1>

      {/* Add Admin Section */}
      <div style={{ 
        background: 'var(--bg-elevated)', 
        padding: '2rem', 
        borderRadius: '12px',
        border: '1px solid var(--border-color)',
        marginBottom: '2rem',
        boxShadow: '0 2px 8px var(--shadow)'
      }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem', color: 'var(--text-primary)' }}>
          {t(language, 'admin.addNewAdmin') || 'Add New Admin'}
        </h2>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: '1', minWidth: '300px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: 'bold',
              color: 'var(--text-secondary)',
              fontSize: '0.9rem'
            }}>
              {t(language, 'common.email')}
            </label>
            <input
              type="email"
              placeholder={t(language, 'admin.enterUserEmail')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !loading) {
                  handlePromote();
                }
              }}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem'
              }}
              disabled={loading}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              onClick={handlePromote}
              disabled={loading || !email.trim()}
              style={{
                padding: '0.75rem 2rem',
                background: loading || !email.trim() ? 'var(--bg-secondary)' : 'var(--brand-orange)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: loading || !email.trim() ? 'not-allowed' : 'pointer',
                fontWeight: 'bold',
                fontSize: '1rem',
                opacity: loading || !email.trim() ? 0.6 : 1,
                transition: 'all 0.2s ease',
                whiteSpace: 'nowrap'
              }}
            >
              {loading ? t(language, 'common.loading') || 'Loading...' : t(language, 'admin.promoteToAdmin')}
            </button>
          </div>
        </div>

        {message.text && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: message.type === 'success' ? '#e8f5e9' : message.type === 'error' ? '#ffebee' : '#e3f2fd',
            color: message.type === 'success' ? '#2e7d32' : message.type === 'error' ? '#c62828' : '#1565c0',
            border: `1px solid ${message.type === 'success' ? '#4caf50' : message.type === 'error' ? '#f44336' : '#2196f3'}`,
            fontSize: '0.9rem'
          }}>
            {message.text}
          </div>
        )}
      </div>

      {/* Current Admins List */}
      <div style={{ 
        background: 'var(--bg-elevated)', 
        padding: '2rem', 
        borderRadius: '12px',
        border: '1px solid var(--border-color)',
        boxShadow: '0 2px 8px var(--shadow)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, color: 'var(--text-primary)' }}>
            {t(language, 'admin.currentAdmins')} ({filteredAdmins.length})
          </h2>
          <button
            onClick={fetchAdmins}
            disabled={loading}
            style={{
              padding: '0.5rem 1rem',
              background: 'var(--brand-orange)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 'bold',
              fontSize: '0.9rem',
              opacity: loading ? 0.6 : 1
            }}
            title="Refresh admins list"
          >
            🔄
          </button>
        </div>

        <input
          type="text"
          placeholder={t(language, 'admin.searchAdmins') || 'Search admins...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '0.75rem',
            marginBottom: '1.5rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-primary)',
            color: 'var(--text-primary)',
            fontSize: '1rem'
          }}
        />

        {loading && admins.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
            {t(language, 'admin.loading')}
          </p>
        ) : filteredAdmins.length === 0 ? (
          <div style={{ 
            padding: '2rem', 
            textAlign: 'center', 
            color: 'var(--text-secondary)',
            background: 'var(--bg-secondary)',
            borderRadius: '8px',
            border: '1px solid var(--border-color)'
          }}>
            {searchQuery ? (
              <p>No admins found matching "{searchQuery}"</p>
            ) : (
              <p>{admins.length === 0 ? 'No admins found' : 'No admins match your search'}</p>
            )}
          </div>
        ) : (
          <div style={{ 
            background: 'var(--bg-primary)', 
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            overflow: 'hidden'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: 'var(--bg-secondary)' }}>
                <tr>
                  <th style={{ 
                    padding: '1rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.name')}
                  </th>
                  <th style={{ 
                    padding: '1rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.email')}
                  </th>
                  <th style={{ 
                    padding: '1rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'admin.status')}
                  </th>
                  <th style={{ 
                    padding: '1rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'admin.lastActive') || 'Last Active'}
                  </th>
                  <th style={{ 
                    padding: '1rem', 
                    textAlign: 'right', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAdmins.map((admin) => (
                  <tr 
                    key={admin.id}
                    style={{
                      borderBottom: '1px solid var(--border-color)',
                      transition: 'background 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '1rem', color: 'var(--text-primary)' }}>
                      <div style={{ fontWeight: 'bold' }}>
                        {admin.name || 'N/A'}
                        {admin.is_verified && <span style={{ color: '#2196f3', marginLeft: '0.5rem' }}>✓</span>}
                      </div>
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-primary)' }}>
                      {admin.email || 'N/A'}
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-primary)' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.25rem 0.75rem',
                          background: '#e8f5e9',
                          color: '#2e7d32',
                          borderRadius: '12px',
                          fontSize: '0.75rem',
                          fontWeight: 'bold'
                        }}>
                          Admin
                        </span>
                        {admin.is_verified && (
                          <span style={{
                            padding: '0.25rem 0.75rem',
                            background: '#e3f2fd',
                            color: '#1565c0',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 'bold'
                          }}>
                            Verified
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                      {admin.last_active_at ? formatDateTime(admin.last_active_at) : 'N/A'}
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => handleRemoveAdmin(admin.id, admin.email)}
                          disabled={loading}
                          style={{
                            padding: '0.5rem 1rem',
                            background: '#ff9800',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            fontWeight: 'bold',
                            fontSize: '0.85rem',
                            opacity: loading ? 0.6 : 1,
                            transition: 'all 0.2s ease'
                          }}
                          title={t(language, 'admin.removeAdminStatus') || 'Remove admin status'}
                        >
                          {t(language, 'admin.removeAdmin') || 'Remove Admin'}
                        </button>
                        <button
                          onClick={() => handleDelete(admin.id, admin.email)}
                          disabled={loading}
                          style={{
                            padding: '0.5rem 1rem',
                            background: '#f44336',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            fontWeight: 'bold',
                            fontSize: '0.85rem',
                            opacity: loading ? 0.6 : 1,
                            transition: 'all 0.2s ease'
                          }}
                          title={t(language, 'admin.deleteUserPermanently') || 'Delete user permanently'}
                        >
                          {t(language, 'common.delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

