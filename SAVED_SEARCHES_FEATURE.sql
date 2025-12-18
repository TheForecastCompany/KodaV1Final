-- Schema and helper for "Saved searches & alerts"
-- Run this against your Supabase/Postgres database before using the feature.

-- 1) Table to store saved searches
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  search_type text not null, -- 'fans' | 'musicians' | 'venues' | 'gigs'
  name text not null,
  params jsonb not null default '{}'::jsonb,
  alert_email boolean not null default true,
  alert_in_app boolean not null default true,
  created_at timestamptz not null default now(),
  last_run_at timestamptz
);

create index if not exists saved_searches_user_id_idx
  on public.saved_searches (user_id, search_type);

-- 2) Extend notification_settings with saved-search alert preferences
alter table if exists public.notification_settings
  add column if not exists saved_search_email boolean not null default true,
  add column if not exists saved_search_in_app boolean not null default true;

-- 3) Sketch of a matching function / job
-- You can call this from a Supabase scheduled function (cron) to create
-- notifications when new gigs match saved searches. This is intentionally
-- high-level so you can adapt it to your exact gig schema and filters.
--
-- Example idea (pseudo-SQL):
--   for each saved_search s
--     look at gigs g where g.created_at > coalesce(s.last_run_at, now() - interval '1 day')
--       and g matches s.params (query, location, date range, price range, etc.)
--     insert into notifications (user_id, content, action_url, is_read, created_at, priority)
--       values (..., 'New gigs match your saved search "Indie shows in Brooklyn"', '/search?from=saved&id=...', false, now(), 'normal');
--     update saved_searches set last_run_at = now() where id = s.id;









