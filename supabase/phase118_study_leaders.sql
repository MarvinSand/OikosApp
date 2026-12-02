-- Bibelstudium: weitere Leiter (zusätzlich zum Haupt-Leiter leader_id)
alter table public.call_rooms add column if not exists leader_ids uuid[] not null default '{}';

drop policy if exists "Räume ändern" on public.call_rooms;
create policy "Räume ändern" on public.call_rooms for update
  using (leader_id = (select auth.uid()) or created_by = (select auth.uid()) or (select auth.uid()) = any(leader_ids) or public.is_community_admin(community_id))
  with check (leader_id = (select auth.uid()) or created_by = (select auth.uid()) or (select auth.uid()) = any(leader_ids) or public.is_community_admin(community_id));
