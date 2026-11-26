import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeCotes } from "@/lib/scoring";
import {
  getOrderedCompetitions,
  formatCompetitionDateRange,
  UPCOMING_HORIZON_DAYS,
} from "@/lib/competitions";
import { getTeamsForm } from "@/lib/teamForm";
import { submitPrediction } from "@/app/actions/predictions";
import CompetitionSelector from "@/components/CompetitionSelector";
import FormBadges from "@/components/FormBadges";

const FORMAT_MAX: Record<string, number> = { BO1: 1, BO3: 2, BO5: 3 };

const dayFormatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFormatter = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default async function PronosCompetitionPage({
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

  const now = new Date();
  const horizon = new Date(now.getTime() + UPCOMING_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  const [competitions, matches] = await Promise.all([
    getOrderedCompetitions(game.id, gameSlug, "SCHEDULED"),
    prisma.match.findMany({
      where: {
        competitionId: competition.id,
        status: "SCHEDULED",
        scheduledAt: { gt: now, lte: horizon },
      },
      include: {
        teamA: true,
        teamB: true,
        predictions: { where: { userId: session.user.id } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 40,
    }),
  ]);

  const grouped = new Map<string, typeof matches>();
  for (const match of matches) {
    const day = dayFormatter.format(match.scheduledAt);
    grouped.set(day, [...(grouped.get(day) ?? []), match]);
  }

  const teamIds = matches.flatMap((match) => [match.teamAId, match.teamBId]);
  const formByTeam = await getTeamsForm(teamIds);

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold">Mes Pronos — {competition.name}</h1>
          <p className="text-xs text-neutral-500">
            {formatCompetitionDateRange(competition.startDate, competition.endDate)}
          </p>
        </div>
        <CompetitionSelector
          competitions={competitions}
          activeSlug={competitionSlug}
          basePath={`/pronos/${gameSlug}`}
        />
      </div>

      {matches.length === 0 && (
        <p className="text-neutral-400">Aucun match à pronostiquer pour le moment.</p>
      )}

      {[...grouped.entries()].map(([day, dayMatches]) => (
        <section key={day} className="space-y-3">
          <h2 className="text-sm uppercase tracking-wide text-neutral-400">{day}</h2>
          {dayMatches.map((match) => {
            const existing = match.predictions[0];
            const maxScore = FORMAT_MAX[match.format];
            const { coteA, coteB } =
              match.coteA !== null && match.coteB !== null
                ? { coteA: match.coteA, coteB: match.coteB }
                : computeCotes(match.teamA.eloRating, match.teamB.eloRating);
            const favoriteIsA = coteA <= coteB;

            return (
              <form
                key={match.id}
                action={submitPrediction}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 space-y-3"
              >
                <input type="hidden" name="matchId" value={match.id} />
                <input type="hidden" name="gameSlug" value={gameSlug} />
                <input type="hidden" name="competitionSlug" value={competitionSlug} />

                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>{match.format}</span>
                  <span>{timeFormatter.format(match.scheduledAt)}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">
                      {match.teamA.name} {favoriteIsA && <span className="text-yellow-500">★</span>}
                    </p>
                    <p className="text-xs text-neutral-400">Si vainqueur : {coteA} pts</p>
                    <FormBadges form={formByTeam.get(match.teamAId)} />
                  </div>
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
                  <div className="flex-1 min-w-0 text-right">
                    <p className="font-semibold truncate">
                      {!favoriteIsA && <span className="text-yellow-500">★</span>} {match.teamB.name}
                    </p>
                    <p className="text-xs text-neutral-400">Si vainqueur : {coteB} pts</p>
                    <div className="flex justify-end">
                      <FormBadges form={formByTeam.get(match.teamBId)} />
                    </div>
                  </div>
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
