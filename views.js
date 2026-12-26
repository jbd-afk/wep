(() => {
  "use strict";

  function localInput(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  function selected(a, b) { return String(a || "") === String(b || "") ? " selected" : ""; }
  function checked(value) { return value ? " checked" : ""; }
  function photo(profile, className = "avatar") {
    return profile?.photo_url
      ? `<img class="${className}" src="${window.WEP.safeUrl(profile.photo_url)}" alt="Photo de ${window.WEP.esc(window.WEP.displayName(profile))}" loading="lazy">`
      : `<span class="${className} avatar-fallback">${window.WEP.esc(window.WEP.initials(profile))}</span>`;
  }
  function profileOptions(profiles, selectedId = "") {
    return `<option value="">Choisir…</option>${profiles.map(profile => `<option value="${window.WEP.esc(profile.id)}"${selected(profile.id, selectedId)}>${window.WEP.esc(window.WEP.displayName(profile))}</option>`).join("")}`;
  }
  function teamOptions(teams, selectedId = "") {
    return `<option value="">Choisir…</option>${teams.map(team => `<option value="${window.WEP.esc(team.id)}"${selected(team.id, selectedId)}>${window.WEP.esc(team.name)}</option>`).join("")}`;
  }
  function empty(text) { return `<div class="empty">${window.WEP.esc(text)}</div>`; }
  function sectionTitle(title, subtitle = "", actions = "") {
    return `<div class="section-title"><div><h2>${window.WEP.esc(title)}</h2>${subtitle ? `<p>${window.WEP.esc(subtitle)}</p>` : ""}</div><div class="actions">${actions}</div></div>`;
  }

  function profileForm(app, profile = null) {
    const { esc } = app; const editing = profile || {};
    const contact = profile ? app.contactFor(profile.id) : null;
    return `<form class="form-card" data-form="profile" data-id="${profile ? esc(profile.id) : "new"}">
      <h3>${profile ? "Modifier la fiche" : "Ajouter un WEPeur"}</h3>
      <div class="form-grid">
        <label>Prénom<input name="first_name" value="${esc(editing.first_name || "")}" autocomplete="given-name"></label>
        <label>Nom<input name="last_name" value="${esc(editing.last_name || "")}" autocomplete="family-name"></label>
        <label>Surnom<input name="nickname" value="${esc(editing.nickname || "")}"></label>
        <label>Date de naissance<input type="date" name="birth_date" value="${esc(editing.birth_date || "")}"></label>
        <label>Ville de départ<input name="city" placeholder="Ex. Blois" value="${esc(editing.city || "")}" required></label>
        <label>Téléphone <span class="muted">(groupe connecté uniquement)</span><input type="tel" name="phone" value="${esc(contact?.phone || "")}" autocomplete="tel"></label>
        <label class="full">URL de photo<input type="url" name="photo_url" value="${esc(editing.photo_url || "")}" placeholder="https://…"></label>
      </div>
      ${profile ? `<label class="upload">Remplacer la photo<input type="file" accept="image/*" data-upload="profile-photo" data-id="${esc(profile.id)}"></label>` : ""}
      <div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div>
    </form>`;
  }

  function profileCard(app, profile) {
    const { esc, state } = app; const contact = app.contactFor(profile.id); const travel = app.travelFor(profile);
    const orga = state.isOrga; const own = state.profileId === profile.id;
    return `<article class="card profile-card">
      <div class="profile-head">${photo(profile)}<div><h3>${esc(app.displayName(profile))}</h3><p>${esc(app.fullName(profile))}</p></div></div>
      <dl class="profile-details">
        ${profile.birth_date ? `<div><dt>Naissance</dt><dd>${esc(app.formatDate(profile.birth_date))}</dd></div>` : ""}
        ${profile.city ? `<div><dt>Ville</dt><dd>${esc(profile.city)}</dd></div>` : ""}
        ${app.canSeeContacts() && contact?.phone ? `<div><dt>Téléphone</dt><dd><a href="tel:${esc(contact.phone.replace(/\s/g, ""))}">${esc(contact.phone)}</a></dd></div>` : ""}
        ${profile.city && app.destination() ? `<div><dt>Trajet voiture</dt><dd>${travel ? `${esc(app.durationLabel(travel.duration_seconds))} · ${esc((Number(travel.distance_meters || 0) / 1000).toFixed(0))} km` : "À calculer par l’Orga"}</dd></div>` : ""}
      </dl>
      ${(orga || own) ? `<div class="actions">
        <button data-action="edit-profile" data-id="${esc(profile.id)}">Modifier</button>
        ${orga ? `<button data-action="copy-link" data-id="${esc(profile.id)}">Copier le lien perso</button><button class="danger" data-action="delete-profile" data-id="${esc(profile.id)}">Supprimer</button>` : ""}
      </div>` : ""}
      ${state.editing.profile === profile.id ? profileForm(app, profile) : ""}
    </article>`;
  }

  function sessionForm(app) {
    const { esc, state } = app; const session = state.data.session; const branding = session.branding || {};
    return `<details class="orga-panel"><summary>Paramètres de la session</summary>
      <form class="form-card" data-form="session">
        <div class="form-grid">
          <label>Début<input type="date" name="start_date" value="${esc(session.start_date || "")}"></label>
          <label>Fin<input type="date" name="end_date" value="${esc(session.end_date || "")}"></label>
          <label>Nom du lieu<input name="venue_name" value="${esc(session.venue_name || "")}" placeholder="Ex. Le WEP" required></label>
          <label>Adresse<input name="address" value="${esc(session.address || "")}" placeholder="Adresse complète" required></label>
          <label>URL photo<input type="url" name="photo_url" value="${esc(session.photo_url || "")}"></label>
          <label>URL album<input type="url" name="album_url" value="${esc(session.album_url || "")}"></label>
          <label>Couleur<input type="color" name="color" value="${esc(branding.color || "#12263a")}"></label>
          <label>URL logo<input type="url" name="logoUrl" value="${esc(branding.logoUrl || "")}"></label>
          <label class="full">URL bannière<input type="url" name="bannerUrl" value="${esc(branding.bannerUrl || "")}"></label>
        </div>
        <div class="actions"><button class="primary" type="submit">Enregistrer la session</button></div>
      </form>
      <div class="upload-grid">
        <label class="upload">Logo<input type="file" accept="image/*" data-upload="branding-logo"></label>
        <label class="upload">Bannière<input type="file" accept="image/*" data-upload="branding-banner"></label>
        <label class="upload">Photo de session<input type="file" accept="image/*" data-upload="session-photo"></label>
      </div>
    </details>`;
  }

  function home(app) {
    const { esc, state } = app; const session = state.data.session; const branding = session.branding || {};
    const liveCount = state.data.matches.filter(match => match.status === "live").length;
    return `<section class="hero" style="--brand:${esc(app.color(branding.color || "#12263a"))}">
      ${branding.bannerUrl ? `<img class="hero-banner" src="${app.safeUrl(branding.bannerUrl)}" alt="">` : ""}
      <div class="hero-content"><p class="eyebrow">Le week-end entre amis</p><h1>${esc(session.venue_name || "Bienvenue au WEP")}</h1>
      <p class="lead">${esc(app.formatDate(session.start_date))}${session.end_date ? ` → ${esc(app.formatDate(session.end_date))}` : ""}</p>
      <p>${esc([session.venue_name, session.address].filter(Boolean).join(" · "))}</p>
      ${session.start_date ? `<div class="countdown" aria-label="Compte à rebours"><span><b data-countdown="days">00</b> jours</span><span><b data-countdown="hours">00</b> h</span><span><b data-countdown="minutes">00</b> min</span><span><b data-countdown="seconds">00</b> s</span></div>` : ""}
      <div class="actions"><button class="primary" data-action="navigate" data-page="live">Voir le direct</button><button data-action="navigate" data-page="feed">Actualités</button><button data-action="projector">Mode projecteur</button></div></div>
    </section>
    <section class="stats-grid">
      <div class="stat"><b>${state.data.profiles.length}</b><span>WEPeurs</span></div><div class="stat"><b>${state.data.teams.length}</b><span>Équipes</span></div>
      <div class="stat"><b>${liveCount}</b><span>Matchs en direct</span></div><div class="stat"><b>${state.data.news.length}</b><span>Actualités</span></div>
    </section>
    ${state.error ? `<div class="alert error">${esc(state.error)} <button data-action="dismiss-error">Fermer</button></div>` : ""}
    ${state.isOrga ? `<section class="orga-tools"><h2>Espace organisateur</h2><div class="actions"><button data-action="navigate" data-page="audit">Journal d’audit</button><button data-action="export">Exporter une sauvegarde</button><button data-action="import" title="Restauration distante non activée">Import distant désactivé</button><button data-action="archive-session">Archiver la session</button><button data-action="calculate-travel">Calculer les trajets</button><button data-action="calculate-travel" data-force="true">Recalculer</button></div>${sessionForm(app)}</section>` : ""}
    <section>${sectionTitle("Les WEPeurs", "Les villes et téléphones servent à préparer le week-end.", state.isOrga ? `<button class="primary" data-action="edit-profile" data-id="new">Ajouter un WEPeur</button>` : "")}
      ${state.editing.profile === "new" ? profileForm(app) : ""}
      <div class="card-grid">${state.data.profiles.map(profile => profileCard(app, profile)).join("") || empty("Les fiches seront ajoutées par l’organisation.")}</div>
    </section>
    ${session.photo_url ? `<section><img class="session-photo" src="${app.safeUrl(session.photo_url)}" alt="Souvenir du WEP" loading="lazy"></section>` : ""}
    ${session.album_url ? `<p><a class="button" href="${app.safeUrl(session.album_url)}" target="_blank" rel="noopener">Ouvrir l’album photo</a></p>` : ""}`;
  }

  function commentView(app, comment) {
    const { esc, state } = app; const author = app.profileById(comment.author_profile_id);
    const canEdit = state.isOrga || (state.profileId && comment.author_profile_id === state.profileId);
    return `<div class="comment"><div class="comment-meta"><b>${esc(comment.author_profile_id ? app.displayName(author) : "Organisation")}</b><time>${esc(app.formatDateTime(comment.created_at))}</time>${comment.updated_at ? "<span>modifié</span>" : ""}</div><p>${esc(comment.text)}</p>${canEdit ? `<div class="actions"><button data-action="edit-comment" data-id="${esc(comment.id)}">Modifier</button><button class="danger" data-action="delete-comment" data-id="${esc(comment.id)}">Supprimer</button></div>` : ""}</div>`;
  }
  function newsView(app, item) {
    const { esc, state } = app; const comments = state.data.comments.filter(comment => comment.news_id === item.id);
    return `<article class="card feed-card"><div class="feed-meta"><b>${esc(item.author_name || "Organisation")}</b><time>${esc(app.formatDateTime(item.created_at))}</time>${item.updated_at ? "<span>modifié</span>" : ""}</div>
      ${state.editing.news === item.id ? `<form data-form="news" data-id="${esc(item.id)}"><textarea name="text" required rows="4">${esc(item.text)}</textarea><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>` : `<p class="preserve">${esc(item.text)}</p>`}
      ${state.isOrga ? `<div class="actions"><button data-action="edit-news" data-id="${esc(item.id)}">Modifier</button><button class="danger" data-action="delete-news" data-id="${esc(item.id)}">Supprimer</button></div>` : ""}
      <details class="comments"><summary>${comments.length} commentaire${comments.length > 1 ? "s" : ""}</summary><div>${comments.map(comment => commentView(app, comment)).join("") || empty("Sois le premier à commenter.")}
      ${state.profileId ? `<form data-form="comment" data-id="${esc(item.id)}"><label>Ton commentaire<textarea name="text" required rows="2" placeholder="Écrire un commentaire…"></textarea></label><button class="primary" type="submit">Publier</button></form>` : `<p class="muted">Ouvre ton lien personnel pour commenter.</p>`}</div></details>
    </article>`;
  }
  function discussionView(app, item) {
    const { esc, state } = app; const author = app.profileById(item.author_profile_id); const mine = state.profileId && item.author_profile_id === state.profileId;
    const reactions = state.data.reactions.filter(reaction => reaction.discussion_id === item.id);
    const emojis = ["👍", "❤️", "😂", "🎉", "😮"];
    return `<article class="card feed-card"><div class="feed-meta"><b>${esc(app.displayName(author))}</b><time>${esc(app.formatDateTime(item.created_at))}</time>${item.updated_at ? "<span>modifié</span>" : ""}</div>
      <p class="preserve">${esc(item.text)}</p>
      <div class="reactions">${emojis.map(emoji => { const rows = reactions.filter(reaction => reaction.emoji === emoji); const active = rows.some(reaction => reaction.profile_id === state.profileId); return `<button class="${active ? "active" : ""}" data-action="reaction" data-discussion="${esc(item.id)}" data-emoji="${emoji}" title="${esc(rows.map(reaction => app.displayName(app.profileById(reaction.profile_id))).join(", "))}">${emoji} ${rows.length || ""}</button>`; }).join("")}</div>
      ${(state.isOrga || mine) ? `<div class="actions"><button data-action="edit-discussion" data-id="${esc(item.id)}">Modifier</button><button class="danger" data-action="delete-discussion" data-id="${esc(item.id)}">Supprimer</button></div>` : ""}
    </article>`;
  }
  function feed(app) {
    const { esc, state } = app;
    return `<section>${sectionTitle("Le fil du WEP", "Les informations et les discussions du groupe.")}
      <div class="tabs"><button class="${state.feedTab === "news" ? "active" : ""}" data-action="feed-tab" data-tab="news">Actualités</button><button class="${state.feedTab === "discussions" ? "active" : ""}" data-action="feed-tab" data-tab="discussions">Discussions</button></div>
      ${state.feedTab === "news" ? `${state.isOrga ? `<form class="form-card" data-form="news"><label>Nouvelle actualité<textarea name="text" required rows="3" placeholder="Une info pour tout le groupe…"></textarea></label><button class="primary" type="submit">Publier</button></form>` : ""}<div class="feed">${state.data.news.map(item => newsView(app, item)).join("") || empty("Aucune actualité pour le moment.")}</div>` : `${state.profileId ? `<form class="form-card" data-form="discussion"><label>Nouvelle discussion<textarea name="text" required rows="3" placeholder="Une question, une idée, un souvenir…"></textarea></label><button class="primary" type="submit">Publier</button></form>` : `<div class="alert">Ouvre ton lien personnel pour participer aux discussions.</div>`}<div class="feed">${state.data.discussions.map(item => discussionView(app, item)).join("") || empty("Aucune discussion pour le moment.")}</div>`}
    </section>`;
  }

  function matchCard(app, match, orgaControls = true) {
    const { esc, state } = app; const a = app.teamById(match.team_a); const b = app.teamById(match.team_b);
    const playersA = app.matchPlayers(match.id, "A"); const playersB = app.matchPlayers(match.id, "B");
    return `<article class="card match-card"><div class="feed-meta"><b>${esc(match.sport)}</b><time>${esc(app.formatDateTime(match.starts_at))}</time><span class="status status-${esc(match.status)}">${esc({ scheduled: "À venir", live: "En direct", finished: "Terminé" }[match.status] || match.status)}</span></div>
      ${state.editing.match === match.id ? `<form data-form="match" data-id="${esc(match.id)}"><div class="form-grid"><label>Sport<input name="sport" value="${esc(match.sport)}" required></label><label>Date<input type="datetime-local" name="starts_at" value="${localInput(match.starts_at)}" required></label><label>Équipe A<select name="team_a" required>${teamOptions(state.data.teams, match.team_a)}</select></label><label>Équipe B<select name="team_b" required>${teamOptions(state.data.teams, match.team_b)}</select></label></div><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>` : `<div class="score-line"><div><span class="team-dot" style="--team:${esc(app.color(a?.color))}"></span><b>${esc(a?.name || "Équipe A")}</b></div><div class="score">${Number(match.score_a || 0)} <span>—</span> ${Number(match.score_b || 0)}</div><div><b>${esc(b?.name || "Équipe B")}</b><span class="team-dot" style="--team:${esc(app.color(b?.color))}"></span></div></div>`}
      ${match.status === "live" && match.started_at ? `<p class="elapsed">Temps écoulé : <b data-elapsed="${esc(match.started_at)}">00:00:00</b></p>` : ""}
      <div class="match-players"><span>A : ${playersA.map(player => esc(app.displayName(app.profileById(player.profile_id)))).join(", ") || "—"}</span><span>B : ${playersB.map(player => esc(app.displayName(app.profileById(player.profile_id)))).join(", ") || "—"}</span></div>
      ${state.isOrga && orgaControls ? `<div class="score-controls"><div><span>Score ${esc(a?.name || "A")}</span><button data-action="score" data-id="${esc(match.id)}" data-side="A" data-delta="-1">−</button><button data-action="score" data-id="${esc(match.id)}" data-side="A" data-delta="1">+</button></div><div><span>Score ${esc(b?.name || "B")}</span><button data-action="score" data-id="${esc(match.id)}" data-side="B" data-delta="-1">−</button><button data-action="score" data-id="${esc(match.id)}" data-side="B" data-delta="1">+</button></div></div>
      <div class="actions">${match.status !== "live" ? `<button class="primary" data-action="match-status" data-id="${esc(match.id)}" data-status="live">Démarrer</button>` : ""}${match.status !== "finished" ? `<button data-action="match-status" data-id="${esc(match.id)}" data-status="finished">Terminer</button>` : ""}${match.status !== "scheduled" ? `<button data-action="match-status" data-id="${esc(match.id)}" data-status="scheduled">Remettre à venir</button>` : ""}<button data-action="edit-match" data-id="${esc(match.id)}">Modifier</button><button class="danger" data-action="delete-match" data-id="${esc(match.id)}">Supprimer</button></div>
      <details class="player-picker"><summary>Composer les équipes du match</summary><div class="picker-grid">${state.data.profiles.map(profile => `<div><b>${esc(app.displayName(profile))}</b><div class="actions"><button data-action="toggle-match-player" data-id="${esc(match.id)}" data-profile="${esc(profile.id)}" data-side="A">Côté A</button><button data-action="toggle-match-player" data-id="${esc(match.id)}" data-profile="${esc(profile.id)}" data-side="B">Côté B</button></div></div>`).join("")}</div></details>` : ""}
    </article>`;
  }
  function matchForm(app) {
    const { esc, state } = app;
    return `<form class="form-card" data-form="match"><h3>Créer un match</h3><div class="form-grid"><label>Sport<input name="sport" required placeholder="Baby-foot, quiz…"></label><label>Date et heure<input type="datetime-local" name="starts_at" required></label><label>Équipe A<select name="team_a" required>${teamOptions(state.data.teams)}</select></label><label>Équipe B<select name="team_b" required>${teamOptions(state.data.teams)}</select></label></div><button class="primary" type="submit">Créer le match</button></form>`;
  }
  function live(app) {
    const { state } = app; const matches = [...state.data.matches].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    return `<section>${sectionTitle("Le direct", "Scores, horaires et compositions.", `<button data-action="projector">Afficher sur le projecteur</button>`)}
      ${state.isOrga ? matchForm(app) : ""}<div class="card-grid">${matches.map(match => matchCard(app, match)).join("") || empty("Aucun match programmé.")}</div></section>`;
  }
  function scoreboard(app) {
    const { esc, state } = app; const rows = app.standings();
    return `<section>${sectionTitle("Classement", "Victoires, différence de points et matchs joués.", `<button data-action="projector">Mode projecteur</button>`)}
      <div class="table-wrap"><table><thead><tr><th>Équipe</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Pour</th><th>Contre</th><th>Diff.</th></tr></thead><tbody>${rows.map(row => `<tr><td><span class="team-dot" style="--team:${esc(app.color(row.color))}"></span>${esc(row.name)}</td><td>${row.played}</td><td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td>${row.for}</td><td>${row.against}</td><td>${row.diff > 0 ? "+" : ""}${row.diff}</td></tr>`).join("") || `<tr><td colspan="8">Aucune équipe.</td></tr>`}</tbody></table></div>
      <h2>Tous les matchs</h2><div class="card-grid">${state.data.matches.map(match => matchCard(app, match, false)).join("") || empty("Aucun match.")}</div></section>`;
  }
  function teamForm(app, team = null) {
    const { esc } = app;
    return `<form class="form-card" data-form="team" data-id="${team ? esc(team.id) : ""}"><div class="form-grid"><label>Nom de l’équipe<input name="name" required value="${esc(team?.name || "")}"></label><label>Couleur<input type="color" name="color" value="${esc(team?.color || "#f97316")}"></label></div><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>`;
  }
  function teams(app) {
    const { esc, state } = app;
    return `<section>${sectionTitle("Les équipes", "Composition et couleurs du week-end.")}${state.isOrga ? `${state.editing.team === "new" ? teamForm(app) : `<button class="primary" data-action="edit-team" data-id="new">Créer une équipe</button>`}<div class="card-grid">${state.data.teams.map(team => `<article class="card team-card" style="--team:${esc(app.color(team.color))}"><div class="team-heading"><span class="team-dot"></span><h3>${esc(team.name)}</h3></div>${state.editing.team === team.id ? teamForm(app, team) : ""}<p>${app.teamMembers(team.id).length} membre(s)</p><div class="member-list">${state.data.profiles.map(profile => { const member = app.teamMembers(team.id).some(row => row.profile_id === profile.id); return state.isOrga ? `<button class="member ${member ? "active" : ""}" data-action="toggle-team-member" data-team="${esc(team.id)}" data-profile="${esc(profile.id)}">${member ? "✓" : "+"} ${esc(app.displayName(profile))}</button>` : member ? `<span class="member active">${esc(app.displayName(profile))}</span>` : ""; }).join("")}</div>${state.isOrga ? `<div class="actions"><button data-action="edit-team" data-id="${esc(team.id)}">Modifier</button><button class="danger" data-action="delete-team" data-id="${esc(team.id)}">Supprimer</button></div>` : ""}</article>`).join("") || empty("Aucune équipe créée.")}</div>` : `<div class="card-grid">${state.data.teams.map(team => `<article class="card team-card" style="--team:${esc(app.color(team.color))}"><div class="team-heading"><span class="team-dot"></span><h3>${esc(team.name)}</h3></div><div class="member-list">${app.teamMembers(team.id).map(member => `<span class="member active">${esc(app.displayName(app.profileById(member.profile_id)))}</span>`).join("") || empty("Composition à venir.")}</div></article>`).join("") || empty("Aucune équipe créée.")}</div>`}</section>`;
  }

  function archiveForm(app, archive) {
    const { esc } = app;
    return `<form class="form-card" data-form="archive" data-id="${esc(archive.id)}"><div class="form-grid"><label>Année<input name="year" required value="${esc(archive.year)}"></label><label>Début<input type="date" name="start_date" value="${esc(archive.start_date || "")}"></label><label>Fin<input type="date" name="end_date" value="${esc(archive.end_date || "")}"></label><label>Lieu<input name="venue_name" value="${esc(archive.venue_name || "")}"></label><label class="full">Adresse<input name="address" value="${esc(archive.address || "")}"></label><label>Photo<input type="url" name="photo_url" value="${esc(archive.photo_url || "")}"></label><label>Album<input type="url" name="album_url" value="${esc(archive.album_url || "")}"></label></div><div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" data-action="cancel-edit">Annuler</button></div></form>`;
  }
  function archiveDetail(app, archive) {
    const { esc, state } = app; const teams = app.archiveTeams(archive.id); const matches = app.archiveMatches(archive.id);
    return `<article class="card archive-detail"><div class="actions"><button data-action="archive-id" data-id="">Fermer</button>${state.isOrga ? `<button data-action="edit-archive" data-id="${esc(archive.id)}">Modifier</button><button class="danger" data-action="delete-archive" data-id="${esc(archive.id)}">Supprimer</button>` : ""}</div>${state.editing.archive === archive.id ? archiveForm(app, archive) : ""}
      <h3>Équipes</h3><div class="card-grid">${teams.map(team => `<div class="card"><h4>${esc(team.name)}</h4><p>${state.data.archiveMembers.filter(member => member.archive_team_id === team.id).map(member => esc(member.name || app.displayName(app.profileById(member.profile_id)))).join(", ") || "Composition archivée indisponible"}</p></div>`).join("") || empty("Pas d’équipe archivée.")}</div>
      <h3>Matchs</h3>${matches.map(match => `<div class="archive-match"><b>${esc(match.sport)}</b> · ${esc(match.team_a_name)} ${Number(match.score_a || 0)} — ${Number(match.score_b || 0)} ${esc(match.team_b_name)} <time>${esc(app.formatDateTime(match.starts_at))}</time></div>`).join("") || empty("Pas de match archivé.")}
      ${archive.album_url ? `<p><a href="${app.safeUrl(archive.album_url)}" target="_blank" rel="noopener">Voir l’album</a></p>` : ""}</article>`;
  }
  function archives(app) {
    const { esc, state } = app; const selectedArchive = state.data.archives.find(archive => archive.id === state.archiveId);
    return `<section>${sectionTitle("Les archives", "Les éditions précédentes restent consultables.")}<div class="card-grid">${state.data.archives.map(archive => `<article class="card archive-card">${archive.photo_url ? `<img src="${app.safeUrl(archive.photo_url)}" alt="" loading="lazy">` : ""}<h3>WEP ${esc(archive.year)}</h3><p>${esc(app.formatDate(archive.start_date))}${archive.end_date ? ` → ${esc(app.formatDate(archive.end_date))}` : ""}</p><p>${esc([archive.venue_name, archive.address].filter(Boolean).join(" · "))}</p><button data-action="archive-id" data-id="${esc(archive.id)}">Voir l’archive</button></article>`).join("") || empty("Aucune archive pour le moment.")}</div>${selectedArchive ? archiveDetail(app, selectedArchive) : ""}</section>`;
  }
  function audit(app) {
    const { esc, state } = app;
    if (!state.isOrga) return `<div class="alert error">Espace organisateur requis.</div>`;
    return `<section>${sectionTitle("Journal d’audit", "Les dernières opérations sensibles enregistrées par Supabase.")}<div class="table-wrap"><table><thead><tr><th>Date</th><th>Action</th><th>Table</th><th>Acteur</th></tr></thead><tbody>${state.data.audit.map(row => `<tr><td>${esc(app.formatDateTime(row.created_at))}</td><td>${esc(row.operation)}</td><td>${esc(row.table_name)}</td><td>${esc(row.auth_user_id || "Système")}</td></tr>`).join("") || `<tr><td colspan="4">Aucun événement.</td></tr>`}</tbody></table></div></section>`;
  }
  function login(app) {
    const { esc, state } = app;
    return `<section class="login-layout"><div class="card form-card"><h1>Espace organisateur</h1><p>Connecte-toi avec le compte autorisé dans Supabase Auth. Le mot de passe sert uniquement à la connexion et n’est jamais enregistré dans l’application.</p><form data-form="login"><label>E-mail<input type="email" name="email" autocomplete="username" required></label><label>Mot de passe<input type="password" name="password" autocomplete="current-password" required></label><button class="primary" type="submit">Se connecter</button></form>${state.error ? `<div class="alert error">${esc(state.error)}</div>` : ""}</div><div class="card"><h2>WEPeur ?</h2><p>Pas de compte à créer : demande ton lien personnel à l’organisation. Il t’identifie sur cet appareil et te permet de modifier ta fiche, commenter et réagir.</p><p>Les visiteurs avec le lien public peuvent consulter les informations générales, mais pas les téléphones.</p><button data-action="navigate" data-page="home">Retour à l’accueil</button></div></section>`;
  }

  function header(app) {
    const { esc, state } = app; const session = state.data.session; const branding = session.branding || {}; const profile = app.currentProfile();
    return `<header class="topbar"><button class="brand" data-action="navigate" data-page="home">${branding.logoUrl ? `<img src="${app.safeUrl(branding.logoUrl)}" alt="">` : `<span class="brand-mark">W</span>`}<span><b>${esc(session.venue_name || "WEP")}</b><small>Week-end entre amis</small></span></button><div class="header-actions">${state.installPrompt ? `<button data-action="install">Installer</button>` : ""}<button data-action="refresh" title="Actualiser">↻</button><button data-action="projector" title="Projecteur">▣</button>${state.isOrga || profile || state.auth ? `<span class="identity">${esc(state.isOrga ? "Orga" : profile ? app.displayName(profile) : "Visiteur")}</span><button data-action="logout">Quitter</button>` : `<button data-action="navigate" data-page="login">Orga</button>`}</div></header>
    <nav class="main-nav" aria-label="Navigation principale">${[["home", "Accueil"], ["feed", "Fil"], ["live", "Direct"], ["scoreboard", "Scores"], ["teams", "Équipes"], ["archives", "Archives"]].map(([page, label]) => `<button class="${state.page === page ? "active" : ""}" data-action="navigate" data-page="${page}">${label}</button>`).join("")}${state.isOrga ? `<button class="${state.page === "audit" ? "active" : ""}" data-action="navigate" data-page="audit">Audit</button>` : ""}</nav>`;
  }
  function projector(app) {
    const { esc, state } = app; const session = state.data.session; const view = state.projectorView % 3; const live = state.data.matches.filter(match => match.status === "live"); const upcoming = state.data.matches.filter(match => match.status === "scheduled").sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    return `<main class="projector"><div class="projector-top"><div><span class="brand-mark">W</span><b>${esc(session.venue_name || "WEP")}</b></div><time data-clock>--:--</time><button data-action="exit-projector">Quitter</button></div><div class="projector-tabs">${["Direct", "Classement", "Programme"].map((label, index) => `<button class="${view === index ? "active" : ""}" data-action="projector-view" data-view="${index}">${label}</button>`).join("")}</div>
      ${view === 0 ? `<section class="projector-main"><h1>EN DIRECT</h1>${live.map(match => `<div class="projector-match"><span>${esc(app.teamById(match.team_a)?.name || "Équipe A")}</span><b>${Number(match.score_a || 0)} — ${Number(match.score_b || 0)}</b><span>${esc(app.teamById(match.team_b)?.name || "Équipe B")}</span><small>${esc(match.sport)} · <span data-elapsed="${esc(match.started_at || now())}">00:00:00</span></small></div>`).join("") || `<div class="projector-empty">Le prochain match va commencer…</div>`}</section>` : ""}
      ${view === 1 ? `<section class="projector-main"><h1>CLASSEMENT</h1><div class="projector-ranking">${app.standings().map((row, index) => `<div><b>${index + 1}</b><span>${esc(row.name)}</span><strong>${row.wins} V · ${row.diff > 0 ? "+" : ""}${row.diff}</strong></div>`).join("") || `<div class="projector-empty">Classement à venir</div>`}</div></section>` : ""}
      ${view === 2 ? `<section class="projector-main"><h1>PROGRAMME</h1>${upcoming.map(match => `<div class="projector-program"><time>${esc(app.formatDateTime(match.starts_at))}</time><b>${esc(match.sport)}</b><span>${esc(app.teamById(match.team_a)?.name || "A")} / ${esc(app.teamById(match.team_b)?.name || "B")}</span></div>`).join("") || `<div class="projector-empty">Programme à venir</div>`}</section>` : ""}
      <footer>${esc(session.address || "")} · Actualisation automatique</footer></main>`;
  }
  function now() { return new Date().toISOString(); }

  window.WEPViews = {
    render(app) {
      if (app.state.projector) return projector(app);
      const pages = { home, feed, live, scoreboard, teams, archives, audit, login };
      const content = (pages[app.state.page] || home)(app);
      return `${header(app)}<main class="container">${content}</main><footer class="footer"><span>WEP V2 · ${app.state.realtime}<br><small>Itinéraires : OpenRouteService · données © contributeurs OpenStreetMap</small></span><span>${app.state.lastLoad ? `Synchronisé à ${app.state.lastLoad.toLocaleTimeString("fr-FR")}` : "Chargement…"}</span></footer>`;
    }
  };
})();
