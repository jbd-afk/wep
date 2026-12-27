# WEP V2 — PWA connectée à Supabase

Application web installable pour le week-end entre amis. Elle est en français, responsive et prévue pour GitHub Pages, les téléphones Android et un projecteur.

## Ce qui est inclus

- accueil Orga et accueil WEPeur distincts, avec dates, lieu, adresse, compte à rebours global, branding, Google Maps, dernières actus et photos ;
- navigation restaurée de la maquette : accueil, fil WEP, live, Team WEP, archives et scoreboard WEPeur ;
- fiches WEPeurs avec « Ma fiche », grandes vignettes, ville de départ, téléphone protégé et lien personnel par appareil ;
- calcul des trajets voiture ville → nom du lieu + adresse via OpenRouteService, avec cache partagé ;
- actualités, commentaires, discussions et réactions ;
- équipes, compositions, matchs, joueurs, scores, statuts et chrono ;
- classement détaillé, scoreboard et archives historisées : ajout manuel d’une session passée, modification des informations, équipes, participants, matchs et joueurs, photo principale et album Drive, avec journal d’audit Orga ;
- mode projecteur plein écran avec rotation Direct / Classement / Programme ;
- sessions Supabase conservées sur l’appareil et refresh des jetons ;
- Realtime en best-effort avec rechargement de secours toutes les 15 secondes ;
- export JSON Orga, manifest PWA, service worker et icônes SVG pour le déploiement GitHub Pages. L’archive de build conserve aussi les icônes PNG 192/512.

**Limites assumées :** les écritures hors ligne ne sont pas mises en file d’attente ; il faut du réseau pour modifier les données. Le service worker ne met en cache que le shell static, jamais les réponses Supabase. L’import distant est volontairement désactivé : les triggers d’auteur nécessitent une restauration SQL transactionnelle dédiée. L’export JSON contient des données personnelles et doit être stocké prudemment.

## Arborescence

```text
index.html
config.js                 URL + clé publishable, réglages publics
styles.css
views.js                  écrans et templates
app.js                    Auth, REST/RPC, CRUD, Storage, Realtime, projecteur
manifest.webmanifest
sw.js                     cache du shell uniquement
VALIDATION.md             contrôles locaux et limites des tests
icons/icon-192.svg
icons/icon-512.svg
supabase/schema.sql       référence du schéma déjà installé
supabase/seed-demo.sql    jeu DEMO transactionnel, à exécuter manuellement
supabase/cleanup-demo.sql suppression ciblée du jeu DEMO
supabase/config.toml      réglage de la Edge Function
supabase/functions/calculate-travel-times/index.ts
```

## 1. Supabase

Le projet doit contenir **exactement le schéma de `supabase/schema.sql`** (ou le canvas SQL validé correspondant). Ne relance pas ce script aveuglément sur une base déjà installée.

Vérifier dans le dashboard :

1. **Authentication → Providers** : Email activé pour l’Orga et **Anonymous sign-ins** activé pour les liens personnels.
2. Créer le compte Orga dans **Authentication → Users**, puis l’ajouter à `orga_users` avec le bloc de bootstrap du schéma.
3. **Database → Publications** : les tables principales sont dans `supabase_realtime`.
4. **Storage** : bucket public `wep-photos` et politiques du schéma présentes.
5. RLS activé sur toutes les tables. La clé publishable ne donne aucun droit supplémentaire sans ces politiques.

La clé publishable va dans le frontend. Ne jamais y mettre `sb_secret_…`, `service_role`, un mot de passe, une clé ORS ou un jeton personnel.

## 2. Configuration du frontend

`config.js` contient déjà l’URL du projet et sa clé publishable. Pour un autre projet, modifier uniquement :

```js
window.WEP_CONFIG = {
  supabaseUrl: "https://TON-PROJET.supabase.co",
  supabasePublishableKey: "sb_publishable_...",
  autoTravel: true
};
```

`autoTravel: false` désactive le calcul automatique après un enregistrement Orga ; le bouton de calcul reste alors disponible.

## 3. Données de démonstration modifiables

La base réelle peut être vide : dans ce cas, les écrans restaurés affichent correctement leurs états vides. Pour recette, `supabase/seed-demo.sql` ajoute des fiches, équipes, matchs, actualités, discussions, réactions, trajets factices et une archive, tous préfixés **DÉMO** et identifiés par des UUID réservés.

