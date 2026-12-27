(() => {
  "use strict";

  const config = window.WEP_CONFIG || {};
  const SB_URL = (config.supabaseUrl || "").replace(/\/$/, "");
  const SB_KEY = config.supabasePublishableKey || "";
  const AUTH_STORAGE = "wep-v2-auth-v1";
  const PROFILE_STORAGE = "wep-v2-profile-v1";
  const PAGE_NAMES = ["home", "feed", "live", "scoreboard", "teams", "archives", "audit", "login"];
  const REALTIME_TABLES = ["profiles", "profile_contacts", "current_session", "travel_cache", "teams", "team_members", "matches", "match_players", "news", "comments", "discussions", "reactions"];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function readJSON(key, fallback = null) {
    try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; } catch { return fallback; }
  }

  function emptyData() {
    return {
      session: { id: 1, start_date: null, end_date: null, venue_name: "", address: "", photo_url: "", album_url: "", branding: { logoUrl: "", bannerUrl: "", color: "#12263a" } },
      profiles: [], contacts: [], teams: [], teamMembers: [], matches: [], matchPlayers: [],
      news: [], comments: [], discussions: [], reactions: [], travelCache: [],
      archives: [], archiveTeams: [], archiveMembers: [], archiveMatches: [], archivePlayers: [], audit: []
    };
  }

  const state = {
    auth: readJSON(AUTH_STORAGE),
    user: null,
    isOrga: false,
    profileId: null,
    profileLinks: [],
    data: emptyData(),
    page: "home",
    feedTab: "news",
    archiveId: null,
    editing: { profile: null, news: null, match: null, team: null, archive: null },
    loading: true,
    error: "",
    lastLoad: null,
    realtime: "Connexion…",
    projector: false,
    projectorView: 0,
    installPrompt: null,
    wakeLock: null,
    pendingProfilePhoto: null,
    connectionTest: { status: "idle", message: "" }
  };

  let realtimeSocket = null;
  let realtimeTimer = null;
  let refreshTimer = null;
  let refreshQueued = false;
  let toastTimer = null;
  let projectorTimer = null;
  let clockTimer = null;

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function color(value) { return /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#f97316"; }
  function uuid() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function nowISO() { return new Date().toISOString(); }
  function todayISO() { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function normalizePlace(value) { return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " "); }
  function safeUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value, location.href);
      if (["https:", "http:"].includes(url.protocol)) return esc(url.href);
      if (url.protocol === "data:" && /^data:image\//i.test(value)) return esc(value);
    } catch {}
    return "";
  }
  function imageUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" && url.hostname === "drive.google.com") {
        const pathId = url.pathname.match(/\/file\/d\/([^/]+)/)?.[1];
        const id = pathId || url.searchParams.get("id");
        if (id) return safeUrl(`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`);
      }
    } catch {}
    return safeUrl(raw);
  }
  function formatDate(value) {
    if (!value) return "Date à préciser";
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("fr-FR");
  }
  function formatDateTime(value) {
    if (!value) return "Date à préciser";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  }
  function toISOString(value) { return value ? new Date(value).toISOString() : null; }
  function displayName(profile) {
    if (!profile) return "WEPeur supprimé";
    return profile.nickname || [profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Sans nom";
  }
  function fullName(profile) {
    if (!profile) return "WEPeur supprimé";
    return [profile.first_name, profile.last_name].filter(Boolean).join(" ") || displayName(profile);
  }
  function initials(profile) {
    const source = profile ? `${profile.first_name || ""} ${profile.last_name || ""} ${profile.nickname || ""}` : "?";
    return source.trim().split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase() || "?";
  }
  function profileById(id) { return state.data.profiles.find(profile => profile.id === id); }
  function teamById(id) { return state.data.teams.find(team => team.id === id); }
  function contactFor(id) { return state.data.contacts.find(contact => contact.profile_id === id); }
  function canSeeContacts() { return Boolean(state.isOrga || state.profileId); }
  function currentProfile() { return profileById(state.profileId); }
  function destination() { return [state.data.session.venue_name, state.data.session.address].map(value => String(value || "").trim()).filter(Boolean).join(", "); }
  function travelFor(profile) {
    if (!profile?.city || !destination()) return null;
    const origin = normalizePlace(profile.city);
    const dest = normalizePlace(destination());
    return state.data.travelCache.find(row => normalizePlace(row.origin_text) === origin && normalizePlace(row.destination_text) === dest) || null;
  }
  function durationLabel(seconds) {
    const total = Math.max(0, Math.round(Number(seconds || 0) / 60));
    if (!total) return "Trajet à calculer";
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    return hours ? `${hours} h ${String(minutes).padStart(2, "0")}` : `${minutes} min`;
  }
  function teamMembers(teamId) { return state.data.teamMembers.filter(member => member.team_id === teamId); }
  function matchPlayers(matchId, side) { return state.data.matchPlayers.filter(player => player.match_id === matchId && (!side || player.side === side)); }
  function archiveTeams(archiveId) { return state.data.archiveTeams.filter(team => team.archive_id === archiveId); }
  function archiveMembers(teamId) { return state.data.archiveMembers.filter(member => member.archive_team_id === teamId); }
  function archiveMatches(archiveId) { return state.data.archiveMatches.filter(match => match.archive_id === archiveId); }
  function archiveMatchPlayers(matchId, side) { return state.data.archivePlayers.filter(player => player.archive_match_id === matchId && (!side || player.side === side)); }
  function travelLabel(profile) {
    const travel = travelFor(profile);
    if (!travel) return profile?.city && destination() ? "Trajet à calculer" : "Ville ou adresse à préciser";
    const meters = Number(travel.distance_meters);
    const distance = Number.isFinite(meters) && meters > 0 ? ` · ${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km` : "";
    return `${durationLabel(travel.duration_seconds)}${distance}`;
  }
  function canArchive() { const end = state.data.session.end_date; return Boolean(end && end < todayISO()); }
  function standings() {
    const rows = state.data.teams.map(team => ({ ...team, played: 0, wins: 0, draws: 0, losses: 0, for: 0, against: 0, diff: 0 }));
    state.data.matches.filter(match => match.status === "finished").forEach(match => {
      const a = rows.find(row => row.id === match.team_a);
      const b = rows.find(row => row.id === match.team_b);
      if (!a || !b) return;
      const sa = Number(match.score_a || 0); const sb = Number(match.score_b || 0);
      a.played++; b.played++; a.for += sa; a.against += sb; b.for += sb; b.against += sa;
      if (sa > sb) { a.wins++; b.losses++; } else if (sb > sa) { b.wins++; a.losses++; } else { a.draws++; b.draws++; }
    });
    rows.forEach(row => { row.diff = row.for - row.against; });
    return rows.sort((a, b) => b.wins - a.wins || b.diff - a.diff || b.for - a.for || a.name.localeCompare(b.name));
  }

  function toast(message, isError = false) {
    const element = $("#toast");
    if (!element) return;
    clearTimeout(toastTimer);
    element.textContent = message;
    element.className = `toast show${isError ? " error" : ""}`;
    toastTimer = setTimeout(() => { element.className = "toast"; }, 5000);
  }
  function handleError(error) {
    console.error(error);
    toast(error?.message || "Une erreur est survenue.", true);
  }
  function saveAuth(payload) {
    if (!payload?.access_token) throw new Error("La réponse d’authentification ne contient pas de session.");
    state.auth = {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token || state.auth?.refresh_token || "",
      expires_at: Date.now() + Number(payload.expires_in || 3600) * 1000,
      user: payload.user || state.auth?.user || null
    };
    state.user = state.auth.user;
    localStorage.setItem(AUTH_STORAGE, JSON.stringify(state.auth));
  }
  function clearAuth() {
    state.auth = null; state.user = null; state.isOrga = false; state.profileId = null; state.profileLinks = [];
    localStorage.removeItem(AUTH_STORAGE);
    localStorage.removeItem(PROFILE_STORAGE);
  }
  function authHeaders(authenticated = true) {
    const headers = { apikey: SB_KEY, Accept: "application/json" };
    if (authenticated && state.auth?.access_token) headers.Authorization = `Bearer ${state.auth.access_token}`;
    return headers;
  }
  async function parseResponse(response) {
    const text = await response.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    if (!response.ok) {
      const message = data?.message || data?.msg || data?.error_description || data?.error || (typeof data === "string" ? data : "");
      const error = new Error(`${response.status} ${response.statusText}${message ? ` — ${message}` : ""}`);
      error.status = response.status;
      error.payload = data;
      throw error;
    }
    return data;
  }
  async function authRequest(path, body, method = "POST", token = null) {
    const headers = { apikey: SB_KEY, Accept: "application/json", "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${SB_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return parseResponse(response);
  }
  async function refreshSession() {
    if (!state.auth?.refresh_token) throw new Error("Session expirée. Reconnecte-toi.");
    try {
      const payload = await authRequest("/auth/v1/token?grant_type=refresh_token", { refresh_token: state.auth.refresh_token });
      saveAuth(payload);
      return state.auth;
    } catch (error) {
      clearAuth();
      throw new Error("Ta session a expiré. Reconnecte-toi.");
    }
  }
  async function apiFetch(path, options = {}) {
    const { method = "GET", body, authenticated = true, headers = {}, retry = true } = options;
    const requestHeaders = { ...authHeaders(authenticated), ...headers };
    let requestBody = body;
    if (body !== undefined && !(body instanceof Blob) && !(body instanceof FormData) && typeof body !== "string") {
      requestHeaders["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(`${SB_URL}${path}`, { method, headers: requestHeaders, body: requestBody, cache: "no-store" });
    } catch (error) {
      throw new Error(`Réseau indisponible (${error.message}). Vérifie ta connexion et que le projet Supabase est actif.`);
    }
    if (response.status === 401 && authenticated && retry && state.auth?.refresh_token) {
      await refreshSession();
      return apiFetch(path, { ...options, retry: false });
    }
    return parseResponse(response);
  }
  function rest(table, query = "") { return `/rest/v1/${table}${query ? `?${query}` : ""}`; }
  async function rpc(name, body = {}) { return apiFetch(`/rest/v1/rpc/${name}`, { method: "POST", body }); }
  async function insert(table, row) {
    const result = await apiFetch(rest(table), { method: "POST", body: row, headers: { Prefer: "return=representation" } });
    return Array.isArray(result) ? result[0] : result;
  }
  async function update(table, query, patch) {
    const result = await apiFetch(rest(table, query), { method: "PATCH", body: patch, headers: { Prefer: "return=representation" } });
    return Array.isArray(result) ? result[0] : result;
  }
  async function remove(table, query) { return apiFetch(rest(table, query), { method: "DELETE" }); }
  function requireOrga() { if (!state.isOrga) throw new Error("Espace organisateur requis."); }
  function requireProfile() { if (!state.profileId) throw new Error("Ouvre ton lien personnel pour t’identifier."); }

  async function loadIdentity() {
    if (!state.auth?.access_token) { state.user = null; state.isOrga = false; state.profileId = null; state.profileLinks = []; return; }
    if (state.auth.expires_at && state.auth.expires_at < Date.now() + 30000) await refreshSession();
    state.user = state.auth.user;
    const [orga, profileId] = await Promise.all([rpc("is_orga"), rpc("current_profile_id")]);
    state.isOrga = orga === true;
    state.profileId = profileId || null;
    if (state.profileId) localStorage.setItem(PROFILE_STORAGE, state.profileId);
    state.profileLinks = state.isOrga ? await rpc("orga_profile_links") : [];
  }
  async function signInOrga(email, password) {
    const payload = await authRequest("/auth/v1/token?grant_type=password", { email, password });
    saveAuth(payload);
    await loadIdentity();
    if (!state.isOrga) { clearAuth(); throw new Error("Ce compte n’est pas autorisé dans l’espace organisateur."); }
    state.page = "home";
    await refresh();
    startRealtime();
    toast("Connexion organisateur réussie");
  }
  async function signInAnonymous() {
    if (state.auth?.access_token) return;
    const payload = await authRequest("/auth/v1/signup", {});
    saveAuth(payload);
  }
  async function claimPersonal(token) {
    if (!token || state.isOrga) return;
    await signInAnonymous();
    await loadIdentity();
    if (state.profileId) return;
    const profileId = await rpc("claim_profile", { p_token: token });
    state.profileId = profileId;
    localStorage.setItem(PROFILE_STORAGE, profileId);
    state.profileLinks = [];
    toast("Ton lien personnel est associé à cet appareil");
  }
  async function logout() {
    try { if (state.auth?.access_token) await apiFetch("/auth/v1/logout", { method: "POST" }); } catch {}
    clearAuth();
    stopRealtime();
    const url = new URL(location.href); url.searchParams.delete("p"); history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    state.page = "home"; state.editing = { profile: null, news: null, match: null, team: null, archive: null };
    await refresh(); startRealtime(); toast("Déconnexion effectuée");
  }

  const tableQueries = {
    profiles: "profiles?select=*&order=created_at.asc",
    session: "current_session?select=*&id=eq.1",
    teams: "teams?select=*&order=position.asc,created_at.asc",
    teamMembers: "team_members?select=*",
    matches: "matches?select=*&order=starts_at.asc",
    matchPlayers: "match_players?select=*",
    news: "news?select=*&order=created_at.desc",
    comments: "comments?select=*&order=created_at.asc",
    discussions: "discussions?select=*&order=created_at.desc",
    reactions: "reactions?select=*",
    travelCache: "travel_cache?select=*",
    archives: "archives?select=*&order=year.desc",
    archiveTeams: "archive_teams?select=*&order=position.asc",
    archiveMembers: "archive_team_members?select=*",
    archiveMatches: "archive_matches?select=*&order=starts_at.asc",
    archivePlayers: "archive_match_players?select=*"
  };
  async function loadAll() {
    if (!SB_URL || !SB_KEY) throw new Error("Configuration Supabase absente dans config.js.");
    const entries = await Promise.all(Object.entries(tableQueries).map(async ([key, path]) => [key, await apiFetch(`/rest/v1/${path}`, { authenticated: false })]));
    const data = emptyData();
    for (const [key, value] of entries) {
      if (key === "session") data.session = Array.isArray(value) && value[0] ? { ...data.session, ...value[0], branding: { ...data.session.branding, ...(value[0].branding || {}) } } : data.session;
      else data[key] = Array.isArray(value) ? value : [];
    }
    if (state.auth?.access_token && (state.isOrga || state.profileId)) {
      data.contacts = await apiFetch(rest("profile_contacts", "select=*"), { authenticated: true });
    }
    if (state.isOrga) {
      state.profileLinks = await rpc("orga_profile_links");
      data.audit = await apiFetch(rest("audit_log", "select=*&order=created_at.desc&limit=100"), { authenticated: true });
    }
    state.data = data;
    state.lastLoad = new Date();
    state.error = "";
  }
  async function refresh(background = false) {
    try {
      await loadAll();
      if (!background || !isFormFocused()) render();
      return true;
    } catch (error) {
      state.error = error.message;
      if (!background) { render(); handleError(error); }
      return false;
    }
  }
  function isFormFocused() { return ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName); }
  async function perform(callback, successMessage = "Modification enregistrée") {
    try {
      const result = await callback();
      // Les boîtes de confirmation renvoient false : ce n'est ni un échec ni une réussite.
      if (result === false) return false;
      const synchronized = await refresh();
      if (!synchronized) {
        toast("Modification envoyée, mais la synchronisation a échoué. Réessaie dans un instant.", true);
        return true;
      }
      if (successMessage) toast(successMessage);
      return true;
    } catch (error) { handleError(error); return false; }
  }

  async function saveSession(form) {
    requireOrga();
    const data = new FormData(form);
    await update("current_session", "id=eq.1", {
      start_date: data.get("start_date") || null,
      end_date: data.get("end_date") || null,
      venue_name: String(data.get("venue_name") || "").trim(),
      address: String(data.get("address") || "").trim(),
      photo_url: String(data.get("photo_url") || "").trim() || null,
      album_url: String(data.get("album_url") || "").trim() || null,
      updated_at: nowISO()
    });
    scheduleTravelCalculation();
  }
  async function saveBranding(form) {
    requireOrga();
    const data = new FormData(form);
    const branding = state.data.session.branding || {};
    await update("current_session", "id=eq.1", {
      branding: {
        ...branding,
        color: color(String(data.get("color") || "#12263a")),
        logoUrl: String(data.get("logoUrl") || "").trim(),
        bannerUrl: String(data.get("bannerUrl") || "").trim()
      },
      updated_at: nowISO()
    });
  }
  async function saveProfile(id, form) {
    const data = new FormData(form);
    if (!id) requireOrga(); else if (!state.isOrga && id !== state.profileId) throw new Error("Tu ne peux modifier que ta propre fiche.");
    const row = {
      first_name: String(data.get("first_name") || "").trim(),
      last_name: String(data.get("last_name") || "").trim(),
      nickname: String(data.get("nickname") || "").trim(),
      birth_date: data.get("birth_date") || null,
      city: String(data.get("city") || "").trim(),
      photo_url: String(data.get("photo_url") || "").trim() || null
    };
    if (!row.first_name && !row.nickname) throw new Error("Renseigne au moins un prénom ou un surnom.");
    let profileId = id;
    if (id) await update("profiles", `id=eq.${id}`, row);
    else { const created = await insert("profiles", { id: uuid(), ...row }); profileId = created.id; }
    await update("profile_contacts", `profile_id=eq.${profileId}`, { phone: String(data.get("phone") || "").trim(), updated_at: nowISO() });
    const pendingPhoto = state.pendingProfilePhoto;
    state.pendingProfilePhoto = null;
    if (pendingPhoto) {
      try {
        const url = await uploadFile(pendingPhoto, `profiles/${profileId}`);
        if (url) await update("profiles", `id=eq.${profileId}`, { photo_url: url });
      } catch (error) {
        console.warn("Photo non envoyée", error);
        toast("Fiche enregistrée, mais la photo n’a pas pu être envoyée. Tu peux réessayer depuis la fiche.", true);
      }
    }
    state.editing.profile = null;
    if (state.isOrga) scheduleTravelCalculation();
  }
  async function deleteProfile(id) {
    requireOrga();
    const profile = profileById(id);
    if (!confirm(`Supprimer la fiche de ${displayName(profile)} ? Les archives historiques seront conservées.`)) return false;
    await remove("profiles", `id=eq.${id}`);
    return true;
  }
  async function saveNews(id, form) {
    requireOrga();
    const text = String(new FormData(form).get("text") || "").trim();
    if (!text) throw new Error("Le texte de l’actualité est vide.");
    if (id) await update("news", `id=eq.${id}`, { text });
    else await insert("news", { id: uuid(), text, author_name: "Organisation" });
    state.editing.news = null;
  }
  async function deleteNews(id) {
    requireOrga();
    if (!confirm("Supprimer cette actualité et tous ses commentaires ?")) return false;
    await remove("news", `id=eq.${id}`); return true;
  }
  async function addComment(newsId, form) {
    requireProfile();
    const text = String(new FormData(form).get("text") || "").trim();
    if (!text) throw new Error("Écris un commentaire avant d’envoyer.");
    await insert("comments", { id: uuid(), news_id: newsId, text });
  }
  async function editComment(id) {
    const comment = state.data.comments.find(item => item.id === id);
    if (!comment) return false;
    const text = prompt("Modifier le commentaire", comment.text);
    if (text === null || !text.trim()) return false;
    if (!state.isOrga && comment.author_profile_id !== state.profileId) throw new Error("Tu ne peux modifier que tes propres commentaires.");
    await update("comments", `id=eq.${id}`, { text: text.trim() }); return true;
  }
  async function deleteComment(id) {
    const comment = state.data.comments.find(item => item.id === id);
    if (!comment) return false;
    if (!state.isOrga && comment.author_profile_id !== state.profileId) throw new Error("Tu ne peux supprimer que tes propres commentaires.");
    if (!confirm("Supprimer ce commentaire ?")) return false;
    await remove("comments", `id=eq.${id}`); return true;
  }
  async function addDiscussion(form) {
    requireProfile();
    const text = String(new FormData(form).get("text") || "").trim();
    if (!text) throw new Error("Écris un message avant de publier.");
    await insert("discussions", { id: uuid(), text });
  }
  async function editDiscussion(id) {
    const discussion = state.data.discussions.find(item => item.id === id);
    if (!discussion) return false;
    const text = prompt("Modifier la discussion", discussion.text);
    if (text === null || !text.trim()) return false;
    if (!state.isOrga && discussion.author_profile_id !== state.profileId) throw new Error("Tu ne peux modifier que tes propres discussions.");
    await update("discussions", `id=eq.${id}`, { text: text.trim() }); return true;
  }
  async function deleteDiscussion(id) {
    const discussion = state.data.discussions.find(item => item.id === id);
    if (!discussion) return false;
    if (!state.isOrga && discussion.author_profile_id !== state.profileId) throw new Error("Tu ne peux supprimer que tes propres discussions.");
    if (!confirm("Supprimer cette discussion et ses réactions ?")) return false;
    await remove("discussions", `id=eq.${id}`); return true;
  }
  async function toggleReaction(discussionId, emoji) {
    requireProfile();
    const existing = state.data.reactions.find(reaction => reaction.discussion_id === discussionId && reaction.profile_id === state.profileId && reaction.emoji === emoji);
    if (existing) await remove("reactions", `discussion_id=eq.${discussionId}&profile_id=eq.${state.profileId}&emoji=eq.${encodeURIComponent(emoji)}`);
    else await insert("reactions", { discussion_id: discussionId, profile_id: state.profileId, emoji });
  }
  async function saveTeam(id, form) {
    requireOrga();
    const data = new FormData(form);
    const row = { name: String(data.get("name") || "").trim(), color: color(String(data.get("color") || "#f97316")) };
    if (!row.name) throw new Error("Donne un nom à l’équipe.");
    if (id) await update("teams", `id=eq.${id}`, row);
    else await insert("teams", { id: uuid(), ...row, position: state.data.teams.length });
    state.editing.team = null;
  }
  async function deleteTeam(id) {
    requireOrga();
    if (!confirm("Supprimer cette équipe et les matchs associés ?")) return false;
    await remove("teams", `id=eq.${id}`); return true;
  }
  async function toggleTeamMember(teamId, profileId) {
    requireOrga();
    const existing = state.data.teamMembers.find(member => member.team_id === teamId && member.profile_id === profileId);
    if (existing) await remove("team_members", `team_id=eq.${teamId}&profile_id=eq.${profileId}`);
    else await insert("team_members", { team_id: teamId, profile_id: profileId });
  }
  async function saveMatch(id, form) {
    requireOrga();
    const data = new FormData(form);
    const row = {
      sport: String(data.get("sport") || "").trim(),
      starts_at: toISOString(String(data.get("starts_at") || "")),
      team_a: String(data.get("team_a") || ""),
      team_b: String(data.get("team_b") || "")
    };
    if (!row.sport || !row.starts_at || !row.team_a || !row.team_b || row.team_a === row.team_b) throw new Error("Renseigne le sport, la date et deux équipes différentes.");
    if (id) await update("matches", `id=eq.${id}`, row);
    else await insert("matches", { id: uuid(), ...row, score_a: 0, score_b: 0, status: "scheduled", started_at: null, ended_at: null });
    state.editing.match = null;
  }
  async function deleteMatch(id) { requireOrga(); if (!confirm("Supprimer ce match ?")) return false; await remove("matches", `id=eq.${id}`); return true; }
  async function patchMatch(id, patch) { requireOrga(); await update("matches", `id=eq.${id}`, patch); }
  async function changeScore(id, side, delta) {
    const match = state.data.matches.find(item => item.id === id);
    if (!match) return;
    const key = side === "A" ? "score_a" : "score_b";
    await patchMatch(id, { [key]: Math.max(0, Number(match[key] || 0) + delta) });
  }
  async function changeMatchStatus(id, status) {
    const match = state.data.matches.find(item => item.id === id);
    if (!match) return;
    const patch = { status };
    if (status === "live") { patch.started_at = match.started_at || nowISO(); patch.ended_at = null; }
    if (status === "finished") patch.ended_at = nowISO();
    if (status === "scheduled") { patch.started_at = null; patch.ended_at = null; }
    await patchMatch(id, patch);
  }
  async function toggleMatchPlayer(matchId, profileId, side) {
    requireOrga();
    const existing = state.data.matchPlayers.find(player => player.match_id === matchId && player.profile_id === profileId);
    if (existing?.side === side) {
      await remove("match_players", `match_id=eq.${matchId}&profile_id=eq.${profileId}`);
    } else {
      if (existing) await remove("match_players", `match_id=eq.${matchId}&profile_id=eq.${profileId}`);
      await insert("match_players", { match_id: matchId, profile_id: profileId, side });
    }
  }
  async function archiveSession() {
    requireOrga();
    if (!canArchive()) throw new Error("L’archivage sera possible après la date de fin de la session.");
    if (!confirm("Archiver toute la session en cours, puis repartir sur une session vierge ?")) return false;
    await rpc("archive_current_session"); state.page = "archives"; return true;
  }
  async function saveArchive(id, form) {
    requireOrga();
    const data = new FormData(form);
    const year = String(data.get("year") || "").trim();
    const startDate = String(data.get("start_date") || "");
    const endDate = String(data.get("end_date") || "");
    if (!year) throw new Error("Renseigne l’année de la session.");
    if (!startDate || !endDate) throw new Error("Renseigne les dates de début et de fin.");
    if (endDate < startDate) throw new Error("La date de fin doit suivre la date de début.");
    if (endDate >= todayISO()) throw new Error("La date de fin doit être passée pour ajouter cette session aux archives.");
    if (state.data.archives.some(archive => String(archive.year) === year && archive.id !== id)) {
      throw new Error(`Une archive existe déjà pour le WEP ${year}.`);
    }
    function optionalHttpsUrl(value, label) {
      const raw = String(value || "").trim();
      if (!raw) return null;
      let url;
      try { url = new URL(raw); } catch { throw new Error(`${label} doit être une URL HTTPS valide.`); }
      if (url.protocol !== "https:") throw new Error(`${label} doit commencer par https://.`);
      return raw;
    }
    const row = {
      year, start_date: startDate, end_date: endDate,
      venue_name: String(data.get("venue_name") || "").trim(),
      address: String(data.get("address") || "").trim(),
      photo_url: optionalHttpsUrl(data.get("photo_url"), "La photo principale"),
      album_url: optionalHttpsUrl(data.get("album_url"), "L’album photo")
    };
    if (!id || id === "new") {
      const created = await insert("archives", { id: uuid(), ...row });
      state.archiveId = created.id;
    } else {
      await update("archives", `id=eq.${id}`, row);
      state.archiveId = id;
    }
    state.editing.archive = null;
  }
  async function deleteArchive(id) { requireOrga(); if (!confirm("Supprimer définitivement cette archive et son contenu ?")) return false; await remove("archives", `id=eq.${id}`); state.archiveId = null; return true; }
  async function saveArchiveTeam(archiveId, id, form) {
    requireOrga();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    if (!name) throw new Error("Donne un nom à l’équipe archivée.");
    const row = { name, color: color(String(data.get("color") || "#f97316")) };
    if (id === "new") {
      const position = state.data.archiveTeams.filter(team => team.archive_id === archiveId).length;
      await insert("archive_teams", { id: uuid(), archive_id: archiveId, position, ...row });
    } else await update("archive_teams", `id=eq.${id}`, row);
  }
  async function deleteArchiveTeam(id) {
    requireOrga();
    if (!confirm("Supprimer cette équipe archivée et ses participants ?")) return false;
    await remove("archive_teams", `id=eq.${id}`);
    return true;
  }
  async function toggleArchiveMember(teamId, profileId) {
    requireOrga();
    const profile = profileById(profileId);
    if (!profile) throw new Error("Fiche WEPeur introuvable.");
    const existing = state.data.archiveMembers.find(member => member.archive_team_id === teamId && member.profile_id === profileId);
    if (existing) await remove("archive_team_members", `id=eq.${existing.id}`);
    else await insert("archive_team_members", { id: uuid(), archive_team_id: teamId, profile_id: profileId, name: displayName(profile) });
  }
  async function deleteArchiveMember(id) { requireOrga(); await remove("archive_team_members", `id=eq.${id}`); }
  async function saveArchiveMatch(archiveId, id, form) {
    requireOrga();
    const data = new FormData(form);
    const sport = String(data.get("sport") || "").trim();
    const rawDate = String(data.get("starts_at") || "");
    const date = new Date(rawDate);
    const teamA = String(data.get("team_a_name") || "").trim();
    const teamB = String(data.get("team_b_name") || "").trim();
    const scoreA = Number(data.get("score_a") || 0);
    const scoreB = Number(data.get("score_b") || 0);
    if (!sport || !rawDate || Number.isNaN(date.getTime())) throw new Error("Renseigne le sport et une date valide.");
    if (!teamA || !teamB || teamA === teamB) throw new Error("Choisis deux équipes différentes.");
    if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB) || scoreA < 0 || scoreB < 0) throw new Error("Les scores doivent être des nombres entiers positifs.");
    const row = { sport, starts_at: date.toISOString(), team_a_name: teamA, team_b_name: teamB, score_a: scoreA, score_b: scoreB, status: "finished" };
    if (id === "new") await insert("archive_matches", { id: uuid(), archive_id: archiveId, ...row });
    else await update("archive_matches", `id=eq.${id}`, row);
  }
  async function deleteArchiveMatch(id) {
    requireOrga();
    if (!confirm("Supprimer ce match archivé et ses joueurs ?")) return false;
    await remove("archive_matches", `id=eq.${id}`);
    return true;
  }
  async function toggleArchiveMatchPlayer(matchId, profileId, side) {
    requireOrga();
    if (!["A", "B"].includes(side)) throw new Error("Côté de jeu invalide.");
    const profile = profileById(profileId);
    if (!profile) throw new Error("Fiche WEPeur introuvable.");
    const existing = state.data.archivePlayers.find(player => player.archive_match_id === matchId && player.profile_id === profileId);
    if (existing?.side === side) { await remove("archive_match_players", `id=eq.${existing.id}`); return; }
    if (existing) await remove("archive_match_players", `id=eq.${existing.id}`);
    await insert("archive_match_players", { id: uuid(), archive_match_id: matchId, profile_id: profileId, side, name: displayName(profile) });
  }
  async function deleteArchiveMatchPlayer(id) { requireOrga(); await remove("archive_match_players", `id=eq.${id}`); }
  async function testConnection() {
    state.connectionTest = { status: "testing", message: "Contact du projet Supabase en lecture seule…" };
    render();
    try {
      const [sessions, profiles] = await Promise.all([
        apiFetch("/rest/v1/current_session?select=id,venue_name,address", { authenticated: false }),
        apiFetch("/rest/v1/profiles?select=id", { authenticated: false })
      ]);
      state.connectionTest = { status: "ok", message: `${sessions.length} session(s) et ${profiles.length} fiche(s) lisible(s). Aucune donnée n’a été modifiée.` };
    } catch (error) {
      state.connectionTest = { status: "error", message: error.message || "Le projet ne répond pas." };
    }
    render();
  }
  async function calculateTravel(force = false) {
    requireOrga();
    const result = await apiFetch("/functions/v1/calculate-travel-times", { method: "POST", body: { force } });
    const errors = result?.errors?.length ? ` (${result.errors.length} ville(s) non résolue(s))` : "";
    if (!result?.results?.length && !result?.errors?.length) toast("Aucune ville à calculer pour le moment");
    else toast(`Trajets mis à jour${errors}`);
    return result;
  }
  function scheduleTravelCalculation() {
    if (!state.isOrga || config.autoTravel === false) return;
    // Le calcul ne bloque jamais l'enregistrement de la fiche ou de la session.
    setTimeout(async () => {
      if (!destination() || !state.data.profiles.some(profile => profile.city?.trim())) return;
      try { await calculateTravel(false); await refresh(true); }
      catch (error) {
        console.warn("Calcul automatique des trajets indisponible", error);
        toast("Fiche enregistrée, mais les trajets n’ont pas pu être calculés. Vérifie la fonction ORS.", true);
      }
    }, 800);
  }

  async function uploadFile(file, folder) {
    if (!file) return null;
    if (!file.type.startsWith("image/")) throw new Error("Choisis un fichier image.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Image trop lourde : 5 Mo maximum.");
    if (!state.auth?.access_token) throw new Error("Connecte-toi pour envoyer une photo.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${folder}/${Date.now()}-${safeName}`;
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    const response = await fetch(`${SB_URL}/storage/v1/object/wep-photos/${encoded}`, {
      method: "POST",
      headers: { apikey: SB_KEY, Authorization: `Bearer ${state.auth.access_token}`, "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" },
      body: file
    });
    await parseResponse(response);
    return `${SB_URL}/storage/v1/object/public/wep-photos/${encoded}`;
  }
  async function uploadProfilePhoto(profileId, file) {
    if (!state.isOrga && profileId !== state.profileId) throw new Error("Tu ne peux modifier que ta propre photo.");
    const url = await uploadFile(file, `profiles/${profileId}`);
    if (url) await update("profiles", `id=eq.${profileId}`, { photo_url: url });
  }
  async function uploadBranding(file, kind) {
    requireOrga();
    const url = await uploadFile(file, "branding");
    if (!url) return;
    const branding = { ...(state.data.session.branding || {}), [kind]: url };
    await update("current_session", "id=eq.1", { branding, updated_at: nowISO() });
  }
  async function uploadSessionPhoto(file, kind) {
    requireOrga();
    const url = await uploadFile(file, "session");
    if (url) await update("current_session", "id=eq.1", { [kind]: url, updated_at: nowISO() });
  }

  function personalLink(profileId) {
    const link = state.profileLinks.find(item => item.profile_id === profileId);
    if (!link) return "";
    const url = new URL(location.href); url.search = ""; url.hash = ""; url.searchParams.set("p", link.token);
    return url.href;
  }
  async function copyText(text) {
    if (!text) { toast("Le lien personnel n’est pas encore disponible.", true); return; }
    try { await navigator.clipboard.writeText(text); }
    catch { const area = document.createElement("textarea"); area.value = text; document.body.appendChild(area); area.select(); document.execCommand("copy"); area.remove(); }
    toast("Lien personnel copié. Transmets-le privé à privé.");
  }
  function exportBackup() {
    const payload = { application: "WEP-V2", version: 1, exported_at: nowISO(), data: state.data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = `wep-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast("Sauvegarde exportée");
  }
  async function importBackup() {
    // Volontairement désactivé : les triggers d'auteur exigent une restauration SQL
    // transactionnelle dédiée, et non des insertions REST depuis le navigateur.
    throw new Error("Import distant désactivé. Conserve l’export JSON et fais valider une restauration SQL transactionnelle.");
  }

  function navigate(page) {
    if (!PAGE_NAMES.includes(page)) return;
    state.page = page; state.error = "";
    const url = new URL(location.href); url.hash = page === "home" ? "" : page; history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    render(); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function render() {
    if (!window.WEPViews) return;
    $("#app").innerHTML = window.WEPViews.render(app);
    document.title = `${state.data.session.venue_name || "WEP"} — ${state.page === "home" ? "Accueil" : state.page}`;
  }
  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    setTimeout(async () => { refreshQueued = false; await refresh(true); }, 1200);
  }
  function startRealtime() {
    stopRealtime();
    if (!SB_URL || !SB_KEY || !("WebSocket" in window)) return;
    const wsURL = `${SB_URL.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(SB_KEY)}&vsn=1.0.0`;
    try {
      realtimeSocket = new WebSocket(wsURL);
      realtimeSocket.onopen = () => {
        state.realtime = "Realtime connecté"; render();
        const ref = String(Date.now());
        realtimeSocket.send(JSON.stringify({ topic: "realtime:public", event: "phx_join", ref, payload: { config: { postgres_changes: REALTIME_TABLES.map(table => ({ event: "*", schema: "public", table })) }, ...(state.auth?.access_token ? { access_token: state.auth.access_token } : {}) } }));
        if (state.auth?.access_token) realtimeSocket.send(JSON.stringify({ topic: "realtime:public", event: "access_token", ref: `${ref}-token`, payload: { access_token: state.auth.access_token } }));
      };
      realtimeSocket.onmessage = event => {
        try {
          const message = JSON.parse(event.data);
          if (message.event === "postgres_changes") scheduleRefresh();
          if (["phx_error", "phx_close"].includes(message.event)) scheduleRefresh();
        } catch {}
      };
      realtimeSocket.onerror = () => { state.realtime = "Repli périodique"; };
      realtimeSocket.onclose = () => {
        state.realtime = "Repli périodique"; render();
        realtimeTimer = setTimeout(startRealtime, 8000);
      };
    } catch { state.realtime = "Repli périodique"; }
  }
  function stopRealtime() {
    clearTimeout(realtimeTimer); realtimeTimer = null;
    if (realtimeSocket) { realtimeSocket.onclose = null; realtimeSocket.close(); realtimeSocket = null; }
  }
  async function openProjector() {
    state.projector = true; state.projectorView = 0; render();
    try { await document.documentElement.requestFullscreen?.(); } catch {}
    try { state.wakeLock = await navigator.wakeLock?.request?.("screen"); } catch {}
    clearInterval(projectorTimer);
    projectorTimer = setInterval(() => { state.projectorView = (state.projectorView + 1) % 3; render(); }, 9000);
  }
  function closeProjector() {
    state.projector = false; clearInterval(projectorTimer); state.wakeLock?.release?.(); state.wakeLock = null; render();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  function updateClocks() {
    const target = state.data.session.start_date ? new Date(`${state.data.session.start_date}T17:00:00`).getTime() : NaN;
    const distance = Number.isFinite(target) ? Math.max(0, target - Date.now()) : 0;
    const values = { days: Math.floor(distance / 86400000), hours: Math.floor(distance / 3600000) % 24, minutes: Math.floor(distance / 60000) % 60, seconds: Math.floor(distance / 1000) % 60 };
    $$('[data-today]').forEach(element => { element.textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); });
    $$('[data-countdown]').forEach(element => {
      const key = element.dataset.countdown;
      if (key in values) element.textContent = String(values[key]).padStart(2, "0");
    });
    $$('[data-clock]').forEach(element => { element.textContent = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); });
    $$('[data-elapsed]').forEach(element => {
      const start = new Date(element.dataset.elapsed).getTime();
      const elapsed = Number.isFinite(start) ? Math.max(0, Date.now() - start) : 0;
      const hours = Math.floor(elapsed / 3600000); const minutes = Math.floor(elapsed / 60000) % 60; const seconds = Math.floor(elapsed / 1000) % 60;
      element.textContent = [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
    });
  }

  async function onClick(event) {
    const element = event.target.closest("[data-action]");
    if (!element) return;
    const action = element.dataset.action;
    const id = element.dataset.id;
    if (action === "navigate") { navigate(element.dataset.page); return; }
    if (action === "feed-tab") { state.feedTab = element.dataset.tab; render(); return; }
    if (action === "refresh") { if (await refresh()) toast("Données actualisées"); return; }
    if (action === "logout") { await perform(logout, ""); return; }
    if (action === "copy-link") { await copyText(personalLink(id)); return; }
    if (action === "export") { exportBackup(); return; }
    if (action === "import") { toast("Import distant désactivé : une restauration SQL transactionnelle doit être validée avant utilisation.", true); return; }
    if (action === "install") { if (state.installPrompt) { await state.installPrompt.prompt(); state.installPrompt = null; render(); } return; }
    if (action === "projector") { await openProjector(); return; }
    if (action === "exit-projector") { closeProjector(); return; }
    if (action === "projector-view") { state.projectorView = Number(element.dataset.view); render(); return; }
    if (action === "edit-profile") { state.editing.profile = id === "new" ? "new" : id; render(); return; }
    if (action === "edit-news") { state.editing.news = id; render(); return; }
    if (action === "edit-match") { state.editing.match = id; render(); return; }
    if (action === "edit-team") { state.editing.team = id; render(); return; }
    if (action === "edit-archive") { state.editing.archive = id; render(); return; }
    if (action === "cancel-edit") { state.editing = { profile: null, news: null, match: null, team: null, archive: null }; state.pendingProfilePhoto = null; render(); return; }
    if (action === "dismiss-error") { state.error = ""; render(); return; }
    if (action === "archive-id") { state.archiveId = id; state.editing.archive = null; render(); return; }
    if (action === "test-connection") { await testConnection(); return; }
    element.disabled = true;
    let changed = false; let message = "Modification enregistrée";
    try {
      switch (action) {
        case "delete-profile": changed = await perform(() => deleteProfile(id), "Fiche supprimée"); break;
        case "delete-news": changed = await perform(() => deleteNews(id), "Actualité supprimée"); break;
        case "edit-comment": changed = await perform(() => editComment(id), "Commentaire modifié"); break;
        case "delete-comment": changed = await perform(() => deleteComment(id), "Commentaire supprimé"); break;
        case "edit-discussion": changed = await perform(() => editDiscussion(id), "Discussion modifiée"); break;
        case "delete-discussion": changed = await perform(() => deleteDiscussion(id), "Discussion supprimée"); break;
        case "reaction": changed = await perform(() => toggleReaction(element.dataset.discussion, element.dataset.emoji), ""); break;
        case "delete-team": changed = await perform(() => deleteTeam(id), "Équipe supprimée"); break;
        case "toggle-team-member": changed = await perform(() => toggleTeamMember(element.dataset.team, element.dataset.profile), ""); break;
        case "delete-match": changed = await perform(() => deleteMatch(id), "Match supprimé"); break;
        case "score": changed = await perform(() => changeScore(id, element.dataset.side, Number(element.dataset.delta)), ""); break;
        case "match-status": changed = await perform(() => changeMatchStatus(id, element.dataset.status), "Statut du match mis à jour"); break;
        case "toggle-match-player": changed = await perform(() => toggleMatchPlayer(id, element.dataset.profile, element.dataset.side), ""); break;
        case "archive-session": changed = await perform(archiveSession, "Session archivée"); break;
        case "delete-archive": changed = await perform(() => deleteArchive(id), "Archive supprimée"); break;
        case "delete-archive-team": changed = await perform(() => deleteArchiveTeam(id), "Équipe archivée supprimée"); break;
        case "toggle-archive-member": changed = await perform(() => toggleArchiveMember(element.dataset.team, element.dataset.profile), ""); break;
        case "delete-archive-member": changed = await perform(() => deleteArchiveMember(id), "Participant retiré"); break;
        case "delete-archive-match": changed = await perform(() => deleteArchiveMatch(id), "Match archivé supprimé"); break;
        case "toggle-archive-match-player": changed = await perform(() => toggleArchiveMatchPlayer(element.dataset.match, element.dataset.profile, element.dataset.side), ""); break;
        case "delete-archive-match-player": changed = await perform(() => deleteArchiveMatchPlayer(id), "Joueur retiré"); break;
        case "calculate-travel": changed = await perform(() => calculateTravel(element.dataset.force === "true"), ""); break;
        default: break;
      }
    } finally { element.disabled = false; }
    if (!changed && ["delete-profile", "delete-news", "delete-comment", "delete-discussion", "delete-team", "delete-match", "delete-archive", "delete-archive-team", "delete-archive-match", "archive-session"].includes(action)) render();
  }

  async function onSubmit(event) {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    const button = $("button[type=submit]", form); if (button) button.disabled = true;
    const kind = form.dataset.form; const id = form.dataset.id || null;
    let success = "Modification enregistrée";
    try {
      switch (kind) {
        case "login": await signInOrga(String(new FormData(form).get("email") || "").trim(), String(new FormData(form).get("password") || "")); form.reset(); return;
        case "session": await perform(() => saveSession(form), "Session enregistrée"); break;
        case "branding": await perform(() => saveBranding(form), "Bandeau mis à jour"); break;
        case "profile": await perform(() => saveProfile(id === "new" ? null : id, form), id === "new" ? "Fiche créée" : "Fiche enregistrée"); break;
        case "news": await perform(() => saveNews(id, form), id ? "Actualité modifiée" : "Actualité publiée"); break;
        case "comment": if (await perform(() => addComment(id, form), "Commentaire ajouté")) form.reset(); break;
        case "discussion": if (await perform(() => addDiscussion(form), "Discussion publiée")) form.reset(); break;
        case "team": await perform(() => saveTeam(id, form), id ? "Équipe modifiée" : "Équipe créée"); break;
        case "match": await perform(() => saveMatch(id, form), id ? "Match modifié" : "Match créé"); break;
        case "archive": await perform(() => saveArchive(id, form), !id || id === "new" ? "Archive créée" : "Archive enregistrée"); break;
        case "archive-team": await perform(() => saveArchiveTeam(form.dataset.archive, id, form), id === "new" ? "Équipe archivée ajoutée" : "Équipe archivée enregistrée"); break;
        case "archive-match": await perform(() => saveArchiveMatch(form.dataset.archive, id, form), id === "new" ? "Match archivé ajouté" : "Match archivé enregistré"); break;
        default: break;
      }
    } catch (error) { handleError(error); }
    finally { if (button) button.disabled = false; }
  }

  async function onChange(event) {
    const input = event.target.closest("[data-upload]");
    if (!input) return;
    const file = input.files?.[0]; if (!file) return;
    const kind = input.dataset.upload; const id = input.dataset.id;
    if (kind === "profile-photo-new") {
      state.pendingProfilePhoto = file;
      toast("Photo sélectionnée : elle sera envoyée dans Supabase Storage après l’enregistrement de la fiche.");
      input.value = "";
      return;
    }
    await perform(async () => {
      if (kind === "profile-photo") await uploadProfilePhoto(id, file);
      if (kind === "branding-logo") await uploadBranding(file, "logoUrl");
      if (kind === "branding-banner") await uploadBranding(file, "bannerUrl");
      if (kind === "session-photo") await uploadSessionPhoto(file, "photo_url");
      if (kind === "import") await importBackup(file);
    }, kind === "import" ? "Sauvegarde importée" : "Photo envoyée");
    input.value = "";
  }

  const app = {
    state, esc, color, safeUrl, imageUrl, formatDate, formatDateTime, todayISO, displayName, fullName, initials,
    profileById, teamById, contactFor, canSeeContacts, currentProfile, destination, travelFor, travelLabel, durationLabel, canArchive,
    teamMembers, matchPlayers, archiveTeams, archiveMembers, archiveMatches, archiveMatchPlayers, standings, personalLink,
    refresh, navigate, render
  };
  window.WEP = app;

  async function init() {
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("change", onChange);
    window.addEventListener("hashchange", () => { const page = location.hash.slice(1); if (PAGE_NAMES.includes(page)) { state.page = page; render(); } });
    window.addEventListener("online", () => { toast("Connexion rétablie"); refresh(true); startRealtime(); });
    window.addEventListener("offline", () => { state.realtime = "Hors ligne"; render(); toast("Tu es hors ligne. Les écritures attendront le réseau.", true); });
    window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); state.installPrompt = event; render(); });
    const hash = location.hash.slice(1); if (PAGE_NAMES.includes(hash)) state.page = hash;
    render();
    try {
      if (state.auth?.access_token) await loadIdentity();
      const token = new URLSearchParams(location.search).get("p");
      if (token && !state.isOrga) await claimPersonal(token);
    } catch (error) { state.error = error.message; handleError(error); }
    await refresh();
    if (new URLSearchParams(location.search).get("ecran") === "projecteur") await openProjector();
    startRealtime();
    refreshTimer = setInterval(() => { if (navigator.onLine && !state.projector) refresh(true); }, 15000);
    clockTimer = setInterval(updateClocks, 1000); updateClocks();
    if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
      navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker non enregistré", error));
    }
  }

  init();
})();
