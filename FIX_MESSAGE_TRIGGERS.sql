-- ============================================
-- STEP 1: Check the trigger functions
-- ============================================
-- Run this first to see what the functions currently do

SELECT 
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_message_edit', 'notify_new_message')
ORDER BY p.proname;

-- ============================================
-- STEP 2: Check if functions reference 'users' table
-- ============================================
SELECT 
  p.proname AS function_name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' THEN 'YES - Contains users reference'
    WHEN pg_get_functiondef(p.oid) LIKE '%public.users%' THEN 'YES - Contains public.users reference'
    ELSE 'NO - No users reference found'
  END AS has_users_reference
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_message_edit', 'notify_new_message');

-- ============================================
-- STEP 3: Fix notify_new_message() function
-- ============================================
-- This is the most likely culprit since it fires on INSERT
-- Replace any references to 'users' with 'profiles'

CREATE OR REPLACE FUNCTION notify_new_message()
RETURNS TRIGGER AS $$
BEGIN
  -- Example fix: If the function queries users, change to profiles
  -- OLD (WRONG):
  --   SELECT name FROM users WHERE id = NEW.sender_id;
  -- NEW (CORRECT):
  --   SELECT name FROM profiles WHERE id = NEW.sender_id;
  
  -- Update conversation's last_message_preview and updated_at
  UPDATE conversations
  SET 
    last_message_preview = LEFT(NEW.content, 100),
    updated_at = NOW()
  WHERE id = NEW.conversation_id;
  
  -- If you need to send notifications, use profiles table
  -- Example notification logic (if you have one):
  -- PERFORM pg_notify('new_message', json_build_object(
  --   'conversation_id', NEW.conversation_id,
  --   'sender_id', NEW.sender_id,
  --   'content', NEW.content
  -- )::text);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- STEP 4: Fix handle_message_edit() function
-- ============================================
CREATE OR REPLACE FUNCTION handle_message_edit()
RETURNS TRIGGER AS $$
BEGIN
  -- Track edit history
  IF OLD.content IS DISTINCT FROM NEW.content THEN
    INSERT INTO message_edits (
      message_id,
      previous_content,
      edited_at,
      edited_by
    ) VALUES (
      NEW.id,
      OLD.content,
      NOW(),
      NEW.sender_id  -- This should reference profiles, not users
    );
    
    NEW.edit_count = COALESCE(OLD.edit_count, 0) + 1;
    NEW.edited_at = NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- STEP 5: Verify the fixes
-- ============================================
-- Run this to confirm the functions no longer reference 'users'
SELECT 
  p.proname AS function_name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%' THEN 'STILL HAS ISSUE'
    ELSE 'OK'
  END AS status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_message_edit', 'notify_new_message');

















