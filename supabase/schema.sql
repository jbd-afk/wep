
-- WEP V2 — schéma Supabase complet
-- À exécuter une fois dans SQL Editor d'un NOUVEAU projet Supabase.
-- Ne jamais communiquer la clé service_role / secrète. Seule la clé publishable est intégrée au frontend.

create extension if not exists pgcrypto;

-- ========== Identité et droits ==========

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  first_name text not null default '',
  last_name text not null default '',
  nickname text not null default '',
  birth_date date,
  city text not null default '',
  photo_url text,
  created_at timestamptz not null default now()
);

-- Les jetons des liens personnels sont isolés des fiches publiques.
create table public.profile_tokens (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(24), 'hex')
);

-- Contacts séparés des fiches publiques : visibles uniquement par le groupe connecté.
create table public.profile_contacts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  phone text not null default '' check (char_length(phone) <= 40),
  updated_at timestamptz not null default now()
);

-- Une session Auth par appareil ; plusieurs appareils peuvent revendiquer le même WEPeur.
create table public.profile_claims (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index profile_claims_profile_idx on public.profile_claims(profile_id);

create table public.orga_users (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ========== Session en cours ==========

create table public.current_session (
  id integer primary key default 1 check (id = 1),
  start_date date,
  end_date date,
  venue_name text not null default '',
  address text not null default '',
  photo_url text,
  album_url text,
  branding jsonb not null default '{"logoUrl":"","bannerUrl":"","color":"#12263a"}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.current_session (id) values (1);

-- Cache partagé des itinéraires, écrit uniquement par la Edge Function avec la clé serveur.
create table public.travel_cache (
  id uuid primary key default gen_random_uuid(),
  origin_text text not null,
  destination_text text not null,
  origin_lat double precision not null,
  origin_lng double precision not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  duration_seconds integer not null check (duration_seconds > 0),
  distance_meters integer,
  calculated_at timestamptz not null default now(),
  unique (origin_text, destination_text)
);

create index travel_cache_destination_idx on public.travel_cache(destination_text);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#f97316',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  primary key (team_id, profile_id)
);

create index team_members_profile_idx on public.team_members(profile_id);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  sport text not null,
  starts_at timestamptz not null,
  team_a uuid not null references public.teams(id) on delete cascade,
  team_b uuid not null references public.teams(id) on delete cascade,
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'finished')),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (team_a <> team_b)
);

create index matches_starts_at_idx on public.matches(starts_at);

