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