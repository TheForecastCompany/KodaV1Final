-- ============================================
-- Check the actual function definitions
-- ============================================
-- This will show you what's inside the trigger functions

SELECT 
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('notify_new_message', 'handle_message_edit')
ORDER BY p.proname;












