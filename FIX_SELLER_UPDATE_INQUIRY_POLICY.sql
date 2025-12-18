-- Fix RLS policy to ensure sellers can update inquiry statuses
-- This allows sellers to accept offers by updating inquiry status to 'offer_accepted'

-- Drop existing seller update policy if it exists (to avoid conflicts)
DROP POLICY IF EXISTS "Sellers can update inquiries for their listings" ON public.marketplace_inquiries;

-- Create/Recreate the policy to allow sellers to update inquiries for their listings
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

-- Verify the policy was created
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
WHERE tablename = 'marketplace_inquiries'
ORDER BY policyname;







