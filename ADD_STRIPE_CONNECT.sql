-- Add Stripe Connect fields to profiles table
-- This allows users to connect their Stripe accounts for direct payments

-- Add stripe_connect_account_id column to store the Stripe Connect account ID
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_connect_account_id TEXT;

-- Add stripe_connect_onboarding_complete column to track onboarding status
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_connect_onboarding_complete BOOLEAN DEFAULT FALSE;

-- Add stripe_connect_onboarding_url column to store the onboarding link (temporary)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_connect_onboarding_url TEXT;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_connect_account_id 
ON public.profiles(stripe_connect_account_id) 
WHERE stripe_connect_account_id IS NOT NULL;

-- Add comment to document the columns
COMMENT ON COLUMN public.profiles.stripe_connect_account_id IS 'Stripe Connect account ID (acct_xxx) for receiving payments';
COMMENT ON COLUMN public.profiles.stripe_connect_onboarding_complete IS 'Whether the user has completed Stripe Connect onboarding';
COMMENT ON COLUMN public.profiles.stripe_connect_onboarding_url IS 'Temporary onboarding URL (expires after use)';



