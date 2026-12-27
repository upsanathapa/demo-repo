create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  body text not null check (length(btrim(body)) > 0),
  source_url text check (
    source_url is null
    or source_url ~* '^https://[^[:space:]]+$'
  ),
  status text not null default 'pending'
    constraint notices_status_check check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.notices
  add column if not exists status text not null default 'approved';

update public.notices
set status = 'approved'
where status is null;

alter table public.notices
  alter column status set default 'pending',
  alter column status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'notices_status_check'
      and conrelid = 'public.notices'::regclass
  ) then
    alter table public.notices
      add constraint notices_status_check
      check (status in ('pending', 'approved', 'rejected'));
  end if;
end;
$$;

alter table public.notices enable row level security;

create or replace function public.is_commons_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_commons_admin() from public, anon;
grant execute on function public.is_commons_admin() to authenticated;

grant select on public.notices to anon, authenticated;
grant insert on public.notices to anon, authenticated;
grant update, delete on public.notices to authenticated;

drop policy if exists notices_read_public on public.notices;
create policy notices_read_public
  on public.notices for select
  to anon, authenticated
  using (status = 'approved');

drop policy if exists notices_admin_read_all on public.notices;
create policy notices_admin_read_all
  on public.notices for select
  to authenticated
  using (public.is_commons_admin());

drop policy if exists notices_public_submit on public.notices;
create policy notices_public_submit
  on public.notices for insert
  to anon, authenticated
  with check (status = 'pending');

drop policy if exists notices_admin_insert on public.notices;
create policy notices_admin_insert
  on public.notices for insert
  to authenticated
  with check (public.is_commons_admin() and status = 'approved');

drop policy if exists notices_admin_update on public.notices;
create policy notices_admin_update
  on public.notices for update
  to authenticated
  using (public.is_commons_admin())
  with check (public.is_commons_admin());

drop policy if exists notices_admin_delete on public.notices;
create policy notices_admin_delete
  on public.notices for delete
  to authenticated
  using (public.is_commons_admin());
