DROP POLICY "Signed-in staff can view profiles" ON public.profiles;
CREATE POLICY "People can view their own profile"
ON public.profiles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id);

DROP POLICY "Signed-in staff can view roles" ON public.user_roles;
CREATE POLICY "People can view their own legacy roles"
ON public.user_roles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);