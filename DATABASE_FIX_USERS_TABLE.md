# Fix "relation 'users' does not exist" Error

## Problem
When sending messages, you're getting the error: `relation "users" does not exist`

This error is coming from the **database side**, not the frontend code. The frontend correctly uses the `profiles` table.

## Root Cause
The database likely has one or more of these issues:
1. **Database trigger** on the `messages` table that references `users`
2. **RLS (Row Level Security) policy** on the `messages` table that references `users`
3. **Foreign key constraint** that references `users` instead of `profiles`
4. **Database function** that references `users`

## Solution

Run these SQL commands in your Supabase SQL Editor:

### 1. Check for triggers on messages table
```sql
SELECT 
  trigger_name, 
  event_manipulation, 
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'messages';
```

### 2. Check for RLS policies on messages table
```sql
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
WHERE tablename = 'messages';
```

### 3. Check foreign key constraints
```sql
SELECT
  tc.table_name, 
  kcu.column_name, 
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name 
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND (tc.table_name = 'messages' OR tc.table_name = 'conversations' OR tc.table_name = 'conversation_participants')
  AND ccu.table_name = 'users';
```

### 4. Fix Foreign Key Constraints (if found)
If any foreign keys reference `users`, drop and recreate them to reference `profiles`:

```sql
-- Example: If messages.sender_id references users, fix it:
ALTER TABLE messages 
  DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;

ALTER TABLE messages 
  ADD CONSTRAINT messages_sender_id_fkey 
  FOREIGN KEY (sender_id) 
  REFERENCES profiles(id) 
  ON DELETE CASCADE;
```

### 5. Fix RLS Policies
If RLS policies reference `users`, update them:

```sql
-- Drop existing policies that reference users
DROP POLICY IF EXISTS "messages_select_policy" ON messages;
DROP POLICY IF EXISTS "messages_insert_policy" ON messages;
DROP POLICY IF EXISTS "messages_update_policy" ON messages;

-- Recreate with profiles table
CREATE POLICY "messages_select_policy" ON messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
      JOIN profiles p ON p.id = cp.user_id
      WHERE cp.conversation_id = messages.conversation_id
      AND p.id = auth.uid()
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
```

### 6. Fix Database Triggers
If triggers reference `users`, update them:

```sql
-- Find and drop triggers that reference users
DROP TRIGGER IF EXISTS update_conversation_updated_at ON messages;
DROP TRIGGER IF EXISTS notify_message_recipients ON messages;

-- Recreate with profiles table (example)
CREATE OR REPLACE FUNCTION update_conversation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE conversations
  SET updated_at = NOW()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_conversation_updated_at
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_updated_at();
```

### 7. Check Database Functions
```sql
SELECT 
  routine_name,
  routine_definition
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_definition LIKE '%users%';
```

If any functions reference `users`, update them to use `profiles` instead.

## Quick Fix (If you know the exact issue)

If you know which constraint/trigger/policy is causing the issue, you can:

1. **Go to Supabase Dashboard** → SQL Editor
2. **Run the diagnostic queries above** to find the problem
3. **Fix the specific issue** by updating it to reference `profiles` instead of `users`

## Verification

After making changes, test sending a message again. The error should be resolved.

## Common Issues

- **Foreign key on `sender_id`**: Should reference `profiles(id)`, not `users(id)`
- **RLS policy**: Should check `profiles` table, not `users` table
- **Trigger function**: Should query `profiles` table, not `users` table

















