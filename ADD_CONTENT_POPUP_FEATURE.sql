-- ============================================
-- ADD CONTENT POPUP FEATURE
-- ============================================
-- This script adds support for content popups
-- Run this in your Supabase SQL Editor
-- ============================================

-- Add dismissed_content_ids column to user_settings if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_settings' 
    AND column_name = 'dismissed_content_ids'
  ) THEN
    ALTER TABLE user_settings 
    ADD COLUMN dismissed_content_ids uuid[] DEFAULT '{}'::uuid[];
  END IF;
END $$;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_user_settings_dismissed_content 
ON user_settings USING gin(dismissed_content_ids);

-- Add comment
COMMENT ON COLUMN user_settings.dismissed_content_ids IS 'Array of content IDs that the user has dismissed';
