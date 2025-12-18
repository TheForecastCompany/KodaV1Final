-- Setup Supabase Storage for Profile Pictures
-- Run this SQL in your Supabase SQL Editor

-- 1. Create the storage bucket for profile pictures (if it doesn't exist)
-- Note: You may need to create this bucket manually in the Supabase Dashboard
-- Storage > Buckets > New Bucket
-- Name: profile-pictures
-- Public: true
-- File size limit: 5MB
-- Allowed MIME types: image/jpeg, image/png, image/webp, image/gif

-- 2. Create a storage policy to allow authenticated users to upload their own profile pictures
CREATE POLICY "Users can upload their own profile pictures"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Create a storage policy to allow authenticated users to update their own profile pictures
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

-- 4. Create a storage policy to allow authenticated users to delete their own profile pictures
CREATE POLICY "Users can delete their own profile pictures"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'profile-pictures' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 5. Create a storage policy to allow public read access to profile pictures
CREATE POLICY "Public can view profile pictures"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'profile-pictures');

-- 6. Ensure profile_picture_url column exists in profiles table (should already exist)
-- This is just a check - the column should already be in your profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'profiles' 
    AND column_name = 'profile_picture_url'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN profile_picture_url TEXT;
    COMMENT ON COLUMN public.profiles.profile_picture_url IS 'URL to the user profile picture stored in Supabase Storage';
  END IF;
END $$;

-- 7. Create a function to get the public URL for a profile picture
CREATE OR REPLACE FUNCTION get_profile_picture_url(user_id UUID)
RETURNS TEXT AS $$
DECLARE
  picture_path TEXT;
BEGIN
  -- Check if user has a profile picture URL stored
  SELECT profile_picture_url INTO picture_path
  FROM public.profiles
  WHERE id = user_id;
  
  -- If URL exists and is a storage path, return it
  -- Otherwise return NULL
  RETURN picture_path;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_profile_picture_url(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_profile_picture_url(UUID) TO anon;

-- Instructions:
-- 1. Go to Supabase Dashboard > Storage > Buckets
-- 2. Click "New Bucket"
-- 3. Name: profile-pictures
-- 4. Public: true (checked)
-- 5. File size limit: 5242880 (5MB)
-- 6. Allowed MIME types: image/jpeg,image/png,image/webp,image/gif
-- 7. Click "Create bucket"
-- 8. Then run the policies above