create table public.match_players (
  match_id uuid not null references public.matches(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  side text not null check (side in ('A', 'B')),
  primary key (match_id, side, profile_id),
  unique (match_id, profile_id)
);

create index match_players_profile_idx on public.match_players(profile_id);

-- ========== Fil WEP ==========

create table public.news (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  author_name text not null default 'Organisation',
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  news_id uuid not null references public.news(id) on delete cascade,
  author_profile_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create index comments_news_idx on public.comments(news_id);

create table public.discussions (
  id uuid primary key default gen_random_uuid(),
  author_profile_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table public.reactions (
  discussion_id uuid not null references public.discussions(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (discussion_id, profile_id, emoji)
);

-- ========== Archives : instantanés historiques indépendants des fiches actuelles ==========

create table public.archives (
  id uuid primary key default gen_random_uuid(),
  year text not null unique,
  start_date date not null,
  end_date date not null,
  venue_name text not null default '',
  address text not null default '',
  photo_url text,
  album_url text,
  created_at timestamptz not null default now()
);

create table public.archive_teams (
  id uuid primary key,
  archive_id uuid not null references public.archives(id) on delete cascade,
  name text not null,
  color text not null default '#f97316',
  position integer not null default 0
);

create table public.archive_team_members (
  id uuid primary key default gen_random_uuid(),
  archive_team_id uuid not null references public.archive_teams(id) on delete cascade,
  profile_id uuid,
  name text not null
);

create table public.archive_matches (
  id uuid primary key,
  archive_id uuid not null references public.archives(id) on delete cascade,
  sport text not null,
  starts_at timestamptz not null,
  team_a_name text not null,
  team_b_name text not null,
  score_a integer not null default 0,
  score_b integer not null default 0,
  status text not null default 'finished'
);

create table public.archive_match_players (
  id uuid primary key default gen_random_uuid(),
  archive_match_id uuid not null references public.archive_matches(id) on delete cascade,
  profile_id uuid,
  side text not null check (side in ('A', 'B')),
  name text not null
);

-- ========== Journal de sécurité ==========

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  operation text not null,
  old_row jsonb,
  new_row jsonb,
  auth_user_id uuid,
  created_at timestamptz not null default now()
);

-- ========== Fonctions utilitaires ==========

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select profile_id from public.profile_claims
  where auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_orga()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orga_users where auth_user_id = auth.uid()
  );
$$;

create or replace function public.profile_name(p_profile_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(p.nickname, ''),
    nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''),
    'WEPeur'
  )
  from public.profiles p where p.id = p_profile_id;
$$;

create or replace function public.ensure_profile_token()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile_tokens (profile_id) values (new.id)
  on conflict (profile_id) do nothing;
  insert into public.profile_contacts (profile_id) values (new.id)
  on conflict (profile_id) do nothing;
  return new;
end;
$$;

create trigger profiles_ensure_token
after insert on public.profiles
for each row execute function public.ensure_profile_token();

create or replace function public.claim_profile(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;
  if exists (select 1 from public.profile_claims where auth_user_id = auth.uid()) then
    raise exception 'Cet appareil est déjà associé à un WEPeur';
  end if;

  select pt.profile_id into v_profile_id
  from public.profile_tokens pt
  where pt.token = p_token;

  if v_profile_id is null then
    raise exception 'Lien personnel invalide';
  end if;

  insert into public.profile_claims (auth_user_id, profile_id)
  values (auth.uid(), v_profile_id);

  return v_profile_id;
end;
$$;

create or replace function public.orga_profile_links()
returns table (profile_id uuid, token text, display_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_orga() then
    raise exception 'Accès organisateur requis';
  end if;

  return query
  select p.id, pt.token, coalesce(public.profile_name(p.id), 'WEPeur')
  from public.profiles p
  join public.profile_tokens pt on pt.profile_id = p.id
  order by p.created_at, p.id;
end;
$$;

-- L'auteur est déduit de la session Auth, jamais accepté aveuglément depuis le navigateur.
create or replace function public.set_author_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.author_profile_id := public.current_profile_id();
  if new.author_profile_id is null then
    raise exception 'Lien personnel requis';
  end if;
  new.author_name := coalesce(public.profile_name(new.author_profile_id), 'WEPeur');
  return new;
end;
$$;

create trigger comments_author_snapshot
before insert on public.comments
for each row execute function public.set_author_snapshot();

create trigger discussions_author_snapshot
before insert on public.discussions
for each row execute function public.set_author_snapshot();

create or replace function public.set_reaction_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.profile_id := public.current_profile_id();
  if new.profile_id is null then
    raise exception 'Lien personnel requis';
  end if;
  return new;
end;
$$;

create trigger reactions_profile_snapshot
before insert on public.reactions
for each row execute function public.set_reaction_profile();

-- Une modification ne permet pas de changer l'auteur ou d'usurper un autre nom.
create or replace function public.preserve_author_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_orga() then
    new.author_profile_id := old.author_profile_id;
    new.author_name := old.author_name;
  end if;
  return new;
end;
$$;

create trigger comments_author_preserved
before update on public.comments
for each row execute function public.preserve_author_snapshot();

create trigger discussions_author_preserved
before update on public.discussions
for each row execute function public.preserve_author_snapshot();

-- ========== Archivage transactionnel ==========

create or replace function public.archive_current_session()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.current_session%rowtype;
  v_archive_id uuid;
  v_year text;
begin
  if not public.is_orga() then
    raise exception 'Accès organisateur requis';
  end if;

  select * into v_session from public.current_session where id = 1;

  if v_session.start_date is null or v_session.end_date is null then
    raise exception 'Les dates de la session sont incomplètes';
  end if;

  if v_session.end_date >= (now() at time zone 'Europe/Paris')::date then
    raise exception 'La session ne peut être archivée qu’après la date de fin';
  end if;

  v_year := extract(year from v_session.start_date)::text;

  if exists (select 1 from public.archives where year = v_year) then
    raise exception 'Une archive existe déjà pour cette année. Supprimez-la explicitement avant de recommencer.';
  end if;

  insert into public.archives (
    year, start_date, end_date, venue_name, address, photo_url, album_url
  ) values (
    v_year, v_session.start_date, v_session.end_date,
    v_session.venue_name, v_session.address, v_session.photo_url, v_session.album_url
  ) returning id into v_archive_id;

  insert into public.archive_teams (id, archive_id, name, color, position)
  select t.id, v_archive_id, t.name, t.color, t.position
  from public.teams t;

  insert into public.archive_team_members (archive_team_id, profile_id, name)
  select tm.team_id, tm.profile_id, coalesce(public.profile_name(tm.profile_id), 'Ancien WEPeur')
  from public.team_members tm;

  insert into public.archive_matches (
    id, archive_id, sport, starts_at, team_a_name, team_b_name,
    score_a, score_b, status
  )
  select
    m.id, v_archive_id, m.sport, m.starts_at,
    ta.name, tb.name, m.score_a, m.score_b, m.status
  from public.matches m
  join public.teams ta on ta.id = m.team_a
  join public.teams tb on tb.id = m.team_b;

  insert into public.archive_match_players (archive_match_id, profile_id, side, name)
  select
    mp.match_id, mp.profile_id, mp.side,
    coalesce(public.profile_name(mp.profile_id), 'Ancien WEPeur')
  from public.match_players mp;

  -- Les suppressions en cascade nettoient les tables vivantes après la copie.
  delete from public.teams;

  update public.current_session
  set start_date = null, end_date = null, venue_name = '', address = '',
      photo_url = null, album_url = null, updated_at = now()
  where id = 1;

  return v_archive_id;
end;
$$;

-- ========== Journal automatique des écritures ==========

create or replace function public.audit_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (
    table_name, operation, old_row, new_row, auth_user_id
  ) values (
    TG_TABLE_NAME,
    TG_OP,
    case when TG_OP in ('UPDATE', 'DELETE') then to_jsonb(OLD) else null end,
    case when TG_OP in ('INSERT', 'UPDATE') then to_jsonb(NEW) else null end,
    auth.uid()
  );

  if TG_OP = 'DELETE' then
    return OLD;
  end if;
  return NEW;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'profile_contacts', 'current_session', 'teams', 'team_members', 'matches',
    'match_players', 'news', 'comments', 'discussions', 'reactions',
    'archives', 'archive_teams', 'archive_team_members',
    'archive_matches', 'archive_match_players'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_write()',
      'audit_' || table_name,
      table_name
    );
  end loop;
end;
$$;

-- ========== Row Level Security ==========

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'profile_tokens', 'profile_contacts', 'profile_claims', 'orga_users',
    'current_session', 'travel_cache', 'teams', 'team_members', 'matches', 'match_players',
    'news', 'comments', 'discussions', 'reactions',
    'archives', 'archive_teams', 'archive_team_members',
    'archive_matches', 'archive_match_players', 'audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end;
$$;

-- Lecture publique des données nécessaires au site, jamais des jetons ni du journal.
create policy "profiles_public_read" on public.profiles
for select to anon, authenticated using (true);

create policy "profiles_orga_write" on public.profiles
for insert to authenticated with check (public.is_orga());

create policy "profiles_update_own_or_orga" on public.profiles
for update to authenticated
using (public.is_orga() or id = public.current_profile_id())
with check (public.is_orga() or id = public.current_profile_id());

create policy "profiles_orga_delete" on public.profiles
for delete to authenticated using (public.is_orga());

-- Tout WEPeur identifié et l'organisateur voient les contacts ; les visiteurs anonymes non identifiés non.
create policy "profile_contacts_group_read" on public.profile_contacts
for select to authenticated
using (public.is_orga() or public.current_profile_id() is not null);

create policy "profile_contacts_owner_insert" on public.profile_contacts
for insert to authenticated
with check (public.is_orga() or profile_id = public.current_profile_id());

create policy "profile_contacts_owner_update" on public.profile_contacts
for update to authenticated
using (public.is_orga() or profile_id = public.current_profile_id())
with check (public.is_orga() or profile_id = public.current_profile_id());

create policy "profile_contacts_orga_delete" on public.profile_contacts
for delete to authenticated using (public.is_orga());

-- Lecture partagée du cache ; seule la Edge Function service_role peut l'écrire.
create policy "travel_cache_public_read" on public.travel_cache
for select to anon, authenticated using (true);

create policy "session_public_read" on public.current_session
for select to anon, authenticated using (true);
create policy "session_orga_write" on public.current_session
for update to authenticated using (public.is_orga()) with check (public.is_orga());

create policy "teams_public_read" on public.teams
for select to anon, authenticated using (true);
create policy "teams_orga_insert" on public.teams
for insert to authenticated with check (public.is_orga());
create policy "teams_orga_update" on public.teams
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "teams_orga_delete" on public.teams
for delete to authenticated using (public.is_orga());

create policy "team_members_public_read" on public.team_members
for select to anon, authenticated using (true);
create policy "team_members_orga_insert" on public.team_members
for insert to authenticated with check (public.is_orga());
create policy "team_members_orga_delete" on public.team_members
for delete to authenticated using (public.is_orga());

create policy "matches_public_read" on public.matches
for select to anon, authenticated using (true);
create policy "matches_orga_insert" on public.matches
for insert to authenticated with check (public.is_orga());
create policy "matches_orga_update" on public.matches
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "matches_orga_delete" on public.matches
for delete to authenticated using (public.is_orga());

create policy "match_players_public_read" on public.match_players
for select to anon, authenticated using (true);
create policy "match_players_orga_insert" on public.match_players
for insert to authenticated with check (public.is_orga());
create policy "match_players_orga_delete" on public.match_players
for delete to authenticated using (public.is_orga());

create policy "news_public_read" on public.news
for select to anon, authenticated using (true);
create policy "news_orga_insert" on public.news
for insert to authenticated with check (public.is_orga());
create policy "news_orga_update" on public.news
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "news_orga_delete" on public.news
for delete to authenticated using (public.is_orga());

create policy "comments_public_read" on public.comments
for select to anon, authenticated using (true);
create policy "comments_member_insert" on public.comments
for insert to authenticated with check (public.current_profile_id() is not null);
create policy "comments_owner_update" on public.comments
for update to authenticated
using (public.is_orga() or author_profile_id = public.current_profile_id())
with check (public.is_orga() or author_profile_id = public.current_profile_id());
create policy "comments_owner_delete" on public.comments
for delete to authenticated
using (public.is_orga() or author_profile_id = public.current_profile_id());

create policy "discussions_public_read" on public.discussions
for select to anon, authenticated using (true);
create policy "discussions_member_insert" on public.discussions
for insert to authenticated with check (public.current_profile_id() is not null);
create policy "discussions_owner_update" on public.discussions
for update to authenticated
using (public.is_orga() or author_profile_id = public.current_profile_id())
with check (public.is_orga() or author_profile_id = public.current_profile_id());
create policy "discussions_owner_delete" on public.discussions
for delete to authenticated
using (public.is_orga() or author_profile_id = public.current_profile_id());

create policy "reactions_public_read" on public.reactions
for select to anon, authenticated using (true);
create policy "reactions_member_insert" on public.reactions
for insert to authenticated with check (profile_id = public.current_profile_id());
create policy "reactions_owner_delete" on public.reactions
for delete to authenticated using (profile_id = public.current_profile_id());

create policy "archives_public_read" on public.archives
for select to anon, authenticated using (true);
create policy "archives_orga_insert" on public.archives
for insert to authenticated with check (public.is_orga());
create policy "archives_orga_update" on public.archives
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "archives_orga_delete" on public.archives
for delete to authenticated using (public.is_orga());

create policy "archive_teams_public_read" on public.archive_teams
for select to anon, authenticated using (true);
create policy "archive_teams_orga_insert" on public.archive_teams
for insert to authenticated with check (public.is_orga());
create policy "archive_teams_orga_update" on public.archive_teams
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "archive_teams_orga_delete" on public.archive_teams
for delete to authenticated using (public.is_orga());

create policy "archive_team_members_public_read" on public.archive_team_members
for select to anon, authenticated using (true);
create policy "archive_team_members_orga_insert" on public.archive_team_members
for insert to authenticated with check (public.is_orga());
create policy "archive_team_members_orga_update" on public.archive_team_members
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "archive_team_members_orga_delete" on public.archive_team_members
for delete to authenticated using (public.is_orga());

create policy "archive_matches_public_read" on public.archive_matches
for select to anon, authenticated using (true);
create policy "archive_matches_orga_insert" on public.archive_matches
for insert to authenticated with check (public.is_orga());
create policy "archive_matches_orga_update" on public.archive_matches
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "archive_matches_orga_delete" on public.archive_matches
for delete to authenticated using (public.is_orga());

create policy "archive_match_players_public_read" on public.archive_match_players
for select to anon, authenticated using (true);
create policy "archive_match_players_orga_insert" on public.archive_match_players
for insert to authenticated with check (public.is_orga());
create policy "archive_match_players_orga_update" on public.archive_match_players
for update to authenticated using (public.is_orga()) with check (public.is_orga());
create policy "archive_match_players_orga_delete" on public.archive_match_players
for delete to authenticated using (public.is_orga());

create policy "audit_orga_read" on public.audit_log
for select to authenticated using (public.is_orga());

-- ========== Photos Supabase Storage ==========

insert into storage.buckets (id, name, public)
values ('wep-photos', 'wep-photos', true)
on conflict (id) do update set public = true;

create policy "wep_photos_public_read" on storage.objects
for select to anon, authenticated using (bucket_id = 'wep-photos');

create policy "wep_photos_member_upload" on storage.objects
for insert to authenticated with check (
  bucket_id = 'wep-photos'
  and (
    public.is_orga()
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = public.current_profile_id()::text
    )
  )
);

create policy "wep_photos_member_update" on storage.objects
for update to authenticated
using (
  bucket_id = 'wep-photos'
  and (
    public.is_orga()
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = public.current_profile_id()::text
    )
  )
)
with check (
  bucket_id = 'wep-photos'
  and (
    public.is_orga()
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = public.current_profile_id()::text
    )
  )
);

