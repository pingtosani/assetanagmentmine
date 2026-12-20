-- =====================================================================
-- Asset Management System - one-time database setup
-- Paste this WHOLE file into Supabase -> SQL Editor -> New query -> Run.
-- Run it only once, on a new empty project.
-- =====================================================================

-- ---------- Helper: keeps "updated_at" fresh ----------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------- Main asset table (all text columns so CSV import is forgiving) ----------
CREATE TABLE public.masterasset (
  id BIGINT PRIMARY KEY,
  asset_category TEXT,
  sl_no TEXT,
  state TEXT,
  region_name TEXT,
  branch_id TEXT,
  branch_name TEXT,
  far_location TEXT,
  description TEXT,
  far_code TEXT,
  purchase_date TEXT,
  physically_available TEXT,
  serial_number TEXT,
  fs_serial_number TEXT,
  make TEXT,
  model_name TEXT,
  host_name TEXT,
  fs_asset_tag TEXT,
  host_mac_id TEXT,
  pc_count_label TEXT,
  far_code_match_name TEXT,
  far_code_match_flag TEXT,
  employee_name TEXT,
  employee_id TEXT,
  name_as_per_far TEXT,
  gkid_far TEXT,
  name_as_per_fs TEXT,
  gkid_as_per_fs TEXT,
  employee_match TEXT,
  managed_by TEXT,
  os_office_type TEXT,
  accops_key TEXT,
  zscaler_username TEXT,
  zscaler_password TEXT,
  zscaler_match TEXT,
  sentinelone_installed TEXT,
  sentinelone_match TEXT,
  department TEXT,
  sub_department TEXT,
  asset_status TEXT,
  tab_id TEXT,
  imei_number TEXT,
  ems TEXT,
  roit_name TEXT,
  tl_name TEXT,
  remarks TEXT,
  remarks_2 TEXT
);
-- Only the app's server can read/write assets (the browser never touches this table directly).
ALTER TABLE public.masterasset ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.masterasset FROM anon, authenticated;
GRANT ALL ON public.masterasset TO service_role;

-- ---------- Login profiles (legacy tables the sign-up trigger still fills) ----------
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  designation TEXT,
  department TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "People can view their own profile"
ON public.profiles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "People can view their own legacy roles"
ON public.user_roles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- ---------- App access: who may use the app, their role and regions ----------
CREATE TYPE public.app_access_role AS ENUM ('user', 'region_admin', 'super_admin');

CREATE TABLE public.app_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role public.app_access_role NOT NULL DEFAULT 'user',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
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
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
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
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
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

-- "Is the signed-in person an active Super Admin?" (used by the master-data rules below)
CREATE SCHEMA IF NOT EXISTS private;
CREATE OR REPLACE FUNCTION private.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_users u
    WHERE u.user_id = (SELECT auth.uid()) AND u.active AND u.role = 'super_admin'
  )
$$;
REVOKE ALL ON FUNCTION private.is_super_admin() FROM public, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_super_admin() TO authenticated, service_role;

-- ---------- Tickets ----------
CREATE TABLE public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number BIGINT GENERATED BY DEFAULT AS IDENTITY UNIQUE,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('User Transfer', 'Location Transfer', 'Asset Deletion', 'Serial Number Update')),
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Approved', 'Rejected', 'Cancelled')),
  requester_id UUID NOT NULL,
  asset_id BIGINT NOT NULL,
  far_code TEXT NOT NULL,
  asset_description TEXT,
  region_name TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.tickets TO authenticated;
GRANT ALL ON public.tickets TO service_role;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

CREATE INDEX tickets_requester_id_idx ON public.tickets (requester_id);
CREATE INDEX tickets_created_at_idx ON public.tickets (created_at DESC);
CREATE INDEX tickets_status_idx ON public.tickets (status);
CREATE INDEX tickets_region_name_idx ON public.tickets (region_name);

CREATE TRIGGER update_tickets_updated_at
BEFORE UPDATE ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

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

-- ---------- Master data: branches, employees, asset types ----------
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id TEXT NOT NULL UNIQUE,
  branch_name TEXT NOT NULL,
  region_name TEXT,
  state TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id TEXT NOT NULL UNIQUE,
  employee_name TEXT NOT NULL,
  department TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.asset_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX branches_region_name_idx ON public.branches (region_name);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.branches, public.employees, public.asset_types TO authenticated;
GRANT ALL ON public.branches, public.employees, public.asset_types TO service_role;

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active app users can view branches" ON public.branches FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.app_users u WHERE u.user_id = (SELECT auth.uid()) AND u.active));
CREATE POLICY "Super admins can add branches" ON public.branches FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can edit branches" ON public.branches FOR UPDATE TO authenticated
  USING ((SELECT private.is_super_admin())) WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can delete branches" ON public.branches FOR DELETE TO authenticated
  USING ((SELECT private.is_super_admin()));

CREATE POLICY "Active app users can view employees" ON public.employees FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.app_users u WHERE u.user_id = (SELECT auth.uid()) AND u.active));
CREATE POLICY "Super admins can add employees" ON public.employees FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can edit employees" ON public.employees FOR UPDATE TO authenticated
  USING ((SELECT private.is_super_admin())) WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can delete employees" ON public.employees FOR DELETE TO authenticated
  USING ((SELECT private.is_super_admin()));

CREATE POLICY "Active app users can view asset types" ON public.asset_types FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.app_users u WHERE u.user_id = (SELECT auth.uid()) AND u.active));
CREATE POLICY "Super admins can add asset types" ON public.asset_types FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can edit asset types" ON public.asset_types FOR UPDATE TO authenticated
  USING ((SELECT private.is_super_admin())) WITH CHECK ((SELECT private.is_super_admin()));
CREATE POLICY "Super admins can delete asset types" ON public.asset_types FOR DELETE TO authenticated
  USING ((SELECT private.is_super_admin()));

CREATE TRIGGER update_branches_updated_at BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_asset_types_updated_at BEFORE UPDATE ON public.asset_types
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- When a login account is created, link it to its app_users row ----------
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

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- Your first Super Admin ----------
-- Waits for the login "admin@app.local" (you create it in the next step of the guide).
-- You then sign in to the app with username:  admin
INSERT INTO public.app_users (email, full_name, role, active)
VALUES ('admin@app.local', 'Admin', 'super_admin', true);
