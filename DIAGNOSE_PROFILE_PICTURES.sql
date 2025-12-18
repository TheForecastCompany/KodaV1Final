-- Diagnostic SQL to check profile picture URLs
-- Run this in Supabase SQL Editor to see what URLs are stored

-- 1. Check all profiles with profile pictures
SELECT 
  id,
  name,
  role,
  profile_picture_url,
  CASE 
    WHEN profile_picture_url IS NULL THEN 'No URL'
    WHEN profile_picture_url LIKE '%profile-pictures%' THEN 'Has Storage URL'
    ELSE 'External URL'
  END as url_type
FROM profiles
WHERE profile_picture_url IS NOT NULL
ORDER BY role, name;

-- 2. Check if bucket exists
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'profile-pictures';

-- 3. List files in the bucket (if bucket exists)
SELECT 
  name,
  bucket_id,
  created_at,
  updated_at,
  metadata
FROM storage.objects
WHERE bucket_id = 'profile-pictures'
ORDER BY created_at DESC
LIMIT 20;

-- 4. Check storage policies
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
WHERE tablename = 'objects' 
  AND schemaname = 'storage'
  AND policyname LIKE '%profile%';

-- 5. Fix URLs if they're missing the correct format
-- This will regenerate URLs for files that exist in storage but have incorrect URLs
-- Uncomment and run if needed:

/*
UPDATE profiles
SET profile_picture_url = (
  SELECT 
    storage.get_public_url('profile-pictures', storage.objects.name)::text
  FROM storage.objects
  WHERE storage.objects.bucket_id = 'profile-pictures'
    AND storage.objects.name LIKE profiles.id::text || '/%'
  LIMIT 1
)
WHERE profile_picture_url IS NOT NULL
  AND profile_picture_url NOT LIKE '%/storage/v1/object/public/profile-pictures/%'
  AND EXISTS (
    SELECT 1 
    FROM storage.objects 
    WHERE bucket_id = 'profile-pictures'
      AND name LIKE profiles.id::text || '/%'
  );
*/


