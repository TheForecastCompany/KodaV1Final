-- ============================================
-- FIX FOR "record 'new' has no field 'followed_id'" ERROR
-- ============================================
-- This script fixes the notify_new_follower() function
-- that is triggered when a new follow is inserted
-- Run this in your Supabase SQL Editor
-- ============================================

-- Drop and recreate the notify_new_follower() function
-- This function should create a notification for the user being followed
-- when someone starts following them
CREATE OR REPLACE FUNCTION notify_new_follower()
RETURNS TRIGGER AS $$
DECLARE
  follower_name text;
  notification_content text;
BEGIN
  -- Get follower name from profiles table
  SELECT COALESCE(p.name, 'Someone') INTO follower_name
  FROM profiles p
  WHERE p.id = NEW.follower_id;
  
  -- Create notification content
  notification_content := follower_name || ' started following you';
  
  -- Insert notification for the user being followed (following_id)
  INSERT INTO notifications (
    user_id,
    type,
    content,
    related_id,
    action_url,
    priority,
    is_read,
    metadata
  ) VALUES (
    NEW.following_id,  -- The user being followed receives the notification
    'new_follower',
    notification_content,
    NEW.follower_id,   -- The follower's ID as related_id
    '/fan/' || NEW.follower_id,
    'normal',
    false,
    jsonb_build_object(
      'follower_id', NEW.follower_id,
      'following_id', NEW.following_id
    )
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verify the trigger exists and is correctly attached
DROP TRIGGER IF EXISTS trigger_new_follower ON follows;

CREATE TRIGGER trigger_new_follower
  AFTER INSERT ON follows
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_follower();

-- ============================================
-- Verification Query
-- ============================================
-- Run this to verify the function is correct:
-- SELECT 
--   p.proname AS function_name,
--   CASE 
--     WHEN pg_get_functiondef(p.oid) LIKE '%followed_id%' THEN 'ERROR - Contains followed_id reference'
--     ELSE 'OK - No followed_id reference'
--   END AS status
-- FROM pg_proc p
-- JOIN pg_namespace n ON p.pronamespace = n.oid
-- WHERE n.nspname = 'public'
--   AND p.proname = 'notify_new_follower';

