-- Universities table
CREATE TABLE public.universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Universities viewable by everyone" ON public.universities FOR SELECT USING (true);
CREATE POLICY "Admins insert universities" ON public.universities FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update universities" ON public.universities FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete universities" ON public.universities FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Moderators table (per-university moderation)
CREATE TABLE public.moderators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, university_id)
);
ALTER TABLE public.moderators ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_moderator(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.moderators WHERE user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_of(_user_id uuid, _uni_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.moderators WHERE user_id = _user_id AND university_id = _uni_id)
$$;

CREATE POLICY "Moderators viewable by everyone" ON public.moderators FOR SELECT USING (true);
CREATE POLICY "Admins manage moderators" ON public.moderators FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Posts: add status + university + approval tracking
ALTER TABLE public.posts
  ADD COLUMN status text NOT NULL DEFAULT 'pending',
  ADD COLUMN university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  ADD COLUMN approved_by uuid,
  ADD COLUMN approved_at timestamptz;

ALTER TABLE public.posts ADD CONSTRAINT posts_status_check
  CHECK (status IN ('pending','approved','rejected'));

-- Existing posts: auto-approve so nothing breaks
UPDATE public.posts SET status = 'approved', approved_at = now();

-- Replace SELECT policy: only approved visible publicly; owner/admin/moderator-of-uni can see pending
DROP POLICY IF EXISTS "Posts are viewable by everyone" ON public.posts;
CREATE POLICY "Approved posts viewable; pending visible to author/admin/moderator"
ON public.posts FOR SELECT USING (
  status = 'approved'
  OR auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin')
  OR (university_id IS NOT NULL AND public.is_moderator_of(auth.uid(), university_id))
);

-- UPDATE policy: owner OR admin OR moderator-of-uni (moderator can approve/reject)
DROP POLICY IF EXISTS "Users can update their own posts" ON public.posts;
CREATE POLICY "Owner/admin/moderator can update posts"
ON public.posts FOR UPDATE USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin')
  OR (university_id IS NOT NULL AND public.is_moderator_of(auth.uid(), university_id))
);

-- DELETE policy: extend to moderators of that university
DROP POLICY IF EXISTS "Users can delete their own posts or admins can delete any" ON public.posts;
CREATE POLICY "Owner/admin/moderator can delete posts"
ON public.posts FOR DELETE USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin')
  OR (university_id IS NOT NULL AND public.is_moderator_of(auth.uid(), university_id))
);
