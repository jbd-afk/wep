
Gestion des donnees (v2)
------------------------
En mode organisateur, chaque donnee creee dans l'appli peut aussi etre **supprimee** :
- WEPien (retire aussi des equipes et des matchs),
- equipe (ses matchs sont supprimes),
- match,
- publication du fil.
- Le bouton **Reinit.** du header remet l'appareil aux donnees par defaut du code (utile pour partir sur de vraies donnees).
En mode spectateur, aucune suppression n'est possible.

Synchronisation multi-appareils (v4)
------------------------------------
Comme wep-primes : une ressource JSON unique (type JSONBin / Supabase Storage) partagee en GET+PUT.
- En mode organisateur, dans le **Fil WEP**, encart **SYNCHRONISATION** : saisir l'**URL de sync** et la **cle** (envoyee en en-tete `X-Master-Key`), puis *Enregistrer la config*.
- Automatique ensuite sur tous les appareils configures :
  - chaque modification (score, match, fiche, actu...) est renvoyee **4 s** apres la derniere action,
  - l'appli recupere les donnees **au demarrage puis toutes les 60 s** si la ressource est plus recente (dernier-writer-wins, horodatage `_sync`),
  - boutons manuels **Recuperer** / **Partager** dans le Fil WEP.
- Spectateurs et projecteur Android : configurer la sync une fois, l'appli suit scores et actus en quasi direct.
- Sans config de sync, l'appli reste 100% locale (localStorage), rien ne change.
- Configuration conservee par appareil (cles `wep-syncu` / `wep-synck`), non incluse dans les donnees partagees.

Edition complete des archives (v5)
----------------------------------
En mode organisateur, chaque edition archivee est desormais modifiable en place :
- annee (avec anti-doublon), dates, lieu,
- **presences** : boutons cliquables present/absent avec les **surnoms** affiches,
- **equipes conservees** : renommage, suppression, ajout, et composition (chips par equipe),
- **matchs joues** : discipline, equipes, scores, ajout/suppression de lignes (aussi archives automatiquement par le bouton "Archiver cette edition"),
- **classement** : nom d'equipe, victoires, defaites, points, ajout/suppression de lignes,
- **photo de groupe** : import depuis l'appareil (redimensionnee), affichage, retrait.
Les spectateurs voient l'edition en lecture seule, surnoms affiches.

Photos hebergees par URL (v6)
-----------------------------
Pour eviter de gonfler la ressource de sync (limite JSONBin), les photos peuvent etre hebergees elsewhere :
- **WEPiens** : en plus du fichier, champ "ou photo par URL (https)" dans le formulaire.
- **Photo de groupe** : en plus du fichier, champ URL dans la carte photo de chaque edition archivee.
- L'URL doit commencer par **https://** (les pages perso Free en HTTP sont bloquées en contenu mixte depuis le site en HTTPS).
- Recommande : depot GitHub `wep-photos` servi par Pages (`https://jbd-afk.github.io/wep-photos/`), ou n'importe quel hebergeur d'images en HTTPS.
- Dans les donnees partagees, seule l'URL part dans le JSON (quelques octets) au lieu d'une image entiere.

Edition en cours editable (v7)
------------------------------
L'edition en cours (annee courante) est aussi modifiable dans l'onglet Archives, mode organisateur :
- champs **Dates** et **Lieu** (stockes dans les donnees, donc synchronises avec tous les appareils),
- la page d'accueil (bandeau compte a rebours) affiche automatiquement ces valeurs,
- le bouton "Archiver cette edition" pre-remplit les dates/lieu de la nouvelle entree d'archives.
Les equipes, matchs et classement de l'edition en cours restent geres dans l'onglet Le live (donnees vivantes) et sont figes au moment de l'archivage.

Pilules editions distinguees (v8)
----------------------------------
Fix de la collision quand l'edition archivee porte la meme annee que l'edition en cours (ex : archiver 2026 pendant 2026) :
- pilule "2026 (en cours)" et pilule "2026 (archives)" sont desormais separees et selectionnables,
- l'entree archivee est 100% editable (annee, dates, lieu, presences, equipes, matchs, classement, photo),
- apres un archivage, l'affichage ouvre directement la nouvelle entree archivee,
- la suppression d'une entree archivee ramene a l'edition en cours.

