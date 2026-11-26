import { prisma } from "@/lib/prisma";
import {
  getPastMatchesDeep,
  getUpcomingMatchesDeep,
  type PandascoreMatch,
} from "@/lib/pandascore";
import { computeCotes } from "@/lib/scoring";
import { updateElo } from "@/lib/elo";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function mapFormat(numberOfGames: number): "BO1" | "BO3" | "BO5" {
  if (numberOfGames <= 1) return "BO1";
  if (numberOfGames <= 3) return "BO3";
  return "BO5";
}

function scoreFor(match: PandascoreMatch, teamPandascoreId: number): number | null {
  const result = match.results.find((r) => r.team_id === teamPandascoreId);
  return result?.score ?? null;
}

async function upsertTeam(gameId: string, opponent: PandascoreMatch["opponents"][number]) {
  const { id, name, acronym, image_url } = opponent.opponent;
  return prisma.team.upsert({
    where: { pandascoreId: id },
    update: { name, shortName: acronym ?? name.slice(0, 3).toUpperCase(), logoUrl: image_url },
    create: {
      pandascoreId: id,
      name,
      shortName: acronym ?? name.slice(0, 3).toUpperCase(),
      logoUrl: image_url,
      gameId,
    },
  });
}

/**
 * On regroupe par `serie` (l'édition précise, ex. "IEM Katowice 2026"), pas
 * par `league` (la marque éternelle, ex. "IEM") : sinon toutes les éditions
 * passées et futures d'un même tournoi se retrouvent mélangées dans une
 * seule "compétition", ce qui donne l'impression de tournois déjà terminés
 * qui traînent parmi les matchs à venir.
 */
async function upsertCompetition(
  gameId: string,
  serie: PandascoreMatch["serie"] | null | undefined,
  league: PandascoreMatch["league"]
) {
  // Filet de sécurité si une réponse PandaScore ne fournit pas de `serie`
  // (cas limite non garanti par la doc) : on retombe sur `league`.
  const id = serie?.id ?? league.id;
  // Certaines series n'ont qu'un nom générique (ex. "2026" pour une ligue
  // dont le nom complet n'inclut pas la marque) : on préfixe par la ligue
  // si elle n'y figure pas déjà, pour distinguer les compétitions entre
  // elles (ex. "LCK 2026" plutôt que juste "2026").
  const serieName = serie?.full_name?.trim() || "";
  const name =
    serieName && serieName.toLowerCase().includes(league.name.toLowerCase())
      ? serieName
      : serieName
        ? `${league.name} ${serieName}`
        : league.name;

  const startDate = serie?.begin_at ? new Date(serie.begin_at) : new Date();
  const endDate = serie?.end_at ? new Date(serie.end_at) : null;

  return prisma.competition.upsert({
    where: { pandascoreId: id },
    update: { name, startDate, endDate },
    create: {
      pandascoreId: id,
      slug: `${slugify(name)}-${id}`,
      name,
      gameId,
      isLive: true,
      startDate,
      endDate,
    },
  });
}

/**
 * Importe les matchs terminés d'un jeu : upsert Team/Competition/Match, puis
 * met à jour les Elo une seule fois par match (garde `eloProcessed`) avant de
 * passer aux matchs à venir, pour que leurs cotes reflètent les derniers
 * résultats connus.
 */
