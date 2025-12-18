-- Add price_offering column to existing marketplace_inquiries table
ALTER TABLE public.marketplace_inquiries
  ADD COLUMN IF NOT EXISTS price_offering numeric(10, 2);

-- Add comment to document the column
COMMENT ON COLUMN public.marketplace_inquiries.price_offering IS 'Optional price offering from the buyer (in the listing currency)';







