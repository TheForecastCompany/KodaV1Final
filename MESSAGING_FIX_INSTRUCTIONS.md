# Fix "relation 'users' does not exist" Error - Complete Guide

## Problem
When sending messages, you get: `relation "users" does not exist`

**Your frontend code is correct** - it uses `profiles` table. The issue is in the **database**.

## Solution Steps

### Step 1: Diagnose the Issue
1. Open **Supabase Dashboard** → **SQL Editor**
2. Run `DIAGNOSE_USERS_ERROR.sql`
3. This will show you exactly which database objects reference `users`

### Step 2: Apply the Fix
1. Still in **SQL Editor**
2. Run `FIX_USERS_TABLE_ERROR.sql`
3. This script will:
   - ✅ Replace trigger functions (`notify_new_message`, `handle_message_edit`)
   - ✅ Drop and recreate all RLS policies
   - ✅ Fix triggers to match your schema
   - ✅ Verify everything is correct

### Step 3: Verify
After running the fix, the script will show verification results. All should show "✅ OK".

### Step 4: Test
Try sending a message - the error should be resolved.

## What the Fix Does

The fix addresses these potential issues:

1. **Trigger Functions**: 
   - `notify_new_message()` - fires when a message is inserted
   - `handle_message_edit()` - fires when a message is updated
   - Both are recreated to ensure they don't reference `users`

2. **RLS Policies**: 
   - All policies on `messages`, `conversations`, and `conversation_participants` are dropped and recreated
   - New policies use `profiles` table or `auth.uid()` directly

3. **Triggers**: 
   - `trigger_new_message` (AFTER INSERT)
   - `handle_message_edit_trigger` (BEFORE UPDATE)
   - Both are recreated to use the fixed functions

## Important Notes

- The `auth.users` table is fine - that's Supabase's authentication table
- Only references to `public.users` or just `users` need to be fixed
- All user data should come from the `profiles` table
- Foreign keys are already correct (they reference `profiles`)

## If It Still Doesn't Work

If you still get errors after running the fix:

1. **Check the diagnostic output** - Look for any "❌ HAS ISSUE" entries
2. **Check Supabase logs** - Go to Logs → Postgres Logs to see the exact error
3. **Share the error message** - The exact error will help identify what's still wrong

## Common Issues

- **RLS policy blocking access**: The fix recreates all policies, but if you have custom policies, you may need to adjust them
- **Function still has old code**: The fix replaces the functions, but if there's a caching issue, try running the fix again
- **Trigger not firing correctly**: The fix recreates triggers, but verify they're attached correctly












