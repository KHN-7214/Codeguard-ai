create table if not exists public.cg_workspace (
 owner_id text primary key default auth.user_id(),
 revision integer not null default 1 check (revision>0),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=1000000),
 updated_at timestamptz not null default now()
);
alter table public.cg_workspace enable row level security;
revoke all on public.cg_workspace from public, anonymous, authenticated;
grant select,delete on public.cg_workspace to authenticated;
grant insert(payload),update(payload) on public.cg_workspace to authenticated;
drop policy if exists only_my_workspace on public.cg_workspace;
create policy only_my_workspace on public.cg_workspace for all to authenticated
 using (owner_id=auth.user_id()) with check (owner_id=auth.user_id());
create or replace function public.cg_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision=old.revision+1; new.updated_at=now(); return new; end $$;
drop trigger if exists bump_revision on public.cg_workspace;
create trigger bump_revision before update on public.cg_workspace for each row execute function public.cg_revision();
create or replace function public.cg_identity() returns text language sql stable security invoker set search_path='' as $$ select auth.user_id() $$;
revoke all on function public.cg_identity() from public;
grant execute on function public.cg_identity() to authenticated;
notify pgrst,'reload schema';