Prochaine session parametrable (v9)
------------------------------------
Refonte de la logique des editions :
- carte **PROCHAINE SESSION** (onglet Archives, organisateur) : annee, dates, lieu et date de debut (alimente le compte a rebours de l accueil),
- pilules triees par **annee decroissante**, pilule de la session en cours en premier (suffixe "(en cours)"),
- **Archiver cette edition** cree l entree d archives avec l annee de la session en cours, puis bascule automatiquement la session sur l annee suivante (ex : archiver 2026 -> session 2027 a parametrer),
- suppression complete d une pilule archivee (bouton Supprimer de l edition ouverte),
- l annee de session s affiche partout (onglet Live, projecteur, nouvelles fiches WEPiens).

## v11
- Archivage : si l'annee figure deja dans les archives, l'archivage propose de REMPLACER l'edition existante par l'etat actuel (equipes, matchs, classement) au lieu de la refuser. La session passe ensuite a l'annee suivante.
- Version affichee : v11 (anti-cache).

## v12
- Presences des editions archivees : le compteur ne compte plus que les participants qui existent encore dans la liste des WEPiens (les IDs orphelins d anciens profils supprimes ne gonflent plus le nombre). Listes spectateur epurees (plus de "?"), meme correction sur l accueil et le placeholder photo.
- Version affichee : v12 (anti-cache).

## v13
- Synchro integree au code : constantes `SYNC_URL`/`SYNC_KEY` (donnees principales) et `CHAT_URL`/`CHAT_KEY` (discussion) en tete de script. Tout appareil ouvert avec le lien recupere automatiquement les donnees partagees (pull au demarrage, toutes les 20 s, au retour sur la page). A renseigner avec des bins JSONBin.
- Lecture pour tous, ecriture reservee au lien organisateur : en mode spectateur, toute modification est bloquee (message explicatif) et le bouton Partager est inactif.
- Discussion du groupe facon WhatsApp dans le Fil WEP : messages partages via un bin JSONBin separe, auteur choisi dans la liste des WEPiens (memorise par appareil), bulles a droite pour ses propres messages, fusion des messages par id (pas de perte entre appareils), suppression organisateur propagee par tombstones. Rafraichissement toutes les 15 s quand le fil est ouvert.
- Header epure : logo seul, le titre est supprime ; la version passe en pied de page discret avec l etat de synchro.

## v14
- Cles JSONBin integree : `SYNC_URL` = bin wep-data, `CHAT_URL` = bin wep-chat, cle X-Master-Key commune. La synchro est desormais active pour tout appareil ouvrant le lien, sans configuration.
- Initialisation : a la premiere ouverture en mode organisateur, cliquer « Partager » pour ecrire les donnees locales dans wep-data. Le bin wep-chat s initialise au premier message.

## v15
- Liens personnels `?p=<id>` : chaque WEPien recoit son propre lien qui l identifie automatiquement dans la discussion (nom verrouille, plus de liste a choisir). Memorise par appareil (`wep-pid`/`wep-plock`).
- Encadr organisateur « LIENS PERSONNELS » dans le Fil WEP : genere la liste des liens individuels pour chaque WEPien, a copier/envoyer a chacun.
- Sans lien personnel, le choix du nom dans la liste reste propose.

## v16
- Fil WEP : encart Synchronisation retire. Nouvelles modifiables par l organisateur (bouton Modifier). Reactions par emoticons et commentaires ouverts a tous via le lien personnel, stockes dans le bin de chat (reacts/cmts) pour ne pas casser la regle ecriture organisateur sur les donnees principales. Chacun supprime ses commentaires, l organisateur tous.
- Discussion : chacun modifie (horodatage ed, fusion par version) et supprime ses propres messages ; l organisateur supprime qualquer message et peut « Tout effacer ».
- Fiches WEPiens : statistiques verticales (editions, matchs joues/gagnes/perdus), champ de recherche retire. « MA FICHE » en premier pour le visiteur identifie (lien ?p=) : photo a gauche, infos a droite, modification de son pseudo et de sa date de naissance (saveMyProfile : pull puis PUT limite a sa propre fiche).
- Correctif live/scoreboard : identifiants compares en texte/nombre indifferemment (pe/te), resolution des ids d equipe a la creation d un match (teStr), onclick avec JSON.stringify. Les matchs demarres s affichent de nouveau dans le scoreboard.

## V1.17
- Numérotation des versions au format V1.xx (V2 plus tard, quand tout sera validé par le groupe).
- Bouton « ⬆ Partager » dans le header, réservé à l organisateur : envoie les données de l appareil vers le bin wep-data (utile pour l initialisation et les dépannages).
- Pied de page : affiche la date de la dernière synchro, ou « synchro active, aucune donnée partagée pour le moment ».
