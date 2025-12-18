-- ============================================
-- DIAGNOSTIC SCRIPT: Find "users" table references
-- ============================================
-- Run this FIRST to see exactly what's causing the error
-- Then run FIX_USERS_TABLE_ERROR.sql to fix it
-- ============================================

-- 1. Check trigger functions for 'users' references
-- ============================================
SELECT 
  'TRIGGER FUNCTION' AS object_type,
  p.proname AS name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%' THEN '❌ HAS ISSUE'
    ELSE '✅ OK'
  END AS status,
  pg_get_functiondef(p.oid) AS definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('notify_new_message', 'handle_message_edit')
ORDER BY p.proname;

-- 2. Check ALL functions for 'users' references
-- ============================================
SELECT 
  'FUNCTION' AS object_type,
  p.proname AS name,
  CASE 
    WHEN pg_get_functiondef(p.oid) LIKE '%users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%' 
         AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%' THEN '❌ HAS ISSUE'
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

-- 3. Check RLS policies on messages table
-- ============================================
SELECT 
  'RLS POLICY' AS object_type,
  tablename || '.' || policyname AS name,
  cmd AS operation,
  CASE 
    WHEN (qual IS NOT NULL AND qual::text LIKE '%users%' AND qual::text NOT LIKE '%auth.users%' AND qual::text NOT LIKE '%profiles%')
         OR (with_check IS NOT NULL AND with_check::text LIKE '%users%' AND with_check::text NOT LIKE '%auth.users%' AND with_check::text NOT LIKE '%profiles%') THEN '❌ HAS ISSUE'
    ELSE '✅ OK'
  END AS status
FROM pg_policies
WHERE tablename = 'messages'
ORDER BY policyname;

-- 4. Check RLS policies on conversations table
-- ============================================
SELECT 
  'RLS POLICY' AS object_type,
  tablename || '.' || policyname AS name,
  cmd AS operation,
  CASE 
    WHEN (qual IS NOT NULL AND qual::text LIKE '%users%' AND qual::text NOT LIKE '%auth.users%' AND qual::text NOT LIKE '%profiles%')
         OR (with_check IS NOT NULL AND with_check::text LIKE '%users%' AND with_check::text NOT LIKE '%auth.users%' AND with_check::text NOT LIKE '%profiles%') THEN '❌ HAS ISSUE'
    ELSE '✅ OK'
  END AS status
FROM pg_policies
WHERE tablename = 'conversations'
ORDER BY policyname;

-- 5. Check RLS policies on conversation_participants table
-- ============================================
SELECT 
  'RLS POLICY' AS object_type,
  tablename || '.' || policyname AS name,
  cmd AS operation,
  CASE 
    WHEN (qual IS NOT NULL AND qual::text LIKE '%users%' AND qual::text NOT LIKE '%auth.users%' AND qual::text NOT LIKE '%profiles%')
         OR (with_check IS NOT NULL AND with_check::text LIKE '%users%' AND with_check::text NOT LIKE '%auth.users%' AND with_check::text NOT LIKE '%profiles%') THEN '❌ HAS ISSUE'
    ELSE '✅ OK'
  END AS status
FROM pg_policies
WHERE tablename = 'conversation_participants'
ORDER BY policyname;

-- 6. Check triggers on messages table
-- ============================================
SELECT 
  'TRIGGER' AS object_type,
  trigger_name AS name,
  event_manipulation AS event,
  action_timing AS timing,
  action_statement AS function_call
FROM information_schema.triggers
WHERE event_object_table = 'messages'
ORDER BY trigger_name;

-- 7. Check for views that might reference 'users'
-- ============================================
SELECT 
  'VIEW' AS object_type,
  table_name AS name,
  CASE 
    WHEN view_definition LIKE '%users%' 
         AND view_definition NOT LIKE '%auth.users%' 
         AND view_definition NOT LIKE '%profiles%' THEN '❌ HAS ISSUE'
    ELSE '✅ OK'
  END AS status
FROM information_schema.views
WHERE table_schema = 'public'
  AND (
    view_definition LIKE '%users%'
    OR view_definition LIKE '%public.users%'
  )
ORDER BY table_name;

-- 8. Summary: Count issues found
-- ============================================
SELECT 
  'SUMMARY' AS object_type,
  COUNT(*)::text AS total_issues_found,
  'Run FIX_USERS_TABLE_ERROR.sql to fix' AS next_step
FROM (
  SELECT 1 FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public'
    AND pg_get_functiondef(p.oid) LIKE '%users%'
    AND pg_get_functiondef(p.oid) NOT LIKE '%auth.users%'
    AND pg_get_functiondef(p.oid) NOT LIKE '%profiles%'
  
  UNION ALL
  
  SELECT 1 FROM pg_policies
  WHERE tablename IN ('messages', 'conversations', 'conversation_participants')
    AND (
      (qual IS NOT NULL AND qual::text LIKE '%users%' AND qual::text NOT LIKE '%auth.users%' AND qual::text NOT LIKE '%profiles%')
      OR (with_check IS NOT NULL AND with_check::text LIKE '%users%' AND with_check::text NOT LIKE '%auth.users%' AND with_check::text NOT LIKE '%profiles%')
    )
) AS issues;












