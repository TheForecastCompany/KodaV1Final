-- Fix inquiry_count to be automatically calculated from actual inquiries
-- This ensures the count is always accurate

-- Function to update inquiry count for a specific listing (recalculates from actual count)
CREATE OR REPLACE FUNCTION update_listing_inquiry_count(listing_uuid uuid)
RETURNS void AS $$
BEGIN
  UPDATE public.marketplace_listings
  SET inquiry_count = (
    SELECT COUNT(*)
    FROM public.marketplace_inquiries
    WHERE listing_id = listing_uuid
  )
  WHERE id = listing_uuid;
END;
$$ LANGUAGE plpgsql;

-- Function to automatically update inquiry count when inquiry is inserted
-- This replaces or works alongside the existing update_listing_stats function
CREATE OR REPLACE FUNCTION increment_inquiry_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.marketplace_listings
  SET inquiry_count = COALESCE(inquiry_count, 0) + 1
  WHERE id = NEW.listing_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to automatically update inquiry count when inquiry is deleted
CREATE OR REPLACE FUNCTION decrement_inquiry_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.marketplace_listings
  SET inquiry_count = GREATEST(COALESCE(inquiry_count, 0) - 1, 0)
  WHERE id = OLD.listing_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist (to avoid conflicts)
DROP TRIGGER IF EXISTS trigger_increment_inquiry_count ON public.marketplace_inquiries;
DROP TRIGGER IF EXISTS trigger_decrement_inquiry_count ON public.marketplace_inquiries;

-- Create trigger to increment count on insert
-- Note: If update_inquiry_count trigger already exists, you may want to modify that instead
CREATE TRIGGER trigger_increment_inquiry_count
  AFTER INSERT ON public.marketplace_inquiries
  FOR EACH ROW
  EXECUTE FUNCTION increment_inquiry_count();

-- Create trigger to decrement count on delete
CREATE TRIGGER trigger_decrement_inquiry_count
  AFTER DELETE ON public.marketplace_inquiries
  FOR EACH ROW
  EXECUTE FUNCTION decrement_inquiry_count();

-- Sync all existing inquiry counts
DO $$
DECLARE
  listing_record RECORD;
BEGIN
  FOR listing_record IN SELECT id FROM public.marketplace_listings
  LOOP
    PERFORM update_listing_inquiry_count(listing_record.id);
  END LOOP;
END $$;

COMMENT ON FUNCTION update_listing_inquiry_count IS 'Updates the inquiry_count for a specific listing based on actual inquiry count';
COMMENT ON FUNCTION increment_inquiry_count IS 'Automatically increments inquiry_count when a new inquiry is created';
COMMENT ON FUNCTION decrement_inquiry_count IS 'Automatically decrements inquiry_count when an inquiry is deleted';

