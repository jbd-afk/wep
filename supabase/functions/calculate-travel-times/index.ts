// WEP V2 — calcul serveur des trajets ville -> lieu du WEP.
// Déployer sous le nom calculate-travel-times avec verify_jwt = false :
// la fonction vérifie elle-même le JWT utilisateur et le droit Orga ci-dessous.
// ORS_API_KEY et la clé Supabase secrète restent uniquement côté serveur.

type Coordinates = [number, number];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function configuredSecret() {
  const jsonKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (jsonKeys) {
    try {
      const keys = JSON.parse(jsonKeys);
      if (keys.default) return keys.default as string;
    } catch {
      // Repli sur les variables legacy ou le mode local mono-clé.
    }
  }
  return Deno.env.get("SUPABASE_SECRET_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

function normalizePlace(value: string) {
  return value.trim().toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Erreur inconnue";
}

async function responseData(response: Response) {
  const text = await response.text();
  let data: any = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) {
    const message = data?.message || data?.msg || data?.error || (typeof data === "string" ? data : "");
    throw Object.assign(new Error(`Supabase HTTP ${response.status}${message ? ` — ${message}` : ""}`), { status: response.status });
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode POST requise." }, 405);

  try {
    const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
    const secretKey = configuredSecret();
    const orsKey = Deno.env.get("ORS_API_KEY") || "";
    if (!supabaseUrl || !secretKey || !orsKey) {
      return json({ error: "Configuration serveur incomplète." }, 500);
    }

    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return json({ error: "Session requise." }, 401);

    // Les nouvelles clés sb_secret_ vont dans apikey uniquement. Les anciennes
    // clés JWT legacy acceptent aussi Authorization, d'où ce repli conditionnel.
    const adminHeaders: Record<string, string> = {
      apikey: secretKey,
      Accept: "application/json",
      ...(secretKey.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${secretKey}` }),
    };

    async function adminRequest(path: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
      const headers = { ...adminHeaders, ...(options.headers || {}) };
      let body: string | undefined;
      if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(options.body);
      }
      const response = await fetch(`${supabaseUrl}${path}`, { method: options.method || "GET", headers, body });
      return responseData(response);
    }

    let user: { id: string };
    try {
      user = await adminRequest("/auth/v1/user", { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      return json({ error: "Session invalide." }, 401);
    }
    if (!user?.id) return json({ error: "Session invalide." }, 401);

    const orgaRows = await adminRequest(
      `/rest/v1/orga_users?select=auth_user_id&auth_user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
    );
    if (!Array.isArray(orgaRows) || !orgaRows[0]) return json({ error: "Espace organisateur requis." }, 403);

    let body: { force?: boolean } = {};
    try { body = await req.json(); } catch { /* Corps vide : utilisation du cache. */ }
    const force = body.force === true;

    const sessionRows = await adminRequest("/rest/v1/current_session?select=venue_name,address&id=eq.1&limit=1");
    const session = sessionRows?.[0];
    if (!session) return json({ error: "Session WEP introuvable." }, 500);
    const destination = [session.venue_name, session.address]
      .map((value: string | null) => (value || "").trim()).filter(Boolean).join(", ");
    if (!session.address?.trim()) return json({ error: "Renseigner d'abord l'adresse exacte du lieu." }, 400);

    const profiles = await adminRequest("/rest/v1/profiles?select=id,city&order=city");
    const origins: string[] = [];
    const seen = new Set<string>();
    for (const profile of profiles || []) {
      const city = (profile.city || "").trim();
      const key = normalizePlace(city);
      if (city && !seen.has(key)) { seen.add(key); origins.push(city); }
    }
    // 49 origines + 1 destination : 50 points maximum dans la matrice.
    if (origins.length > 49) return json({ error: "49 villes maximum par calcul." }, 400);

    const cachedRows = await adminRequest(
      `/rest/v1/travel_cache?select=*&destination_text=eq.${encodeURIComponent(destination)}`,
    );
    const cached = new Map<string, any>();
    for (const row of cachedRows || []) cached.set(normalizePlace(row.origin_text), row);

    const results: any[] = [];
    const errors: { origin: string; message: string }[] = [];
    const toCalculate: string[] = [];
    for (const origin of origins) {
      const row = cached.get(normalizePlace(origin));
      if (!force && row) {
        results.push({ origin, durationSeconds: row.duration_seconds, distanceMeters: row.distance_meters, calculatedAt: row.calculated_at, cached: true });
      } else {
        toCalculate.push(origin);
      }
    }

    if (toCalculate.length > 0) {
      const country = Deno.env.get("ORS_COUNTRY") || "FR";
      async function geocode(text: string): Promise<Coordinates> {
        const url = new URL("https://api.heigit.org/photon/v1/api");
        url.searchParams.set("q", text);
        url.searchParams.set("limit", "1");
        if (country) url.searchParams.set("countrycode", country);
        const response = await fetch(url, { headers: { Authorization: orsKey, Accept: "application/json" } });
        if (!response.ok) throw new Error(`Géocodage HTTP ${response.status}`);
        const data = await response.json();
        const coordinates = data?.features?.[0]?.geometry?.coordinates;
        if (!Array.isArray(coordinates) || coordinates.length < 2 || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) {
          throw new Error("Adresse ou ville non trouvée");
        }
        // OpenRouteService attend [longitude, latitude].
        return [coordinates[0], coordinates[1]];
      }

      let destinationCoordinates: Coordinates;
      try {
        // La carte Google utilise l'adresse seule : le nom du lieu peut perturber Photon.
        destinationCoordinates = await geocode(session.address.trim());
      } catch (addressError) {
        if (errorMessage(addressError) !== "Adresse ou ville non trouvée") {
          return json({ error: `Lieu introuvable : ${errorMessage(addressError)}` }, 422);
        }
        try {
          destinationCoordinates = await geocode(destination);
        } catch (error) {
          return json({ error: `Lieu introuvable : ${errorMessage(error)}` }, 422);
        }
      }

      const locations: Coordinates[] = [];
      const calculableOrigins: string[] = [];
      for (const origin of toCalculate) {
        try {
          const coordinates = await geocode(origin);
          locations.push(coordinates);
          calculableOrigins.push(origin);
        } catch (error) {
          errors.push({ origin, message: errorMessage(error) });
        }
      }

      if (calculableOrigins.length > 0) {
        const destinationIndex = locations.length;
        const matrixResponse = await fetch("https://api.heigit.org/openrouteservice/v2/matrix/driving-car", {
          method: "POST",
          headers: { Authorization: orsKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            locations: [...locations, destinationCoordinates],
            sources: calculableOrigins.map((_, index) => index),
            destinations: [destinationIndex],
            metrics: ["duration", "distance"],
          }),
        });
        if (!matrixResponse.ok) return json({ error: `Calcul routier HTTP ${matrixResponse.status}.` }, 502);
        const matrix = await matrixResponse.json();
        const rows: any[] = [];
        const calculatedAt = new Date().toISOString();

        for (let index = 0; index < calculableOrigins.length; index++) {
          const origin = calculableOrigins[index];
          const seconds = matrix?.durations?.[index]?.[0];
          const meters = matrix?.distances?.[index]?.[0];
          if (!Number.isFinite(seconds) || seconds <= 0) {
            errors.push({ origin, message: "Itinéraire routier non trouvé" });
            continue;
          }
          const row = {
            origin_text: origin,
            destination_text: destination,
            origin_lat: locations[index][1],
            origin_lng: locations[index][0],
            destination_lat: destinationCoordinates[1],
            destination_lng: destinationCoordinates[0],
            duration_seconds: Math.round(seconds),
            distance_meters: Number.isFinite(meters) ? Math.round(meters) : null,
            calculated_at: calculatedAt,
          };
          rows.push(row);
          results.push({ origin, durationSeconds: row.duration_seconds, distanceMeters: row.distance_meters, calculatedAt, cached: false });
        }

        if (rows.length > 0) {
          await adminRequest("/rest/v1/travel_cache?on_conflict=origin_text,destination_text", {
            method: "POST",
            body: rows,
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          });
        }
      }
    }

    if (results.length === 0 && errors.length > 0) return json({ error: "Aucun trajet n'a pu être calculé.", errors }, 422);
    return json({ destination, results, errors });
  } catch (error) {
    console.error("calculate-travel-times", errorMessage(error));
    return json({ error: "Erreur inattendue du calcul des trajets." }, 500);
  }
});
