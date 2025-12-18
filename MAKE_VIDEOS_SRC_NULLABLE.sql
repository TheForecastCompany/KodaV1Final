-- Make src column nullable in videos table
-- Since we're using api.video, src is optional (we use api_video_id instead)

-- Remove NOT NULL constraint from src column
ALTER TABLE public.videos
  ALTER COLUMN src DROP NOT NULL;

-- Add comment to document the change
COMMENT ON COLUMN public.videos.src IS 'Video source URL (optional - can be null if using api_video_id)';

-- Optional: If you want to remove the src column entirely instead, use:
-- ALTER TABLE public.videos DROP COLUMN IF EXISTS src;



