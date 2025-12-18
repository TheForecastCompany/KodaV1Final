-- Create marketplace_inquiries table for storing buyer inquiries about listings
-- This table stores inquiries from buyers to sellers about marketplace listings

CREATE TABLE IF NOT EXISTS public.marketplace_inquiries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL,
  buyer_id uuid NOT NULL,
  message text NOT NULL,
  price_offering numeric(10, 2),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'closed')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_inquiries_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_inquiries_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_inquiries_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Create index on listing_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_marketplace_inquiries_listing_id ON public.marketplace_inquiries(listing_id);

-- Create index on buyer_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_marketplace_inquiries_buyer_id ON public.marketplace_inquiries(buyer_id);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS idx_marketplace_inquiries_status ON public.marketplace_inquiries(status);

-- Enable RLS (Row Level Security)
ALTER TABLE public.marketplace_inquiries ENABLE ROW LEVEL SECURITY;

-- Policy: Buyers can view their own inquiries
CREATE POLICY "Buyers can view their own inquiries"
  ON public.marketplace_inquiries
  FOR SELECT
  USING (auth.uid() = buyer_id);

-- Policy: Sellers can view inquiries for their listings
CREATE POLICY "Sellers can view inquiries for their listings"
  ON public.marketplace_inquiries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_listings
      WHERE marketplace_listings.id = marketplace_inquiries.listing_id
      AND marketplace_listings.seller_id = auth.uid()
    )
  );

-- Policy: Buyers can insert their own inquiries
CREATE POLICY "Buyers can insert their own inquiries"
  ON public.marketplace_inquiries
  FOR INSERT
  WITH CHECK (auth.uid() = buyer_id);

-- Policy: Sellers can update inquiries for their listings
CREATE POLICY "Sellers can update inquiries for their listings"
  ON public.marketplace_inquiries
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_listings
      WHERE marketplace_listings.id = marketplace_inquiries.listing_id
      AND marketplace_listings.seller_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.marketplace_listings
      WHERE marketplace_listings.id = marketplace_inquiries.listing_id
      AND marketplace_listings.seller_id = auth.uid()
    )
  );

-- Policy: Buyers can delete their own inquiries
CREATE POLICY "Buyers can delete their own inquiries"
  ON public.marketplace_inquiries
  FOR DELETE
  USING (auth.uid() = buyer_id);

-- Create a function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_marketplace_inquiries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_marketplace_inquiries_updated_at
  BEFORE UPDATE ON public.marketplace_inquiries
  FOR EACH ROW
  EXECUTE FUNCTION update_marketplace_inquiries_updated_at();

COMMENT ON TABLE public.marketplace_inquiries IS 'Stores inquiries from buyers to sellers about marketplace listings';
COMMENT ON COLUMN public.marketplace_inquiries.status IS 'Status of the inquiry: pending, answered, or closed';
COMMENT ON COLUMN public.marketplace_inquiries.message IS 'The inquiry message from the buyer to the seller';
COMMENT ON COLUMN public.marketplace_inquiries.price_offering IS 'Optional price offering from the buyer (in the listing currency)';

