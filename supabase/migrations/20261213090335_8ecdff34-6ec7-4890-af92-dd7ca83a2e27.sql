INSERT INTO public.profiles (id, email, full_name)
SELECT u.id, COALESCE(u.email, ''), NULLIF(TRIM(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), '')
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'user'::public.app_role
FROM auth.users AS u
ON CONFLICT (user_id, role) DO NOTHING;