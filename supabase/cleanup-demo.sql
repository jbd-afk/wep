-- WEP V2 — suppression du jeu DEMO créé par seed-demo.sql.
-- À exécuter dans Supabase SQL Editor avec le rôle postgres.
-- Ne supprime aucun compte Auth, aucune fiche réelle et aucun autre dépôt/projet.
-- Les objets créés par l'utilisateur restent en place, sauf les dépendances
-- inevitables liées aux objets DEMO (par exemple un match utilisant une équipe DEMO).
-- La session courante n'est réinitialisée que si ses deux libellés sont encore
-- exactement ceux du seed ; une session DEMO modifiée n'est jamais écrasée.

begin;

-- Archives : enfants d'abord, puis parents. Les UUID sont ceux du seed.
delete from public.archive_match_players
where id in (
  'de000000-0000-4000-8000-0000000000a1',
  'de000000-0000-4000-8000-0000000000a2'
)
or archive_match_id in ('de000000-0000-4000-8000-000000000081');

delete from public.archive_matches
where id in ('de000000-0000-4000-8000-000000000081')
or archive_id in ('de000000-0000-4000-8000-000000000061');

delete from public.archive_team_members
where id in (
  'de000000-0000-4000-8000-000000000091',
  'de000000-0000-4000-8000-000000000092'
)
or archive_team_id in (
  'de000000-0000-4000-8000-000000000071',
  'de000000-0000-4000-8000-000000000072'
);

delete from public.archive_teams
where id in (
  'de000000-0000-4000-8000-000000000071',
  'de000000-0000-4000-8000-000000000072'
)
or archive_id in ('de000000-0000-4000-8000-000000000061');

delete from public.archives
where id in ('de000000-0000-4000-8000-000000000061');

-- Fil WEP : uniquement les lignes DEMO et leurs dépendances.
delete from public.reactions
where discussion_id in ('de000000-0000-4000-8000-000000000051')
or profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.comments
where id in ('de000000-0000-4000-8000-000000000041')
or news_id in ('de000000-0000-4000-8000-000000000031')
or author_profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.discussions
where id in ('de000000-0000-4000-8000-000000000051')
or author_profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.news
where id in ('de000000-0000-4000-8000-000000000031');

-- Session courante : matchs, joueurs, équipes puis cache DEMO.
delete from public.match_players
where match_id in (
  'de000000-0000-4000-8000-000000000021',
  'de000000-0000-4000-8000-000000000022',
  'de000000-0000-4000-8000-000000000023'
)
or profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.matches
where id in (
  'de000000-0000-4000-8000-000000000021',
  'de000000-0000-4000-8000-000000000022',
  'de000000-0000-4000-8000-000000000023'
)
or team_a in (
  'de000000-0000-4000-8000-000000000011',
  'de000000-0000-4000-8000-000000000012'
)
or team_b in (
  'de000000-0000-4000-8000-000000000011',
  'de000000-0000-4000-8000-000000000012'
);

delete from public.team_members
where team_id in (
  'de000000-0000-4000-8000-000000000011',
  'de000000-0000-4000-8000-000000000012'
)
or profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.teams
where id in (
  'de000000-0000-4000-8000-000000000011',
  'de000000-0000-4000-8000-000000000012'
);

delete from public.travel_cache
where id in (
  'de000000-0000-4000-8000-0000000000b1',
  'de000000-0000-4000-8000-0000000000b2'
);

-- Fiches DEMO : les claims et jetons sont des dépendances, pas des comptes Auth.
delete from public.profile_claims
where profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.profile_contacts
where profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.profile_tokens
where profile_id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

delete from public.profiles
where id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000004'
);

-- Réinitialisation strictement conditionnée au marqueur DEMO exact.
update public.current_session
set start_date = null,
    end_date = null,
    venue_name = '',
    address = '',
    photo_url = null,
    album_url = null,
    branding = '{"logoUrl":"","bannerUrl":"","color":"#12263a"}'::jsonb,
    updated_at = now()
where id = 1
  and venue_name = 'DÉMO — Domaine des Tests WEP'
  and address = 'DÉMO — 1 route des Tests, 41000 Blois';

commit;

-- Les lignes techniques du journal d'audit peuvent conserver la trace des opérations
-- DEMO ; elles ne contiennent ni mot de passe ni clé secrète. Ne pas supprimer
-- globalement audit_log : il peut contenir l'historique réel du projet.
