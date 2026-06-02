
-- Add university and profession to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS university_id uuid,
  ADD COLUMN IF NOT EXISTS profession text;

-- Update signup trigger to capture university_id and profession from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uni uuid;
BEGIN
  BEGIN
    _uni := NULLIF(NEW.raw_user_meta_data ->> 'university_id', '')::uuid;
  EXCEPTION WHEN others THEN
    _uni := NULL;
  END;

  INSERT INTO public.profiles (user_id, name, university_id, profession)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', 'User'),
    _uni,
    NULLIF(NEW.raw_user_meta_data ->> 'profession', '')
  );

  INSERT INTO public.profile_contacts (user_id, email, mobile)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'mobile');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  RETURN NEW;
END;
$function$;

-- Seed Bangladesh universities (incl. all Army universities). Idempotent on slug.
INSERT INTO public.universities (name, slug) VALUES
  ('Bangladesh Army University of Science and Technology (BAUST)', 'baust'),
  ('Bangladesh Army University of Engineering & Technology (BAUET)', 'bauet'),
  ('Bangladesh Army International University of Science & Technology (BAIUST)', 'baiust'),
  ('Bangladesh University of Professionals (BUP)', 'bup'),
  ('Military Institute of Science and Technology (MIST)', 'mist'),
  ('Bangabandhu Sheikh Mujibur Rahman Aviation and Aerospace University (BSMRAAU)', 'bsmraau'),
  ('Bangladesh Naval Academy', 'bna'),
  ('Bangladesh Military Academy', 'bma'),
  ('Bangladesh Air Force Academy', 'bafa'),
  ('University of Dhaka (DU)', 'du'),
  ('Bangladesh University of Engineering and Technology (BUET)', 'buet'),
  ('University of Chittagong (CU)', 'cu'),
  ('University of Rajshahi (RU)', 'ru'),
  ('Jahangirnagar University (JU)', 'ju'),
  ('Khulna University (KU)', 'ku'),
  ('Bangladesh Agricultural University (BAU)', 'bau'),
  ('Shahjalal University of Science and Technology (SUST)', 'sust'),
  ('Khulna University of Engineering & Technology (KUET)', 'kuet'),
  ('Rajshahi University of Engineering & Technology (RUET)', 'ruet'),
  ('Chittagong University of Engineering & Technology (CUET)', 'cuet'),
  ('Dhaka University of Engineering & Technology (DUET)', 'duet'),
  ('Islamic University of Technology (IUT)', 'iut'),
  ('North South University (NSU)', 'nsu'),
  ('BRAC University', 'bracu'),
  ('Independent University, Bangladesh (IUB)', 'iub'),
  ('American International University-Bangladesh (AIUB)', 'aiub'),
  ('East West University (EWU)', 'ewu'),
  ('United International University (UIU)', 'uiu'),
  ('Daffodil International University (DIU)', 'diu'),
  ('Ahsanullah University of Science and Technology (AUST)', 'aust')
ON CONFLICT (slug) DO NOTHING;
