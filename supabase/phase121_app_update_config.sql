-- phase121: Update-Hinweis in der App (neue Version im Store)
-- Idempotent. Pro Plattform: neueste Version, Mindestversion, optionaler Text/Link.
-- Neue Release? Nur die Zeile aktualisieren (latest_version, message_de/en).
create table if not exists public.app_update_config (
  platform text primary key check (platform in ('ios', 'android')),
  latest_version text not null,
  min_version text,
  message_de text,
  message_en text,
  store_url text,
  updated_at timestamptz not null default now()
);

alter table public.app_update_config enable row level security;

drop policy if exists "app_update_config read" on public.app_update_config;
create policy "app_update_config read" on public.app_update_config
  for select to anon, authenticated using (true);

-- Schreiben nur per SQL/Service-Rolle (keine Policy für Clients).
insert into public.app_update_config (platform, latest_version, message_de, message_en)
values
  ('ios', '1.4', 'Neu: Bibelstudium, Sprach- und Videochat und viele weitere Verbesserungen.', 'New: Bible Study, voice and video chat and many more improvements.'),
  ('android', '0', null, null)
on conflict (platform) do nothing;
