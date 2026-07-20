"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isValidSeriesScore } from "@/lib/scoring";

export async function submitPrediction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Non authentifié");

  const matchId = formData.get("matchId") as string;
  const gameSlug = formData.get("gameSlug") as string;
  const competitionSlug = formData.get("competitionSlug") as string | null;
  const scoreA = Number(formData.get("scoreA"));
  const scoreB = Number(formData.get("scoreB"));
  const bonusActive = formData.get("bonusActive") === "on";

  if (!matchId || Number.isNaN(scoreA) || Number.isNaN(scoreB)) {
    throw new Error("Score invalide");
  }

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || match.status !== "SCHEDULED") {
    throw new Error("Ce match n'accepte plus de pronostics");
  }

  if (!isValidSeriesScore(match.format, scoreA, scoreB)) {
    throw new Error(`Score invalide pour un format ${match.format}`);
  }

  await prisma.prediction.upsert({
    where: { userId_matchId: { userId: session.user.id, matchId } },
    update: { predictedScoreA: scoreA, predictedScoreB: scoreB, bonusActive },
    create: {
      userId: session.user.id,
      matchId,
      predictedScoreA: scoreA,
      predictedScoreB: scoreB,
      bonusActive,
    },
  });

  revalidatePath(
    competitionSlug ? `/pronos/${gameSlug}/${competitionSlug}` : `/pronos/${gameSlug}`
  );
}
