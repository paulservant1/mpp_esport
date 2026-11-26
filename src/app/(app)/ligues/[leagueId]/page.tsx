import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatCompetitionDateRange } from "@/lib/competitions";
import { computeLeaderboard } from "@/lib/leaderboard";
import { leaveLeague } from "@/app/actions/leagues";

export default async function LigueDetailPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: { competition: { include: { game: true } }, members: true },
  });
  if (!league) notFound();

  const isMember = league.members.some((member) => member.userId === session.user.id);
  if (!isMember) notFound();

  const isOwner = league.ownerId === session.user.id;
  const memberUserIds = league.members.map((member) => member.userId);

  const leaderboard = await computeLeaderboard(league.competitionId, memberUserIds);

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-bold">{league.name}</h1>
        <p className="text-sm text-neutral-400">
          {league.competition.game.icon} {league.competition.name}
        </p>
        <p className="text-xs text-neutral-500">
          {formatCompetitionDateRange(league.competition.startDate, league.competition.endDate)}
        </p>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-neutral-400">Code d&apos;invitation</p>
          <p className="font-mono text-lg tracking-widest text-yellow-400">
            {league.inviteCode}
          </p>
        </div>
        <p className="text-sm text-neutral-400">
          {league.members.length} membre{league.members.length > 1 ? "s" : ""}
        </p>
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

      {!isOwner && (
        <form action={leaveLeague}>
          <input type="hidden" name="leagueId" value={league.id} />
          <button type="submit" className="text-sm text-red-400 underline">
            Quitter la ligue
          </button>
        </form>
      )}
    </div>
  );
}
