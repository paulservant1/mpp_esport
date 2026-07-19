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
export function getUpcomingMatches(videogameSlug: string, perPage = 50) {
  return pandascoreGet<PandascoreMatch[]>(`/${videogameSlug}/matches/upcoming`, {
    sort: "scheduled_at",
    per_page: String(perPage),
  });
}

export function getPastMatches(videogameSlug: string, perPage = 50) {
  return pandascoreGet<PandascoreMatch[]>(`/${videogameSlug}/matches/past`, {
    sort: "-end_at",
    per_page: String(perPage),
  });
}
