-- SQL Queries to Find Where "users" Table is Referenced
-- Run these in your Supabase SQL Editor to find the source of the error

-- ============================================
-- 1. CHECK TRIGGERS ON MESSAGES TABLE
-- ============================================
SELECT 
  trigger_name, 
  event_manipulation, 
  event_object_table,
  action_statement,
  action_timing
FROM information_schema.triggers
WHERE event_object_table = 'messages'
ORDER BY trigger_name;

-- ============================================
-- 2. CHECK ALL TRIGGERS THAT MIGHT REFERENCE USERS
-- ============================================
SELECT 
  trigger_name,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE action_statement LIKE '%users%'
   OR action_statement LIKE '%public.users%'
   OR action_statement LIKE '%auth.users%';

-- ============================================
-- 3. CHECK RLS POLICIES ON MESSAGES TABLE
-- ============================================
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'messages'
ORDER BY policyname;

-- ============================================
-- 4. CHECK ALL RLS POLICIES THAT REFERENCE USERS
-- ============================================
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE qual::text LIKE '%users%'
   OR with_check::text LIKE '%users%'
   OR qual::text LIKE '%public.users%'
   OR with_check::text LIKE '%public.users%';

-- ============================================
-- 5. CHECK DATABASE FUNCTIONS THAT REFERENCE USERS
-- ============================================
SELECT 
  routine_schema,
  routine_name,
  routine_type,
  routine_definition
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND (
    routine_definition LIKE '%users%'
    OR routine_definition LIKE '%public.users%'
  )
ORDER BY routine_name;

-- ============================================
-- 6. CHECK FUNCTIONS USED BY TRIGGERS
-- ============================================
SELECT 
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND (
    pg_get_functiondef(p.oid) LIKE '%users%'
    OR pg_get_functiondef(p.oid) LIKE '%public.users%'
  )
ORDER BY p.proname;

-- ============================================
-- 7. CHECK FOR FOREIGN KEY CONSTRAINTS (should all reference profiles)
-- ============================================
SELECT
  tc.table_name, 
  kcu.column_name, 
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name,
  tc.constraint_name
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
ORDER BY tc.table_name, kcu.column_name;

-- ============================================
-- 8. CHECK FOR DEFAULT VALUES OR COMPUTED COLUMNS
-- ============================================
SELECT 
  table_name,
  column_name,
  column_default,
  data_type
FROM information_schema.columns
WHERE table_name = 'messages'
  AND column_default IS NOT NULL
  AND column_default::text LIKE '%users%';

-- ============================================
-- 9. CHECK FOR VIEWS THAT MIGHT REFERENCE USERS
-- ============================================
SELECT 
  table_schema,
  table_name,
  view_definition
FROM information_schema.views
WHERE table_schema = 'public'
  AND (
    view_definition LIKE '%users%'
    OR view_definition LIKE '%public.users%'
  );

-- ============================================
-- 10. MOST LIKELY CULPRIT: Check trigger functions
-- ============================================
-- This is the most common source of the error
SELECT 
  t.trigger_name,
  t.event_object_table,
  t.action_statement,
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_code
FROM information_schema.triggers t
LEFT JOIN pg_proc p ON p.proname = substring(
  t.action_statement 
  FROM 'EXECUTE FUNCTION ([a-zA-Z_][a-zA-Z0-9_]*)'
)
LEFT JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE t.event_object_table = 'messages'
  AND n.nspname = 'public';

