async function syncPastMatches(gameId: string, videogameSlug: string) {
  // Plusieurs pages pour bâtir un historique Elo suffisant dès le premier
  // sync ; on rejoue les résultats du plus ancien au plus récent pour que
  // les ratings finaux reflètent correctement la forme actuelle des équipes.
  const matches = (await getPastMatchesDeep(videogameSlug)).reverse();
  let imported = 0;

  for (const match of matches) {
    if (match.status !== "finished") continue;
    if (match.opponents.length !== 2) continue;

    const [oppA, oppB] = match.opponents;
    const [teamA, teamB] = await Promise.all([
      upsertTeam(gameId, oppA),
      upsertTeam(gameId, oppB),
    ]);
    const competition = await upsertCompetition(gameId, match.serie, match.league);

    const scoreA = scoreFor(match, teamA.pandascoreId!);
    const scoreB = scoreFor(match, teamB.pandascoreId!);
    if (scoreA === null || scoreB === null || scoreA === scoreB) continue;

    const existing = await prisma.match.findUnique({ where: { pandascoreId: match.id } });
    const { coteA, coteB } =
      existing?.coteA != null && existing?.coteB != null
        ? { coteA: existing.coteA, coteB: existing.coteB }
        : computeCotes(teamA.eloRating, teamB.eloRating);

    const saved = await prisma.match.upsert({
      where: { pandascoreId: match.id },
      update: {
        status: "FINISHED",
        scoreA,
        scoreB,
        scheduledAt: match.scheduled_at ? new Date(match.scheduled_at) : undefined,
      },
      create: {
        pandascoreId: match.id,
        competitionId: competition.id,
        teamAId: teamA.id,
        teamBId: teamB.id,
        format: mapFormat(match.number_of_games),
        scheduledAt: match.scheduled_at ? new Date(match.scheduled_at) : new Date(),
        status: "FINISHED",
        scoreA,
        scoreB,
        coteA,
        coteB,
      },
    });

    if (!saved.eloProcessed) {
      const aWon = scoreA > scoreB;
      const updated = updateElo(teamA.eloRating, teamB.eloRating, aWon);
      await Promise.all([
        prisma.team.update({ where: { id: teamA.id }, data: { eloRating: updated.ratingA } }),
        prisma.team.update({ where: { id: teamB.id }, data: { eloRating: updated.ratingB } }),
        prisma.match.update({ where: { id: saved.id }, data: { eloProcessed: true } }),
      ]);
    }

    imported += 1;
  }

  return imported;
}

async function syncUpcomingMatches(gameId: string, videogameSlug: string) {
  const matches = await getUpcomingMatchesDeep(videogameSlug);
  let imported = 0;

  for (const match of matches) {
    if (match.status !== "not_started" && match.status !== "postponed") continue;
    if (match.opponents.length !== 2) continue;
    if (!match.scheduled_at) continue;

    const [oppA, oppB] = match.opponents;
    const [teamA, teamB] = await Promise.all([
      upsertTeam(gameId, oppA),
      upsertTeam(gameId, oppB),
    ]);
    const competition = await upsertCompetition(gameId, match.serie, match.league);

    const existing = await prisma.match.findUnique({ where: { pandascoreId: match.id } });
    const { coteA, coteB } =
      existing?.coteA != null && existing?.coteB != null
        ? { coteA: existing.coteA, coteB: existing.coteB }
        : computeCotes(teamA.eloRating, teamB.eloRating);

    await prisma.match.upsert({
      where: { pandascoreId: match.id },
      update: {
        scheduledAt: new Date(match.scheduled_at),
      },
      create: {
        pandascoreId: match.id,
        competitionId: competition.id,
        teamAId: teamA.id,
        teamBId: teamB.id,
        format: mapFormat(match.number_of_games),
        scheduledAt: new Date(match.scheduled_at),
        status: "SCHEDULED",
        coteA,
        coteB,
      },
    });

    imported += 1;
  }

  return imported;
}

export async function syncGame(gameSlug: string) {
  const game = await prisma.game.findUnique({ where: { slug: gameSlug } });
  if (!game) throw new Error(`Jeu inconnu : ${gameSlug}`);

  const pastImported = await syncPastMatches(game.id, gameSlug);
  const upcomingImported = await syncUpcomingMatches(game.id, gameSlug);

  return { gameSlug, pastImported, upcomingImported };
}

export const SYNCABLE_GAME_SLUGS = ["valorant", "lol", "csgo"] as const;

export type SyncGameResult =
  | { gameSlug: string; status: "ok"; pastImported: number; upcomingImported: number }
  | { gameSlug: string; status: "error"; error: string };

/**
 * Synchronise tous les jeux l'un après l'autre ; un échec sur un jeu
 * (rate limit, ligue sans données, etc.) ne doit pas empêcher les autres de
 * se synchroniser.
 */
export async function syncAllGames(): Promise<SyncGameResult[]> {
  const results: SyncGameResult[] = [];
  for (const gameSlug of SYNCABLE_GAME_SLUGS) {
    try {
      const { pastImported, upcomingImported } = await syncGame(gameSlug);
      results.push({ gameSlug, status: "ok", pastImported, upcomingImported });
    } catch (error) {
      results.push({
        gameSlug,
        status: "error",
        error: error instanceof Error ? error.message : "Erreur inconnue",
      });
    }
  }
  return results;
}
