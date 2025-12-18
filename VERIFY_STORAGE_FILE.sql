-- Verify that a specific file exists in storage
-- Replace the user_id and filename with your actual values

-- Example: Check if file exists for user d7d2f0d6-bf2b-4526-8a91-d9c258eac185
SELECT 
  name,
  bucket_id,
  created_at,
  updated_at,
  metadata,
  id
FROM storage.objects
WHERE bucket_id = 'profile-pictures'
  AND name LIKE 'd7d2f0d6-bf2b-4526-8a91-d9c258eac185/%'
ORDER BY created_at DESC;

-- Check all files in the bucket
SELECT 
  name,
  bucket_id,
  created_at,
  updated_at
FROM storage.objects
WHERE bucket_id = 'profile-pictures'
ORDER BY created_at DESC
LIMIT 50;

-- Check bucket settings
SELECT 
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types,
  created_at
FROM storage.buckets
WHERE id = 'profile-pictures';

-- Check if the specific file exists
-- Replace with your actual file path
SELECT 
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM storage.objects 
      WHERE bucket_id = 'profile-pictures' 
        AND name = 'd7d2f0d6-bf2b-4526-8a91-d9c258eac185/1766001228075.png'
    ) THEN 'File EXISTS'
    ELSE 'File DOES NOT EXIST'
  END as file_status;


