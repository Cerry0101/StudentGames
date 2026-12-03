begin;

create schema if not exists arcade_private;
revoke all on schema arcade_private from public, anon, authenticated;

create table arcade_private.teacher_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'pending' check (role in ('pending', 'teacher', 'admin')),
  requested_at timestamptz not null default now()
);
alter table arcade_private.teacher_access enable row level security;
revoke all on arcade_private.teacher_access from public, anon, authenticated;

create function public.arcade_teacher_access()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  account_role text;
begin
  if account_id is null or not exists (
    select 1 from auth.users u where u.id = account_id and u.email_confirmed_at is not null
  ) then
    raise exception 'Confirme seu e-mail antes de solicitar acesso.' using errcode = '42501';
  end if;

  insert into arcade_private.teacher_access (user_id)
  values (account_id) on conflict (user_id) do nothing;

  select a.role into account_role from arcade_private.teacher_access a where a.user_id = account_id;
  return account_role;
end;
$$;

create function public.arcade_teacher_requests()
returns table (user_id uuid, email text, requested_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from arcade_private.teacher_access a join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid() and a.role = 'admin' and u.email_confirmed_at is not null
  ) then
    raise exception 'Acesso restrito ao administrador.' using errcode = '42501';
  end if;
  return query
    select a.user_id, u.email::text, a.requested_at
    from arcade_private.teacher_access a join auth.users u on u.id = a.user_id
    where a.role = 'pending' and u.email_confirmed_at is not null
    order by a.requested_at;
end;
$$;

create function public.arcade_approve_teacher(target_user uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from arcade_private.teacher_access a join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid() and a.role = 'admin' and u.email_confirmed_at is not null
  ) then
    raise exception 'Acesso restrito ao administrador.' using errcode = '42501';
  end if;
  update arcade_private.teacher_access a set role = 'teacher'
  where a.user_id = target_user and a.role = 'pending'
    and exists (select 1 from auth.users u where u.id = a.user_id and u.email_confirmed_at is not null);
  return found;
end;
$$;

revoke execute on function public.arcade_teacher_access(), public.arcade_teacher_requests(), public.arcade_approve_teacher(uuid)
  from public, anon, authenticated;
grant execute on function public.arcade_teacher_access(), public.arcade_teacher_requests(), public.arcade_approve_teacher(uuid)
  to authenticated;

commit;
