const BASE_URL = "https://api.pandascore.co";

export type PandascoreOpponent = {
  type: string;
  opponent: {
    id: number;
    name: string;
    acronym: string | null;
    image_url: string | null;
  };
};

export type PandascoreMatch = {
  id: number;
  slug: string;
  status: "not_started" | "running" | "finished" | "canceled" | "postponed";
  scheduled_at: string | null;
  match_type: "best_of" | "first_to";
  number_of_games: number;
  opponents: PandascoreOpponent[];
  results: { team_id: number; score: number }[];
  winner_id: number | null;
  videogame: { id: number; name: string; slug: string };
  league: { id: number; name: string };
  /** L'édition/saison précise (ex. "IEM Katowice 2026") — plus spécifique que `league`
   *  qui ne désigne que la marque éternelle du tournoi (ex. "IEM"). */
  serie: { id: number; full_name: string; begin_at: string | null; end_at: string | null };
};

function requireToken(): string {
  const token = process.env.PANDASCORE_API_TOKEN;
  if (!token) {
    throw new Error(
      "PANDASCORE_API_TOKEN manquant. Crée un compte sur pandascore.co, récupère un token dans ton dashboard, et renseigne-le dans .env."
    );
  }
  return token;
}

async function pandascoreGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = requireToken();
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`PandaScore ${path} → ${response.status} ${response.statusText}: ${body}`);
  }

  return response.json() as Promise<T>;
}

/** videogameSlug must match our Game.slug: "valorant" | "lol" | "csgo" */
export function getUpcomingMatches(videogameSlug: string, page = 1, perPage = 100) {
  return pandascoreGet<PandascoreMatch[]>(`/${videogameSlug}/matches/upcoming`, {
    sort: "scheduled_at",
    per_page: String(perPage),
    page: String(page),
  });
}

export function getPastMatches(videogameSlug: string, page = 1, perPage = 100) {
  return pandascoreGet<PandascoreMatch[]>(`/${videogameSlug}/matches/past`, {
    sort: "-end_at",
    per_page: String(perPage),
    page: String(page),
  });
}

/**
 * Récupère plusieurs pages de matchs passés pour bâtir un historique Elo plus
 * profond dès le premier sync (sinon les équipes fraîchement importées
 * restent à égalité 50/50 faute de données). S'arrête dès qu'une page
 * renvoie moins que `perPage` résultats.
 */
export async function getPastMatchesDeep(
  videogameSlug: string,
  maxPages = 5,
  perPage = 100
): Promise<PandascoreMatch[]> {
  const all: PandascoreMatch[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const batch = await getPastMatches(videogameSlug, page, perPage);
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return all;
}

/**
 * Idem pour les matchs à venir : une seule page (100 matchs, toutes ligues
 * confondues) peut être saturée par les ligues les plus actives et ne jamais
 * atteindre une ligue moins fréquente (ex. LCK) triée plus loin par date.
 */
export async function getUpcomingMatchesDeep(
  videogameSlug: string,
  maxPages = 5,
  perPage = 100
): Promise<PandascoreMatch[]> {
  const all: PandascoreMatch[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const batch = await getUpcomingMatches(videogameSlug, page, perPage);
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return all;
}
