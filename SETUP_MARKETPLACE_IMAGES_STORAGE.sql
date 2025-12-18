-- Setup Supabase Storage for Marketplace Product Images
-- Run this SQL in your Supabase SQL Editor

-- 1. Create the storage bucket for marketplace product images (if it doesn't exist)
-- Note: You may need to create this bucket manually in the Supabase Dashboard
-- Storage > Buckets > New Bucket
-- Name: marketplace-images
-- Public: true
-- File size limit: 10MB (10485760 bytes)
-- Allowed MIME types: image/jpeg, image/png, image/webp, image/gif

-- 2. Create a storage policy to allow authenticated users to upload their own product images
CREATE POLICY "Users can upload their own product images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'marketplace-images' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Create a storage policy to allow authenticated users to update their own product images
CREATE POLICY "Users can update their own product images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'marketplace-images' AND
  (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'marketplace-images' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 4. Create a storage policy to allow authenticated users to delete their own product images
CREATE POLICY "Users can delete their own product images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'marketplace-images' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 5. Create a storage policy to allow public read access to product images
CREATE POLICY "Public can view product images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'marketplace-images');

-- 6. Verify the bucket exists (optional check)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'marketplace-images'
  ) THEN
    RAISE EXCEPTION 'Bucket "marketplace-images" does not exist. Please create it in the Supabase Dashboard first.';
  END IF;
END $$;

-- Instructions:
-- 1. Go to Supabase Dashboard > Storage > Buckets
-- 2. Click "New Bucket"
-- 3. Name: marketplace-images
-- 4. Public: true (checked)
-- 5. File size limit: 10485760 (10MB)
-- 6. Allowed MIME types: image/jpeg,image/png,image/webp,image/gif
-- 7. Click "Create bucket"
-- 8. Then run the policies above


