begin;
insert into storage.buckets (id,name,public,file_size_limit)
values ('arcade-publications','arcade-publications',true,12582912)
on conflict (id) do nothing;

create table public.arcade_publications (
  id uuid primary key,
  title text not null check (length(trim(title)) between 1 and 70),
  author text not null check (length(trim(author)) between 1 and 70),
  track text not null check (track in ('games','robotica','designer')),
  category text not null check (category in ('Aventura','Ação','Raciocínio','Outros')),
  featured boolean not null default false check (not featured or track = 'games'),
  cover text check (cover in ('cover.png','cover.jpg','cover.webp')),
  published_at timestamptz not null default now()
);
alter table public.arcade_publications enable row level security;
revoke all on public.arcade_publications from public, anon, authenticated;
grant select on public.arcade_publications to anon, authenticated;
grant insert (id,title,author,track,category,featured,cover) on public.arcade_publications to authenticated;
create policy arcade_catalog_read on public.arcade_publications for select to anon, authenticated using (true);

create policy arcade_storage_read_for_publisher on storage.objects for select to authenticated
using (bucket_id='arcade-publications' and (select public.arcade_publisher_access()));
create policy arcade_storage_upload_for_publisher on storage.objects for insert to authenticated
with check (bucket_id='arcade-publications' and (select public.arcade_publisher_access())
  and split_part(name,'/',1) ~ '^[0-9a-f-]{36}$');
create policy arcade_storage_cleanup_drafts on storage.objects for delete to authenticated
using (bucket_id='arcade-publications' and (select public.arcade_publisher_access())
  and not exists (select 1 from public.arcade_publications p where p.id::text=split_part(name,'/',1)));

create policy arcade_catalog_publish on public.arcade_publications for insert to authenticated
with check ((select public.arcade_publisher_access()) and exists (
  select 1 from storage.objects o where o.bucket_id='arcade-publications'
  and o.name=arcade_publications.id::text||'/index.json'
));
commit;
