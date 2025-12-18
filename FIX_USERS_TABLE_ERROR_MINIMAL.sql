-- ============================================
-- MINIMAL FIX FOR "relation 'users' does not exist" ERROR
-- ============================================
-- This script fixes the trigger functions that reference 'users' table
-- Run this in your Supabase SQL Editor
-- ============================================

-- STEP 1: Fix notify_new_message() function
-- ============================================
-- This function was querying 'users' table - fixed to use 'profiles'
CREATE OR REPLACE FUNCTION notify_new_message()
RETURNS TRIGGER AS $$
DECLARE
  uid uuid;
  notification_content text;
  sender_name text;
BEGIN
  -- Update conversation's last_message_preview and updated_at
  UPDATE conversations
  SET 
    last_message_preview = LEFT(NEW.content, 100),
    updated_at = NOW()
  WHERE id = NEW.conversation_id;
  
  -- Get sender's name from profiles table (NOT users table)
  SELECT COALESCE(name, 'Someone') INTO sender_name
  FROM profiles
  WHERE id = NEW.sender_id;
  
  notification_content := 'New message from ' || sender_name;

  -- Send notifications to other participants
  FOR uid IN
    SELECT cp.user_id
    FROM conversation_participants cp
    WHERE cp.conversation_id = NEW.conversation_id
      AND cp.user_id <> NEW.sender_id
  LOOP
    -- Only call upsert_notification if it exists
    IF EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON p.pronamespace = n.oid
      WHERE n.nspname = 'public' AND p.proname = 'upsert_notification'
    ) THEN
      PERFORM upsert_notification(
        uid,
        'message:new',
        NEW.conversation_id,
        notification_content
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- STEP 2: Fix handle_message_edit() function
-- ============================================
-- This function is already correct, but we'll ensure it's clean
CREATE OR REPLACE FUNCTION handle_message_edit()
RETURNS TRIGGER AS $$
BEGIN
  -- Track edit history
  IF OLD.content IS DISTINCT FROM NEW.content THEN
    -- Only insert into message_edits if the table exists
    IF EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'message_edits'
    ) THEN
      INSERT INTO message_edits (
        message_id,
        previous_content,
        edited_at,
        edited_by
      ) VALUES (
        NEW.id,
        OLD.content,
        NOW(),
        NEW.sender_id  -- This references profiles via foreign key, NOT users
      );
    END IF;
    
    NEW.edit_count = COALESCE(OLD.edit_count, 0) + 1;
    NEW.edited_at = NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- DONE! 
-- ============================================
-- The trigger functions have been fixed.
-- Try sending a message now - the error should be resolved.
-- ============================================












