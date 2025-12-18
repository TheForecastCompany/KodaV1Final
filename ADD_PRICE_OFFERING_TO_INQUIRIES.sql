-- Add price_offering column to marketplace_inquiries table
-- This allows buyers to include a price offer when sending inquiries

ALTER TABLE public.marketplace_inquiries
  ADD COLUMN IF NOT EXISTS price_offering numeric(10, 2);

COMMENT ON COLUMN public.marketplace_inquiries.price_offering IS 'Optional price offering from the buyer (in the listing currency)';







