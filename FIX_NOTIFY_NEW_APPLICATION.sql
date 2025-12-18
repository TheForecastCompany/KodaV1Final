-- ============================================
-- FIX FOR "column 'creator_id' does not exist" ERROR
-- ============================================
-- This script fixes the notify_new_application() function
-- that is triggered when a new application is inserted
-- Run this in your Supabase SQL Editor
-- ============================================

-- Drop and recreate the notify_new_application() function
-- This function should create a notification for the venue owner
-- when a musician applies for their gig
CREATE OR REPLACE FUNCTION notify_new_application()
RETURNS TRIGGER AS $$
DECLARE
  venue_owner_id uuid;
  musician_name text;
  gig_title text;
  notification_content text;
BEGIN
  -- Get the venue owner ID from the gig
  SELECT v.owner_id INTO venue_owner_id
  FROM gigs g
  JOIN venues v ON g.venue_id = v.id
  WHERE g.id = NEW.gig_id;
  
  -- If no venue owner found, exit
  IF venue_owner_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Get musician name from profiles
  SELECT COALESCE(p.name, 'A musician') INTO musician_name
  FROM profiles p
  WHERE p.id = NEW.musician_id;
  
  -- Get gig title
  SELECT COALESCE(g.title, 'a gig') INTO gig_title
  FROM gigs g
  WHERE g.id = NEW.gig_id;
  
  -- Create notification content
  notification_content := musician_name || ' applied for "' || gig_title || '"';
  
  -- Insert notification for the venue owner
  -- NOTE: Only using columns that exist in the notifications table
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
    venue_owner_id,
    'application_received',
    notification_content,
    NEW.gig_id,
    '/gigs/' || NEW.gig_id,
    'normal',
    false,
    jsonb_build_object(
      'application_id', NEW.id,
      'musician_id', NEW.musician_id,
      'gig_id', NEW.gig_id
    )
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verify the trigger exists and is correctly attached
-- The trigger should already exist from your schema, but we'll ensure it's correct
DROP TRIGGER IF EXISTS trigger_new_application ON applications;

CREATE TRIGGER trigger_new_application
  AFTER INSERT ON applications
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_application();

-- ============================================
-- Also fix notify_application_status() function
-- ============================================
-- This function is triggered when application status changes
-- Make sure it doesn't reference creator_id either
CREATE OR REPLACE FUNCTION notify_application_status()
RETURNS TRIGGER AS $$
DECLARE
  venue_owner_id uuid;
  musician_id uuid;
  musician_name text;
  gig_title text;
  notification_content text;
  notification_type text;
BEGIN
  -- Only notify on status changes
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;
  
  -- Get the venue owner ID and musician ID
  SELECT v.owner_id, a.musician_id INTO venue_owner_id, musician_id
  FROM gigs g
  JOIN venues v ON g.venue_id = v.id
  JOIN applications a ON a.gig_id = g.id
  WHERE g.id = NEW.gig_id AND a.id = NEW.id;
  
  -- Get musician name
  SELECT COALESCE(p.name, 'A musician') INTO musician_name
  FROM profiles p
  WHERE p.id = musician_id;
  
  -- Get gig title
  SELECT COALESCE(g.title, 'a gig') INTO gig_title
  FROM gigs g
  WHERE g.id = NEW.gig_id;
  
  -- Determine notification type and content based on status
  IF NEW.status = 'accepted' THEN
    notification_type := 'application_accepted';
    notification_content := 'Your application for "' || gig_title || '" has been accepted!';
  ELSIF NEW.status = 'rejected' THEN
    notification_type := 'application_rejected';
    notification_content := 'Your application for "' || gig_title || '" has been rejected.';
  ELSE
    -- For other status changes, don't create notification
    RETURN NEW;
  END IF;
  
  -- Insert notification for the musician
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
    musician_id,
    notification_type,
    notification_content,
    NEW.gig_id,
    '/gigs/' || NEW.gig_id,
    CASE WHEN NEW.status = 'accepted' THEN 'high' ELSE 'normal' END,
    false,
    jsonb_build_object(
      'application_id', NEW.id,
      'gig_id', NEW.gig_id,
      'status', NEW.status
    )
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Verify the trigger exists and is correctly attached
DROP TRIGGER IF EXISTS trigger_application_status ON applications;

CREATE TRIGGER trigger_application_status
  AFTER UPDATE ON applications
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION notify_application_status();

-- ============================================
-- Verification Query
-- ============================================
-- Run this to verify the functions are correct:
-- SELECT 
--   p.proname AS function_name,
--   CASE 
--     WHEN pg_get_functiondef(p.oid) LIKE '%creator_id%' THEN 'ERROR - Contains creator_id reference'
--     ELSE 'OK - No creator_id reference'
--   END AS status
-- FROM pg_proc p
-- JOIN pg_namespace n ON p.pronamespace = n.oid
-- WHERE n.nspname = 'public'
--   AND p.proname IN ('notify_new_application', 'notify_application_status');







