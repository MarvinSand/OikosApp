-- Bibelstudium: öffentlich (ohne Community) oder nur für eine Community + Termine wie bei Karten-Events.
alter table public.call_rooms alter column community_id drop not null;
alter table public.call_rooms
  add column if not exists visibility text not null default 'community',
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz,
  add column if not exists recurrence_freq text,
  add column if not exists recurrence_interval integer,
  add column if not exists recurrence_weekdays smallint[],
  add column if not exists recurrence_end_date date,
  add column if not exists recurrence_dates jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'call_rooms_visibility_check') then
    alter table public.call_rooms add constraint call_rooms_visibility_check check (visibility in ('community','public'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'call_rooms_scope_check') then
    alter table public.call_rooms add constraint call_rooms_scope_check check (visibility = 'public' or community_id is not null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'call_rooms_recurrence_freq_check') then
    alter table public.call_rooms add constraint call_rooms_recurrence_freq_check
      check (recurrence_freq is null or recurrence_freq in ('daily','weekly','monthly','yearly','custom'));
  end if;
end $$;
create index if not exists call_rooms_public_idx on public.call_rooms(visibility) where visibility = 'public';

-- Alte feste Wochentermine → Event-Termine (wöchentlich)
update public.call_rooms r set
  starts_at = s.t, ends_at = s.t + interval '90 minutes',
  recurrence_freq = 'weekly', recurrence_interval = 1, recurrence_weekdays = array[r.schedule_weekday]
from (
  select id, (((now() at time zone z)::date + ((schedule_weekday - extract(dow from (now() at time zone z)::date)::int + 7) % 7)
         + schedule_time::time) at time zone z) as t
  from (select id, schedule_weekday, schedule_time, coalesce(schedule_tz, 'Europe/Berlin') as z
        from public.call_rooms where starts_at is null and schedule_weekday is not null and schedule_time is not null) q
) s
where r.id = s.id;

-- Zugriff: öffentlich = alle angemeldeten Nutzer, sonst Community-Mitglieder
create or replace function public.can_access_call_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.call_rooms r where r.id = p_room
    and (r.visibility = 'public' or (r.community_id is not null and public.is_community_member(r.community_id))));
$$;
revoke execute on function public.can_access_call_room(uuid) from public, anon;
grant execute on function public.can_access_call_room(uuid) to authenticated;

drop policy if exists "Räume lesen" on public.call_rooms;
create policy "Räume lesen" on public.call_rooms for select to authenticated
  using (visibility = 'public' or (community_id is not null and public.is_community_member(community_id)));
drop policy if exists "Räume anlegen" on public.call_rooms;
create policy "Räume anlegen" on public.call_rooms for insert to authenticated
  with check (created_by = (select auth.uid())
    and ((community_id is null and visibility = 'public') or (community_id is not null and public.is_community_member(community_id))));