1. Ouvrir **Supabase → SQL Editor**, coller le contenu de `seed-demo.sql` et l’exécuter avec le rôle postgres.
2. Recharger la PWA. Les données DEMO sont modifiables et supprimables depuis les écrans Orga comme les autres données.
3. Pour tout retirer, exécuter `cleanup-demo.sql`. Il ne supprime pas les comptes Auth et ne réinitialise la session que si elle porte encore exactement les libellés DEMO.

Le seed désactive temporairement seulement les trois triggers d’auteur nécessaires aux snapshots SQL, dans une transaction avec verrouillage ; ils sont réactivés avant `COMMIT` et toute erreur annule l’ensemble. Ne pas lancer ce script pendant une utilisation réelle. Les numéros sont fictifs (`00 00 …`) et aucun jeton personnel n’est affiché dans le script. Le journal d’audit peut conserver des traces techniques des opérations DEMO.

### Archives manuelles et Google Drive

Dans **Archives**, l’organisateur peut cliquer sur **Ajouter une session passée**, puis modifier chaque archive existante. L’année doit être unique et la date de fin doit être passée. Les équipes, participants, matchs et joueurs peuvent ensuite être ajoutés séparément.

Chaque archive accepte **un lien de dossier Google Drive pour l’album** et **un lien de fichier pour la photo principale**, généralement la photo de groupe. Partager ces éléments Drive en **lecture publique** est nécessaire pour les visiteurs du site. Un lien de partage de fichier Drive est converti automatiquement en vignette affichable ; le lien de l’album reste un lien externe vers le dossier. Ces deux champs utilisent les colonnes `photo_url` et `album_url` existantes : aucune migration SQL n’est nécessaire. Ne pas y placer de photos privées.

## 4. Edge Function OpenRouteService

La fonction a été déployée et le calcul réel validé par Jean-Baptiste le 27/12/2026. La version fournie conserve les corrections des droits `service_role`, de la migration HeiGIT et du géocodage avec l’adresse seule.

1. Créer une clé OpenRouteService et la saisir directement dans **Supabase → Edge Functions → Secrets** sous le nom `ORS_API_KEY`. Ne la coller ni dans le chat ni dans `config.js`.
2. Ajouter éventuellement `ORS_COUNTRY=FR` (valeur par défaut).
3. Déployer `supabase/functions/calculate-travel-times/index.ts` sous le nom exact `calculate-travel-times`.
4. Appliquer le réglage de `supabase/config.toml` : `verify_jwt = false` pour cette fonction. Ce n’est pas une authentification désactivée : le code vérifie lui-même le JWT avec `/auth/v1/user`, puis contrôle `orga_users` avant tout appel ORS. Ne pas supprimer ces contrôles.
5. La fonction lit `SUPABASE_SECRET_KEYS` (objet JSON, clé `default`) et accepte les variables legacy en repli. La clé secrète reste côté serveur et est envoyée dans `apikey`, pas dans le code frontend.

Le géocodage utilise **Photon** sur `https://api.heigit.org/photon/v1/api` et la matrice utilise `https://api.heigit.org/openrouteservice/v2/matrix/driving-car`. L’ancienne adresse `api.openrouteservice.org` renvoie désormais `410 Gone`. Pour la destination, la fonction essaie l’adresse seule comme Google Maps, puis le nom du lieu + l’adresse en secours.

Le calcul est lancé sans bloquer l’enregistrement après une modification Orga de la session ou d’une fiche, et reste disponible via **Calculer les trajets** / **Recalculer**. Il utilise le cache sauf si `force: true`. Maximum 49 villes distinctes par appel. Les durées sont des estimations routières, pas un trafic en temps réel.

Mention à conserver dans l’interface ou les mentions du site : **Itinéraires : OpenRouteService · données cartographiques © contributeurs OpenStreetMap**.

