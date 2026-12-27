-- Run supabase/notices.sql first; it defines the shared admin-check function.
create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  details text not null check (length(btrim(details)) > 0),
  location_name text not null check (length(btrim(location_name)) > 0),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

alter table public.workshops enable row level security;

grant select on public.workshops to anon, authenticated;
grant insert, update, delete on public.workshops to authenticated;
grant execute on function public.is_commons_admin() to authenticated;

drop policy if exists workshops_read_public on public.workshops;
create policy workshops_read_public
  on public.workshops for select
  to anon, authenticated
  using (true);

drop policy if exists workshops_admin_insert on public.workshops;
create policy workshops_admin_insert
  on public.workshops for insert
  to authenticated
  with check (public.is_commons_admin());

drop policy if exists workshops_admin_update on public.workshops;
create policy workshops_admin_update
  on public.workshops for update
  to authenticated
  using (public.is_commons_admin())
  with check (public.is_commons_admin());

drop policy if exists workshops_admin_delete on public.workshops;
create policy workshops_admin_delete
  on public.workshops for delete
  to authenticated
  using (public.is_commons_admin());
