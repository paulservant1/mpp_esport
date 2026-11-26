import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createLeague } from "@/app/actions/leagues";

export default async function NouvelleLiguePage({
  searchParams,
}: {
  searchParams: Promise<{ competitionId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { competitionId: preselectedId } = await searchParams;

  const competitions = await prisma.competition.findMany({
    include: { game: true },
    orderBy: [{ game: { name: "asc" } }, { startDate: "desc" }],
    take: 200,
  });

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Créer une ligue</h1>
      <p className="text-sm text-neutral-400">
        Une ligue est toujours liée à une seule compétition. Pour suivre une autre compétition
        entre amis, crée une autre ligue.
      </p>

      <form action={createLeague} className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Nom de la ligue</label>
          <input
            name="name"
            type="text"
            required
            minLength={2}
            placeholder="Les experts du prono"
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Compétition</label>
          <select
            name="competitionId"
            required
            defaultValue={preselectedId}
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2"
          >
            <option value="" disabled>
              Choisis une compétition
            </option>
            {competitions.map((competition) => (
              <option key={competition.id} value={competition.id}>
                {competition.game.icon} {competition.name} ({competition.game.name})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="w-full bg-yellow-500 text-black font-semibold rounded-lg py-2"
        >
          Créer la ligue
        </button>
      </form>
    </div>
  );
}
