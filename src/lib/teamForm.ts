import { prisma } from "@/lib/prisma";

export type FormResult = "W" | "L";

/**
 * Résultat ("W"/"L") des N derniers matchs terminés de chaque équipe
 * donnée, du plus ancien au plus récent (pour un affichage gauche→droite
 * cohérent avec la lecture habituelle d'un historique de forme).
 */
export async function getTeamsForm(
  teamIds: string[],
  limit = 5
): Promise<Map<string, FormResult[]>> {
  const uniqueIds = [...new Set(teamIds)];

  const entries = await Promise.all(
    uniqueIds.map(async (teamId) => {
      const recent = await prisma.match.findMany({
        where: {
          status: "FINISHED",
          OR: [{ teamAId: teamId }, { teamBId: teamId }],
        },
        orderBy: { scheduledAt: "desc" },
        take: limit,
        select: { teamAId: true, scoreA: true, scoreB: true },
      });

      const form: FormResult[] = recent
        .filter((match) => match.scoreA !== null && match.scoreB !== null)
        .map((match) => {
          const isTeamA = match.teamAId === teamId;
          const teamScore = isTeamA ? match.scoreA! : match.scoreB!;
          const opponentScore = isTeamA ? match.scoreB! : match.scoreA!;
          return teamScore > opponentScore ? "W" : "L";
        })
        .reverse();

      return [teamId, form] as const;
    })
  );

  return new Map(entries);
}
