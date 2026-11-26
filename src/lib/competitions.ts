import { prisma } from "@/lib/prisma";
import { isMajorCompetition } from "@/lib/majorCompetitions";

export type CompetitionOption = { id: string; slug: string; name: string };

/** On ne montre les matchs à venir que dans cette fenêtre (~2 mois) : un
 *  match programmé dans 6 mois n'est pas pertinent à pronostiquer maintenant. */
export const UPCOMING_HORIZON_DAYS = 60;

/**
 * Compétitions d'un jeu qui ont au moins un match pertinent pour la vue
 * demandée, triées par pertinence : la compétition dont le prochain match
 * arrive le plus tôt en premier (SCHEDULED, dans les 2 prochains mois), ou
 * celle dont le dernier résultat est le plus récent (FINISHED). Les ligues
 * mineures/régionales remontées par PandaScore sont filtrées en priorité
 * (voir majorCompetitions.ts), mais si aucune grosse compétition n'existe
 * dans la fenêtre on retombe sur la liste complète plutôt que de ne rien
 * montrer.
 */
export async function getOrderedCompetitions(
  gameId: string,
  gameSlug: string,
  status: "SCHEDULED" | "FINISHED"
): Promise<CompetitionOption[]> {
  const now = new Date();
  const horizon = new Date(now.getTime() + UPCOMING_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  const matches = await prisma.match.findMany({
    where: {
      competition: { gameId },
      status,
      ...(status === "SCHEDULED" ? { scheduledAt: { gt: now, lte: horizon } } : {}),
    },
    select: { competition: { select: { id: true, slug: true, name: true } } },
    orderBy: { scheduledAt: status === "SCHEDULED" ? "asc" : "desc" },
  });

  const seen = new Set<string>();
  const ordered: CompetitionOption[] = [];
  const orderedUnfiltered: CompetitionOption[] = [];
  for (const match of matches) {
    if (seen.has(match.competition.id)) continue;
    seen.add(match.competition.id);
    orderedUnfiltered.push(match.competition);
    if (!isMajorCompetition(gameSlug, match.competition.name)) continue;
    ordered.push(match.competition);
  }

  // S'il n'y a aucune "grosse" compétition dans la fenêtre (ex. entre deux
  // Majors/Worlds), mieux vaut montrer ce qui existe vraiment que de laisser
  // la page vide alors que des matchs sont bien programmés.
  return ordered.length > 0 ? ordered : orderedUnfiltered;
}

const dateRangeFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

/** "12 déc. – 18 déc." (ou juste "12 déc." si la date de fin est inconnue). */
export function formatCompetitionDateRange(startDate: Date, endDate: Date | null): string {
  const start = dateRangeFormatter.format(startDate);
  if (!endDate) return start;
  const end = dateRangeFormatter.format(endDate);
  return start === end ? start : `${start} – ${end}`;
}
