(() => {
  "use strict";

  const REACTIONS = ["👍", "🔥", "😂", "🏆"];
  const VERSION = "WEP V2.2 · archives manuelles et photos Drive";

  function localInput(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  function selected(a, b) { return String(a || "") === String(b || "") ? " selected" : ""; }
  function photo(profile, className = "avatar") {
    return profile?.photo_url
      ? `<img class="${className}" src="${window.WEP.safeUrl(profile.photo_url)}" alt="Photo de ${window.WEP.esc(window.WEP.displayName(profile))}" loading="lazy">`
      : `<span class="${className} avatar-fallback">${window.WEP.esc(window.WEP.initials(profile))}</span>`;
  }
  function teamOptions(teams, selectedId = "") {
    return `<option value="">Choisir…</option>${teams.map(team => `<option value="${window.WEP.esc(team.id)}"${selected(team.id, selectedId)}>${window.WEP.esc(team.name)}</option>`).join("")}`;
  }
  function archiveTeamOptions(teams, selectedName = "") {
    const options = teams.map(team => `<option value="${window.WEP.esc(team.name)}"${selected(team.name, selectedName)}>${window.WEP.esc(team.name)}</option>`).join("");
    const missing = selectedName && !teams.some(team => team.name === selectedName) ? `<option value="${window.WEP.esc(selectedName)}" selected>${window.WEP.esc(selectedName)}</option>` : "";
    return `<option value="">Choisir…</option>${missing}${options}`;
  }
  function empty(text) { return `<div class="empty">${window.WEP.esc(text)}</div>`; }
  function icon(name, size = 18) {
    const paths = {
      home: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9 20v-6h6v6",
      news: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
      live: "M7 4h10v16H7zM10 8h4M10 12h4M10 16h4",
      users: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 11a3 3 0 1 0 0-6M22 20v-2a4 4 0 0 0-3-3.65",
      archive: "M4 7v13h16V7M3 3h18v4H3zM9 11h6",
      trophy: "M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 0 4-4M12 13v4M8 21h8M9 17h6v4",
      plus: "M12 5v14M5 12h14",
      edit: "m4 16-1 5 5-1L20 8l-4-4L4 16ZM14 6l4 4",
      trash: "M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6",
      copy: "M8 8h12v12H8zM4 16V4h12",
      map: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
      clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2",
      camera: "M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
      download: "M12 3v12M7 10l5 5 5-5M4 20h16",
      upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
      close: "M6 6l12 12M18 6 6 18",
      chevron: "m9 6 6 6-6 6",
      external: "M14 4h6v6M20 4l-9 9M18 13v7H4V6h7",
      play: "m8 5 11 7-11 7V5Z",
      stop: "M6 6h12v12H6z",
      screen: "M3 4h18v13H3zM8 21h8M12 17v4",
      check: "m5 12 4 4L19 6",
      save: "M5 3h12l2 2v16H5zM8 3v6h8V3M8 21v-7h8v7",
      refresh: "M20 7v5h-5M4 17v-5h5M6.1 8a7 7 0 0 1 11.5-2.6L20 8M4 16l2.4 2.6A7 7 0 0 0 17.9 16",
      logout: "M10 4H4v16h6M14 8l4 4-4 4M8 12h10"
    };
    return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.chevron}"/></svg>`;
  }
  function sectionTitle(eyebrow, title, description = "", actions = "") {
    const { esc } = window.WEP;
    return `<div class="section-title restored-section-title"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ""}<h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}</div><div class="actions">${actions}</div></div>`;
  }
  function mapCard(address, className = "") {
    if (!address) return `<div class="map-card map-empty ${className}">Adresse à renseigner pour afficher la carte</div>`;
    const src = `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
    return `<iframe class="map-card ${className}" title="Carte Google Maps" src="${src}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  }
  function countdown(session, large = false) {
    if (!session.start_date) return `<div class="countdown-empty">Date à préciser</div>`;
    return `<div class="countdown${large ? " countdown-large" : ""}" aria-label="Compte à rebours avant le prochain WEP"><span><b data-countdown="days">00</b> jours</span><span><b data-countdown="hours">00</b> heures</span><span><b data-countdown="minutes">00</b> min</span><span><b data-countdown="seconds">00</b> sec</span></div>`;
  }
  function externalLink(url, label, iconName = "external") {
    if (!url) return "";
    return `<a class="text-link" href="${window.WEP.safeUrl(url)}" target="_blank" rel="noopener noreferrer">${icon(iconName, 16)}${window.WEP.esc(label)}</a>`;
  }

  function profileForm(app, profile = null) {
    const { esc, state } = app;
    const editing = profile || {};
    const contact = profile ? app.contactFor(profile.id) : null;
    return `<form class="form-card" data-form="profile" data-id="${profile ? esc(profile.id) : "new"}">
      <div class="form-heading"><h3>${profile ? `Modifier ${esc(app.displayName(profile))}` : "Ajouter un WEPeur"}</h3><button type="button" class="icon-button" data-action="cancel-edit" aria-label="Fermer">${icon("close")}</button></div>
      <p class="form-hint">Renseigne au moins un prénom ou un surnom.</p>
      <div class="form-grid form-grid-3">
        <label>Prénom<input name="first_name" value="${esc(editing.first_name || "")}" autocomplete="given-name"></label>
        <label>Nom<input name="last_name" value="${esc(editing.last_name || "")}" autocomplete="family-name"></label>
        <label>Surnom<input name="nickname" value="${esc(editing.nickname || "")}"></label>
        <label>Date de naissance<span class="field-hint">jj/mm/aaaa</span><input type="date" name="birth_date" value="${esc(editing.birth_date || "")}"></label>
        <label>Ville<input name="city" value="${esc(editing.city || "")}" placeholder="Ex. Blois"></label>
        <label>Téléphone<span class="field-hint">Visible par le groupe connecté</span><input type="tel" name="phone" value="${esc(contact?.phone || "")}" autocomplete="tel" placeholder="Numéro de test uniquement"></label>
        <label class="full">Photo par URL HTTPS<input type="url" name="photo_url" value="${esc(editing.photo_url || "")}" placeholder="https://…"></label>
        <label class="full">Ou photo depuis l’appareil<input type="file" accept="image/*" ${profile ? `data-upload="profile-photo" data-id="${esc(profile.id)}"` : `data-upload="profile-photo-new"`}></label>
      </div>
      ${!profile && state.pendingProfilePhoto ? `<p class="form-hint success-text">Photo prête : ${esc(state.pendingProfilePhoto.name)}. Elle sera envoyée après l’enregistrement.</p>` : ""}
      <div class="actions"><button class="primary" type="submit">${icon("save", 16)}Enregistrer la fiche</button><button type="button" data-action="cancel-edit">Annuler</button></div>
    </form>`;
  }

  function sessionForm(app) {
    const { esc, state } = app; const session = state.data.session;
    return `<form class="stack-form" data-form="session">
      <div class="form-grid"><label>Date de début<span class="field-hint">jj/mm/aaaa</span><input required type="date" name="start_date" value="${esc(session.start_date || "")}"></label><label>Date de fin<span class="field-hint">jj/mm/aaaa</span><input required type="date" name="end_date" value="${esc(session.end_date || "")}"></label></div>
      <label>Nom du lieu<input required name="venue_name" value="${esc(session.venue_name || "")}" placeholder="Ex. Domaine des Cotterelles"></label>
      <label>Adresse exacte<textarea required rows="2" name="address" placeholder="Adresse complète">${esc(session.address || "")}</textarea></label>
      <div class="form-grid"><label>Lien vers des photos<input type="url" name="photo_url" value="${esc(session.photo_url || "")}" placeholder="https://…"></label><label>Lien vers l’album photo<input type="url" name="album_url" value="${esc(session.album_url || "")}" placeholder="https://…"></label></div>
      <button class="primary" type="submit">${icon("save", 16)}Enregistrer la session</button>
    </form>
    <label class="upload">Photo de session depuis l’appareil<input type="file" accept="image/*" data-upload="session-photo"></label>`;
  }

  function brandingForm(app) {
    const { esc, state } = app; const branding = state.data.session.branding || {};
    return `<form class="stack-form" data-form="branding">
      <label>Couleur du bandeau si aucune photo<span class="color-field"><input type="color" name="color" value="${esc(branding.color || "#12263a")}"><code>${esc(branding.color || "#12263a")}</code></span></label>
      <label>Photo de décor du bandeau (URL HTTPS)<input type="url" name="bannerUrl" value="${esc(branding.bannerUrl || "")}" placeholder="https://…"></label>
      <label>Logo (URL HTTPS, facultatif)<input type="url" name="logoUrl" value="${esc(branding.logoUrl || "")}" placeholder="https://…"></label>
      <div class="form-grid"><label>Décor depuis l’appareil<input type="file" accept="image/*" data-upload="branding-banner"></label><label>Logo depuis l’appareil<input type="file" accept="image/*" data-upload="branding-logo"></label></div>
      <button class="primary" type="submit">${icon("save", 16)}Appliquer le bandeau</button>
    </form>`;
  }

  function connectionCard(app) {
    const test = app.state.connectionTest || { status: "idle", message: "" };
    const content = {
      idle: ["Configuration publique intégrée", "Le test lit seulement la session et le nombre de fiches. Aucune donnée n’est modifiée."],
      testing: ["Test en cours…", test.message],
      ok: ["Connexion Supabase réussie", test.message],
      error: ["Connexion à vérifier", test.message]
    }[test.status] || ["Configuration publique intégrée", ""];
    return `<div class="connection-card ${test.status}"><p class="connection-title">${window.WEP.esc(content[0])}</p><p>${window.WEP.esc(content[1] || "")}</p><button type="button" data-action="test-connection" ${test.status === "testing" ? "disabled" : ""}>${icon("external", 16)}${test.status === "testing" ? "Test en cours…" : "Tester la connexion Supabase"}</button><small> Lecture seule avec la clé publishable. Les écritures et Realtime sont testés séparément.</small></div>`;
  }

  function travelTimes(app) {
    const { esc, state } = app;
    return `<div><div class="travel-info"><p class="travel-title">${icon("map", 18)}Calcul automatique en voiture</p><p>La ville de chaque fiche et l’adresse du WEP suffisent. Les résultats sont conservés dans le cache partagé, visibles sur tous les appareils.</p><div class="actions"><button type="button" data-action="calculate-travel">Calculer les trajets</button><button type="button" data-action="calculate-travel" data-force="true">Recalculer</button></div><small>Itinéraires : OpenRouteService · données cartographiques © contributeurs OpenStreetMap.</small></div>
      <div class="travel-grid">${state.data.profiles.map(profile => { const travel = app.travelFor(profile); return `<div class="travel-row">${photo(profile, "avatar avatar-sm")}<div class="travel-person"><b>${esc(app.displayName(profile))}</b><span>${esc(profile.city || "Ville à préciser")}</span></div><div class="travel-value"><b>${esc(app.travelLabel(profile))}</b>${travel?.calculated_at ? `<small>Calculé le ${esc(app.formatDate(travel.calculated_at))}</small>` : ""}</div></div>`; }).join("") || empty("Ajoute des WEPeurs avec leur ville pour préparer les trajets.")}</div></div>`;
  }

  function homeOrga(app) {
    const { esc, state } = app; const session = state.data.session;
    return `<div class="stack">${sectionTitle("Espace organisateur", "Préparer le prochain WEP", "Les modifications sont enregistrées dans Supabase et partagées avec tous les appareils.", `<button type="button" class="primary" data-action="archive-session" ${app.canArchive() ? "" : "disabled"}>${icon("archive", 17)}Passer la session en archives</button>`)}
      <div class="grid-2"><section class="card padded"><h3>Date et lieu</h3>${sessionForm(app)}</section><section class="card padded"><h3>Aperçu pour les WEPeurs</h3><div class="preview-card"><p class="eyebrow">Prochain WEP</p><p class="preview-dates">${esc(app.formatDate(session.start_date))} → ${esc(app.formatDate(session.end_date))}</p><p>${esc(session.venue_name || "Lieu à préciser")}</p>${countdown(session)}</div>${mapCard(session.address)}${externalLink(session.photo_url, "Photos du lieu", "camera")}${externalLink(session.album_url, "Voir l’album photo", "camera")}</section></div>
      <section class="card padded"><h3>Durées automatiques des trajets</h3><p class="section-description">Aucune durée à saisir : les temps sont calculés depuis les villes vers l’adresse de la session.</p>${travelTimes(app)}</section>
      <div class="grid-2"><section class="card padded"><h3>Logo et décor du bandeau</h3>${brandingForm(app)}</section><section class="card padded"><h3>Sauvegardes et sécurité</h3><p class="section-description">Exporte régulièrement une sauvegarde JSON. L’import distant reste désactivé tant qu’une restauration SQL transactionnelle n’a pas été validée.</p><div class="actions"><button type="button" class="primary" data-action="export">${icon("download", 16)}Exporter une sauvegarde</button><button type="button" data-action="import" title="Restauration distante non activée">${icon("upload", 16)}Import distant désactivé</button><button type="button" data-action="navigate" data-page="audit">${icon("archive", 16)}Journal d’audit</button></div>${connectionCard(app)}</section></div>
    </div>`;
  }

  function homeWepeur(app) {
    const { esc, state } = app; const session = state.data.session; const current = app.currentProfile();
    const year = session.start_date ? String(session.start_date).slice(0, 4) : "";
    return `<div class="stack"><section class="wepeur-hero"><div><p class="eyebrow">Le compte à rebours est lancé</p><h2>WEP ${esc(year)}</h2><p>${esc(app.formatDate(session.start_date))} → ${esc(app.formatDate(session.end_date))} · ${esc(session.venue_name || "Lieu à préciser")}</p></div>${countdown(session, true)}</section>
      <div class="grid-2"><section class="card padded"><div class="card-heading"><h3>Dernières actus</h3><button type="button" class="text-button" data-action="navigate" data-page="feed">Tout le fil ${icon("chevron", 15)}</button></div><div>${state.data.news.slice(0, 3).map(item => `<button type="button" class="news-preview" data-action="navigate" data-page="feed"><time>${esc(app.formatDate(item.created_at))}</time><span>${esc(item.text)}</span></button>`).join("") || empty("Aucune actu pour le moment.")}</div></section>
      <section class="card padded"><h3>Infos pratiques</h3><p class="info-venue">${esc(session.venue_name || "Lieu à préciser")}</p><p class="muted">${esc(session.address || "Adresse à préciser")}</p><p class="travel-highlight">${current ? `Mon trajet automatique : ${esc(app.travelLabel(current))}` : "Ouvre ton lien personnel pour retrouver ta fiche et ton trajet."}</p>${mapCard(session.address, "map-small")}<div class="actions">${externalLink(session.photo_url, "Photos du lieu", "camera")}${externalLink(session.album_url, "Album photo", "camera")}</div></section></div>
      <section class="card padded"><h3>Les WEPeurs enregistrés <span class="muted">(${state.data.profiles.length})</span></h3><div class="profile-preview-grid">${state.data.profiles.map(profile => `<button type="button" class="profile-preview" data-action="navigate" data-page="teams">${photo(profile)}<b>${esc(app.displayName(profile))}</b><span>${esc(profile.city || "Ville à préciser")}</span></button>`).join("") || empty("Les fiches seront ajoutées par l’organisation.")}</div></section>
    </div>`;
  }

  function home(app) {
    return `${app.state.error ? `<div class="alert error">${app.esc(app.state.error)}<button type="button" data-action="dismiss-error">Fermer</button></div>` : ""}${app.state.isOrga ? homeOrga(app) : homeWepeur(app)}`;
  }

  function commentView(app, comment) {
    const { esc, state } = app; const author = app.profileById(comment.author_profile_id);
    const canEdit = state.isOrga || (state.profileId && comment.author_profile_id === state.profileId);
    return `<div class="comment"><div class="comment-meta"><b>${esc(comment.author_profile_id ? app.displayName(author) : comment.author_name || "Organisation")}</b><time>${esc(app.formatDateTime(comment.created_at))}</time>${comment.updated_at ? "<span>modifié</span>" : ""}</div><p>${esc(comment.text)}</p>${canEdit ? `<div class="actions"><button type="button" data-action="edit-comment" data-id="${esc(comment.id)}">${icon("edit", 14)}Modifier</button><button type="button" class="danger" data-action="delete-comment" data-id="${esc(comment.id)}">${icon("trash", 14)}Supprimer</button></div>` : ""}</div>`;
  }

  function newsView(app, item) {
    const { esc, state } = app; const comments = state.data.comments.filter(comment => comment.news_id === item.id);
    return `<article class="news-card"><div class="news-heading"><div><div class="feed-meta"><b>${esc(item.author_name || "Organisation")}</b><time>${esc(app.formatDateTime(item.created_at))}</time></div>${state.editing.news === item.id ? `<form class="stack-form" data-form="news" data-id="${esc(item.id)}"><textarea name="text" required rows="4">${esc(item.text)}</textarea><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>` : `<p class="preserve news-text">${esc(item.text)}</p>`}</div>${state.isOrga ? `<div class="actions"><button type="button" class="icon-button" data-action="edit-news" data-id="${esc(item.id)}" aria-label="Modifier">${icon("edit")}</button><button type="button" class="icon-button danger" data-action="delete-news" data-id="${esc(item.id)}" aria-label="Supprimer">${icon("trash")}</button></div>` : ""}</div>
      <details class="comments" ${state.isOrga ? "open" : ""}><summary>${comments.length} commentaire${comments.length > 1 ? "s" : ""}</summary><div class="comment-list">${comments.map(comment => commentView(app, comment)).join("") || `<p class="muted">Aucun commentaire.</p>`}${state.profileId && !state.isOrga ? `<form class="comment-form" data-form="comment" data-id="${esc(item.id)}"><input name="text" required placeholder="Commenter en tant que ${esc(app.displayName(app.currentProfile()))}…"><button class="primary" type="submit">Envoyer</button></form>` : ""}</div></details>
    </article>`;
  }

  function discussionView(app, item) {
    const { esc, state } = app; const author = app.profileById(item.author_profile_id); const mine = state.profileId && item.author_profile_id === state.profileId;
    return `<article class="card padded discussion-card"><div class="discussion-heading">${photo(author, "avatar avatar-sm")}<div class="discussion-body"><div class="feed-meta"><b>${esc(item.author_name || app.displayName(author))}</b><time>${esc(app.formatDateTime(item.created_at))}</time></div><p class="preserve">${esc(item.text)}</p><div class="reactions">${REACTIONS.map(emoji => { const rows = state.data.reactions.filter(reaction => reaction.discussion_id === item.id && reaction.emoji === emoji); const active = rows.some(reaction => reaction.profile_id === state.profileId); return `<button type="button" class="${active ? "active" : ""}" data-action="reaction" data-discussion="${esc(item.id)}" data-emoji="${emoji}" title="${esc(rows.map(reaction => app.displayName(app.profileById(reaction.profile_id))).join(", "))}" ${state.profileId ? "" : "disabled"}>${emoji} ${rows.length || ""}</button>`; }).join("")}</div></div>${state.isOrga || mine ? `<div class="actions"><button type="button" class="icon-button" data-action="edit-discussion" data-id="${esc(item.id)}" aria-label="Modifier">${icon("edit")}</button><button type="button" class="icon-button danger" data-action="delete-discussion" data-id="${esc(item.id)}" aria-label="Supprimer">${icon("trash")}</button></div>` : ""}</div></article>`;
  }

  function feed(app) {
    const { esc, state } = app;
    if (state.isOrga) return `<div class="stack">${sectionTitle("Communication", "Le fil WEP", "Publiez, modifiez ou supprimez les actualités. La suppression emporte aussi les commentaires.")}<section class="card padded"><form class="stack-form" data-form="news"><label>Publier une nouvelle actu<textarea name="text" required rows="4" placeholder="Une information pour tout le groupe…"></textarea></label><button class="primary" type="submit">${icon("plus", 16)}Publier</button></form></section><section class="card padded news-list">${state.data.news.map(item => newsView(app, item)).join("") || empty("Aucune actu publiée.")}</section><details class="orga-panel"><summary>Modérer les discussions</summary><div class="stack">${state.data.discussions.map(item => discussionView(app, item)).join("") || empty("Aucune discussion.")}</div></details></div>`;
    const current = app.currentProfile();
    return `<div class="stack">${sectionTitle("La vie du groupe", "Le fil WEP", current ? `Tu participes en tant que ${app.displayName(current)} grâce à ton lien personnel.` : "Ouvre ton lien personnel pour commenter, discuter et réagir.")}<div class="tabs"><button type="button" class="${state.feedTab === "news" ? "active" : ""}" data-action="feed-tab" data-tab="news">Les actus</button><button type="button" class="${state.feedTab === "discussions" ? "active" : ""}" data-action="feed-tab" data-tab="discussions">Les discussions</button></div>
      ${state.feedTab === "news" ? `<section class="card padded news-list">${state.data.news.map(item => newsView(app, item)).join("") || empty("Aucune actu publiée.")}</section>` : `<div class="stack">${state.profileId ? `<section class="card padded"><form class="stack-form" data-form="discussion"><label>Lancer une discussion en tant que ${esc(app.displayName(current))}<textarea name="text" required rows="3" placeholder="Une idée, une question, un souvenir…"></textarea></label><button class="primary" type="submit">${icon("plus", 16)}Publier la discussion</button></form></section>` : `<div class="alert">Ouvre ton lien personnel pour participer aux discussions.</div>`}<div class="stack">${state.data.discussions.map(item => discussionView(app, item)).join("") || empty("Aucune discussion.")}</div></div>`}
    </div>`;
  }

  function matchCard(app, match, orgaControls = true) {
    const { esc, state } = app; const a = app.teamById(match.team_a); const b = app.teamById(match.team_b);
    const playersA = app.matchPlayers(match.id, "A"); const playersB = app.matchPlayers(match.id, "B");
    const statusLabel = { scheduled: "À venir", live: "En direct", finished: "Terminé" }[match.status] || match.status;
    const playerPicker = (team, side, players) => `<div class="player-side"><p>Joueurs — ${esc(team?.name || "Équipe")}</p><div class="member-list">${app.teamMembers(team?.id).map(member => { const profile = app.profileById(member.profile_id); const active = players.some(player => player.profile_id === member.profile_id); return `<button type="button" class="member ${active ? "active" : ""}" data-action="toggle-match-player" data-id="${esc(match.id)}" data-profile="${esc(member.profile_id)}" data-side="${side}">${active ? "✓" : "+"} ${esc(app.displayName(profile))}</button>`; }).join("") || `<span class="muted">Ajoute d’abord des joueurs à l’équipe.</span>`}</div></div>`;
    return `<article class="card padded match-card"><div class="match-heading"><span class="status status-${esc(match.status)}">${esc(statusLabel)}</span><time>${esc(app.formatDateTime(match.starts_at))}</time></div>
      ${state.editing.match === match.id ? `<form class="stack-form" data-form="match" data-id="${esc(match.id)}"><div class="form-grid"><label>Sport<input name="sport" value="${esc(match.sport)}" required></label><label>Date<input type="datetime-local" name="starts_at" value="${localInput(match.starts_at)}" required></label><label>Équipe A<select name="team_a" required>${teamOptions(state.data.teams, match.team_a)}</select></label><label>Équipe B<select name="team_b" required>${teamOptions(state.data.teams, match.team_b)}</select></label></div><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>` : `<h3>${esc(match.sport)}</h3><div class="score-line"><div><span class="team-dot" style="--team:${esc(app.color(a?.color))}"></span><b>${esc(a?.name || "Équipe A")}</b></div><div class="score">${Number(match.score_a || 0)} <span>:</span> ${Number(match.score_b || 0)}</div><div><b>${esc(b?.name || "Équipe B")}</b><span class="team-dot" style="--team:${esc(app.color(b?.color))}"></span></div></div>`}
      ${match.status === "live" && match.started_at ? `<p class="elapsed">Temps écoulé : <b data-elapsed="${esc(match.started_at)}">00:00:00</b></p>` : ""}
      <div class="match-players"><span><b>A :</b> ${playersA.map(player => esc(app.displayName(app.profileById(player.profile_id)))).join(", ") || "Joueurs à préciser"}</span><span><b>B :</b> ${playersB.map(player => esc(app.displayName(app.profileById(player.profile_id)))).join(", ") || "Joueurs à préciser"}</span></div>
      ${state.isOrga && orgaControls ? `${match.status !== "scheduled" ? `<div class="score-controls"><div><span>Score ${esc(a?.name || "A")}</span><button type="button" data-action="score" data-id="${esc(match.id)}" data-side="A" data-delta="-1">−</button><button type="button" data-action="score" data-id="${esc(match.id)}" data-side="A" data-delta="1">+</button></div><div><span>Score ${esc(b?.name || "B")}</span><button type="button" data-action="score" data-id="${esc(match.id)}" data-side="B" data-delta="-1">−</button><button type="button" data-action="score" data-id="${esc(match.id)}" data-side="B" data-delta="1">+</button></div></div>` : ""}
      <div class="actions">${match.status === "scheduled" ? `<button type="button" class="primary" data-action="match-status" data-id="${esc(match.id)}" data-status="live">${icon("play", 15)}Démarrer</button>` : ""}${match.status === "live" ? `<button type="button" data-action="match-status" data-id="${esc(match.id)}" data-status="finished">${icon("stop", 15)}Terminer le match</button>` : ""}${match.status === "finished" ? `<button type="button" data-action="match-status" data-id="${esc(match.id)}" data-status="live">Rouvrir</button>` : ""}<button type="button" data-action="edit-match" data-id="${esc(match.id)}">${icon("edit", 15)}Modifier</button><button type="button" class="danger" data-action="delete-match" data-id="${esc(match.id)}">${icon("trash", 15)}Supprimer</button></div>
      <details class="player-picker"><summary>Composer les équipes du match</summary><div class="grid-2">${playerPicker(a, "A", playersA)}${playerPicker(b, "B", playersB)}</div></details>` : ""}
    </article>`;
  }

  function matchForm(app) {
    const { state } = app;
    return `<section class="card padded"><h3>Créer un match</h3><form class="stack-form" data-form="match"><div class="form-grid form-grid-4"><label>Sport saisi<input name="sport" required placeholder="Ex. Molkky"></label><label>Date et heure<input type="datetime-local" name="starts_at" required></label><label>Équipe A<select name="team_a" required>${teamOptions(state.data.teams)}</select></label><label>Équipe B<select name="team_b" required>${teamOptions(state.data.teams)}</select></label></div><button class="primary" type="submit" ${state.data.teams.length < 2 ? "disabled" : ""}>${icon("plus", 16)}Créer le match</button></form></section>`;
  }

  function teamForm(app, team = null) {
    return `<form class="form-card" data-form="team" data-id="${team ? window.WEP.esc(team.id) : ""}"><div class="form-grid"><label>Nom de l’équipe<input name="name" required value="${window.WEP.esc(team?.name || "")}"></label><label>Couleur<input type="color" name="color" value="${window.WEP.esc(team?.color || "#f97316")}"></label></div><div class="actions"><button class="primary" type="submit">${icon("save", 15)}Enregistrer</button>${team ? `<button type="button" data-action="cancel-edit">Annuler</button>` : ""}</div></form>`;
  }

  function teamCard(app, team) {
    const { esc, state } = app; const orga = state.isOrga;
    return `<article class="card padded team-card" style="--team:${esc(app.color(team.color))}">${state.editing.team === team.id ? teamForm(app, team) : `<div class="team-heading"><span class="team-dot"></span><h3>${esc(team.name)}</h3></div>`}<div class="member-list">${state.data.profiles.map(profile => { const member = app.teamMembers(team.id).some(row => row.profile_id === profile.id); return orga ? `<button type="button" class="member ${member ? "active" : ""}" data-action="toggle-team-member" data-team="${esc(team.id)}" data-profile="${esc(profile.id)}">${member ? "✓" : "+"} ${esc(app.displayName(profile))}</button>` : member ? `<span class="member active">${esc(app.displayName(profile))}</span>` : ""; }).join("")}</div>${orga ? `<div class="actions"><button type="button" data-action="edit-team" data-id="${esc(team.id)}">${icon("edit", 15)}Modifier</button><button type="button" class="danger" data-action="delete-team" data-id="${esc(team.id)}">${icon("trash", 15)}Supprimer</button></div>` : ""}</article>`;
  }

  function live(app) {
    const { state } = app; const matches = [...state.data.matches].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    if (state.isOrga) return `<div class="stack">${sectionTitle("Administration du live", "Le live", "Crée les équipes, programme les matchs puis sélectionne les joueurs.", `<button type="button" data-action="projector">${icon("screen", 17)}Afficher sur le projecteur</button>`)}<section class="card padded"><div class="card-heading"><h3>Équipes</h3>${state.editing.team === "new" ? "" : `<button type="button" class="primary" data-action="edit-team" data-id="new">${icon("plus", 16)}Créer une équipe</button>`}</div>${state.editing.team === "new" ? teamForm(app) : ""}<div class="grid-2">${state.data.teams.map(team => teamCard(app, team)).join("") || empty("Aucune équipe créée.")}</div></section>${matchForm(app)}<section><h3>Les matchs</h3><div class="grid-2">${matches.map(match => matchCard(app, match)).join("") || empty("Aucun match pour le moment.")}</div></section></div>`;
    return `<div class="stack">${sectionTitle("Programme et équipes", "Le live", "Consulte les équipes, les rencontres et les joueurs sélectionnés.", `<button type="button" data-action="projector">${icon("screen", 17)}Mode projecteur</button>`)}<section class="card padded"><h3>Les équipes</h3><div class="grid-2">${state.data.teams.map(team => teamCard(app, team)).join("") || empty("Composition à venir.")}</div></section><section><h3>Les matchs</h3><div class="grid-2">${matches.map(match => matchCard(app, match, false)).join("") || empty("Aucun match pour le moment.")}</div></section></div>`;
  }

  function scoreboard(app) {
    const { esc, state } = app; const rows = app.standings();
    const liveMatches = state.data.matches.filter(match => match.status === "live");
    const upcoming = state.data.matches.filter(match => match.status === "scheduled").sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const finished = state.data.matches.filter(match => match.status === "finished").sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at));
    const teamName = id => app.teamById(id)?.name || "Équipe";
    return `<div class="stack">${sectionTitle("Temps réel", "Scoreboard du WEP", "Scores, classement et prochains matchs de la session.", `<button type="button" class="primary" data-action="projector">${icon("screen", 17)}Mode projecteur</button>`)}
      <div class="scoreboard-top"><section class="card padded scoreboard-live"><h3>Matchs en direct</h3>${liveMatches.map(match => `<div class="live-score"><p>${esc(match.sport)}</p><div><span>${esc(teamName(match.team_a))}</span><b>${Number(match.score_a || 0)} : ${Number(match.score_b || 0)}<small data-elapsed="${esc(match.started_at || "")}">00:00:00</small></b><span>${esc(teamName(match.team_b))}</span></div></div>`).join("") || `<div class="empty dark-empty">Aucun match en cours</div>`}</section>
      <section class="card padded"><h3>Classement</h3><div class="ranking-list">${rows.map((row, index) => `<div class="ranking-row"><span>${index + 1}</span><i style="--team:${esc(app.color(row.color))}"></i><b>${esc(row.name)}</b><small>${row.wins}V ${row.draws}N ${row.losses}D</small><strong>${row.for}</strong></div>`).join("") || empty("Classement à venir.")}</div><small>Classement : victoires, différence de points puis points marqués.</small></section></div>
      <div class="grid-2"><section class="card padded"><h3>Prochains matchs</h3>${upcoming.map(match => `<div class="scoreboard-match"><b>${esc(match.sport)}</b><span>${esc(app.formatDateTime(match.starts_at))} · ${esc(teamName(match.team_a))} / ${esc(teamName(match.team_b))}</span></div>`).join("") || empty("Aucun match programmé.")}</section><section class="card padded"><h3>Derniers résultats</h3>${finished.map(match => `<div class="scoreboard-match result"><div><b>${esc(match.sport)}</b><span>${esc(teamName(match.team_a))} / ${esc(teamName(match.team_b))}</span></div><strong>${Number(match.score_a || 0)} – ${Number(match.score_b || 0)}</strong></div>`).join("") || empty("Aucun résultat.")}</section></div>
    </div>`;
  }

  function profileRow(app, profile) {
    const { esc, state } = app; const contact = app.contactFor(profile.id);
    return `<article class="profile-row">${photo(profile)}<div class="profile-row-info"><p><b>${esc(app.displayName(profile))}</b> <span>${esc(app.fullName(profile))}</span></p><p>${esc(profile.city || "Ville à préciser")} · ${profile.birth_date ? esc(app.formatDate(profile.birth_date)) : "Naissance à préciser"}<br>Téléphone : ${esc(contact?.phone || "à préciser")} · Trajet : ${esc(app.travelLabel(profile))}</p>${state.editing.profile === profile.id ? profileForm(app, profile) : ""}</div><div class="actions"><button type="button" data-action="copy-link" data-id="${esc(profile.id)}">${icon("copy", 16)}Copier son lien</button><button type="button" data-action="edit-profile" data-id="${esc(profile.id)}">${icon("edit", 16)}Modifier</button><button type="button" class="icon-button danger" data-action="delete-profile" data-id="${esc(profile.id)}" aria-label="Supprimer">${icon("trash", 16)}</button></div></article>`;
  }

  function profileVignette(app, profile) {
    const { esc } = app; const contact = app.contactFor(profile.id);
    return `<article class="card padded profile-vignette">${photo(profile, "avatar avatar-lg")}<h3>${esc(app.displayName(profile))}</h3><p class="muted">${esc(app.fullName(profile))}</p><p>${esc(profile.city || "Ville à préciser")}</p>${app.canSeeContacts() ? `<p>${contact?.phone ? `<a class="text-link" href="tel:${esc(contact.phone.replace(/\s/g, ""))}">${esc(contact.phone)}</a>` : "Téléphone à préciser"}</p>` : ""}<p class="travel-highlight">${esc(app.travelLabel(profile))}</p></article>`;
  }

  function teams(app) {
    const { esc, state } = app;
    if (state.isOrga) return `<div class="stack">${sectionTitle("Annuaire du groupe", "Team WEP", "Ajoute les WEPeurs, modifie leurs fiches et copie le lien personnel à transmettre.", `<button type="button" class="primary" data-action="edit-profile" data-id="new">${icon("plus", 17)}Ajouter un WEPeur</button>`)}${state.editing.profile === "new" ? profileForm(app) : ""}<section class="card padded"><div class="profile-list">${state.data.profiles.map(profile => profileRow(app, profile)).join("") || empty("Ajoute une première fiche WEPeur.")}</div></section></div>`;
    const current = app.currentProfile(); const others = state.data.profiles.filter(profile => profile.id !== state.profileId);
    return `<div class="stack">${sectionTitle("L’annuaire", "Team WEP", "Ta fiche d’abord, puis les grandes vignettes de tous les WEPeurs.")}${current ? `<section class="card padded own-profile"><div class="card-heading"><p class="eyebrow">Ma fiche</p><button type="button" data-action="edit-profile" data-id="${esc(current.id)}">${icon("edit", 16)}Modifier mes infos</button></div>${state.editing.profile === current.id ? profileForm(app, current) : `<div class="own-profile-content">${photo(current, "avatar avatar-xl")}<div><h3>${esc(app.displayName(current))}</h3><p>${esc(app.fullName(current))}</p><p>Né(e) le ${esc(app.formatDate(current.birth_date))} · ${esc(current.city || "Ville à préciser")}</p><p>Téléphone : ${esc(app.contactFor(current.id)?.phone || "à préciser")}</p><p class="travel-highlight">Trajet automatique : ${esc(app.travelLabel(current))}</p></div></div>`}</section>` : `<div class="alert">Ouvre ton lien personnel pour modifier ta fiche et voir les téléphones du groupe.</div>`}<div class="profile-grid">${others.map(profile => profileVignette(app, profile)).join("") || empty("Les autres fiches apparaîtront ici.")}</div></div>`;
  }

  function archiveForm(app, archive = null) {
    const { esc } = app;
    const editing = archive || { year: "", start_date: "", end_date: "", venue_name: "", address: "", photo_url: "", album_url: "" };
    const isNew = !archive;
    return `<form class="stack-form" data-form="archive" data-id="${isNew ? "new" : esc(archive.id)}"><div class="form-grid form-grid-3"><label>Année<input name="year" required value="${esc(editing.year)}" placeholder="Ex. 2025"></label><label>Début<input type="date" name="start_date" required value="${esc(editing.start_date || "")}"></label><label>Fin<input type="date" name="end_date" required value="${esc(editing.end_date || "")}"></label></div><div class="form-grid"><label>Lieu<input name="venue_name" value="${esc(editing.venue_name || "")}"></label><label>Adresse exacte<input name="address" value="${esc(editing.address || "")}"></label><label>Photo principale ou photo de groupe<input type="url" name="photo_url" value="${esc(editing.photo_url || "")}" placeholder="https://drive.google.com/file/d/…"></label><label>Album Drive, lien du dossier<input type="url" name="album_url" value="${esc(editing.album_url || "")}" placeholder="https://drive.google.com/drive/folders/…"></label></div><p class="field-hint">Sur Google Drive, partage le dossier et le fichier en lecture publique. Pour la photo, colle le lien du fichier : son affichage direct sera converti automatiquement.</p><div class="actions"><button class="primary" type="submit">${icon("save", 16)}${isNew ? "Créer l’archive" : "Enregistrer les informations"}</button>${isNew ? `<button type="button" data-action="cancel-edit">Annuler</button>` : ""}</div></form>`;
  }

  function archiveTeamEditor(app, archive, team = null) {
    const { esc } = app; const members = team ? app.archiveMembers(team.id) : [];
    return `<div class="archive-editor-block"><form class="archive-inline-form" data-form="archive-team" data-id="${team ? esc(team.id) : "new"}" data-archive="${esc(archive.id)}"><input type="color" name="color" value="${esc(team?.color || "#f97316")}" aria-label="Couleur"><input name="name" required value="${esc(team?.name || "")}" placeholder="Nom de l’équipe" aria-label="Nom de l’équipe"><button class="primary" type="submit">${icon("save", 15)}${team ? "Enregistrer" : "Ajouter"}</button>${team ? `<button type="button" class="danger" data-action="delete-archive-team" data-id="${esc(team.id)}">${icon("trash", 15)}Supprimer</button>` : ""}</form>
      ${team ? `<div class="member-list archived-members">${members.map(member => `<span class="member active">${esc(member.name)}<button type="button" class="icon-button" data-action="delete-archive-member" data-id="${esc(member.id)}" aria-label="Retirer ${esc(member.name)}">${icon("close", 13)}</button></span>`).join("")}</div><p class="field-hint">Ajouter ou retirer un WEPeur actuel :</p><div class="member-list">${app.state.data.profiles.map(profile => { const active = members.some(member => member.profile_id === profile.id); return `<button type="button" class="member ${active ? "active" : ""}" data-action="toggle-archive-member" data-team="${esc(team.id)}" data-profile="${esc(profile.id)}">${active ? "✓" : "+"} ${esc(app.displayName(profile))}</button>`; }).join("")}</div>` : ""}
    </div>`;
  }

  function archiveMatchEditor(app, archive, match = null) {
    const { esc } = app; const teams = app.archiveTeams(archive.id); const playersA = match ? app.archiveMatchPlayers(match.id, "A") : []; const playersB = match ? app.archiveMatchPlayers(match.id, "B") : [];
    const playerGroup = (side, players) => `<div class="player-side"><p>Joueurs ${side} :</p><div class="member-list archived-members">${players.map(player => `<span class="member active">${esc(player.name)}<button type="button" class="icon-button" data-action="delete-archive-match-player" data-id="${esc(player.id)}" aria-label="Retirer ${esc(player.name)}">${icon("close", 13)}</button></span>`).join("")}</div><div class="member-list">${app.state.data.profiles.map(profile => { const active = players.some(player => player.profile_id === profile.id); return `<button type="button" class="member ${active ? "active" : ""}" data-action="toggle-archive-match-player" data-match="${esc(match.id)}" data-profile="${esc(profile.id)}" data-side="${side}">${active ? "✓" : "+"} ${esc(app.displayName(profile))}</button>`; }).join("")}</div></div>`;
    return `<div class="archive-editor-block"><form class="stack-form" data-form="archive-match" data-id="${match ? esc(match.id) : "new"}" data-archive="${esc(archive.id)}"><div class="form-grid form-grid-4"><label>Sport<input name="sport" required value="${esc(match?.sport || "")}"></label><label>Date et heure<input type="datetime-local" name="starts_at" required value="${localInput(match?.starts_at)}"></label><label>Score A<input type="number" min="0" step="1" name="score_a" required value="${Number(match?.score_a || 0)}"></label><label>Score B<input type="number" min="0" step="1" name="score_b" required value="${Number(match?.score_b || 0)}"></label><label>Équipe A<select name="team_a_name" required>${archiveTeamOptions(teams, match?.team_a_name || "")}</select></label><label>Équipe B<select name="team_b_name" required>${archiveTeamOptions(teams, match?.team_b_name || "")}</select></label></div><div class="actions"><button class="primary" type="submit" ${teams.length < 2 ? "disabled" : ""}>${icon("save", 15)}${match ? "Enregistrer le match" : "Ajouter le match"}</button>${match ? `<button type="button" class="danger" data-action="delete-archive-match" data-id="${esc(match.id)}">${icon("trash", 15)}Supprimer ce match</button>` : ""}</div></form>
      ${match ? `<div class="grid-2">${playerGroup("A", playersA)}${playerGroup("B", playersB)}</div>` : ""}
    </div>`;
  }

  function archiveView(app, archive) {
    const { esc } = app; const teams = app.archiveTeams(archive.id); const matches = app.archiveMatches(archive.id);
    return `<div class="stack">${archive.photo_url ? `<img class="archive-photo" src="${app.imageUrl(archive.photo_url)}" alt="Photo de groupe du WEP ${esc(archive.year)}" loading="lazy">` : ""}<section class="card padded"><div class="archive-info"><div><p class="eyebrow">WEP ${esc(archive.year)}</p><h3>${esc(archive.venue_name)}</h3><p>${esc(app.formatDate(archive.start_date))} → ${esc(app.formatDate(archive.end_date))}</p><p class="muted">${esc(archive.address)}</p></div>${externalLink(archive.album_url, "Voir l’album Drive", "camera")}</div>${mapCard(archive.address)}</section>
      <section class="card padded"><h3>Équipes et participants</h3><div class="grid-2">${teams.map(team => `<div class="archive-team"><h4><span class="team-dot" style="--team:${esc(app.color(team.color))}"></span>${esc(team.name)}</h4><div class="member-list">${app.archiveMembers(team.id).map(member => `<span class="member active">${esc(member.name)}</span>`).join("") || `<span class="muted">Composition indisponible</span>`}</div></div>`).join("") || empty("Pas d’équipe archivée.")}</div></section>
      <section class="card padded"><h3>Matchs et résultats</h3>${matches.map(match => { const playersA = app.archiveMatchPlayers(match.id, "A"); const playersB = app.archiveMatchPlayers(match.id, "B"); return `<div class="archive-match-card"><div class="card-heading"><div><b>${esc(match.sport)}</b><time>${esc(app.formatDateTime(match.starts_at))}</time></div><strong>${Number(match.score_a || 0)} – ${Number(match.score_b || 0)}</strong></div><p><b>${esc(match.team_a_name)}</b> / <b>${esc(match.team_b_name)}</b></p><div class="grid-2"><p><b>${esc(match.team_a_name)} :</b> ${playersA.map(player => esc(player.name)).join(", ") || "—"}</p><p><b>${esc(match.team_b_name)} :</b> ${playersB.map(player => esc(player.name)).join(", ") || "—"}</p></div></div>`; }).join("") || empty("Aucun match enregistré pour cette édition.")}</section>
    </div>`;
  }

  function archiveEditor(app, archive) {
    const { esc } = app; const teams = app.archiveTeams(archive.id); const matches = app.archiveMatches(archive.id);
    return `<div class="stack">${archive.photo_url ? `<img class="archive-photo" src="${app.imageUrl(archive.photo_url)}" alt="Photo de groupe du WEP ${esc(archive.year)}" loading="lazy">` : ""}<section class="card padded"><div class="card-heading"><h3>Informations de la session</h3><button type="button" class="danger" data-action="delete-archive" data-id="${esc(archive.id)}">${icon("trash", 16)}Supprimer l’archive</button></div>${archiveForm(app, archive)}</section>
      <section class="card padded"><div class="card-heading"><h3>Équipes</h3></div><p class="section-description">Chaque bloc est enregistré séparément. Les noms historisés sont conservés même si une fiche actuelle est supprimée.</p><details class="orga-panel"><summary>Ajouter une équipe</summary>${archiveTeamEditor(app, archive)}</details><div class="stack">${teams.map(team => archiveTeamEditor(app, archive, team)).join("") || empty("Pas d’équipe archivée.")}</div></section>
      <section class="card padded"><div class="card-heading"><h3>Matchs</h3></div><details class="orga-panel"><summary>Ajouter un match</summary>${archiveMatchEditor(app, archive)}</details><div class="stack">${matches.map(match => archiveMatchEditor(app, archive, match)).join("") || empty("Pas de match archivé.")}</div></section>
    </div>`;
  }

  function archives(app) {
    const { esc, state } = app;
    const visible = state.data.archives.filter(archive => archive.end_date && archive.end_date < app.todayISO()).sort((a, b) => String(b.year).localeCompare(String(a.year)));
    const selectedArchive = visible.find(archive => archive.id === state.archiveId) || visible[0];
    const creating = state.isOrga && state.editing.archive === "new";
    const addButton = state.isOrga && !creating ? `<button type="button" class="primary" data-action="edit-archive" data-id="new">${icon("plus", 17)}Ajouter une session passée</button>` : "";
    const creationForm = creating ? `<section class="card padded"><h3>Ajouter une session précédente</h3><p class="section-description">Renseigne ses informations, sa photo principale et le lien de son dossier Drive. Tu pourras ensuite ajouter les équipes et les matchs.</p>${archiveForm(app)}</section>` : "";
    const content = visible.length ? `<div class="archive-pills">${visible.map(archive => `<button type="button" class="${selectedArchive?.id === archive.id ? "active" : ""}" data-action="archive-id" data-id="${esc(archive.id)}">WEP ${esc(archive.year)}</button>`).join("")}</div>${selectedArchive ? state.isOrga ? archiveEditor(app, selectedArchive) : archiveView(app, selectedArchive) : ""}` : `<section class="card padded">${empty("Aucune session archivée dont la date est passée.")}</section>`;
    return `<div class="stack">${sectionTitle("Les souvenirs", "Les archives", "Ajoute ou modifie les sessions passées, leurs photos et leurs résultats.", addButton)}${creationForm}${creating ? "" : content}</div>`;
  }

  function audit(app) {
    const { esc, state } = app;
    if (!state.isOrga) return `<div class="alert error">Espace organisateur requis.</div>`;
    return `<section>${sectionTitle("Sécurité", "Journal d’audit", "Les dernières opérations sensibles enregistrées par Supabase.")}<div class="table-wrap"><table><thead><tr><th>Date</th><th>Action</th><th>Table</th><th>Acteur</th></tr></thead><tbody>${state.data.audit.map(row => `<tr><td>${esc(app.formatDateTime(row.created_at))}</td><td>${esc(row.operation)}</td><td>${esc(row.table_name)}</td><td>${esc(row.auth_user_id || "Système")}</td></tr>`).join("") || `<tr><td colspan="4">Aucun événement.</td></tr>`}</tbody></table></div></section>`;
  }

  function login(app) {
    const { esc, state } = app;
    return `<section class="login-layout"><div class="card padded"><p class="eyebrow">Administration</p><h1>Espace organisateur</h1><p>Connecte-toi avec le compte autorisé dans Supabase Auth et inscrit dans la table orga_users. Le mot de passe n’est jamais enregistré dans l’application.</p><form class="stack-form" data-form="login"><label>E-mail<input type="email" name="email" autocomplete="username" required></label><label>Mot de passe<input type="password" name="password" autocomplete="current-password" required></label><button class="primary" type="submit">Se connecter</button></form>${state.error ? `<div class="alert error">${esc(state.error)}</div>` : ""}</div><div class="card padded"><h2>WEPeur ?</h2><p>Pas de compte à créer : demande ton lien personnel à l’organisation. Il t’identifie sur cet appareil et te permet de modifier ta fiche, commenter et réagir.</p><p>Les visiteurs avec le lien public peuvent consulter les informations générales, mais pas les téléphones.</p><button type="button" data-action="navigate" data-page="home">Retour à l’accueil</button></div></section>`;
  }

  function header(app) {
    const { esc, state } = app; const session = state.data.session; const branding = session.branding || {}; const profile = app.currentProfile();
    const nav = state.isOrga
      ? [["home", "Accueil", "home"], ["feed", "Fil WEP", "news"], ["live", "Le live", "live"], ["teams", "Team WEP", "users"], ["archives", "Archives", "archive"]]
      : [["home", "Accueil", "home"], ["scoreboard", "Scoreboard", "trophy"], ["feed", "Fil WEP", "news"], ["live", "Le live", "live"], ["teams", "Team WEP", "users"], ["archives", "Archives", "archive"]];
    return `<header class="site-banner" style="--brand:${esc(app.color(branding.color || "#12263a"))}">${branding.bannerUrl ? `<img class="site-banner-bg" src="${app.safeUrl(branding.bannerUrl)}" alt="">` : ""}<div class="site-banner-inner"><button type="button" class="brand" data-action="navigate" data-page="home">${branding.logoUrl ? `<img src="${app.safeUrl(branding.logoUrl)}" alt="Logo WEP">` : `<span class="brand-mark">WEP<span>🏆</span></span>`}<span class="brand-tagline"><b>Le week-end annuel</b><small>Des souvenirs, des équipes, des matchs.</small></span></button><div class="header-countdown"><span>Avant le prochain WEP</span>${countdown(session)}</div><div class="header-actions">${state.installPrompt ? `<button type="button" data-action="install">${icon("download", 16)}Installer</button>` : ""}<button type="button" class="icon-button" data-action="refresh" title="Actualiser" aria-label="Actualiser">${icon("refresh")}</button><button type="button" class="icon-button" data-action="projector" title="Projecteur" aria-label="Projecteur">${icon("screen")}</button>${state.isOrga || profile || state.auth ? `<span class="identity">${esc(state.isOrga ? "Orga" : profile ? app.displayName(profile) : "Visiteur")}</span><button type="button" data-action="logout">${icon("logout", 16)}Quitter</button>` : `<button type="button" data-action="navigate" data-page="login">Orga</button>`}</div></div></header>
    <div class="nav-sticky"><nav class="main-nav" aria-label="Navigation principale">${nav.map(([page, label, iconName]) => `<button type="button" class="${state.page === page ? "active" : ""}" data-action="navigate" data-page="${page}">${icon(iconName, 17)}${label}</button>`).join("")}</nav></div>`;
  }

  function projector(app) {
    const { esc, state } = app; const session = state.data.session; const view = state.projectorView % 3;
    const liveMatches = state.data.matches.filter(match => match.status === "live");
    const upcoming = state.data.matches.filter(match => match.status === "scheduled").sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const rows = app.standings(); const teamName = id => app.teamById(id)?.name || "Équipe";
    return `<main class="projector"><div class="projector-top"><div><span class="brand-mark">WEP</span><div><b>SCOREBOARD</b><small>${esc(session.venue_name || "WEP")}</small></div></div><div class="projector-clock"><time data-clock>--:--</time><span data-today></span></div><button type="button" data-action="exit-projector">${icon("close", 16)}Quitter</button></div><div class="projector-tabs">${["Direct", "Classement", "Programme"].map((label, index) => `<button type="button" class="${view === index ? "active" : ""}" data-action="projector-view" data-view="${index}">${label}</button>`).join("")}</div>
      ${view === 0 ? `<section class="projector-main"><h1>MATCHS EN DIRECT</h1>${liveMatches.map(match => `<div class="projector-match"><p>${esc(match.sport)}</p><div><span>${esc(teamName(match.team_a))}</span><b>${Number(match.score_a || 0)}<i>:</i>${Number(match.score_b || 0)}<small data-elapsed="${esc(match.started_at || "")}">00:00:00</small></b><span>${esc(teamName(match.team_b))}</span></div></div>`).join("") || `<div class="projector-empty"><b>Prochain match</b><span>${upcoming[0] ? `${esc(upcoming[0].sport)} · ${esc(app.formatDateTime(upcoming[0].starts_at))}` : "Le programme arrive bientôt"}</span></div>`}</section>` : ""}
      ${view === 1 ? `<section class="projector-main"><h1>CLASSEMENT DU WEEK-END</h1><div class="projector-ranking">${rows.map((row, index) => `<div><b>${index + 1}</b><span><i style="--team:${esc(app.color(row.color))}"></i>${esc(row.name)}</span><small>${row.wins}V ${row.draws}N ${row.losses}D</small><strong>${row.for}</strong></div>`).join("") || `<div class="projector-empty">Classement à venir</div>`}</div></section>` : ""}
      ${view === 2 ? `<section class="projector-main"><h1>PROCHAINS MATCHS</h1><div class="projector-program-grid">${upcoming.map(match => `<div class="projector-program"><b>${esc(match.sport)}</b><time>${esc(app.formatDateTime(match.starts_at))}</time><span>${esc(teamName(match.team_a))} <i>/</i> ${esc(teamName(match.team_b))}</span></div>`).join("") || `<div class="projector-empty">Programme à venir</div>`}</div></section>` : ""}
      <footer>${esc(session.address || "")} · Actualisation automatique</footer></main>`;
  }

  window.WEPViews = {
    render(app) {
      if (app.state.projector) return projector(app);
      const pages = { home, feed, live, scoreboard, teams, archives, audit, login };
      const content = (pages[app.state.page] || home)(app);
      return `${header(app)}<main class="container">${app.state.page === "home" ? "" : app.state.error ? `<div class="alert error">${app.esc(app.state.error)}<button type="button" data-action="dismiss-error">Fermer</button></div>` : ""}${content}</main><footer class="footer"><span>${VERSION} · ${app.esc(app.state.realtime)}<br><small>Itinéraires : OpenRouteService · données © contributeurs OpenStreetMap</small></span><span>${app.state.lastLoad ? `Synchronisé à ${app.state.lastLoad.toLocaleTimeString("fr-FR")}` : "Chargement…"}</span></footer>`;
    }
  };
})();
