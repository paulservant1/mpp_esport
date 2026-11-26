import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrderedCompetitions, formatCompetitionDateRange } from "@/lib/competitions";
import { computeLeaderboard } from "@/lib/leaderboard";
import CompetitionSelector from "@/components/CompetitionSelector";

export default async function ClassementCompetitionPage({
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

  const [competitions, leaderboard] = await Promise.all([
    getOrderedCompetitions(game.id, gameSlug, "FINISHED"),
    computeLeaderboard(competition.id),
  ]);

  return (
    <div className="p-4 space-y-4 max-w-2xl mx-auto">
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold">Classement — {competition.name}</h1>
          <p className="text-xs text-neutral-500">
            {formatCompetitionDateRange(competition.startDate, competition.endDate)}
          </p>
        </div>
        <CompetitionSelector
          competitions={competitions}
          activeSlug={competitionSlug}
          basePath={`/classement/${gameSlug}`}
        />
        <Link
          href={`/ligues/nouvelle?competitionId=${competition.id}`}
          className="inline-block text-sm text-yellow-400 underline"
        >
          Créer une ligue entre amis pour cette compétition
        </Link>
      </div>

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
