-- Create Profile Pictures Storage Bucket
-- Note: Supabase requires creating buckets through the Dashboard first
-- This SQL will help verify and set up policies after the bucket is created

-- Step 1: Create the bucket (if it doesn't exist)
-- Unfortunately, Supabase doesn't allow creating buckets via SQL
-- You MUST create it through the Dashboard first:
-- 1. Go to Supabase Dashboard > Storage > Buckets
-- 2. Click "New Bucket"
-- 3. Name: profile-pictures
-- 4. Public: true (checked)
-- 5. File size limit: 5242880 (5MB)
-- 6. Allowed MIME types: image/jpeg,image/png,image/webp,image/gif
-- 7. Click "Create bucket"

-- Step 2: After creating the bucket, run these policies:

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can upload their own profile pictures" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own profile pictures" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own profile pictures" ON storage.objects;
DROP POLICY IF EXISTS "Public can view profile pictures" ON storage.objects;

-- Create storage policy to allow authenticated users to upload their own profile pictures
CREATE POLICY "Users can upload their own profile pictures"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow authenticated users to update their own profile pictures
CREATE POLICY "Users can update their own profile pictures"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow authenticated users to delete their own profile pictures
CREATE POLICY "Users can delete their own profile pictures"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow public read access to profile pictures
CREATE POLICY "Public can view profile pictures"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'profile-pictures');

-- Verify the bucket exists (this will error if bucket doesn't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'profile-pictures'
  ) THEN
    RAISE EXCEPTION 'Bucket "profile-pictures" does not exist. Please create it in the Supabase Dashboard first (Storage > Buckets > New Bucket)';
  END IF;
END $$;