Documents officiels : [secrets Edge Functions](https://supabase.com/docs/guides/functions/secrets), [nouvelles clés API](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys), [OpenRouteService](https://openrouteservice.org/dev/).

## 5. Lancer en local

Depuis ce dossier, avec Python installé :

```bash
python3 -m http.server 8080
```

Ouvrir `http://localhost:8080`. Le service worker est actif sur localhost et en HTTPS ; il ne l’est pas sur une simple ouverture `file://`.

## 6. Publication GitHub Pages

Cible validée par l’utilisateur : **remplacer la V1 dans `jbd-afk/wep`**, branche `main`. Le projet `wep-primes` est indépendant et ne doit pas être modifié.

1. Les fichiers sont déposés à la racine de `main`, en conservant les chemins relatifs `./`.
2. GitHub Pages utilise **Deploy from a branch**, branche `main`, dossier `/ (root)`, comme pour l’ancienne V1.
3. Le fichier `.nojekyll` est inclus pour servir tous les fichiers statiques sans traitement Jekyll.
4. Ouvrir `https://jbd-afk.github.io/wep/`, vérifier le manifest, les icônes et le service worker dans les outils du navigateur.
5. Installer depuis le menu du navigateur sur Android/ordinateur. Pour le projecteur, ouvrir `https://jbd-afk.github.io/wep/?ecran=projecteur`.

L’ancien `index.html` et l’ancien README sont remplacés par la PWA dans le commit de publication. L’historique Git conserve la V1 pour permettre un retour arrière si nécessaire.

Le cache du shell est versionné (`wep-v2-shell-v4`). Incrémenter ce nom dans `sw.js` à chaque changement de version afin d’éviter de conserver une ancienne interface. Les icônes SVG sont utilisées dans le dépôt car le connecteur de publication ne transporte pas fidèlement les fichiers binaires ; les PNG restent disponibles dans l’archive de build.

## 7. Recette avant diffusion

- [ ] Ouvrir l’accueil public sans compte : aucune erreur et aucun téléphone visible.
- [ ] Se connecter avec le compte Orga ; recharger la page et vérifier que la session persiste.
- [ ] Créer deux fiches de test, copier leurs liens personnels et les ouvrir sur deux navigateurs/appareils.
- [ ] Vérifier qu’un lien identifie la bonne fiche et qu’un visiteur sans lien ne peut ni commenter ni réagir.
- [ ] Modifier sa propre fiche sur téléphone ; vérifier la synchronisation sur PC.
- [ ] Vérifier qu’un WEPeur ne peut pas modifier la fiche d’un autre ni les réglages Orga.
- [ ] Vérifier la visibilité du téléphone pour l’Orga et le groupe identifié, puis son absence en navigation privée.
- [ ] Modifier une ville/adresse, recalculer les trajets et comparer les durées sur deux appareils.
- [ ] Créer équipes, match et joueurs ; démarrer le match et vérifier score/chrono sur PC, téléphone et projecteur.
- [ ] Publier actu, commentaire, discussion et réaction ; vérifier leur apparition sur les deux appareils.
- [ ] Tester modification/suppression par l’auteur et refus sur le compte d’un autre.
- [ ] Archiver une session de test dont la date de fin est passée ; vérifier les noms historisés et l’anti-doublon.
- [ ] Ajouter manuellement une session passée, puis modifier ses informations, équipes et matchs.
- [ ] Ajouter un dossier Drive en lecture publique et une photo de groupe ; vérifier l’album et l’image sur un appareil connecté et en navigation privée.
- [ ] Vérifier une écriture dans `audit_log` et exporter une sauvegarde JSON.
- [ ] Couper le réseau : le shell doit rester lisible, les écritures doivent échouer explicitement, puis la reconnexion doit resynchroniser.
- [ ] Fermer/rouvrir la PWA et tester le mode projecteur après reconnexion.
- [ ] Vérifier que le projet Supabase Free est actif ; en cas de pause, utiliser **Resume project** dans le dashboard.

## Pause du projet Free

Supabase peut mettre en pause un projet Free après une faible activité sur 7 jours. Pendant la pause, l’application ne répond plus, mais les données et la configuration sont conservées. Le dashboard permet **Resume project** pendant un an. Quelques requêtes utilisateur par jour suffisent généralement à éviter la pause. Voir [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing).

## Sécurité et confidentialité

- Les liens personnels sont des secrets de connexion : les transmettre privé à privé.
- Les téléphones sont dans `profile_contacts`, pas dans les fiches publiques.
- Les photos du bucket sont publiques en lecture ; ne jamais y déposer de documents privés.
- Les dossiers et fichiers Google Drive liés aux archives doivent être partagés en lecture publique pour être visibles sur le site ; ne jamais y placer de documents privés.
- Les exports et le journal d’audit peuvent contenir des données personnelles.
- Ne jamais désactiver RLS pour « simplifier » un test.
