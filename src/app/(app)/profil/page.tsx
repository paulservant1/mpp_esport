import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computePoints } from "@/lib/scoring";

export default async function ProfilPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const predictions = await prisma.prediction.findMany({
    where: { userId: session.user.id },
    include: { match: true },
  });

  let totalPoints = 0;
  let bons = 0;
  let exacts = 0;
  let finished = 0;

  for (const prediction of predictions) {
    if (prediction.match.status !== "FINISHED") continue;
    if (prediction.match.scoreA === null || prediction.match.scoreB === null) continue;
    if (prediction.match.coteA === null || prediction.match.coteB === null) continue;

    finished += 1;
    const points = computePoints({
      predictedScoreA: prediction.predictedScoreA,
      predictedScoreB: prediction.predictedScoreB,
      actualScoreA: prediction.match.scoreA,
      actualScoreB: prediction.match.scoreB,
      coteA: prediction.match.coteA,
      coteB: prediction.match.coteB,
      bonusActive: prediction.bonusActive,
    });
    totalPoints += points;
    if (points > 0) bons += 1;
    if (
      prediction.predictedScoreA === prediction.match.scoreA &&
      prediction.predictedScoreB === prediction.match.scoreB
    ) {
      exacts += 1;
    }
  }

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Profil</h1>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 space-y-1">
        <p className="font-semibold text-lg">{session.user.name}</p>
        <p className="text-neutral-400 text-sm">{session.user.email}</p>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
        <p className="text-4xl font-black text-yellow-400">{totalPoints} pts</p>
        <p className="text-neutral-400 text-sm mt-1">
          {predictions.length} pronos faits — {finished} résultats connus
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <p className="text-2xl font-bold">{predictions.length}</p>
          <p className="text-xs text-neutral-400">Pronos faits</p>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <p className="text-2xl font-bold">{bons}</p>
          <p className="text-xs text-neutral-400">Bons pronos</p>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <p className="text-2xl font-bold">{exacts}</p>
          <p className="text-xs text-neutral-400">Pronos exacts</p>
        </div>
      </div>
    </div>
  );
}
