// src/components/admin/ContentPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import supabase from '../../supabase';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';

export default function ContentPage() {
  const { formatDateTime } = useDateTimeFormat();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  
  // Site Content state
  const [contentItems, setContentItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ title: '', body: '' });

  const fetchContent = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('content')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      setMessage({ type: 'error', text: `Error fetching content: ${error.message}` });
    } else {
      setContentItems(data);
    }
    setLoading(false);
  }, []);

  // Fetch content items on mount
  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  async function sendContentNotifications(contentId, title, body) {
    try {
      // Get all user IDs (excluding admins)
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('id')
        .eq('is_admin', false);

      if (usersError) {
        console.error('Error fetching users for notifications:', usersError);
        return;
      }

      if (!users || users.length === 0) {
        return;
      }

      // Create notifications for all users
      const notifications = users.map(user => ({
        user_id: user.id,
        type: 'system_update',
        content: title,
        related_id: contentId,
        action_url: null,
        priority: 'high',
        metadata: { content_id: contentId, content_body: body },
        is_read: false
      }));

      const { error: notificationsError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (notificationsError) {
        console.error('Error creating notifications:', notificationsError);
      } else {
        console.log(`Sent ${notifications.length} content notifications`);
      }
    } catch (err) {
      console.error('Error in sendContentNotifications:', err);
    }
  }

  function handleEdit(item) {
    setEditingId(item.id);
    setFormData({ title: item.title, body: item.body });
    setMessage(null);
  }

  function handleCancel() {
    setEditingId(null);
    setFormData({ title: '', body: '' });
    setMessage(null);
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setMessage(null);

    if (!formData.title.trim() || !formData.body.trim()) {
      setMessage({ type: 'error', text: 'Title and Body cannot be empty.' });
      return;
    }

    setLoading(true);
    let res;
    let contentId = editingId;
    
    if (editingId) {
      // Update existing
      res = await supabase
        .from('content')
        .update({ title: formData.title, body: formData.body, updated_at: new Date() })
        .eq('id', editingId);
    } else {
      // Insert new
      res = await supabase
        .from('content')
        .insert([{ title: formData.title, body: formData.body }])
        .select();
      
      // Get the new content ID
      if (res.data && res.data.length > 0) {
        contentId = res.data[0].id;
      }
    }

    if (res.error) {
      setMessage({ type: 'error', text: `Failed to save: ${res.error.message}` });
    } else {
      setMessage({ type: 'success', text: 'Content saved successfully.' });
      
      // Send notifications to all users
      if (contentId) {
        await sendContentNotifications(contentId, formData.title, formData.body);
      }
      
      setEditingId(null);
      setFormData({ title: '', body: '' });
      fetchContent();
    }
    setLoading(false);
  }

  if (loading && contentItems.length === 0) {
    return <div>Loading content...</div>;
  }

  return (
    <div style={{ maxWidth: 800, margin: '2rem auto', padding: '1rem' }}>
      <h1>Manage Site Content</h1>

      {message && (
        <div style={{ color: message.type === 'error' ? 'red' : 'green', marginBottom: '1rem' }}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} style={{ marginBottom: '2rem' }}>
        <h2>{editingId ? 'Edit Content' : 'Add New Content'}</h2>
        <label>
          Title:<br />
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            style={{ width: '100%', padding: '0.5rem', marginBottom: '0.5rem' }}
            required
          />
        </label>
        <label>
          Body:<br />
          <textarea
            name="body"
            value={formData.body}
            onChange={handleChange}
            rows={6}
            style={{ width: '100%', padding: '0.5rem', marginBottom: '0.5rem' }}
            required
          />
        </label>
        <button type="submit" disabled={loading} style={{ marginRight: '1rem' }}>
          {loading ? 'Saving...' : 'Save'}
        </button>
        {editingId && (
          <button type="button" onClick={handleCancel} disabled={loading}>
            Cancel
          </button>
        )}
      </form>

      <h2>Existing Content</h2>
      {contentItems.length === 0 ? (
        <p>No content items found.</p>
      ) : (
        <ul style={{ listStyle: 'none', paddingLeft: 0 }}>
          {contentItems.map(item => (
            <li
              key={item.id}
              style={{
                padding: '1rem',
                border: '1px solid #ccc',
                marginBottom: '1rem',
                borderRadius: 4,
              }}
            >
              <h3>{item.title}</h3>
              <p style={{ whiteSpace: 'pre-wrap' }}>{item.body}</p>
              <small>
                Last updated:{' '}
                {formatDateTime(item.updated_at)}
              </small>
              <br />
              <button onClick={() => handleEdit(item)} style={{ marginTop: '0.5rem' }}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
