-- Quick query to view the current trigger functions
-- Run this FIRST to see what they currently do

SELECT 
  p.proname AS function_name,
  pg_get_functiondef(p.oid) AS full_function_code
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_message_edit', 'notify_new_message')
ORDER BY p.proname;

















