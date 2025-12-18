-- Create video interactions tables for likes, comments, and shares
-- This enables TikTok/Instagram Reels-like features

-- Video Likes Table
CREATE TABLE IF NOT EXISTS public.video_likes (
  id BIGSERIAL PRIMARY KEY,
  video_id BIGINT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(video_id, user_id)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_video_likes_video_id ON public.video_likes(video_id);
CREATE INDEX IF NOT EXISTS idx_video_likes_user_id ON public.video_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_video_likes_created_at ON public.video_likes(created_at DESC);

-- Video Comments Table
CREATE TABLE IF NOT EXISTS public.video_comments (
  id BIGSERIAL PRIMARY KEY,
  video_id BIGINT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN DEFAULT FALSE
);

-- Create indexes for comments
CREATE INDEX IF NOT EXISTS idx_video_comments_video_id ON public.video_comments(video_id);
CREATE INDEX IF NOT EXISTS idx_video_comments_user_id ON public.video_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_video_comments_created_at ON public.video_comments(created_at DESC);

-- Video Shares Table (for tracking shares)
CREATE TABLE IF NOT EXISTS public.video_shares (
  id BIGSERIAL PRIMARY KEY,
  video_id BIGINT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  share_type TEXT DEFAULT 'link', -- 'link', 'embed', etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for shares
CREATE INDEX IF NOT EXISTS idx_video_shares_video_id ON public.video_shares(video_id);
CREATE INDEX IF NOT EXISTS idx_video_shares_user_id ON public.video_shares(user_id);

-- Add like_count column to videos table (denormalized for performance)
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS like_count INTEGER DEFAULT 0;

-- Add comment_count column to videos table
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS comment_count INTEGER DEFAULT 0;

-- Add share_count column to videos table
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS share_count INTEGER DEFAULT 0;

-- Create function to update like count
CREATE OR REPLACE FUNCTION update_video_like_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos
    SET like_count = COALESCE(like_count, 0) + 1
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.videos
    SET like_count = GREATEST(COALESCE(like_count, 0) - 1, 0)
    WHERE id = OLD.video_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for like count
DROP TRIGGER IF EXISTS trigger_update_video_like_count ON public.video_likes;
CREATE TRIGGER trigger_update_video_like_count
  AFTER INSERT OR DELETE ON public.video_likes
  FOR EACH ROW EXECUTE FUNCTION update_video_like_count();

-- Create function to update comment count
CREATE OR REPLACE FUNCTION update_video_comment_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos
    SET comment_count = COALESCE(comment_count, 0) + 1
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.videos
    SET comment_count = GREATEST(COALESCE(comment_count, 0) - 1, 0)
    WHERE id = OLD.video_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Handle soft delete
    IF OLD.is_deleted = FALSE AND NEW.is_deleted = TRUE THEN
      UPDATE public.videos
      SET comment_count = GREATEST(COALESCE(comment_count, 0) - 1, 0)
      WHERE id = NEW.video_id;
    ELSIF OLD.is_deleted = TRUE AND NEW.is_deleted = FALSE THEN
      UPDATE public.videos
      SET comment_count = COALESCE(comment_count, 0) + 1
      WHERE id = NEW.video_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for comment count
DROP TRIGGER IF EXISTS trigger_update_video_comment_count ON public.video_comments;
CREATE TRIGGER trigger_update_video_comment_count
  AFTER INSERT OR DELETE OR UPDATE ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION update_video_comment_count();

-- Create function to update share count
CREATE OR REPLACE FUNCTION update_video_share_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos
    SET share_count = COALESCE(share_count, 0) + 1
    WHERE id = NEW.video_id;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for share count
DROP TRIGGER IF EXISTS trigger_update_video_share_count ON public.video_shares;
CREATE TRIGGER trigger_update_video_share_count
  AFTER INSERT ON public.video_shares
  FOR EACH ROW EXECUTE FUNCTION update_video_share_count();

-- Grant permissions
GRANT SELECT, INSERT, DELETE ON public.video_likes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_comments TO authenticated;
GRANT SELECT, INSERT ON public.video_shares TO authenticated;

-- Add comments
COMMENT ON TABLE public.video_likes IS 'Stores user likes on videos';
COMMENT ON TABLE public.video_comments IS 'Stores user comments on videos';
COMMENT ON TABLE public.video_shares IS 'Tracks video shares';
COMMENT ON COLUMN public.videos.like_count IS 'Cached count of likes (updated via trigger)';
COMMENT ON COLUMN public.videos.comment_count IS 'Cached count of comments (updated via trigger)';
COMMENT ON COLUMN public.videos.share_count IS 'Cached count of shares (updated via trigger)';



