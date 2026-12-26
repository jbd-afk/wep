-- WEP V2 — jeu de données DEMO, modifiable et supprimable.
-- À exécuter dans Supabase SQL Editor avec le rôle postgres, après schema.sql.
-- Aucun identifiant réel, mot de passe, jeton ou numéro de téléphone n'est utilisé.
-- Les UUID ci-dessous sont réservés à la démo. Le script est transactionnel :
-- en cas d'erreur, toutes les insertions et les changements de triggers sont annulés.
-- Les trois triggers d'auteur sont désactivés uniquement pendant cette transaction,
-- puis réactivés avant COMMIT. Ne pas lancer ce script pendant une utilisation réelle.

begin;

-- Verrouille les écritures concurrentes le temps de la préparation des snapshots.
lock table public.comments, public.discussions, public.reactions in access exclusive mode;

-- 1. Fiches et contacts de démonstration. Les triggers créent jetons et contacts.
insert into public.profiles (id, first_name, last_name, nickname, birth_date, city, photo_url) values
  ('de000000-0000-4000-8000-000000000001', 'Alice', 'Exemple', 'DÉMO Ali', '1990-01-01', 'Démo Blois', null),
  ('de000000-0000-4000-8000-000000000002', 'Bob', 'Exemple', 'DÉMO Bobby', '1991-02-02', 'Démo Tours', null),
  ('de000000-0000-4000-8000-000000000003', 'Chloé', 'Exemple', 'DÉMO Chlo', '1992-03-03', 'Démo Orléans', null),
  ('de000000-0000-4000-8000-000000000004', 'David', 'Exemple', 'DÉMO Dave', '1993-04-04', 'Démo Paris', null)
on conflict do nothing;

-- Ne remplit que les contacts encore vides : une modification utilisateur n'est pas écrasée.
update public.profile_contacts as c
set phone = v.phone, updated_at = now()
from (values
  ('de000000-0000-4000-8000-000000000001'::uuid, '00 00 00 00 01'),
  ('de000000-0000-4000-8000-000000000002'::uuid, '00 00 00 00 02'),
  ('de000000-0000-4000-8000-000000000003'::uuid, '00 00 00 00 03'),
  ('de000000-0000-4000-8000-000000000004'::uuid, '00 00 00 00 04')
) as v(profile_id, phone)
where c.profile_id = v.profile_id and c.phone = '';

-- 2. Session de démonstration. Une vraie session, même vide partiellement, n'est pas écrasée.
update public.current_session
set start_date = current_date + 30,
    end_date = current_date + 32,
    venue_name = 'DÉMO — Domaine des Tests WEP',
    address = 'DÉMO — 1 route des Tests, 41000 Blois',
    photo_url = null,
    album_url = null,
    branding = '{"logoUrl":"","bannerUrl":"","color":"#12263a"}'::jsonb,
    updated_at = now()
where id = 1
  and start_date is null
  and end_date is null
  and btrim(venue_name) = ''
  and btrim(address) = '';
-- Une session DEMO déjà modifiée n'est pas écrasée par une réexécution du seed.

-- 3. Équipes, membres et matchs de la session courante.
insert into public.teams (id, name, color, position) values
  ('de000000-0000-4000-8000-000000000011', 'DÉMO — Les Renards', '#f97316', 0),
  ('de000000-0000-4000-8000-000000000012', 'DÉMO — Les Blaireaux', '#14b8a6', 1)
on conflict do nothing;

insert into public.team_members (team_id, profile_id) values
  ('de000000-0000-4000-8000-000000000011', 'de000000-0000-4000-8000-000000000001'),
  ('de000000-0000-4000-8000-000000000011', 'de000000-0000-4000-8000-000000000002'),
  ('de000000-0000-4000-8000-000000000012', 'de000000-0000-4000-8000-000000000003'),
  ('de000000-0000-4000-8000-000000000012', 'de000000-0000-4000-8000-000000000004')
on conflict do nothing;

insert into public.matches (id, sport, starts_at, team_a, team_b, score_a, score_b, status, started_at, ended_at) values
  ('de000000-0000-4000-8000-000000000021', 'DÉMO — Mölkky', now() + interval '1 day', 'de000000-0000-4000-8000-000000000011', 'de000000-0000-4000-8000-000000000012', 7, 5, 'live', now() - interval '12 minutes', null),
  ('de000000-0000-4000-8000-000000000022', 'DÉMO — Quiz', now() + interval '2 days', 'de000000-0000-4000-8000-000000000012', 'de000000-0000-4000-8000-000000000011', 0, 0, 'scheduled', null, null),
  ('de000000-0000-4000-8000-000000000023', 'DÉMO — Relais', now() - interval '1 day', 'de000000-0000-4000-8000-000000000011', 'de000000-0000-4000-8000-000000000012', 12, 9, 'finished', now() - interval '1 day', now() - interval '23 hours')
on conflict do nothing;

insert into public.match_players (match_id, profile_id, side) values
  ('de000000-0000-4000-8000-000000000021', 'de000000-0000-4000-8000-000000000001', 'A'),
  ('de000000-0000-4000-8000-000000000021', 'de000000-0000-4000-8000-000000000003', 'B'),
  ('de000000-0000-4000-8000-000000000023', 'de000000-0000-4000-8000-000000000002', 'A'),
  ('de000000-0000-4000-8000-000000000023', 'de000000-0000-4000-8000-000000000004', 'B')
on conflict do nothing;

