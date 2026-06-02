ALTER TABLE public.posts
  ADD COLUMN authors TEXT,
  ADD COLUMN publication_year INTEGER,
  ADD COLUMN journal TEXT,
  ADD COLUMN publisher TEXT,
  ADD COLUMN doi TEXT,
  ADD COLUMN url TEXT;