begin;
alter table public.arcade_publications drop constraint arcade_publications_track_check;
alter table public.arcade_publications add constraint arcade_publications_track_check
  check (track in ('games','robotica','designer','aplicativos'));
alter table public.arcade_publications
  add column views bigint not null default 0,
  add column likes bigint not null default 0;

create table arcade_private.game_likes (
  game_id uuid not null references public.arcade_publications(id) on delete cascade,
  visitor_id uuid not null,
  primary key (game_id, visitor_id)
);
alter table arcade_private.game_likes enable row level security;
revoke all on arcade_private.game_likes from public, anon, authenticated;

create function public.arcade_game_view(game uuid)
returns bigint language sql security definer set search_path=''
as $$
  update public.arcade_publications p set views=p.views+1 where p.id=game returning p.views;
$$;

create function public.arcade_game_like(game uuid, visitor uuid, liked boolean)
returns bigint language plpgsql security definer set search_path=''
as $$
declare
  total bigint;
  changed integer;
begin
  select p.likes into total from public.arcade_publications p where p.id=game for update;
  if not found then return null; end if;
  if visitor is null or liked is null then return total; end if;
  if liked then
    insert into arcade_private.game_likes(game_id,visitor_id) values (game,visitor) on conflict do nothing;
  else
    delete from arcade_private.game_likes l where l.game_id=game and l.visitor_id=visitor;
  end if;
  get diagnostics changed = row_count;
  if changed <> 0 then
    update public.arcade_publications p set likes=p.likes+case when liked then 1 else -1 end where p.id=game returning p.likes into total;
  end if;
  return total;
end;
$$;
revoke all on function public.arcade_game_view(uuid), public.arcade_game_like(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.arcade_game_view(uuid), public.arcade_game_like(uuid,uuid,boolean) to anon, authenticated;
commit;
