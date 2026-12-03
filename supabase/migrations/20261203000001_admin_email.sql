create or replace function public.arcade_publisher_access()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and lower(u.email) = 'belem.happycode@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;
revoke execute on function public.arcade_publisher_access() from public, anon;
grant execute on function public.arcade_publisher_access() to authenticated;