-- 4. Actualité simple, sans trigger d'auteur.
insert into public.news (id, text, author_name, created_at) values
  ('de000000-0000-4000-8000-000000000031', 'DÉMO — Bienvenue sur le WEP de test. Cette actualité peut être modifiée ou supprimée depuis l’espace organisateur.', 'DÉMO — Organisation', now() - interval '2 hours')
on conflict do nothing;

-- 5. Snapshots de démonstration pour commentaires, discussions et réactions.
-- Les triggers normaux exigent une session Auth et un profile_claims. Pour ce seed SQL
-- uniquement, ils sont neutralisés dans la transaction, avec des auteurs explicitement
-- limités aux UUID DEMO. Ils sont obligatoirement réactivés ci-dessous.
alter table public.comments disable trigger comments_author_snapshot;
alter table public.discussions disable trigger discussions_author_snapshot;
alter table public.reactions disable trigger reactions_profile_snapshot;

insert into public.comments (id, news_id, author_profile_id, author_name, text, created_at) values
  ('de000000-0000-4000-8000-000000000041', 'de000000-0000-4000-8000-000000000031', 'de000000-0000-4000-8000-000000000001', 'DÉMO Ali', 'DÉMO — Commentaire modifiable depuis le fil WEP.', now() - interval '1 hour')
on conflict do nothing;

insert into public.discussions (id, author_profile_id, author_name, text, created_at) values
  ('de000000-0000-4000-8000-000000000051', 'de000000-0000-4000-8000-000000000001', 'DÉMO Ali', 'DÉMO — Quelle activité veux-tu ajouter au programme ?', now() - interval '30 minutes')
on conflict do nothing;

insert into public.reactions (discussion_id, profile_id, emoji, created_at) values
  ('de000000-0000-4000-8000-000000000051', 'de000000-0000-4000-8000-000000000002', '🔥', now() - interval '20 minutes'),
  ('de000000-0000-4000-8000-000000000051', 'de000000-0000-4000-8000-000000000003', '👍', now() - interval '19 minutes')
on conflict do nothing;

alter table public.reactions enable trigger reactions_profile_snapshot;
alter table public.discussions enable trigger discussions_author_snapshot;
alter table public.comments enable trigger comments_author_snapshot;

-- 6. Cache de trajets factice, uniquement pour les villes et la destination DEMO.
insert into public.travel_cache
  (id, origin_text, destination_text, origin_lat, origin_lng, destination_lat, destination_lng, duration_seconds, distance_meters, calculated_at)
values
  ('de000000-0000-4000-8000-0000000000b1', 'Démo Blois', 'DÉMO — Domaine des Tests WEP, DÉMO — 1 route des Tests, 41000 Blois', 47.5860, 1.3340, 47.5900, 1.3400, 600, 5000, now()),
  ('de000000-0000-4000-8000-0000000000b2', 'Démo Tours', 'DÉMO — Domaine des Tests WEP, DÉMO — 1 route des Tests, 41000 Blois', 47.3941, 0.6848, 47.5900, 1.3400, 3600, 105000, now())
on conflict do nothing;

-- 7. Archive historique DEMO avec équipes, participants, match et joueurs.
insert into public.archives (id, year, start_date, end_date, venue_name, address, photo_url, album_url) values
  ('de000000-0000-4000-8000-000000000061', 'DEMO-2025', '2025-06-06', '2025-06-08', 'DÉMO — Ancien domaine', 'DÉMO — 2 route des Archives, 41000 Blois', null, null)
on conflict do nothing;

insert into public.archive_teams (id, archive_id, name, color, position) values
  ('de000000-0000-4000-8000-000000000071', 'de000000-0000-4000-8000-000000000061', 'DÉMO — Archives Orange', '#f97316', 0),
  ('de000000-0000-4000-8000-000000000072', 'de000000-0000-4000-8000-000000000061', 'DÉMO — Archives Vertes', '#14b8a6', 1)
on conflict do nothing;

insert into public.archive_team_members (id, archive_team_id, profile_id, name) values
  ('de000000-0000-4000-8000-000000000091', 'de000000-0000-4000-8000-000000000071', 'de000000-0000-4000-8000-000000000001', 'DÉMO Ali'),
  ('de000000-0000-4000-8000-000000000092', 'de000000-0000-4000-8000-000000000072', 'de000000-0000-4000-8000-000000000002', 'DÉMO Bobby')
on conflict do nothing;

insert into public.archive_matches (id, archive_id, sport, starts_at, team_a_name, team_b_name, score_a, score_b, status) values
  ('de000000-0000-4000-8000-000000000081', 'de000000-0000-4000-8000-000000000061', 'DÉMO — Mölkky archive', '2025-06-07T14:00:00Z', 'DÉMO — Archives Orange', 'DÉMO — Archives Vertes', 10, 8, 'finished')
on conflict do nothing;

insert into public.archive_match_players (id, archive_match_id, profile_id, side, name) values
  ('de000000-0000-4000-8000-0000000000a1', 'de000000-0000-4000-8000-000000000081', 'de000000-0000-4000-8000-000000000001', 'A', 'DÉMO Ali'),
  ('de000000-0000-4000-8000-0000000000a2', 'de000000-0000-4000-8000-000000000081', 'de000000-0000-4000-8000-000000000002', 'B', 'DÉMO Bobby')
on conflict do nothing;

commit;

-- Vérification possible après COMMIT :
-- select id, nickname, city from public.profiles where id::text like 'de000000-%';
-- Pour tout retirer : exécuter cleanup-demo.sql dans le même SQL Editor.
