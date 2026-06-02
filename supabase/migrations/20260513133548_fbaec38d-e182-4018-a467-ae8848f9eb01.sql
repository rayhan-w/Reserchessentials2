CREATE TABLE public.saved_citations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  post_id UUID,
  title TEXT NOT NULL,
  authors TEXT,
  publication_year INTEGER,
  journal TEXT,
  publisher TEXT,
  doi TEXT,
  url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.saved_citations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own citations"
ON public.saved_citations FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users insert own citations"
ON public.saved_citations FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own citations"
ON public.saved_citations FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users delete own citations or admins delete any"
ON public.saved_citations FOR DELETE
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_saved_citations_updated_at
BEFORE UPDATE ON public.saved_citations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_saved_citations_user ON public.saved_citations(user_id, created_at DESC);