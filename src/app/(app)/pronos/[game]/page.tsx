import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { generateCote } from "@/lib/scoring";
import { submitPrediction } from "@/app/actions/predictions";

const FORMAT_MAX: Record<string, number> = { BO1: 1, BO3: 2, BO5: 3 };

const dayFormatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFormatter = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default async function PronosPage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game: gameSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const game = await prisma.game.findUnique({ where: { slug: gameSlug } });
  if (!game) notFound();

  const competition = await prisma.competition.findFirst({
    where: { gameId: game.id },
    orderBy: [{ isLive: "desc" }, { startDate: "desc" }],
  });

  const matches = competition
    ? await prisma.match.findMany({
        where: { competitionId: competition.id, status: "SCHEDULED" },
        include: {
          teamA: true,
          teamB: true,
          predictions: { where: { userId: session.user.id } },
        },
        orderBy: { scheduledAt: "asc" },
      })
    : [];

  const grouped = new Map<string, typeof matches>();
  for (const match of matches) {
    const day = dayFormatter.format(match.scheduledAt);
    grouped.set(day, [...(grouped.get(day) ?? []), match]);
  }

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">
        Mes Pronos {competition ? `— ${competition.name}` : ""}
      </h1>
      {!competition && (
        <p className="text-neutral-400">Aucune compétition en cours pour ce jeu.</p>
      )}
      {competition && matches.length === 0 && (
        <p className="text-neutral-400">Aucun match à pronostiquer pour le moment.</p>
      )}

      {[...grouped.entries()].map(([day, dayMatches]) => (
        <section key={day} className="space-y-3">
          <h2 className="text-sm uppercase tracking-wide text-neutral-400">{day}</h2>
          {dayMatches.map((match) => {
            const existing = match.predictions[0];
            const cote = existing?.cote ?? generateCote(session.user.id, match.id);
            const maxScore = FORMAT_MAX[match.format];

            return (
              <form
                key={match.id}
                action={submitPrediction}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 space-y-3"
              >
                <input type="hidden" name="matchId" value={match.id} />
                <input type="hidden" name="gameSlug" value={gameSlug} />

                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>{match.format}</span>
                  <span>{timeFormatter.format(match.scheduledAt)}</span>
                  <span>Ta cote : {cote}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="flex-1 font-semibold truncate">{match.teamA.name}</span>
                  <input
                    type="number"
                    name="scoreA"
                    min={0}
                    max={maxScore}
                    defaultValue={existing?.predictedScoreA}
                    required
                    className="w-14 text-center rounded-lg bg-neutral-800 border border-neutral-700 py-2"
                  />
                  <span className="text-neutral-500">:</span>
                  <input
                    type="number"
                    name="scoreB"
                    min={0}
                    max={maxScore}
                    defaultValue={existing?.predictedScoreB}
                    required
                    className="w-14 text-center rounded-lg bg-neutral-800 border border-neutral-700 py-2"
                  />
                  <span className="flex-1 text-right font-semibold truncate">
                    {match.teamB.name}
                  </span>
                </div>

                <label className="flex items-center gap-2 text-sm text-yellow-400">
                  <input
                    type="checkbox"
                    name="bonusActive"
                    defaultChecked={existing?.bonusActive}
                    className="accent-yellow-500"
                  />
                  Bonus x2
                </label>

                <button
                  type="submit"
                  className="w-full bg-yellow-500 text-black font-semibold rounded-lg py-2"
                >
                  {existing ? "Mettre à jour" : "Valider le prono"}
                </button>
              </form>
            );
          })}
        </section>
      ))}
    </div>
  );
}
