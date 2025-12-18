-- Create Photos Storage Bucket
-- Note: Supabase requires creating buckets through the Dashboard first
-- This SQL will help verify and set up policies after the bucket is created

-- Step 1: Create the bucket (if it doesn't exist)
-- Unfortunately, Supabase doesn't allow creating buckets via SQL
-- You MUST create it through the Dashboard first:
-- 1. Go to Supabase Dashboard > Storage > Buckets
-- 2. Click "New Bucket"
-- 3. Name: photos
-- 4. Public: true (checked)
-- 5. File size limit: 10485760 (10MB)
-- 6. Allowed MIME types: image/jpeg,image/png,image/webp,image/gif
-- 7. Click "Create bucket"

-- Step 2: Create the photos table
CREATE TABLE IF NOT EXISTS public.photos (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text,
  description text,
  photo_url text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  is_deleted boolean NOT NULL DEFAULT false,
  CONSTRAINT photos_pkey PRIMARY KEY (id),
  CONSTRAINT photos_user_id_fkey FOREIGN KEY (user_id) 
    REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Create index on user_id for faster queries
CREATE INDEX IF NOT EXISTS idx_photos_user_id ON public.photos(user_id);
CREATE INDEX IF NOT EXISTS idx_photos_created_at ON public.photos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_is_deleted ON public.photos(is_deleted) WHERE is_deleted = false;

-- Add comment to table
COMMENT ON TABLE public.photos IS 'Photos uploaded by users (musicians, fans, venues) to showcase their music/venue';

-- Add comments to columns
COMMENT ON COLUMN public.photos.user_id IS 'ID of the user who uploaded the photo';
COMMENT ON COLUMN public.photos.title IS 'Title of the photo';
COMMENT ON COLUMN public.photos.description IS 'Optional description of the photo';
COMMENT ON COLUMN public.photos.photo_url IS 'Public URL of the photo stored in Supabase Storage';
COMMENT ON COLUMN public.photos.is_deleted IS 'Soft delete flag for photos';

-- Step 3: After creating the bucket, run these policies:

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can upload their own photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own photos" ON storage.objects;
DROP POLICY IF EXISTS "Public can view photos" ON storage.objects;

-- Create storage policy to allow authenticated users to upload their own photos
CREATE POLICY "Users can upload their own photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow authenticated users to update their own photos
CREATE POLICY "Users can update their own photos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow authenticated users to delete their own photos
CREATE POLICY "Users can delete their own photos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create storage policy to allow public read access to photos
CREATE POLICY "Public can view photos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'photos');

-- Verify the bucket exists (this will error if bucket doesn't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'photos'
  ) THEN
    RAISE EXCEPTION 'Bucket "photos" does not exist. Please create it in the Supabase Dashboard first (Storage > Buckets > New Bucket)';
  END IF;
END $$;

-- Enable Row Level Security on photos table
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view all photos" ON public.photos;
DROP POLICY IF EXISTS "Users can insert their own photos" ON public.photos;
DROP POLICY IF EXISTS "Users can update their own photos" ON public.photos;
DROP POLICY IF EXISTS "Users can delete their own photos" ON public.photos;

-- Create RLS policies for photos table
CREATE POLICY "Users can view all photos"
ON public.photos
FOR SELECT
TO authenticated
USING (is_deleted = false);

CREATE POLICY "Users can insert their own photos"
ON public.photos
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own photos"
ON public.photos
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own photos"
ON public.photos
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

