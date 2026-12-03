begin;
create function public.arcade_publisher_access()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and u.email = 'admin@arcade-escola.example.com'
      and u.email_confirmed_at is not null
  );
$$;
revoke execute on function public.arcade_publisher_access() from public, anon, authenticated;
grant execute on function public.arcade_publisher_access() to authenticated;
revoke execute on function public.arcade_teacher_access(), public.arcade_teacher_requests(), public.arcade_approve_teacher(uuid)
  from public, anon, authenticated;
commit;
