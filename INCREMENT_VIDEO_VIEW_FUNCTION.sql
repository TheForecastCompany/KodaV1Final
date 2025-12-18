-- Function to increment video view count
-- This is used by the VideoFeed component to track video views

CREATE OR REPLACE FUNCTION increment_video_view(video_id BIGINT)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.videos
  SET view_count = COALESCE(view_count, 0) + 1
  WHERE id = video_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION increment_video_view(BIGINT) TO authenticated;

-- Optional: Add comment
COMMENT ON FUNCTION increment_video_view IS 'Increments the view_count for a video by 1';



