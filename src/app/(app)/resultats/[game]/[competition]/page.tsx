import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computePoints } from "@/lib/scoring";
import { getOrderedCompetitions, formatCompetitionDateRange } from "@/lib/competitions";
import CompetitionSelector from "@/components/CompetitionSelector";

const dayFormatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

export default async function ResultatsCompetitionPage({
  params,
}: {
  params: Promise<{ game: string; competition: string }>;
}) {
  const { game: gameSlug, competition: competitionSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const game = await prisma.game.findUnique({ where: { slug: gameSlug } });
  if (!game) notFound();

  const competition = await prisma.competition.findUnique({ where: { slug: competitionSlug } });
  if (!competition || competition.gameId !== game.id) notFound();

  const [competitions, matches] = await Promise.all([
    getOrderedCompetitions(game.id, gameSlug, "FINISHED"),
    prisma.match.findMany({
      where: { competitionId: competition.id, status: "FINISHED" },
      include: {
        teamA: true,
        teamB: true,
        predictions: { where: { userId: session.user.id } },
      },
      orderBy: { scheduledAt: "desc" },
      take: 50,
    }),
  ]);

  const grouped = new Map<string, typeof matches>();
  for (const match of matches) {
    const day = dayFormatter.format(match.scheduledAt);
    grouped.set(day, [...(grouped.get(day) ?? []), match]);
  }

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold">Résultats — {competition.name}</h1>
          <p className="text-xs text-neutral-500">
            {formatCompetitionDateRange(competition.startDate, competition.endDate)}
          </p>
        </div>
        <CompetitionSelector
          competitions={competitions}
          activeSlug={competitionSlug}
          basePath={`/resultats/${gameSlug}`}
        />
      </div>

      {matches.length === 0 && (
        <p className="text-neutral-400">Aucun résultat disponible pour le moment.</p>
      )}

      {[...grouped.entries()].map(([day, dayMatches]) => (
        <section key={day} className="space-y-3">
          <h2 className="text-sm uppercase tracking-wide text-neutral-400">{day}</h2>
          {dayMatches.map((match) => {
            const prediction = match.predictions[0];
            const points =
              prediction &&
              match.scoreA !== null &&
              match.scoreB !== null &&
              match.coteA !== null &&
              match.coteB !== null
                ? computePoints({
                    predictedScoreA: prediction.predictedScoreA,
                    predictedScoreB: prediction.predictedScoreB,
                    actualScoreA: match.scoreA,
                    actualScoreB: match.scoreB,
                    coteA: match.coteA,
                    coteB: match.coteB,
                    bonusActive: prediction.bonusActive,
                  })
                : null;
            const isExact =
              prediction &&
              prediction.predictedScoreA === match.scoreA &&
              prediction.predictedScoreB === match.scoreB;

            return (
              <div
                key={match.id}
                className={`bg-neutral-900 border rounded-xl p-4 space-y-2 ${
                  isExact ? "border-yellow-500" : "border-neutral-800"
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{match.teamA.name}</span>
                  <span className="text-lg">
                    {match.scoreA} : {match.scoreB}
                  </span>
                  <span>{match.teamB.name}</span>
                </div>

                {prediction ? (
                  <div className="flex items-center justify-between text-sm text-neutral-400">
                    <span>
                      Cote du vainqueur :{" "}
                      {match.scoreA !== null && match.scoreB !== null
                        ? match.scoreA > match.scoreB
                          ? match.coteA
                          : match.coteB
                        : "—"}
                    </span>
                    <span>
                      Mon prono : {prediction.predictedScoreA} - {prediction.predictedScoreB}
                    </span>
                    <span
                      className={`font-bold ${
                        points && points > 0 ? "text-yellow-400" : "text-neutral-500"
                      }`}
                    >
                      {points ?? 0} pt{(points ?? 0) > 1 ? "s" : ""}
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500">Aucun prono soumis</p>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
