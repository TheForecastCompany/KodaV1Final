-- ============================================
-- SIMPLE DIAGNOSTIC: Find "users" table references
-- ============================================
-- Run each section separately if you get errors
-- ============================================

-- QUERY 1: Check trigger functions
-- ============================================
SELECT 
  p.proname AS function_name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%' THEN 'HAS ISSUE - references users table'
    ELSE 'OK - no users reference'
  END AS status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('notify_new_message', 'handle_message_edit')
ORDER BY p.proname;

-- QUERY 2: View function definitions (to see what they contain)
-- ============================================
SELECT 
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_code
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('notify_new_message', 'handle_message_edit')
ORDER BY p.proname;

-- QUERY 3: Check RLS policies on messages table
-- ============================================
SELECT 
  policyname,
  cmd AS operation,
  CASE 
    WHEN qual IS NOT NULL AND qual::text LIKE '%users%' THEN 'HAS ISSUE in USING clause'
    WHEN with_check IS NOT NULL AND with_check::text LIKE '%users%' THEN 'HAS ISSUE in WITH CHECK clause'
    ELSE 'OK'
  END AS status
FROM pg_policies
WHERE tablename = 'messages'
ORDER BY policyname;

-- QUERY 4: Check RLS policies on conversations table
-- ============================================
SELECT 
  policyname,
  cmd AS operation,
  CASE 
    WHEN qual IS NOT NULL AND qual::text LIKE '%users%' THEN 'HAS ISSUE in USING clause'
    WHEN with_check IS NOT NULL AND with_check::text LIKE '%users%' THEN 'HAS ISSUE in WITH CHECK clause'
    ELSE 'OK'
  END AS status
FROM pg_policies
WHERE tablename = 'conversations'
ORDER BY policyname;

-- QUERY 5: Check RLS policies on conversation_participants table
-- ============================================
SELECT 
  policyname,
  cmd AS operation,
  CASE 
    WHEN qual IS NOT NULL AND qual::text LIKE '%users%' THEN 'HAS ISSUE in USING clause'
    WHEN with_check IS NOT NULL AND with_check::text LIKE '%users%' THEN 'HAS ISSUE in WITH CHECK clause'
    ELSE 'OK'
  END AS status
FROM pg_policies
WHERE tablename = 'conversation_participants'
ORDER BY policyname;

-- QUERY 6: Check triggers on messages table
-- ============================================
SELECT 
  trigger_name,
  event_manipulation AS event,
  action_timing AS timing,
  action_statement AS function_call
FROM information_schema.triggers
WHERE event_object_table = 'messages'
ORDER BY trigger_name;












