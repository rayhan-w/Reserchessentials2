-- 1) Restrict profiles SELECT (no more public exposure of email/mobile)
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- 2) Public-safe view exposing only non-sensitive columns
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT id, user_id, name, avatar_url, bio, created_at
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- 3) Make storage buckets non-public (direct URLs still work via existing object policies)
UPDATE storage.buckets SET public = false WHERE id IN ('avatars', 'attachments');

-- 4) Length constraints on posts
ALTER TABLE public.posts
  ADD CONSTRAINT posts_title_length CHECK (char_length(title) BETWEEN 3 AND 300),
  ADD CONSTRAINT posts_content_length CHECK (char_length(content) BETWEEN 10 AND 100000);