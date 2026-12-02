-- Geschwister-Verzeichnis für den Community-Tab (ein Request, kein N+1).
-- Liefert alle noch nicht verbundenen Konten (ohne geblockte Paare) mit
-- gemeinsamen Geschwistern (Anzahl + bis zu 30 Profile für Avatare/Liste).
-- Sortierung: 'mutual' (Standard: meiste gemeinsame Geschwister zuerst),
-- 'name' (alphabetisch), 'new' (neueste Konten zuerst). p_query filtert nach
-- Name/Username (Treffer sind damit antippbar und mit Kontext versehen).
-- Sichtbar ist nur, was auch phase103 (Vorschläge) schon zeigt: Basis-Profil
-- der Konten + Basis-Profil gemeinsamer akzeptierter Verbindungen.
create or replace function public.get_sibling_directory(
  p_sort text default 'mutual',
  p_query text default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid, username text, full_name text, is_christian boolean,
  avatar_url text, city text, created_at timestamptz,
  mutual_count int, mutual_people jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select (select auth.uid()) as uid),
  my_friends as (
    select case when f.requester_id = me.uid then f.addressee_id else f.requester_id end as fid
    from friendships f, me
    where f.status = 'accepted' and (f.requester_id = me.uid or f.addressee_id = me.uid)
  ),
  fof as (
    select
      case when f.requester_id in (select fid from my_friends) then f.addressee_id else f.requester_id end as candidate,
      case when f.requester_id in (select fid from my_friends) then f.requester_id else f.addressee_id end as connector
    from friendships f
    where f.status = 'accepted'
      and (f.requester_id in (select fid from my_friends) or f.addressee_id in (select fid from my_friends))
  ),
  mutual as (
    select candidate, array_agg(distinct connector) as connectors
    from fof, me
    where candidate <> me.uid
    group by candidate
  ),
  base as (
    select p.id as pid, p.created_at, p.last_active_at,
           coalesce(array_length(m.connectors, 1), 0) as cnt, m.connectors,
           lower(coalesce(nullif(trim(p.full_name), ''), p.username, '')) as sort_name
    from profiles p
    cross join me
    left join mutual m on m.candidate = p.id
    where p.id <> me.uid
      and p.id not in (select fid from my_friends)
      and not public.is_blocked_pair(p.id)
      and (
        nullif(trim(p_query), '') is null
        or p.username ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '\_') || '%'
        or p.full_name ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '\_') || '%'
      )
  ),
  picked as (
    select * from base
    order by
      case when p_sort = 'mutual' then cnt end desc nulls last,
      case when p_sort = 'name' then sort_name end asc,
      case when p_sort = 'new' then created_at end desc nulls last,
      last_active_at desc nulls last, created_at desc, pid
    limit least(greatest(coalesce(p_limit, 20), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select
    p.id, p.username, p.full_name, p.is_christian, p.avatar_url, p.city, p.created_at,
    pk.cnt,
    coalesce((
      select jsonb_agg(x.j)
      from (
        select jsonb_build_object('id', c.id, 'username', c.username, 'full_name', c.full_name, 'avatar_url', c.avatar_url) as j
        from profiles c
        where c.id = any(pk.connectors)
        order by (c.avatar_url is not null and c.avatar_url <> '') desc, c.last_active_at desc nulls last, c.id
        limit 30
      ) x
    ), '[]'::jsonb)
  from picked pk
  join profiles p on p.id = pk.pid
  order by
    case when p_sort = 'mutual' then pk.cnt end desc nulls last,
    case when p_sort = 'name' then pk.sort_name end asc,
    case when p_sort = 'new' then pk.created_at end desc nulls last,
    pk.last_active_at desc nulls last, pk.created_at desc, pk.pid;
$$;

revoke all on function public.get_sibling_directory(text, text, int, int) from public, anon;
grant execute on function public.get_sibling_directory(text, text, int, int) to authenticated;
