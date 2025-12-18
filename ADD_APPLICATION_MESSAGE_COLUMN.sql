-- ============================================
-- ADD MESSAGE COLUMN TO APPLICATIONS TABLE
-- ============================================
-- This script adds a message column to the applications table
-- to allow musicians to include a message with their application
-- Run this in your Supabase SQL Editor
-- ============================================

-- Add the message column to the applications table
ALTER TABLE public.applications
ADD COLUMN IF NOT EXISTS message text NULL;

-- Add a comment to document the column
COMMENT ON COLUMN public.applications.message IS 'Optional message from the musician included with their application';

-- Create an index for full-text search on messages (optional, but useful for searching)
CREATE INDEX IF NOT EXISTS idx_applications_message_search 
ON public.applications 
USING gin(to_tsvector('english', COALESCE(message, '')))
WHERE message IS NOT NULL;

-- ============================================
-- Verification Query
-- ============================================
-- Run this to verify the column was added:
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_schema = 'public'
--   AND table_name = 'applications'
--   AND column_name = 'message';

