REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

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

DROP POLICY "Admins can update tickets" ON public.tickets;
DROP POLICY "Requesters can cancel their own open tickets" ON public.tickets;

CREATE POLICY "Admins can update and requesters can cancel tickets"
ON public.tickets FOR UPDATE TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR ((SELECT auth.uid()) = requester_id AND status = 'Open')
)
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR ((SELECT auth.uid()) = requester_id AND status = 'Cancelled')
);