create policy "wep_photos_member_delete" on storage.objects
for delete to authenticated
using (
  bucket_id = 'wep-photos'
  and (
    public.is_orga()
    or (
      (storage.foldername(name))[1] = 'profiles'
      and (storage.foldername(name))[2] = public.current_profile_id()::text
    )
  )
);

-- ========== Privilèges SQL explicites (RLS ci-dessus reste obligatoire) ==========

grant select on table
  public.profiles, public.current_session, public.travel_cache, public.teams, public.team_members,
  public.matches, public.match_players, public.news, public.comments,
  public.discussions, public.reactions, public.archives, public.archive_teams,
  public.archive_team_members, public.archive_matches, public.archive_match_players
to anon, authenticated;

grant select on table public.audit_log to authenticated;
grant select on table public.profile_contacts to authenticated;

grant insert, update, delete on table
  public.profiles, public.profile_contacts, public.current_session, public.teams, public.team_members,
  public.matches, public.match_players, public.news, public.comments,
  public.discussions, public.reactions, public.archives, public.archive_teams,
  public.archive_team_members, public.archive_matches, public.archive_match_players
to authenticated;

grant select on table
  public.orga_users, public.current_session, public.profiles
to service_role;

grant select, insert, update, delete on table public.travel_cache to service_role;

