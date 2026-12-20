CREATE TABLE public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id text NOT NULL UNIQUE,
  branch_name text NOT NULL,
  region_name text,
  state text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id text NOT NULL UNIQUE,
  employee_name text NOT NULL,
  department text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.asset_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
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

INSERT INTO public.branches (branch_id, branch_name, region_name, state)
SELECT DISTINCT ON (trim(branch_id))
  trim(branch_id),
  COALESCE(NULLIF(trim(branch_name), ''), trim(branch_id)),
  NULLIF(trim(region_name), ''),
  NULLIF(trim(state), '')
FROM public.masterasset
WHERE COALESCE(trim(branch_id), '') <> ''
ORDER BY trim(branch_id), id;

INSERT INTO public.employees (employee_id, employee_name, department)
SELECT DISTINCT ON (trim(employee_id))
  trim(employee_id),
  COALESCE(NULLIF(trim(employee_name), ''), trim(employee_id)),
  NULLIF(trim(department), '')
FROM public.masterasset
WHERE COALESCE(trim(employee_id), '') <> ''
ORDER BY trim(employee_id), id;

INSERT INTO public.asset_types (name)
SELECT DISTINCT trim(asset_category) FROM public.masterasset
WHERE COALESCE(trim(asset_category), '') <> '';

GRANT INSERT, DELETE ON public.masterasset TO service_role;