-- ============================================
-- COMPREHENSIVE FIX FOR "relation 'users' does not exist" ERROR
-- ============================================
-- This script fixes all database objects that incorrectly reference 'users' table
-- Run this in your Supabase SQL Editor
-- ============================================

-- STEP 1: Enable RLS and Drop ALL existing RLS policies on messaging tables
-- ============================================
-- We'll recreate them all to ensure none reference 'users'

-- Enable RLS on tables (if not already enabled)
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;

-- Drop all policies on messages
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT policyname 
    FROM pg_policies 
    WHERE tablename = 'messages'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON messages', r.policyname);
  END LOOP;
END $$;

-- Drop all policies on conversations
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT policyname 
    FROM pg_policies 
    WHERE tablename = 'conversations'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON conversations', r.policyname);
  END LOOP;
END $$;

-- Drop all policies on conversation_participants
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT policyname 
    FROM pg_policies 
    WHERE tablename = 'conversation_participants'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON conversation_participants', r.policyname);
  END LOOP;
END $$;

-- ============================================
-- STEP 2: Fix notify_new_message() function
-- ============================================
-- This is the most common trigger function for messages
-- IMPORTANT: This function must NOT reference 'users' table anywhere
-- FIXED: Changed FROM users to FROM profiles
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

-- ============================================
-- STEP 3: Fix handle_message_edit() function
-- ============================================
-- IMPORTANT: This function must NOT reference 'users' table anywhere
CREATE OR REPLACE FUNCTION handle_message_edit()
RETURNS TRIGGER AS $$
BEGIN
  -- Track edit history
  -- DO NOT query users table - sender_id already references profiles
  IF OLD.content IS DISTINCT FROM NEW.content THEN
    -- Only insert into message_edits if the table exists
    -- Check if message_edits table exists before inserting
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
-- STEP 4: Ensure triggers exist and are correct
-- ============================================

-- Drop existing triggers if they exist (using actual trigger names from your schema)
DROP TRIGGER IF EXISTS trigger_new_message ON messages;
DROP TRIGGER IF EXISTS notify_new_message_trigger ON messages;
DROP TRIGGER IF EXISTS handle_message_edit_trigger ON messages;
DROP TRIGGER IF EXISTS update_conversation_updated_at ON messages;

-- Recreate triggers with correct names and timing
-- Note: handle_message_edit_trigger should be BEFORE UPDATE (as per your schema)
CREATE TRIGGER trigger_new_message
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_message();

CREATE TRIGGER handle_message_edit_trigger
  BEFORE UPDATE ON messages
  FOR EACH ROW
  WHEN (OLD.content IS DISTINCT FROM NEW.content)
  EXECUTE FUNCTION handle_message_edit();

-- ============================================
-- STEP 5: Fix RLS Policies on messages table
-- ============================================
-- Note: All policies were dropped in STEP 1, so we're recreating them fresh

-- Recreate policies using profiles table
CREATE POLICY "messages_select_policy" ON messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = messages.conversation_id
      AND cp.user_id = auth.uid()
    )
  );

CREATE POLICY "messages_insert_policy" ON messages
  FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = messages.conversation_id
      AND cp.user_id = auth.uid()
    )
  );

CREATE POLICY "messages_update_policy" ON messages
  FOR UPDATE
  USING (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = messages.conversation_id
      AND cp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    sender_id = auth.uid()
  );

CREATE POLICY "messages_delete_policy" ON messages
  FOR DELETE
  USING (
    sender_id = auth.uid()
  );

-- ============================================
-- STEP 6: Fix RLS Policies on conversations table
-- ============================================

-- Drop existing policies
DROP POLICY IF EXISTS "conversations_select_policy" ON conversations;
DROP POLICY IF EXISTS "conversations_insert_policy" ON conversations;
DROP POLICY IF EXISTS "conversations_update_policy" ON conversations;

-- Recreate policies
CREATE POLICY "conversations_select_policy" ON conversations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = conversations.id
      AND cp.user_id = auth.uid()
    )
  );

CREATE POLICY "conversations_insert_policy" ON conversations
  FOR INSERT
  WITH CHECK (true); -- Allow insert, participants will be added separately

CREATE POLICY "conversations_update_policy" ON conversations
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = conversations.id
      AND cp.user_id = auth.uid()
    )
  );

-- ============================================
-- STEP 7: Fix RLS Policies on conversation_participants table
-- ============================================

-- Drop existing policies
DROP POLICY IF EXISTS "conversation_participants_select_policy" ON conversation_participants;
DROP POLICY IF EXISTS "conversation_participants_insert_policy" ON conversation_participants;
DROP POLICY IF EXISTS "conversation_participants_delete_policy" ON conversation_participants;

-- Recreate policies
CREATE POLICY "conversation_participants_select_policy" ON conversation_participants
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM conversation_participants cp2
      WHERE cp2.conversation_id = conversation_participants.conversation_id
      AND cp2.user_id = auth.uid()
    )
  );

CREATE POLICY "conversation_participants_insert_policy" ON conversation_participants
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM conversation_participants cp2
      WHERE cp2.conversation_id = conversation_participants.conversation_id
      AND cp2.user_id = auth.uid()
    )
  );

CREATE POLICY "conversation_participants_delete_policy" ON conversation_participants
  FOR DELETE
  USING (
    user_id = auth.uid()
  );

-- ============================================
-- STEP 8: Verify foreign key constraints
-- ============================================
-- Check that all foreign keys reference profiles, not users

DO $$
DECLARE
  fk_record RECORD;
BEGIN
  FOR fk_record IN
    SELECT
      tc.table_name,
      tc.constraint_name,
      kcu.column_name,
      ccu.table_name AS foreign_table_name
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND (
        tc.table_name = 'messages'
        OR tc.table_name = 'conversations'
        OR tc.table_name = 'conversation_participants'
      )
      AND ccu.table_name = 'users'
  LOOP
    RAISE NOTICE 'Found foreign key referencing users: %.% -> users', 
      fk_record.table_name, fk_record.column_name;
  END LOOP;
END $$;

-- ============================================
-- STEP 9: Final verification
-- ============================================
-- Check that no functions still reference 'users' (excluding auth.users)

SELECT 
  p.proname AS function_name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%' THEN '⚠️ STILL HAS ISSUE'
    ELSE '✅ OK'
  END AS status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND (
    pg_get_functiondef(p.oid) LIKE '%users%'
    OR pg_get_functiondef(p.oid) LIKE '%public.users%'
  )
ORDER BY p.proname;

-- Check RLS policies for any 'users' references (safely)
-- Note: We check if policies exist, but don't try to parse their content
-- since the expressions can't be safely cast to text
SELECT 
  tablename,
  policyname,
  'Policy exists - verify manually if needed' AS status
FROM pg_policies
WHERE tablename IN ('messages', 'conversations', 'conversation_participants')
ORDER BY tablename, policyname;

-- ============================================
-- DONE! 
-- ============================================
-- After running this script, try sending a message again.
-- The error should be resolved.
-- ============================================
