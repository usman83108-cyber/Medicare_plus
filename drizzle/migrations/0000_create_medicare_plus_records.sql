CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'ml')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT INSERT ON public.profiles TO supabase_auth_admin;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));

CREATE TABLE public.medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  dosage text NOT NULL,
  frequency text NOT NULL DEFAULT 'Daily',
  times text NOT NULL DEFAULT '08:00',
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  refill_threshold integer NOT NULL DEFAULT 5 CHECK (refill_threshold >= 0),
  instructions text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medicines TO authenticated;
GRANT ALL ON public.medicines TO service_role;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own medicines" ON public.medicines FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can add their own medicines" ON public.medicines FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can update their own medicines" ON public.medicines FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can delete their own medicines" ON public.medicines FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.dose_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicine_id uuid NOT NULL REFERENCES public.medicines(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  scheduled_time text NOT NULL,
  status text NOT NULL CHECK (status IN ('taken', 'skipped')),
  logged_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dose_logs TO authenticated;
GRANT ALL ON public.dose_logs TO service_role;
ALTER TABLE public.dose_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own dose records" ON public.dose_logs FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = dose_logs.medicine_id AND m.user_id = (SELECT auth.uid())));
CREATE POLICY "Users can add their own dose records" ON public.dose_logs FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = dose_logs.medicine_id AND m.user_id = (SELECT auth.uid())));
CREATE POLICY "Users can update their own dose records" ON public.dose_logs FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = dose_logs.medicine_id AND m.user_id = (SELECT auth.uid()))) WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = dose_logs.medicine_id AND m.user_id = (SELECT auth.uid())));
CREATE POLICY "Users can delete their own dose records" ON public.dose_logs FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = dose_logs.medicine_id AND m.user_id = (SELECT auth.uid())));
CREATE INDEX dose_logs_user_logged_at_idx ON public.dose_logs (user_id, logged_at DESC);

CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL,
  extracted_text text NOT NULL DEFAULT '',
  extraction_status text NOT NULL DEFAULT 'not_run' CHECK (extraction_status IN ('not_run', 'completed', 'unavailable')),
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prescriptions TO authenticated;
GRANT ALL ON public.prescriptions TO service_role;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own prescriptions" ON public.prescriptions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can add their own prescriptions" ON public.prescriptions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can update their own prescriptions" ON public.prescriptions FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can delete their own prescriptions" ON public.prescriptions FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, language)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'name', ''), 'New member'),
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'language', ''), 'en')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user_profile() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user_profile() TO supabase_auth_admin;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
CREATE TRIGGER medicare_handle_new_user_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

CREATE OR REPLACE FUNCTION public.log_medicine_dose(p_medicine_id uuid, p_status text, p_scheduled_time text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_medicine_id uuid;
  v_log_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_status NOT IN ('taken', 'skipped') THEN
    RAISE EXCEPTION 'Invalid dose status';
  END IF;
  UPDATE public.medicines
  SET stock = CASE WHEN p_status = 'taken' AND stock > 0 THEN stock - 1 ELSE stock END
  WHERE id = p_medicine_id AND user_id = (SELECT auth.uid()) AND active = true
  RETURNING id INTO v_medicine_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Medicine not found';
  END IF;
  INSERT INTO public.dose_logs (medicine_id, user_id, scheduled_time, status)
  VALUES (v_medicine_id, (SELECT auth.uid()), COALESCE(p_scheduled_time, to_char(now(), 'YYYY-MM-DD HH24:MI')), p_status)
  RETURNING id INTO v_log_id;
  RETURN v_log_id;
END;
$$;
REVOKE ALL ON FUNCTION public.log_medicine_dose(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_medicine_dose(uuid, text, text) TO authenticated;

CREATE POLICY "Users can read their private prescription files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'prescriptions' AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text));
CREATE POLICY "Users can upload their private prescription files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'prescriptions' AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text));
CREATE POLICY "Users can delete their private prescription files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'prescriptions' AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text));