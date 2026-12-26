# Validation locale — WEP V2

Date : 26/12/2026.

## Contrôles effectués

- `node --check` : `app.js`, `views.js`, `config.js` et `sw.js` valides. Manifeste et références SVG revérifiés avant publication.
- `manifest.webmanifest` : JSON valide.
- Archive de build : vrais PNG RGBA, dimensions 192×192 et 512×512. Version publiée : icônes SVG vectorielles correspondantes, car le connecteur GitHub ne transporte pas fidèlement le binaire.
- Rendu simulé : **33 contrôles** couvrant accueil Orga/WEPeur/visiteur, fil, discussions, live, scoreboard, annuaire, archives, audit, connexion, formulaires d’édition et trois vues projecteur ; aucun fragment React littéral ni `undefined` dans le HTML.
- Interface restaurée : bandeau global, compte à rebours, Google Maps, dernières actus, « Mon trajet », « Ma fiche », grandes vignettes, compositions, scoreboard détaillé, projecteur et éditeurs d’archives, avec styles responsive.
- Écritures simulées : **20 appels REST/RPC contrôlés** pour les profils, session, branding, équipes, matchs, joueurs, archivage et CRUD des archives ; validation des verbes, chemins et charges utiles, refus des équipes identiques et scores négatifs, navigation et 16 lectures publiques.
- Scripts `seed-demo.sql` et `cleanup-demo.sql` relus : UUID DEMO fixes, transaction, triggers réactivés avant `COMMIT`, nettoyage ciblé et réinitialisation de session strictement conditionnée. **Ils n’ont pas été exécutés sur le projet réel** et aucun client PostgreSQL n’était disponible pour une validation syntaxique serveur.
- Initialisation simulée : 16 lectures REST publiques, session chargée et accueil rendu, sans appel Auth inattendu.
- Edge Function chargée avec le type stripping Node/Deno simulé.
- Edge Function testée avec Supabase et ORS simulés : JWT utilisateur, contrôle Orga, clé secrète dans `apikey`, géocodage, matrice voiture et upsert du cache.
- Copie `supabase/schema.sql` comparée au canevas SQL : contenu identique.

## Ce qui n’est pas validé

- Aucun appel réseau réel n’a été fait depuis ces tests vers le projet Supabase ou OpenRouteService.
- La Edge Function n’est pas déployée sur le projet réel.
- Le comportement Realtime, les politiques RLS et Storage doivent être recettés avec deux vrais appareils/comptes de test.
- Aucun navigateur graphique n’était disponible dans l’environnement de build : la recette visuelle reste à faire.
- L’import distant est désactivé ; seule la sauvegarde JSON est livrée.
- Ce rapport décrit les tests locaux avant publication. La publication dans `jbd-afk/wep` est effectuée séparément après validation explicite de l’utilisateur ; elle ne valide pas le fonctionnement réseau réel.

Ces tests locaux ne remplacent pas la checklist de recette du `README.md`.
