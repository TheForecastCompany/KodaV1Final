# Missing Database Features

This document lists features implemented in the React components that are missing from the Supabase database schema.

## 1. **availabilities Table** ❌ MISSING

**Location:** `src/components/calendar/calendar.jsx`

**Usage:**
- Calendar component creates, reads, and deletes availability blocks
- Used to mark time slots as "available" or "blocked" for users
- Fields referenced:
  - `id` (uuid)
  - `user_id` (uuid)
  - `role` (text) - user's role
  - `start_time` (timestamp)
  - `end_time` (timestamp)
  - `type` (text) - 'available' or 'blocked'

**Required Schema:**
```sql
CREATE TABLE public.availabilities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role text,
  start_time timestamp with time zone NOT NULL,
  end_time timestamp with time zone NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['available'::text, 'blocked'::text])),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT availabilities_pkey PRIMARY KEY (id),
  CONSTRAINT availabilities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
```

---

## 2. **saved_searches Table - Missing Columns** ⚠️ PARTIAL

**Location:** `src/utils/savedSearches.js`

**Current Schema Issues:**
- Schema has `filters` (jsonb) but code uses `params` (jsonb)
- Schema is missing `alert_email` (boolean)
- Schema is missing `alert_in_app` (boolean)

**Code References:**
- `params` - search parameters stored as JSON
- `alert_email` - whether to send email alerts for new matches
- `alert_in_app` - whether to send in-app notifications for new matches

**Required Changes:**
```sql
-- Add missing columns to saved_searches table
ALTER TABLE public.saved_searches 
  ADD COLUMN IF NOT EXISTS params jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS alert_email boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS alert_in_app boolean DEFAULT true;

-- Optionally rename filters to params if filters is not used elsewhere
-- ALTER TABLE public.saved_searches RENAME COLUMN filters TO params;
```

---

## 3. **user_onboarding Table** ✅ IMPLEMENTED

**Location:** `src/contexts/OnboardingContext.jsx`

**Status:** ✅ **Now uses database instead of localStorage**

**Implementation:**
- Data now stored in `user_onboarding` table
- Tracks:
  - `seen_tours` - which guided tours user has seen (pageKey → boolean)
  - `checklist_progress` - onboarding checklist completion (roleKey → { checklistKey: { completed: boolean } })
  - `checklist_dismissed` - whether completion screen was dismissed (roleKey → boolean)
- Features:
  - Auto-creates record on first load if none exists
  - Debounced saves (500ms) to avoid excessive database writes
  - Cross-device sync enabled
  - Row-level security policies in place

**SQL Migration File:**
- See `CREATE_USER_ONBOARDING_TABLE.sql` for the complete schema with RLS policies

**Required Schema:**
```sql
CREATE TABLE public.user_onboarding (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  seen_tours jsonb DEFAULT '{}'::jsonb,
  checklist_progress jsonb DEFAULT '{}'::jsonb,
  checklist_dismissed jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_onboarding_pkey PRIMARY KEY (id),
  CONSTRAINT user_onboarding_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);
```

---

## 4. **videos Table - Missing Fields** ⚠️ PARTIAL

**Location:** `src/components/VideoFeed/VideoFeed.jsx`

**Current Schema:**
- Has: `id`, `musician_id`, `title`, `src`, `description`, `created_at`, `updated_at`, `is_deleted`

**Code Usage:**
- Component fetches videos but may need additional fields for:
  - Video metadata (duration, thumbnail, etc.)
  - View counts
  - Likes/favorites
  - Comments

**Status:** Basic functionality works, but may need enhancement for full video feed features.

---

## Summary

### Critical (App will break):
1. ✅ **availabilities** table - Required for calendar availability feature

### Important (Features partially broken):
2. ⚠️ **saved_searches** - Missing `params`, `alert_email`, `alert_in_app` columns

### Optional (Works but could be improved):
3. ✅ **user_onboarding** - ✅ **IMPLEMENTED** - Now uses database
4. ⚠️ **videos** - Basic functionality works, may need additional fields

---

## Priority Recommendations

1. **HIGH PRIORITY:** Create `availabilities` table - calendar feature will fail without it
2. **MEDIUM PRIORITY:** Add missing columns to `saved_searches` table
3. ✅ **COMPLETED:** Migrated onboarding data from localStorage to database

