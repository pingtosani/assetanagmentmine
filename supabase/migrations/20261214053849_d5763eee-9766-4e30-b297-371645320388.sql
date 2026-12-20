CREATE TYPE public.app_access_role AS ENUM ('user', 'region_admin', 'super_admin');

CREATE TABLE public.app_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role public.app_access_role NOT NULL DEFAULT 'user',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX app_users_email_unique ON public.app_users (lower(email));
GRANT SELECT ON public.app_users TO authenticated;
GRANT ALL ON public.app_users TO service_role;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People can view their own app access"
ON public.app_users FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE TABLE public.app_user_regions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  app_user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  region_name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (app_user_id, region_name)
);
GRANT SELECT ON public.app_user_regions TO authenticated;
GRANT ALL ON public.app_user_regions TO service_role;
ALTER TABLE public.app_user_regions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People can view their own region assignments"
ON public.app_user_regions FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.app_users
  WHERE app_users.id = app_user_id AND app_users.user_id = (SELECT auth.uid())
));

CREATE TRIGGER update_app_users_updated_at BEFORE UPDATE ON public.app_users
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_app_user_regions_updated_at BEFORE UPDATE ON public.app_user_regions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.can_view_region(_user_id UUID, _region TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_users u
    WHERE u.user_id = _user_id AND u.active
      AND (
        u.role = 'super_admin'
        OR (_region IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.app_user_regions r
          WHERE r.app_user_id = u.id AND r.region_name = _region
        ))
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_region(_user_id UUID, _region TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_users u
    WHERE u.user_id = _user_id AND u.active
      AND u.role IN ('region_admin', 'super_admin')
      AND (
        u.role = 'super_admin'
        OR (_region IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.app_user_regions r
          WHERE r.app_user_id = u.id AND r.region_name = _region
        ))
      )
  )
$$;

REVOKE EXECUTE ON FUNCTION public.can_view_region(UUID, TEXT) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.can_manage_region(UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_view_region(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_region(UUID, TEXT) TO authenticated, service_role;

INSERT INTO public.app_users (user_id, email, full_name, role, active)
SELECT p.id, p.email, COALESCE(NULLIF(TRIM(p.full_name), ''), p.email),
  CASE WHEN EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'admin')
    THEN 'super_admin'::public.app_access_role ELSE 'user'::public.app_access_role END,
  true
FROM public.profiles p
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, COALESCE(NEW.email, ''), NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  UPDATE public.app_users
  SET user_id = NEW.id,
      full_name = COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), full_name)
  WHERE lower(email) = lower(COALESCE(NEW.email, '')) AND user_id IS NULL;

  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

DROP POLICY "Requesters and admins can view tickets" ON public.tickets;
DROP POLICY "Signed-in users can create their own tickets" ON public.tickets;
DROP POLICY "Admins can update and requesters can cancel tickets" ON public.tickets;

CREATE POLICY "Users can view tickets in their regions"
ON public.tickets FOR SELECT TO authenticated
USING ((SELECT public.can_view_region((SELECT auth.uid()), region_name)));

CREATE POLICY "Users can raise tickets in their regions"
ON public.tickets FOR INSERT TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = requester_id
  AND status = 'Open'
  AND (SELECT public.can_view_region((SELECT auth.uid()), region_name))
);

CREATE POLICY "Region managers can update and requesters can cancel tickets"
ON public.tickets FOR UPDATE TO authenticated
USING (
  (SELECT public.can_manage_region((SELECT auth.uid()), region_name))
  OR ((SELECT auth.uid()) = requester_id AND status = 'Open' AND (SELECT public.can_view_region((SELECT auth.uid()), region_name)))
)
WITH CHECK (
  (SELECT public.can_manage_region((SELECT auth.uid()), region_name))
  OR ((SELECT auth.uid()) = requester_id AND status = 'Cancelled' AND (SELECT public.can_view_region((SELECT auth.uid()), region_name)))
);