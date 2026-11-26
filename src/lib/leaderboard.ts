import { prisma } from "@/lib/prisma";
import { computePoints } from "@/lib/scoring";

export type LeaderboardRow = {
  userId: string;
  name: string;
  pronos: number;
  bons: number;
  exacts: number;
  points: number;
};

/**
 * Classement calculé uniquement à partir des matchs d'**une seule**
 * compétition (jamais de cumul entre compétitions). `userIds`, s'il est
 * fourni, restreint le classement à ces joueurs (utilisé par les ligues
 * privées).
 */
export async function computeLeaderboard(
  competitionId: string,
  userIds?: string[]
): Promise<LeaderboardRow[]> {
  const matches = await prisma.match.findMany({
    where: { competitionId, status: "FINISHED" },
    include: {
      predictions: {
        where: userIds ? { userId: { in: userIds } } : undefined,
        include: { user: true },
      },
    },
  });

  const stats = new Map<string, LeaderboardRow>();

  for (const match of matches) {
    if (match.scoreA === null || match.scoreB === null) continue;
    if (match.coteA === null || match.coteB === null) continue;

    for (const prediction of match.predictions) {
      const points = computePoints({
        predictedScoreA: prediction.predictedScoreA,
        predictedScoreB: prediction.predictedScoreB,
        actualScoreA: match.scoreA,
        actualScoreB: match.scoreB,
        coteA: match.coteA,
        coteB: match.coteB,
        bonusActive: prediction.bonusActive,
      });
      const isExact =
        prediction.predictedScoreA === match.scoreA &&
        prediction.predictedScoreB === match.scoreB;

      const row = stats.get(prediction.userId) ?? {
        userId: prediction.userId,
        name: prediction.user.name,
        pronos: 0,
        bons: 0,
        exacts: 0,
        points: 0,
      };

      row.pronos += 1;
      if (points > 0) row.bons += 1;
      if (isExact) row.exacts += 1;
      row.points += points;

      stats.set(prediction.userId, row);
    }
  }

  return [...stats.values()].sort((a, b) => b.points - a.points);
}
