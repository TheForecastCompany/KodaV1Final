// src/utils/savedSearches.js
import supabase from '../supabase';

/**
 * Save a search definition for the current user.
 *
 * Expects a `saved_searches` table with:
 * - id (uuid, primary key, default gen_random_uuid())
 * - user_id (uuid, FK to auth.users)
 * - search_type (text) — 'fans' | 'musicians' | 'venues' | 'gigs'
 * - name (text)
 * - params (jsonb)
 * - alert_email (boolean)
 * - alert_in_app (boolean)
 * - created_at (timestamptz)
 */
export async function saveSearch({
  userId,
  searchType,
  name,
  params,
  alertEmail = true,
  alertInApp = true,
}) {
  if (!userId) {
    throw new Error('User must be logged in to save a search.');
  }
  if (!searchType) {
    throw new Error('searchType is required.');
  }

  // Extract query from params - it could be in params.query or params itself might be the query string
  const searchQuery = params?.query || (typeof params === 'string' ? params : '') || '';
  
  if (!searchQuery || !searchQuery.trim()) {
    throw new Error('Search query is required.');
  }

  const { data, error } = await supabase
    .from('saved_searches')
    .insert([
      {
        user_id: userId,
        search_type: searchType,
        search_query: searchQuery.trim(),
        name: name || `${searchType} search`,
        params: params || {},
        alert_email: alertEmail,
        alert_in_app: alertInApp,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error('Error saving search:', error);
    throw new Error(error.message || 'Failed to save search.');
  }

  return data;
}

export async function fetchSavedSearches(userId) {
  if (!userId) return [];

  const { data, error } = await supabase
    .from('saved_searches')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching saved searches:', error);
    return [];
  }

  return data || [];
}

export async function deleteSavedSearch(userId, id) {
  if (!userId || !id) return;

  const { error } = await supabase
    .from('saved_searches')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);

  if (error) {
    console.error('Error deleting saved search:', error);
    throw new Error(error.message || 'Failed to delete saved search.');
  }
}








