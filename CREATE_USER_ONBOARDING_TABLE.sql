-- Create user_onboarding table for storing onboarding progress
-- This replaces localStorage-based storage for cross-device sync

CREATE TABLE IF NOT EXISTS public.user_onboarding (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  seen_tours jsonb DEFAULT '{}'::jsonb,
  checklist_progress jsonb DEFAULT '{}'::jsonb,
  checklist_dismissed jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_onboarding_pkey PRIMARY KEY (id),
  CONSTRAINT user_onboarding_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_onboarding_user_id ON public.user_onboarding(user_id);

-- Enable RLS (Row Level Security)
ALTER TABLE public.user_onboarding ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only read their own onboarding data
CREATE POLICY "Users can view their own onboarding data"
  ON public.user_onboarding
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own onboarding data
CREATE POLICY "Users can insert their own onboarding data"
  ON public.user_onboarding
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own onboarding data
CREATE POLICY "Users can update their own onboarding data"
  ON public.user_onboarding
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own onboarding data
CREATE POLICY "Users can delete their own onboarding data"
  ON public.user_onboarding
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create a function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_onboarding_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_user_onboarding_updated_at
  BEFORE UPDATE ON public.user_onboarding
  FOR EACH ROW
  EXECUTE FUNCTION update_user_onboarding_updated_at();

-- Optional: Migrate existing localStorage data (if you want to run this manually)
-- This would need to be done client-side by reading localStorage and inserting into DB
-- See migration script below for reference

COMMENT ON TABLE public.user_onboarding IS 'Stores user onboarding progress including seen tours, checklist completion, and dismissal status';
COMMENT ON COLUMN public.user_onboarding.seen_tours IS 'JSON object mapping page keys to boolean (e.g., {"home": true, "marketplace": false})';
COMMENT ON COLUMN public.user_onboarding.checklist_progress IS 'JSON object mapping role keys to checklist items (e.g., {"musician": {"complete_profile": {"completed": true}}})';
COMMENT ON COLUMN public.user_onboarding.checklist_dismissed IS 'JSON object mapping role keys to boolean dismissal status (e.g., {"musician": true})';








