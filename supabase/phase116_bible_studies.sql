-- Bible Studies: Räume mit festem Wochentermin, Leiter (steuert die Bibelstelle)
-- und eigenem Raumchat. Baut auf phase115 (call_rooms) auf.
alter table public.call_rooms
  add column if not exists is_study boolean not null default false,
  add column if not exists leader_id uuid references auth.users(id) on delete set null,
  add column if not exists description text,
  add column if not exists schedule_weekday smallint check (schedule_weekday between 0 and 6),
  add column if not exists schedule_time text check (schedule_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  add column if not exists schedule_tz text,
  add column if not exists live_passage jsonb;
create index if not exists call_rooms_leader_idx on public.call_rooms(leader_id);
create index if not exists call_rooms_study_idx on public.call_rooms(is_study) where is_study;

drop policy if exists "Räume ändern" on public.call_rooms;
create policy "Räume ändern" on public.call_rooms for update
  using (leader_id = (select auth.uid()) or created_by = (select auth.uid()) or public.is_community_admin(community_id))
  with check (leader_id = (select auth.uid()) or created_by = (select auth.uid()) or public.is_community_admin(community_id));

create or replace function public.can_access_call_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.call_rooms r where r.id = p_room and public.is_community_member(r.community_id));
$$;
revoke execute on function public.can_access_call_room(uuid) from public, anon;
grant execute on function public.can_access_call_room(uuid) to authenticated;

-- Eigener Chat je Raum
create table if not exists public.call_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.call_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists call_room_messages_room_idx on public.call_room_messages(room_id, created_at);
create index if not exists call_room_messages_sender_idx on public.call_room_messages(sender_id);
alter table public.call_room_messages enable row level security;

drop policy if exists "Raumchat lesen" on public.call_room_messages;
create policy "Raumchat lesen" on public.call_room_messages for select to authenticated
  using (public.can_access_call_room(room_id));
drop policy if exists "Hide blocked users" on public.call_room_messages;
create policy "Hide blocked users" on public.call_room_messages as restrictive for select to authenticated
  using (not public.is_blocked_pair(sender_id));
drop policy if exists "Raumchat schreiben" on public.call_room_messages;
create policy "Raumchat schreiben" on public.call_room_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_access_call_room(room_id));
drop policy if exists "Raumchat eigene löschen" on public.call_room_messages;
create policy "Raumchat eigene löschen" on public.call_room_messages for delete to authenticated
  using (sender_id = (select auth.uid()));

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'call_room_messages') then
    alter publication supabase_realtime add table public.call_room_messages;
  end if;
end $$;