-- ========== Temps réel ==========

do $$
declare
  table_name text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'La publication supabase_realtime est absente. Activez Realtime dans le projet puis relancez ce bloc.';
  end if;

  foreach table_name in array array[
    'profiles', 'profile_contacts', 'current_session', 'travel_cache', 'teams', 'team_members', 'matches',
    'match_players', 'news', 'comments', 'discussions', 'reactions'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$$;

-- ========== Privilèges des fonctions sensibles ==========

revoke all on function public.claim_profile(text) from PUBLIC, anon;
grant execute on function public.claim_profile(text) to authenticated;

revoke all on function public.orga_profile_links() from PUBLIC, anon;
grant execute on function public.orga_profile_links() to authenticated;

revoke all on function public.archive_current_session() from PUBLIC, anon;
grant execute on function public.archive_current_session() to authenticated;

revoke all on function public.audit_write() from PUBLIC, anon, authenticated;
revoke all on function public.ensure_profile_token() from PUBLIC, anon, authenticated;
revoke all on function public.set_author_snapshot() from PUBLIC, anon, authenticated;
revoke all on function public.set_reaction_profile() from PUBLIC, anon, authenticated;
revoke all on function public.preserve_author_snapshot() from PUBLIC, anon, authenticated;

-- ========== Boostrap de l'organisateur ==========
-- 1. Créez d'abord l'utilisateur Orga dans Authentication > Users.
-- 2. Remplacez l'email ci-dessous puis exécutez uniquement cette instruction :
--
-- insert into public.orga_users (auth_user_id)
-- select id from auth.users where email = 'votre-email@example.fr'
-- on conflict (auth_user_id) do nothing;
