-- Add api.video fields to videos table
-- This migration adds support for api.video integration
-- Compatible with existing schema: id (bigint), musician_id (uuid), src (text)

-- Add api_video_id column to store the api.video video ID
-- This is the primary identifier for api.video streaming
ALTER TABLE public.videos 
  ADD COLUMN IF NOT EXISTS api_video_id TEXT;

-- Add thumbnail_url column for video thumbnails
-- Can be used for preview images before video loads
ALTER TABLE public.videos 
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;

-- Add duration column (in seconds)
-- Video length for display and filtering
ALTER TABLE public.videos 
  ADD COLUMN IF NOT EXISTS duration INTEGER;

-- Add view_count column
-- Track video popularity and engagement
ALTER TABLE public.videos 
  ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0;

-- Add metadata column for additional video information (JSONB)
-- Stores flexible data like: status, publishedAt, tags, etc.
ALTER TABLE public.videos 
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Create index on api_video_id for faster lookups
-- Useful when querying by api.video ID
CREATE INDEX IF NOT EXISTS idx_videos_api_video_id ON public.videos(api_video_id) 
  WHERE api_video_id IS NOT NULL;

-- Create index on view_count for sorting popular videos
-- Enables efficient queries for trending/popular videos
CREATE INDEX IF NOT EXISTS idx_videos_view_count ON public.videos(view_count DESC NULLS LAST);

-- Create index on created_at for chronological sorting (if not exists)
-- Helps with feed ordering
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON public.videos(created_at DESC NULLS LAST);

-- Add comments to document the new fields
COMMENT ON COLUMN public.videos.api_video_id IS 'api.video video ID (starts with "vi") for streaming via api.video player';
COMMENT ON COLUMN public.videos.thumbnail_url IS 'URL to video thumbnail image (from api.video or custom)';
COMMENT ON COLUMN public.videos.duration IS 'Video duration in seconds (for display and filtering)';
COMMENT ON COLUMN public.videos.view_count IS 'Number of times video has been viewed (for analytics and trending)';
COMMENT ON COLUMN public.videos.metadata IS 'Additional video metadata in JSON format (status, publishedAt, tags, etc.)';

-- Note: The existing 'src' column will continue to work for backward compatibility
-- Videos can use either:
--   - api_video_id (for api.video streaming) OR
--   - src (for direct video URLs)
--   - Both can coexist in the same table



