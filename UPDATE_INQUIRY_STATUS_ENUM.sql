-- Update marketplace_inquiries status enum to include new statuses
-- This allows for offer acceptance and payment tracking

-- Drop the existing check constraint
ALTER TABLE public.marketplace_inquiries
  DROP CONSTRAINT IF EXISTS marketplace_inquiries_status_check;

-- Add new check constraint with updated status values
ALTER TABLE public.marketplace_inquiries
  ADD CONSTRAINT marketplace_inquiries_status_check 
  CHECK (status IN ('pending', 'answered', 'closed', 'offer_accepted', 'payment_sent'));

COMMENT ON COLUMN public.marketplace_inquiries.status IS 'Status of the inquiry: pending, answered, closed, offer_accepted, or payment_sent';







