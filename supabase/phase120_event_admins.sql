-- Phase 120: Event-Admins – Ersteller kann beigetretene Mitglieder zu Admins machen
alter table public.activity_participants add column if not exists is_admin boolean not null default false;

create or replace function public.is_activity_admin(p_activity_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from world_map_activities a where a.id = p_activity_id and a.author_id = (select auth.uid()))
      or exists (select 1 from activity_participants p where p.activity_id = p_activity_id and p.user_id = (select auth.uid()) and p.is_admin);
$$;

-- Beitritt nie mit Admin-Recht (nur der Ersteller vergibt es über die RPC)
drop policy if exists "Participants: insert own" on public.activity_participants;
create policy "Participants: insert own" on public.activity_participants for insert
  with check ((select auth.uid()) = user_id and is_admin = false);

create or replace function public.set_activity_admin(p_activity_id uuid, p_user_id uuid, p_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from world_map_activities where id = p_activity_id and author_id = (select auth.uid())) then
    raise exception 'only_creator';
  end if;
  update activity_participants set is_admin = p_admin where activity_id = p_activity_id and user_id = p_user_id;
end $$;
grant execute on function public.set_activity_admin(uuid, uuid, boolean) to authenticated;

-- Admins dürfen das Event bearbeiten (nicht löschen, Ersteller bleibt unveränderlich)
drop policy if exists "Activity admins update" on public.world_map_activities;
create policy "Activity admins update" on public.world_map_activities for update
  using (public.is_activity_admin(id)) with check (public.is_activity_admin(id));

create or replace function public.protect_activity_author()
returns trigger language plpgsql as $$
begin
  if new.author_id is distinct from old.author_id then new.author_id := old.author_id; end if;
  return new;
end $$;
drop trigger if exists trg_protect_activity_author on public.world_map_activities;
create trigger trg_protect_activity_author before update on public.world_map_activities
  for each row execute function public.protect_activity_author();
