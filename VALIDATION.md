# Validation locale — WEP V2

Date : 26/12/2026, complément archives et Drive du 27/12/2026.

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
- Version du 27/12/2026 : Photon HeiGIT, matrice HeiGIT, adresse seule puis repli sur le libellé complet. Les trois scénarios simulés renvoient les statuts 200, 200 et 422 comme prévu. La copie livrée est strictement identique au canevas testé.
- Archives V2.2 : **9 contrôles fonctionnels** avec Supabase simulé : bouton et formulaire de création Orga, `INSERT` avec photo/album Drive, sélection et rendu, conversion du lien Drive en vignette, `UPDATE` sans doublon, refus d’une année dupliquée, de dates incohérentes ou futures et d’une URL non HTTPS, lecture publique sans contrôles Orga. **16 rendus** Orga/visiteur des huit écrans ne contiennent aucun fragment `undefined` ou `[object Object]`.
- Copies `supabase/schema.sql` et de la Edge Function comparées à leurs canevas : contenu identique.

## Ce qui n’est pas validé

- Les tests locaux ne contactent pas le projet Supabase ou OpenRouteService. Jean-Baptiste a néanmoins validé le calcul réel des trajets le 27/12/2026 après déploiement de la version HeiGIT/Photon.
- La création manuelle d’archive et l’affichage des vrais liens Drive doivent être recettés sur le projet réel après publication.
- Le comportement Realtime, les politiques RLS et Storage doivent être recettés avec deux vrais appareils/comptes de test.
- Aucun navigateur graphique n’était disponible dans l’environnement de build : la recette visuelle reste à faire.
- L’import distant est désactivé ; seule la sauvegarde JSON est livrée.
- Ce rapport décrit les tests locaux avant publication. La publication dans `jbd-afk/wep` est effectuée séparément après validation explicite de l’utilisateur ; elle ne valide pas le fonctionnement réseau réel.

Ces tests locaux ne remplacent pas la checklist de recette du `README.md`.
