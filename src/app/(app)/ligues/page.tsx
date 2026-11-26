import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function LiguesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const memberships = await prisma.leagueMembership.findMany({
    where: { userId: session.user.id },
    include: {
      league: {
        include: {
          competition: { include: { game: true } },
          _count: { select: { members: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Mes ligues</h1>

      <div className="flex gap-3">
        <Link
          href="/ligues/nouvelle"
          className="flex-1 text-center bg-yellow-500 text-black font-semibold rounded-lg py-2"
        >
          Créer une ligue
        </Link>
        <Link
          href="/ligues/rejoindre"
          className="flex-1 text-center bg-neutral-800 text-white font-semibold rounded-lg py-2"
        >
          Rejoindre
        </Link>
      </div>

      {memberships.length === 0 ? (
        <p className="text-neutral-400">
          Tu n&apos;es dans aucune ligue pour le moment. Crée-en une ou rejoins celle d&apos;un ami
          avec son code d&apos;invitation.
        </p>
      ) : (
        <div className="space-y-3">
          {memberships.map(({ league }) => (
            <Link
              key={league.id}
              href={`/ligues/${league.id}`}
              className="block bg-neutral-900 border border-neutral-800 rounded-xl p-4"
            >
              <p className="font-semibold">{league.name}</p>
              <p className="text-sm text-neutral-400">
                {league.competition.game.icon} {league.competition.name}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {league._count.members} membre{league._count.members > 1 ? "s" : ""}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
