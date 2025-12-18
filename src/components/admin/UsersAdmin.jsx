// src/pages/admin/UsersAdmin.jsx
import { useEffect, useState } from "react";
import supabase from "../../supabase";
import { useLanguage } from "../../contexts/LanguageContext";
import { useDateTimeFormat } from "../../utils/dateTimeFormat";
import { t } from "../../utils/translations";

export default function UsersAdmin() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedUserProfile, setSelectedUserProfile] = useState(null);
  const [userGigs, setUserGigs] = useState([]);
  const [userReports, setUserReports] = useState([]);
  const [userActivity, setUserActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    setFetchError(null);
    
    try {
    const { data, error } = await supabase
      .from("profiles")
        .select("id, name, email, updated_at, role, is_banned, is_admin, is_verified, last_active_at, profile_views")
        .order("updated_at", { ascending: false });

      if (error) {
        console.error("Error fetching users:", error);
        setFetchError(error.message || 'Failed to fetch users');
        setUsers([]);
      } else {
        setUsers(data || []);
        if (!data || data.length === 0) {
          console.log("No users found in database");
        }
      }
    } catch (err) {
      console.error("Unexpected error fetching users:", err);
      setFetchError(err.message || 'Unexpected error occurred');
      setUsers([]);
    } finally {
    setLoading(false);
    }
  };

  const openUserProfile = async (userId) => {
    setSelectedUser(userId);
    setIsEditing(false);
    setEditForm({});
    setSaveMessage(null);
    setLoading(true);

    try {
      // Fetch full user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      setSelectedUserProfile(profile);
      
      // Initialize edit form with current profile data
      const socialLinks = profile?.social_links || { twitter: '', website: '', youtube: '', facebook: '', instagram: '' };
      setEditForm({
        name: profile?.name || '',
        email: profile?.email || '',
        phone: profile?.phone || profile?.phone_number || '',
        bio: profile?.bio || '',
        role: profile?.role || 'fan',
        is_admin: profile?.is_admin || false,
        is_verified: profile?.is_verified || false,
        is_sponsored: profile?.is_sponsored || false,
        venue_name: profile?.venue_name || '',
        venue_location: profile?.venue_location || '',
        venue_contact: profile?.venue_contact || '',
        venue_capacity: profile?.venue_capacity || profile?.capacity || '',
        venue_description: profile?.venue_description || '',
        address: profile?.address || profile?.street_address || '',
        street_address: profile?.street_address || profile?.address || '',
        city: profile?.city || '',
        state: profile?.state || '',
        zip_code: profile?.zip_code || '',
        country: profile?.country || '',
        website: profile?.website || '',
        hourly_rate: profile?.hourly_rate || 0,
        genres: profile?.genres || [],
        favorite_genres: profile?.favorite_genres || [],
        instruments: profile?.instruments || [],
        amenities: profile?.amenities || [],
        spotify_url: profile?.spotify_url || '',
        soundcloud_url: profile?.soundcloud_url || '',
        youtube_url: profile?.youtube_url || '',
        social_twitter: socialLinks.twitter || '',
        social_facebook: socialLinks.facebook || '',
        social_instagram: socialLinks.instagram || '',
        social_youtube: socialLinks.youtube || '',
        social_website: socialLinks.website || '',
        latitude: profile?.latitude || '',
        longitude: profile?.longitude || '',
        verification_badge: profile?.verification_badge || '',
        profile_completion_percentage: profile?.profile_completion_percentage || 0,
        avatar_url: profile?.avatar_url || profile?.profile_picture_url || '',
        cover_photo_url: profile?.cover_photo_url || '',
      });

      // Fetch gigs (for venues - gigs have venue_id, not user_id)
      const { data: venue } = await supabase
        .from("venues")
        .select("id")
        .eq("owner_id", userId)
        .maybeSingle();

      if (venue) {
    const { data: gigs } = await supabase
      .from("gigs")
          .select("id, title, datetime, min_price, max_price, status, applications_open")
          .eq("venue_id", venue.id)
      .order("datetime", { ascending: false });
    setUserGigs(gigs || []);
      } else {
        setUserGigs([]);
      }

      // Fetch applications (for musicians)
      if (profile?.role === 'musician') {
        const { data: applications } = await supabase
          .from("applications")
          .select("id, gig_id, status, applied_at, proposed_price, gigs!inner(title, datetime)")
          .eq("musician_id", userId)
          .order("applied_at", { ascending: false })
          .limit(10);
        setUserGigs(applications?.map(app => ({
          id: app.id,
          title: `Application: ${app.gigs?.title || 'Unknown'}`,
          datetime: app.gigs?.datetime,
          status: app.status,
          proposed_price: app.proposed_price,
        })) || []);
      }

    // Fetch reports
    const { data: reports } = await supabase
      .from("reports")
        .select("id, reason, created_at, status, severity, reporter_id, reporter:profiles!reports_reporter_id_fkey(name, email)")
      .eq("reported_user_id", userId)
      .order("created_at", { ascending: false });

    setUserReports(reports || []);

      // Fetch user activity logs
      const { data: activity } = await supabase
        .from("user_activity_log")
        .select("id, action, details, created_at, ip_address")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      setUserActivity(activity || []);

    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setLoading(false);
    }
  };

  const banUser = async (userId) => {
    const reason = window.prompt(t(language, 'admin.banReason') || 'Enter ban reason:');
    if (!reason) return;

    if (!window.confirm(t(language, 'admin.confirmBanUser'))) return;

    const { error } = await supabase
      .from("profiles")
      .update({ 
        is_banned: true,
        ban_reason: reason,
        banned_at: new Date().toISOString()
      })
      .eq("id", userId);

    if (error) {
      console.error("Error banning user:", error);
      alert(t(language, 'admin.errorBanningUser') || 'Error banning user');
    } else {
      alert(t(language, 'admin.userBanned'));
      fetchUsers();
      if (selectedUser === userId) {
        openUserProfile(userId);
      }
    }
  };

  const unbanUser = async (userId) => {
    if (!window.confirm(t(language, 'admin.confirmUnbanUser') || 'Unban this user?')) return;

    const { error } = await supabase
      .from("profiles")
      .update({ 
        is_banned: false,
        ban_reason: null,
        banned_at: null
      })
      .eq("id", userId);

    if (error) {
      console.error("Error unbanning user:", error);
      alert(t(language, 'admin.errorUnbanningUser') || 'Error unbanning user');
    } else {
      alert(t(language, 'admin.userUnbanned') || 'User unbanned');
      fetchUsers();
      if (selectedUser === userId) {
        openUserProfile(userId);
      }
    }
  };

  const deleteUser = async (userId) => {
    if (!window.confirm(t(language, 'admin.confirmDeleteUser'))) return;

    const { error } = await supabase
      .from("profiles")
      .delete()
      .eq("id", userId);

    if (error) console.error("Error deleting user:", error);
    else {
      alert(t(language, 'admin.userDeleted'));
      setSelectedUser(null);
      fetchUsers();
    }
  };

  const startEditing = () => {
    setIsEditing(true);
    setSaveMessage(null);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setSaveMessage(null);
      // Reset form to current profile data
      if (selectedUserProfile) {
        const socialLinks = selectedUserProfile?.social_links || { twitter: '', website: '', youtube: '', facebook: '', instagram: '' };
        setEditForm({
          name: selectedUserProfile?.name || '',
          email: selectedUserProfile?.email || '',
          phone: selectedUserProfile?.phone || selectedUserProfile?.phone_number || '',
          bio: selectedUserProfile?.bio || '',
          role: selectedUserProfile?.role || 'fan',
          is_admin: selectedUserProfile?.is_admin || false,
          is_verified: selectedUserProfile?.is_verified || false,
          is_sponsored: selectedUserProfile?.is_sponsored || false,
          venue_name: selectedUserProfile?.venue_name || '',
          venue_location: selectedUserProfile?.venue_location || '',
          venue_contact: selectedUserProfile?.venue_contact || '',
          venue_capacity: selectedUserProfile?.venue_capacity || selectedUserProfile?.capacity || '',
          venue_description: selectedUserProfile?.venue_description || '',
          address: selectedUserProfile?.address || selectedUserProfile?.street_address || '',
          street_address: selectedUserProfile?.street_address || selectedUserProfile?.address || '',
          city: selectedUserProfile?.city || '',
          state: selectedUserProfile?.state || '',
          zip_code: selectedUserProfile?.zip_code || '',
          country: selectedUserProfile?.country || '',
          website: selectedUserProfile?.website || '',
          hourly_rate: selectedUserProfile?.hourly_rate || 0,
          genres: selectedUserProfile?.genres || [],
          favorite_genres: selectedUserProfile?.favorite_genres || [],
          instruments: selectedUserProfile?.instruments || [],
          amenities: selectedUserProfile?.amenities || [],
          spotify_url: selectedUserProfile?.spotify_url || '',
          soundcloud_url: selectedUserProfile?.soundcloud_url || '',
          youtube_url: selectedUserProfile?.youtube_url || '',
          social_twitter: socialLinks.twitter || '',
          social_facebook: socialLinks.facebook || '',
          social_instagram: socialLinks.instagram || '',
          social_youtube: socialLinks.youtube || '',
          social_website: socialLinks.website || '',
          latitude: selectedUserProfile?.latitude || '',
          longitude: selectedUserProfile?.longitude || '',
          verification_badge: selectedUserProfile?.verification_badge || '',
          profile_completion_percentage: selectedUserProfile?.profile_completion_percentage || 0,
          avatar_url: selectedUserProfile?.avatar_url || selectedUserProfile?.profile_picture_url || '',
          cover_photo_url: selectedUserProfile?.cover_photo_url || '',
        });
      }
  };

  const handleFormChange = (field, value) => {
    setEditForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const saveProfile = async () => {
    if (!selectedUser) return;

    setSaving(true);
    setSaveMessage(null);

    try {
      // Prepare update data
      const socialLinks = {
        twitter: editForm.social_twitter || '',
        website: editForm.social_website || editForm.website || '',
        youtube: editForm.social_youtube || editForm.youtube_url || '',
        facebook: editForm.social_facebook || '',
        instagram: editForm.social_instagram || '',
      };

      const updateData = {
        name: editForm.name || null,
        email: editForm.email || null,
        phone: editForm.phone || null,
        phone_number: editForm.phone || null,
        bio: editForm.bio || null,
        role: editForm.role || 'fan',
        is_admin: editForm.is_admin || false,
        is_verified: editForm.is_verified || false,
        is_sponsored: editForm.is_sponsored || false,
        venue_name: editForm.venue_name || null,
        venue_location: editForm.venue_location || null,
        venue_contact: editForm.venue_contact || null,
        venue_capacity: editForm.venue_capacity ? parseInt(editForm.venue_capacity) : null,
        capacity: editForm.venue_capacity ? parseInt(editForm.venue_capacity) : null,
        venue_description: editForm.venue_description || null,
        address: editForm.address || editForm.street_address || null,
        street_address: editForm.street_address || editForm.address || null,
        city: editForm.city || null,
        state: editForm.state || null,
        zip_code: editForm.zip_code || null,
        country: editForm.country || null,
        website: editForm.website || null,
        hourly_rate: editForm.hourly_rate ? parseFloat(editForm.hourly_rate) : null,
        genres: Array.isArray(editForm.genres) ? editForm.genres : [],
        favorite_genres: Array.isArray(editForm.favorite_genres) ? editForm.favorite_genres : [],
        instruments: Array.isArray(editForm.instruments) ? editForm.instruments : [],
        amenities: Array.isArray(editForm.amenities) ? editForm.amenities : [],
        spotify_url: editForm.spotify_url || null,
        soundcloud_url: editForm.soundcloud_url || null,
        youtube_url: editForm.youtube_url || null,
        social_links: socialLinks,
        latitude: editForm.latitude ? parseFloat(editForm.latitude) : null,
        longitude: editForm.longitude ? parseFloat(editForm.longitude) : null,
        verification_badge: editForm.verification_badge || null,
        profile_completion_percentage: editForm.profile_completion_percentage ? parseInt(editForm.profile_completion_percentage) : null,
        avatar_url: editForm.avatar_url || null,
        profile_picture_url: editForm.avatar_url || null,
        cover_photo_url: editForm.cover_photo_url || null,
        updated_at: new Date().toISOString(),
      };

      // Remove null/empty values but keep false booleans and empty arrays
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === null || updateData[key] === '') {
          delete updateData[key];
        }
      });

      const { error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", selectedUser);

      if (error) {
        console.error("Error updating profile:", error);
        setSaveMessage({ type: 'error', text: t(language, 'admin.errorUpdatingProfile') || `Error: ${error.message}` });
      } else {
        setSaveMessage({ type: 'success', text: t(language, 'admin.profileUpdated') || 'Profile updated successfully!' });
        setIsEditing(false);
        // Refresh the profile data
        await openUserProfile(selectedUser);
        fetchUsers();
      }
    } catch (error) {
      console.error("Error saving profile:", error);
      setSaveMessage({ type: 'error', text: t(language, 'admin.errorUpdatingProfile') || `Error: ${error.message}` });
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users.filter(user => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    
    // Search across all visible fields
    const email = (user.email || '').toLowerCase();
    const name = (user.name || '').toLowerCase();
    const role = (user.role || '').toLowerCase();
    const id = (user.id || '').toLowerCase();
    const isBanned = user.is_banned ? 'banned' : 'active';
    const isAdmin = user.is_admin ? 'admin' : '';
    const isVerified = user.is_verified ? 'verified' : '';
    const profileViews = (user.profile_views || 0).toString();
    const lastActive = user.last_active_at ? formatDateTime(user.last_active_at).toLowerCase() : '';
    
    return email.includes(query) || 
           name.includes(query) || 
           role.includes(query) ||
           id.includes(query) ||
           isBanned.includes(query) ||
           isAdmin.includes(query) ||
           isVerified.includes(query) ||
           profileViews.includes(query) ||
           lastActive.includes(query);
  });

  if (loading && users.length === 0) {
  return (
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-primary)' }}>
        <p>{t(language, 'admin.loadingUsers')}</p>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: 'var(--appearance-font-family)', padding: '1rem' }}>
      {/* User list */}
      <div style={{ width: '100%', padding: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, color: 'var(--text-primary)' }}>
            {t(language, 'admin.users')} ({filteredUsers.length})
          </h1>
          <button
            onClick={fetchUsers}
            style={{
              padding: '0.5rem 1rem',
              background: 'var(--brand-orange)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '0.9rem'
            }}
            title="Refresh users list"
          >
            🔄
          </button>
        </div>

        {fetchError && (
          <div style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            background: '#ffebee',
            color: '#c62828',
            borderRadius: '8px',
            border: '1px solid #f44336',
            fontSize: '0.9rem'
          }}>
            <strong>Error:</strong> {fetchError}
            <button
              onClick={fetchUsers}
              style={{
                marginLeft: '0.5rem',
                padding: '0.25rem 0.5rem',
                background: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.85rem'
              }}
            >
              Retry
            </button>
          </div>
        )}
        
        <input
          type="text"
          placeholder={t(language, 'admin.searchUsers') || 'Search users...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '0.5rem',
            marginBottom: '1rem',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        />

        {filteredUsers.length === 0 && !loading ? (
          <div style={{ 
            padding: '2rem', 
            textAlign: 'center', 
            color: 'var(--text-secondary)',
            background: 'var(--bg-elevated)',
            borderRadius: '8px',
            border: '1px solid var(--border-color)'
          }}>
            {searchQuery ? (
              <p>No users found matching "{searchQuery}"</p>
            ) : (
              <p>{users.length === 0 ? 'No users found in database' : 'No users match your search'}</p>
            )}
          </div>
        ) : (
          <div style={{ 
            background: 'var(--bg-elevated)', 
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            overflow: 'hidden',
            maxHeight: '70vh',
            overflowY: 'auto'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: 'var(--bg-secondary)', position: 'sticky', top: 0, zIndex: 10 }}>
                <tr>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.name')}
                  </th>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.email')}
                  </th>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'common.role')}
                  </th>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'admin.status')}
                  </th>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'admin.profileViews')}
                  </th>
                  <th style={{ 
                    padding: '0.75rem', 
                    textAlign: 'left', 
                    fontWeight: 'bold',
                    color: 'var(--text-primary)',
                    borderBottom: '2px solid var(--border-color)',
                    fontSize: '0.9rem'
                  }}>
                    {t(language, 'admin.lastActive') || 'Last Active'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr
              key={user.id}
              onClick={() => openUserProfile(user.id)}
                    style={{
                      cursor: 'pointer',
                      background: selectedUser === user.id ? 'var(--bg-tertiary)' : 'transparent',
                      transition: 'background 0.2s ease',
                      borderBottom: '1px solid var(--border-color)'
                    }}
                    onMouseEnter={(e) => {
                      if (selectedUser !== user.id) e.currentTarget.style.background = 'var(--bg-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      if (selectedUser !== user.id) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>
                      <div style={{ fontWeight: 'bold' }}>
                        {user.name || 'N/A'}
                        {user.is_banned && <span style={{ color: '#f44336', marginLeft: '0.5rem' }}>🚫</span>}
                        {user.is_admin && <span style={{ color: '#4caf50', marginLeft: '0.5rem' }}>👑</span>}
                        {user.is_verified && <span style={{ color: '#2196f3', marginLeft: '0.5rem' }}>✓</span>}
                      </div>
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>
                      {user.email || 'N/A'}
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>
                      {user.role || 'N/A'}
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        {user.is_banned && (
                          <span style={{
                            padding: '0.25rem 0.5rem',
                            background: '#ffebee',
                            color: '#c62828',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 'bold'
                          }}>
                            Banned
                          </span>
                        )}
                        {user.is_admin && (
                          <span style={{
                            padding: '0.25rem 0.5rem',
                            background: '#e8f5e9',
                            color: '#2e7d32',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 'bold'
                          }}>
                            Admin
                          </span>
                        )}
                        {user.is_verified && (
                          <span style={{
                            padding: '0.25rem 0.5rem',
                            background: '#e3f2fd',
                            color: '#1565c0',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 'bold'
                          }}>
                            Verified
                          </span>
                        )}
                        {!user.is_banned && !user.is_admin && !user.is_verified && (
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Active</span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>
                      {user.profile_views || 0}
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                      {user.last_active_at ? formatDateTime(user.last_active_at) : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {selectedUser && selectedUserProfile && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '2rem'
          }}
          onClick={() => {
            if (!isEditing) {
              setSelectedUser(null);
              setSelectedUserProfile(null);
              setIsEditing(false);
              setEditForm({});
              setSaveMessage(null);
            }
          }}
        >
          <div 
            style={{
              background: 'var(--bg-elevated)',
              borderRadius: '16px',
              padding: '2rem',
              maxWidth: '900px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              border: '1px solid var(--border-color)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {loading && selectedUser ? (
              <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-primary)' }}>
                {t(language, 'admin.loading')}
              </p>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, color: 'var(--text-primary)' }}>
                    {t(language, 'admin.userProfile')} - {selectedUserProfile.name || selectedUserProfile.email || 'User'}
                  </h2>
                  {!isEditing && (
                    <button
                      onClick={() => {
                        setSelectedUser(null);
                        setSelectedUserProfile(null);
                        setIsEditing(false);
                        setEditForm({});
                        setSaveMessage(null);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        fontSize: '1.5rem',
                        cursor: 'pointer',
                        color: 'var(--text-secondary)',
                        padding: '0.25rem 0.5rem',
                        lineHeight: 1
                      }}
                      title="Close"
                    >
                      ×
                    </button>
                  )}
                </div>

            <div style={{ 
              background: 'var(--bg-elevated)', 
              padding: '1.5rem', 
              borderRadius: '12px', 
              marginBottom: '1rem',
              border: '1px solid var(--border-color)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', margin: 0, color: 'var(--text-primary)' }}>
                  {t(language, 'admin.profileInformation')}
                </h3>
                {!isEditing ? (
                  <button
                    onClick={startEditing}
                    style={{
                      padding: '0.5rem 1rem',
                      background: 'var(--brand-orange)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      fontSize: '0.9rem'
                    }}
                  >
                    {t(language, 'common.edit')}
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={saveProfile}
                      disabled={saving}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#4caf50',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: saving ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold',
                        fontSize: '0.9rem',
                        opacity: saving ? 0.6 : 1
                      }}
                    >
                      {saving ? t(language, 'common.saving') : t(language, 'common.save')}
                    </button>
                    <button
                      onClick={cancelEditing}
                      disabled={saving}
                      style={{
                        padding: '0.5rem 1rem',
                        background: '#757575',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: saving ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold',
                        fontSize: '0.9rem',
                        opacity: saving ? 0.6 : 1
                      }}
                    >
                      {t(language, 'common.cancel')}
                    </button>
                  </div>
                )}
              </div>

              {saveMessage && (
                <div style={{
                  padding: '0.75rem',
                  marginBottom: '1rem',
                  borderRadius: '8px',
                  background: saveMessage.type === 'success' ? '#e8f5e9' : '#ffebee',
                  color: saveMessage.type === 'success' ? '#2e7d32' : '#c62828',
                  border: `1px solid ${saveMessage.type === 'success' ? '#4caf50' : '#f44336'}`
                }}>
                  {saveMessage.text}
                </div>
              )}

              {isEditing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.name')}
                      </span>
                      <input
                        type="text"
                        value={editForm.name || ''}
                        onChange={(e) => handleFormChange('name', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.email')}
                      </span>
                      <input
                        type="email"
                        value={editForm.email || ''}
                        onChange={(e) => handleFormChange('email', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.phone')}
                      </span>
                      <input
                        type="tel"
                        value={editForm.phone || ''}
                        onChange={(e) => handleFormChange('phone', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.role')}
                      </span>
                      <select
                        value={editForm.role || 'fan'}
                        onChange={(e) => handleFormChange('role', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      >
                        <option value="fan">Fan</option>
                        <option value="musician">Musician</option>
                        <option value="venue">Venue</option>
                      </select>
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.hourlyRate') || 'Hourly Rate'}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={editForm.hourly_rate || 0}
                        onChange={(e) => handleFormChange('hourly_rate', parseFloat(e.target.value) || 0)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editForm.is_admin || false}
                        onChange={(e) => handleFormChange('is_admin', e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                        {t(language, 'admin.isAdmin') || 'Is Admin'}
                      </span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editForm.is_verified || false}
                        onChange={(e) => handleFormChange('is_verified', e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                        {t(language, 'admin.isVerified') || 'Is Verified'}
                      </span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editForm.is_sponsored || false}
                        onChange={(e) => handleFormChange('is_sponsored', e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                        {t(language, 'admin.isSponsored') || 'Is Sponsored'}
                      </span>
                    </label>
                  </div>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      {t(language, 'common.bio')}
                    </span>
                    <textarea
                      value={editForm.bio || ''}
                      onChange={(e) => handleFormChange('bio', e.target.value)}
                      rows={4}
                      style={{
                        padding: '0.5rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        resize: 'vertical'
                      }}
                    />
                  </label>

                  {(editForm.role === 'venue') && (
                    <>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.venueName') || 'Venue Name'}
                        </span>
                        <input
                          type="text"
                          value={editForm.venue_name || ''}
                          onChange={(e) => handleFormChange('venue_name', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.venueLocation') || 'Venue Location'}
                        </span>
                        <input
                          type="text"
                          value={editForm.venue_location || ''}
                          onChange={(e) => handleFormChange('venue_location', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.venueContact') || 'Venue Contact'}
                        </span>
                        <input
                          type="text"
                          value={editForm.venue_contact || ''}
                          onChange={(e) => handleFormChange('venue_contact', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.venueCapacity') || 'Venue Capacity'}
                        </span>
                        <input
                          type="number"
                          value={editForm.venue_capacity || ''}
                          onChange={(e) => handleFormChange('venue_capacity', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.venueDescription') || 'Venue Description'}
                        </span>
                        <textarea
                          value={editForm.venue_description || ''}
                          onChange={(e) => handleFormChange('venue_description', e.target.value)}
                          rows={3}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)',
                            resize: 'vertical'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.amenities') || 'Amenities'} ({t(language, 'admin.commaSeparated') || 'Comma-separated'})
                        </span>
                        <input
                          type="text"
                          value={Array.isArray(editForm.amenities) ? editForm.amenities.join(', ') : (editForm.amenities || '')}
                          onChange={(e) => {
                            const amenitiesArray = e.target.value.split(',').map(a => a.trim()).filter(a => a);
                            handleFormChange('amenities', amenitiesArray);
                          }}
                          placeholder="Parking, WiFi, Bar"
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>
                    </>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.address')} / {t(language, 'admin.streetAddress') || 'Street Address'}
                      </span>
                      <input
                        type="text"
                        value={editForm.address || editForm.street_address || ''}
                        onChange={(e) => {
                          handleFormChange('address', e.target.value);
                          handleFormChange('street_address', e.target.value);
                        }}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.city')}
                      </span>
                      <input
                        type="text"
                        value={editForm.city || ''}
                        onChange={(e) => handleFormChange('city', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.state')}
                      </span>
                      <input
                        type="text"
                        value={editForm.state || ''}
                        onChange={(e) => handleFormChange('state', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.zipCode')}
                      </span>
                      <input
                        type="text"
                        value={editForm.zip_code || ''}
                        onChange={(e) => handleFormChange('zip_code', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.country')}
                      </span>
                      <input
                        type="text"
                        value={editForm.country || ''}
                        onChange={(e) => handleFormChange('country', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'common.website')}
                      </span>
                      <input
                        type="url"
                        value={editForm.website || ''}
                        onChange={(e) => handleFormChange('website', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.latitude') || 'Latitude'}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={editForm.latitude || ''}
                        onChange={(e) => handleFormChange('latitude', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.longitude') || 'Longitude'}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={editForm.longitude || ''}
                        onChange={(e) => handleFormChange('longitude', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>
                  </div>

                  <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-primary)', fontWeight: 'bold' }}>
                      {t(language, 'admin.socialLinks') || 'Social Links'}
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          Twitter
                        </span>
                        <input
                          type="url"
                          value={editForm.social_twitter || ''}
                          onChange={(e) => handleFormChange('social_twitter', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          Facebook
                        </span>
                        <input
                          type="url"
                          value={editForm.social_facebook || ''}
                          onChange={(e) => handleFormChange('social_facebook', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          Instagram
                        </span>
                        <input
                          type="url"
                          value={editForm.social_instagram || ''}
                          onChange={(e) => handleFormChange('social_instagram', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          YouTube
                        </span>
                        <input
                          type="url"
                          value={editForm.social_youtube || editForm.youtube_url || ''}
                          onChange={(e) => {
                            handleFormChange('social_youtube', e.target.value);
                            handleFormChange('youtube_url', e.target.value);
                          }}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-primary)', fontWeight: 'bold' }}>
                      {t(language, 'admin.musicPlatforms') || 'Music Platforms'}
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          Spotify URL
                        </span>
                        <input
                          type="url"
                          value={editForm.spotify_url || ''}
                          onChange={(e) => handleFormChange('spotify_url', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          SoundCloud URL
                        </span>
                        <input
                          type="url"
                          value={editForm.soundcloud_url || ''}
                          onChange={(e) => handleFormChange('soundcloud_url', e.target.value)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.avatarUrl') || 'Avatar URL'}
                      </span>
                      <input
                        type="url"
                        value={editForm.avatar_url || ''}
                        onChange={(e) => handleFormChange('avatar_url', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.coverPhotoUrl') || 'Cover Photo URL'}
                      </span>
                      <input
                        type="url"
                        value={editForm.cover_photo_url || ''}
                        onChange={(e) => handleFormChange('cover_photo_url', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.verificationBadge') || 'Verification Badge'}
                      </span>
                      <input
                        type="text"
                        value={editForm.verification_badge || ''}
                        onChange={(e) => handleFormChange('verification_badge', e.target.value)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {t(language, 'admin.profileCompletion') || 'Profile Completion %'}
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={editForm.profile_completion_percentage || 0}
                        onChange={(e) => handleFormChange('profile_completion_percentage', parseInt(e.target.value) || 0)}
                        style={{
                          padding: '0.5rem',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                    </label>
                  </div>

                  {(editForm.role === 'musician' || editForm.role === 'fan') && (
                    <>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'common.genres')} ({t(language, 'admin.commaSeparated') || 'Comma-separated'})
                        </span>
                        <input
                          type="text"
                          value={Array.isArray(editForm.genres) ? editForm.genres.join(', ') : (editForm.genres || '')}
                          onChange={(e) => {
                            const genresArray = e.target.value.split(',').map(g => g.trim()).filter(g => g);
                            handleFormChange('genres', genresArray);
                          }}
                          placeholder="Rock, Jazz, Blues"
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>

                      {editForm.role === 'musician' && (
                        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                            {t(language, 'common.instruments')} ({t(language, 'admin.commaSeparated') || 'Comma-separated'})
                          </span>
                          <input
                            type="text"
                            value={Array.isArray(editForm.instruments) ? editForm.instruments.join(', ') : (editForm.instruments || '')}
                            onChange={(e) => {
                              const instrumentsArray = e.target.value.split(',').map(i => i.trim()).filter(i => i);
                              handleFormChange('instruments', instrumentsArray);
                            }}
                            placeholder="Guitar, Piano, Drums"
                            style={{
                              padding: '0.5rem',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              background: 'var(--bg-primary)',
                              color: 'var(--text-primary)'
                            }}
                          />
                        </label>
                      )}

                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          {t(language, 'admin.favoriteGenres') || 'Favorite Genres'} ({t(language, 'admin.commaSeparated') || 'Comma-separated'})
                        </span>
                        <input
                          type="text"
                          value={Array.isArray(editForm.favorite_genres) ? editForm.favorite_genres.join(', ') : (editForm.favorite_genres || '')}
                          onChange={(e) => {
                            const favoriteGenresArray = e.target.value.split(',').map(g => g.trim()).filter(g => g);
                            handleFormChange('favorite_genres', favoriteGenresArray);
                          }}
                          placeholder="Rock, Jazz, Blues"
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </label>
                    </>
                  )}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.name')}:</strong>
                    <div style={{ color: 'var(--text-primary)' }}>{selectedUserProfile.name || 'N/A'}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.email')}:</strong>
                    <div style={{ color: 'var(--text-primary)' }}>{selectedUserProfile.email || 'N/A'}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.role')}:</strong>
                    <div style={{ color: 'var(--text-primary)' }}>{selectedUserProfile.role || 'N/A'}</div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.status')}:</strong>
                    <div style={{ color: 'var(--text-primary)' }}>
                      {selectedUserProfile.is_banned ? '🚫 Banned' : '✅ Active'}
                      {selectedUserProfile.is_admin && ' 👑 Admin'}
                      {selectedUserProfile.is_verified && ' ✓ Verified'}
                    </div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.profileViews')}:</strong>
                    <div style={{ color: 'var(--text-primary)' }}>{selectedUserProfile.profile_views || 0}</div>
                  </div>
                <div>
                  <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.updatedAt') || 'Updated At'}:</strong>
                  <div style={{ color: 'var(--text-primary)' }}>
                    {selectedUserProfile.updated_at ? formatDateTime(selectedUserProfile.updated_at) : 'N/A'}
                  </div>
                </div>
                  {selectedUserProfile.bio && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'common.bio')}:</strong>
                      <div style={{ color: 'var(--text-primary)', marginTop: '0.25rem' }}>{selectedUserProfile.bio}</div>
                    </div>
                  )}
                  {selectedUserProfile.venue_name && (
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.venueName')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>{selectedUserProfile.venue_name}</div>
                    </div>
                  )}
                  {selectedUserProfile.hourly_rate && (
                    <div>
                      <strong style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.hourlyRate')}:</strong>
                      <div style={{ color: 'var(--text-primary)' }}>${selectedUserProfile.hourly_rate}</div>
                    </div>
                  )}
                </div>
              )}

              {selectedUserProfile.is_banned && selectedUserProfile.ban_reason && (
                <div style={{ 
                  padding: '0.75rem', 
                  background: '#ffebee', 
                  borderRadius: '8px', 
                  marginTop: '1rem',
                  border: '1px solid #f44336'
                }}>
                  <strong>Ban Reason:</strong> {selectedUserProfile.ban_reason}
                  {selectedUserProfile.banned_at && (
                    <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                      Banned on: {formatDateTime(selectedUserProfile.banned_at)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '0.75rem', color: 'var(--text-primary)' }}>
                {selectedUserProfile.role === 'venue' ? t(language, 'admin.gigs') : t(language, 'admin.applications')} ({userGigs.length})
              </h3>
              {userGigs.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.noGigs')}</p>
              ) : (
                <div style={{ 
                  background: 'var(--bg-elevated)', 
                  padding: '1rem', 
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  maxHeight: '200px',
                  overflowY: 'auto'
                }}>
                {userGigs.map((gig) => (
                    <div key={gig.id} style={{ padding: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                      <strong>{gig.title}</strong>
                      {gig.datetime && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {formatDateTime(gig.datetime)}
                      </div>}
                      {gig.status && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Status: {gig.status}
                      </div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '0.75rem', color: 'var(--text-primary)' }}>
                {t(language, 'admin.reports')} ({userReports.length})
              </h3>
              {userReports.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>{t(language, 'admin.noReports')}</p>
              ) : (
                <div style={{ 
                  background: 'var(--bg-elevated)', 
                  padding: '1rem', 
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  maxHeight: '200px',
                  overflowY: 'auto'
                }}>
                {userReports.map((report) => (
                    <div key={report.id} style={{ padding: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                      <strong>{report.reason}</strong>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {formatDateTime(report.created_at)} • {report.status} • {report.severity}
                      </div>
                      {report.reporter && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          Reporter: {report.reporter.name || report.reporter.email}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {userActivity.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '0.75rem', color: 'var(--text-primary)' }}>
                  {t(language, 'admin.recentActivity')} ({userActivity.length})
                </h3>
                <div style={{ 
                  background: 'var(--bg-elevated)', 
                  padding: '1rem', 
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  maxHeight: '200px',
                  overflowY: 'auto'
                }}>
                  {userActivity.map((activity) => (
                    <div key={activity.id} style={{ padding: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                      <strong>{activity.action}</strong>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {formatDateTime(activity.created_at)}
                        {activity.ip_address && ` • IP: ${activity.ip_address}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
              {selectedUserProfile.is_banned ? (
                <button
                  onClick={() => unbanUser(selectedUser)}
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: '#4caf50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {t(language, 'admin.unbanUser') || 'Unban User'}
                </button>
              ) : (
              <button
                onClick={() => banUser(selectedUser)}
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: '#ff9800',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
              >
                {t(language, 'admin.banUser')}
              </button>
              )}
              <button
                onClick={() => deleteUser(selectedUser)}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: '#f44336',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                {t(language, 'admin.deleteUser')}
              </button>
            </div>
          </>
        )}
      </div>
        </div>
      )}
    </div>
  );
}
