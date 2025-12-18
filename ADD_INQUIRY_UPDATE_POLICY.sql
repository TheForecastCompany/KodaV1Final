-- Add policy to allow buyers to update their own inquiries
-- This enables buyers to edit their inquiry messages and price offerings

CREATE POLICY "Buyers can update their own inquiries"
  ON public.marketplace_inquiries
  FOR UPDATE
  USING (auth.uid() = buyer_id)
  WITH CHECK (auth.uid() = buyer_id);

-- Add policy to allow sellers to delete inquiries for their listings
CREATE POLICY "Sellers can delete inquiries for their listings"
  ON public.marketplace_inquiries
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_listings
      WHERE marketplace_listings.id = marketplace_inquiries.listing_id
      AND marketplace_listings.seller_id = auth.uid()
    )
  );







