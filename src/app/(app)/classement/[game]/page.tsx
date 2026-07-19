import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computePoints } from "@/lib/scoring";

type Row = {
  userId: string;
  name: string;
  pronos: number;
  bons: number;
  exacts: number;
  points: number;
};

export default async function ClassementPage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game: gameSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const game = await prisma.game.findUnique({ where: { slug: gameSlug } });
  if (!game) notFound();

  const matches = await prisma.match.findMany({
    where: { competition: { gameId: game.id }, status: "FINISHED" },
    include: { predictions: { include: { user: true } } },
  });

  const stats = new Map<string, Row>();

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

  const leaderboard = [...stats.values()].sort((a, b) => b.points - a.points);

  return (
    <div className="p-4 space-y-4 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Classement général</h1>

      {leaderboard.length === 0 ? (
        <p className="text-neutral-400">Pas encore de classement disponible.</p>
      ) : (
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-3 px-4 py-2 text-xs uppercase text-neutral-500 border-b border-neutral-800">
            <span>#</span>
            <span>Joueur</span>
            <span>Bons</span>
            <span>Exacts</span>
            <span>Points</span>
          </div>
          {leaderboard.map((row, index) => (
            <div
              key={row.userId}
              className={`grid grid-cols-[auto_1fr_auto_auto_auto] gap-3 px-4 py-3 items-center ${
                row.userId === session.user.id ? "bg-yellow-500/10" : ""
              } ${index !== leaderboard.length - 1 ? "border-b border-neutral-800" : ""}`}
            >
              <span className="text-neutral-400">{index + 1}</span>
              <span className="font-semibold truncate">{row.name}</span>
              <span className="text-neutral-400">{row.bons}</span>
              <span className="text-neutral-400">{row.exacts}</span>
              <span className="font-bold text-yellow-400">{row.points}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
