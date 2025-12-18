-- Fix RLS policies to ensure buyers and sellers can view sold listings
-- Buyers should see sold listings where they have offer_accepted inquiries
-- Sellers should always see their own listings regardless of status

-- First, check existing policies on marketplace_listings
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'marketplace_listings'
ORDER BY policyname;

-- Policy: Sellers can always view their own listings (regardless of status)
DROP POLICY IF EXISTS "Sellers can view their own listings" ON public.marketplace_listings;
CREATE POLICY "Sellers can view their own listings"
  ON public.marketplace_listings
  FOR SELECT
  USING (seller_id = auth.uid());

-- Policy: Buyers can view sold listings where they have offer_accepted inquiries
DROP POLICY IF EXISTS "Buyers can view sold listings with accepted offers" ON public.marketplace_listings;
CREATE POLICY "Buyers can view sold listings with accepted offers"
  ON public.marketplace_listings
  FOR SELECT
  USING (
    status = 'sold' AND
    EXISTS (
      SELECT 1 FROM public.marketplace_inquiries
      WHERE marketplace_inquiries.listing_id = marketplace_listings.id
      AND marketplace_inquiries.buyer_id = auth.uid()
      AND marketplace_inquiries.status = 'offer_accepted'
    )
  );

-- Policy: Everyone can view active listings (existing policy, but ensure it exists)
DROP POLICY IF EXISTS "Anyone can view active listings" ON public.marketplace_listings;
CREATE POLICY "Anyone can view active listings"
  ON public.marketplace_listings
  FOR SELECT
  USING (status = 'active');

-- Verify all policies were created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename = 'marketplace_listings'
ORDER BY policyname;







