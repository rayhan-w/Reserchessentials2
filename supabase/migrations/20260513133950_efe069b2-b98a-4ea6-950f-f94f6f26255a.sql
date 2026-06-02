-- Drop the problematic view
DROP VIEW IF EXISTS public.public_profiles;

-- Create private contacts table
CREATE TABLE public.profile_contacts (
  user_id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  mobile TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profile_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own contacts"
ON public.profile_contacts FOR SELECT
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users insert own contacts"
ON public.profile_contacts FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own contacts"
ON public.profile_contacts FOR UPDATE
USING (auth.uid() = user_id);

CREATE TRIGGER update_profile_contacts_updated_at
BEFORE UPDATE ON public.profile_contacts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Backfill from existing profiles
INSERT INTO public.profile_contacts (user_id, email, mobile)
SELECT user_id, email, mobile FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

-- Drop sensitive columns from profiles
ALTER TABLE public.profiles DROP COLUMN email, DROP COLUMN mobile;

-- Restore public read on the now-safe profiles table
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT
USING (true);

-- Update handle_new_user trigger to write into both tables
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'name', 'User'));

  INSERT INTO public.profile_contacts (user_id, email, mobile)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'mobile');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  RETURN NEW;
END;
$$;

-- Update admin_delete_user_data to also clean contacts
CREATE OR REPLACE FUNCTION public.admin_delete_user_data(_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;
  IF _target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot delete yourself';
  END IF;

  DELETE FROM public.posts WHERE user_id = _target_user_id;
  DELETE FROM public.user_roles WHERE user_id = _target_user_id;
  DELETE FROM public.profile_contacts WHERE user_id = _target_user_id;
  DELETE FROM public.profiles WHERE user_id = _target_user_id;
END;
$$;