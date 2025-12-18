// src/components/admin/GigsAdmin.jsx
import { useEffect, useState } from "react";
import supabase from "../../supabase";
import { useLanguage } from '../../contexts/LanguageContext';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { t } from '../../utils/translations';

export default function GigsAdmin() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingGigId, setEditingGigId] = useState(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    datetime: "",
    min_price: "",
    max_price: "",
    status: "open",
    applications_open: true,
  });
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchGigs();
  }, []);

  const fetchGigs = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("gigs")
      .select(`
        *,
        venues!gigs_venue_id_fkey (
          id,
          name,
          owner_id,
          owner:profiles!venues_owner_id_fkey (
            id,
            name,
            email
          )
        ),
        applications (id, status, musician_id),
        bookings (id, status, musician_id)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching gigs:", error);
    } else {
      setGigs(data || []);
    }
    setLoading(false);
  };

  const deleteGig = async (gigId) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteGig'))) return;

    const { error } = await supabase.from("gigs").delete().eq("id", gigId);

    if (error) {
      console.error("Error deleting gig:", error);
    } else {
      setGigs((prev) => prev.filter((gig) => gig.id !== gigId));
    }
  };

  const startEditing = (gig) => {
    setEditingGigId(gig.id);
    const gigDate = gig.datetime ? new Date(gig.datetime).toISOString().slice(0, 16) : "";
    setEditForm({
      title: gig.title || "",
      description: gig.description || "",
      datetime: gigDate,
      min_price: gig.min_price || "",
      max_price: gig.max_price || "",
      status: gig.status || "open",
      applications_open: gig.applications_open !== false,
    });
  };

  const cancelEditing = () => {
    setEditingGigId(null);
    setEditForm({
      title: "",
      description: "",
      datetime: "",
      min_price: "",
      max_price: "",
      status: "open",
      applications_open: true,
    });
  };

  const saveEdit = async () => {
    const updateData = {
      ...editForm,
      min_price: editForm.min_price ? parseFloat(editForm.min_price) : null,
      max_price: editForm.max_price ? parseFloat(editForm.max_price) : null,
      datetime: editForm.datetime ? new Date(editForm.datetime).toISOString() : null,
    };

    const { error } = await supabase
      .from("gigs")
      .update(updateData)
      .eq("id", editingGigId);

    if (error) {
      console.error("Error updating gig:", error);
      alert(t(language, 'admin.errorUpdatingGig') || 'Error updating gig');
    } else {
      fetchGigs();
      cancelEditing();
    }
  };

  const filteredGigs = gigs.filter((gig) =>
    gig.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    gig.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    gig.location?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) return <p>{t(language, 'admin.loadingGigs')}</p>;

  return (
    <div style={{ fontFamily: 'var(--appearance-font-family)', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold', marginBottom: '1.5rem', color: 'var(--text-primary)' }}>
        {t(language, 'admin.gigsAdmin')} ({filteredGigs.length})
      </h1>

      {/* Search bar */}
      <input
        type="text"
        placeholder={t(language, 'admin.searchGigs')}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          padding: '0.75rem',
          marginBottom: '1.5rem',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          background: 'var(--bg-elevated)',
          color: 'var(--text-primary)',
          fontSize: '1rem'
        }}
      />

      {filteredGigs.length === 0 ? (
        <p style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.noGigsFound')}</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredGigs.map((gig) => (
            <li 
              key={gig.id} 
              style={{
                border: '1px solid var(--border-color)',
                padding: '1.5rem',
                borderRadius: '12px',
                background: 'var(--bg-elevated)',
                boxShadow: '0 2px 8px var(--shadow)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 4px 12px var(--shadow-hover)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = '0 2px 8px var(--shadow)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {editingGigId === gig.id ? (
                <div style={{ padding: '1rem', background: 'var(--bg-elevated)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <input
                    type="text"
                    placeholder={t(language, 'common.title')}
                    value={editForm.title}
                    onChange={(e) =>
                      setEditForm({ ...editForm, title: e.target.value })
                    }
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      marginBottom: '0.5rem',
                      border: '1px solid var(--border-color)',
                      borderRadius: '6px',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <textarea
                    placeholder={t(language, 'common.description')}
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      marginBottom: '0.5rem',
                      border: '1px solid var(--border-color)',
                      borderRadius: '6px',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <input
                    type="datetime-local"
                    value={editForm.datetime}
                    onChange={(e) =>
                      setEditForm({ ...editForm, datetime: e.target.value })
                    }
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      marginBottom: '0.5rem',
                      border: '1px solid var(--border-color)',
                      borderRadius: '6px',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <input
                      type="number"
                      placeholder={t(language, 'admin.minPrice') || 'Min Price'}
                      value={editForm.min_price}
                      onChange={(e) =>
                        setEditForm({ ...editForm, min_price: e.target.value })
                      }
                      style={{
                        padding: '0.5rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)'
                      }}
                    />
                    <input
                      type="number"
                      placeholder={t(language, 'admin.maxPrice') || 'Max Price'}
                      value={editForm.max_price}
                      onChange={(e) =>
                        setEditForm({ ...editForm, max_price: e.target.value })
                      }
                      style={{
                        padding: '0.5rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
                      <input
                        type="checkbox"
                        checked={editForm.applications_open}
                        onChange={(e) =>
                          setEditForm({ ...editForm, applications_open: e.target.checked })
                        }
                      />
                      {t(language, 'admin.applicationsOpen')}
                    </label>
                    <select
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm({ ...editForm, status: e.target.value })
                      }
                      style={{
                        padding: '0.5rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={saveEdit}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#4caf50',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      {t(language, 'common.save')}
                    </button>
                    <button
                      onClick={cancelEditing}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#757575',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      {t(language, 'common.cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', margin: 0, color: 'var(--text-primary)' }}>
                      {gig.title}
                    </h2>
                    <span style={{ 
                      padding: '0.25rem 0.75rem', 
                      borderRadius: '12px', 
                      fontSize: '0.75rem',
                      background: gig.status === 'open' ? '#4caf50' : '#ff9800',
                      color: 'white'
                    }}>
                      {gig.status || 'open'}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>{gig.description || 'No description'}</p>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.5rem', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.date')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>
                        {gig.datetime ? formatDateTime(gig.datetime) : t(language, 'profile.notSet')}
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.price')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>
                        {gig.min_price || gig.max_price 
                          ? `$${gig.min_price || 0}${gig.max_price ? ` - $${gig.max_price}` : ''}`
                          : t(language, 'profile.notSet')}
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.venue')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>
                        {gig.venues?.name || 'Unknown'}
                        {gig.venues?.owner && ` (${gig.venues.owner.name || gig.venues.owner.email})`}
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.applications')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>
                        {gig.applications?.length || 0} total
                        {gig.applications?.filter(a => a.status === 'accepted').length > 0 && 
                          ` (${gig.applications.filter(a => a.status === 'accepted').length} accepted)`}
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.bookings')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>{gig.bookings?.length || 0}</div>
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.applicationsOpen')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>
                        {gig.applications_open ? '✅ Yes' : '❌ No'}
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                    {t(language, 'admin.createdAt')}: {formatDateTime(gig.created_at)}
                  </p>
                  
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                    <button
                      onClick={() => startEditing(gig)}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#2196f3',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      {t(language, 'common.edit')}
                    </button>
                    <button
                      onClick={() => deleteGig(gig.id)}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      {t(language, 'common.delete')}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


