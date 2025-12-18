-- Instructions for Creating the Marketplace Images Bucket in Supabase
-- 
-- This file contains instructions and SQL to set up the marketplace-images bucket
-- for storing product images in your marketplace listings.

-- ============================================
-- STEP 1: CREATE THE BUCKET IN SUPABASE DASHBOARD
-- ============================================
-- 
-- 1. Go to your Supabase Dashboard
-- 2. Navigate to: Storage > Buckets
-- 3. Click the "New Bucket" button
-- 4. Fill in the following details:
--    - Name: marketplace-images
--    - Public bucket: ✓ (checked - this allows public read access)
--    - File size limit: 10485760 (10MB in bytes)
--    - Allowed MIME types: image/jpeg,image/png,image/webp,image/gif
-- 5. Click "Create bucket"
--
-- ============================================
-- STEP 2: RUN THE RLS POLICIES
-- ============================================
--
-- After creating the bucket, run the SQL from SETUP_MARKETPLACE_IMAGES_STORAGE.sql
-- This will create the necessary Row Level Security (RLS) policies.

-- ============================================
-- STEP 3: VERIFY BUCKET CREATION
-- ============================================
--
-- Run this query to verify the bucket was created successfully:

SELECT 
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types,
  created_at
FROM storage.buckets
WHERE id = 'marketplace-images';

-- Expected result: One row with the bucket details

-- ============================================
-- STEP 4: TEST UPLOAD PERMISSIONS
-- ============================================
--
-- You can test if the policies work by checking if you can see the bucket:

SELECT 
  bucket_id,
  name,
  created_at
FROM storage.objects
WHERE bucket_id = 'marketplace-images'
LIMIT 5;

-- This should work for authenticated users and return empty if no files uploaded yet.

-- ============================================
-- FILE STRUCTURE IN STORAGE
-- ============================================
--
-- Files will be stored with the following structure:
-- marketplace-images/
--   └── {user_id}/
--       └── {listing_id}/
--           └── {timestamp}_{filename}
--
-- Example:
-- marketplace-images/
--   └── 123e4567-e89b-12d3-a456-426614174000/
--       └── 456e7890-e89b-12d3-a456-426614174001/
--           └── 1704067200000_product-image.jpg

-- ============================================
-- NOTES
-- ============================================
--
-- - Maximum file size: 10MB per image
-- - Supported formats: JPEG, PNG, WebP, GIF
-- - Public read access: Yes (anyone can view product images)
-- - Upload access: Only authenticated users can upload
-- - Users can only upload/delete their own images (enforced by folder structure)


