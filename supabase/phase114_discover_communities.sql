-- Entdecken (Community-Tab): manuell erstellte Communities zuerst, automatische
-- Regions-Gruppen (Länder/Bundesländer, region_key) separat; optional Suche.
-- SECURITY DEFINER, weil RLS Nicht-Mitgliedern die Mitgliederzeilen verbirgt.
create or replace function public.get_discover_communities(
  p_query text default null,
  p_limit_manual int default 30,
  p_limit_region int default 100
)
returns table (
  id uuid, name text, description text, is_public boolean, join_mode text,
  avatar_url text, region_key text, member_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with q as (
    select nullif(btrim(coalesce(p_query, '')), '') as term
  ),
  manual as (
    select c.*
    from public.communities c, q
    where c.is_public = true and c.region_key is null
      and (q.term is null or c.name ilike '%' || q.term || '%' or coalesce(c.description, '') ilike '%' || q.term || '%')
    order by c.created_at desc
    limit greatest(coalesce(p_limit_manual, 30), 1)
  ),
  region as (
    select c.*
    from public.communities c, q
    where c.is_public = true and c.region_key is not null
      and (q.term is null or c.name ilike '%' || q.term || '%')
    order by (c.region_key like 'country:%') desc, c.name
    limit greatest(coalesce(p_limit_region, 100), 1)
  ),
  u as (select * from manual union all select * from region)
  select u.id, u.name, u.description, u.is_public, u.join_mode, u.avatar_url, u.region_key,
         (select count(*) from public.community_members cm where cm.community_id = u.id)
  from u
$$;
revoke all on function public.get_discover_communities(text, int, int) from public, anon;
grant execute on function public.get_discover_communities(text, int, int) to authenticated;
