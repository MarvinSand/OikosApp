-- Sprach-/Videoräume (LiveKit). Raum = Zeile in call_rooms (id = LiveKit-Raumname).
-- Zutritt/Token prüft die Edge Function `livekit-token` (Mitglied der Community).
create table if not exists public.call_rooms (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null default 'video' check (kind in ('audio','video')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists call_rooms_community_idx on public.call_rooms(community_id);
create index if not exists call_rooms_created_by_idx on public.call_rooms(created_by);
alter table public.call_rooms enable row level security;

drop policy if exists "Räume lesen" on public.call_rooms;
create policy "Räume lesen" on public.call_rooms for select
  using (public.is_community_member(community_id));
drop policy if exists "Räume anlegen" on public.call_rooms;
create policy "Räume anlegen" on public.call_rooms for insert
  with check (created_by = (select auth.uid()) and public.is_community_member(community_id));
drop policy if exists "Räume löschen" on public.call_rooms;
create policy "Räume löschen" on public.call_rooms for delete
  using (created_by = (select auth.uid()) or public.is_community_admin(community_id));
