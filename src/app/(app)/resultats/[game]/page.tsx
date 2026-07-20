import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrderedCompetitions } from "@/lib/competitions";

export default async function ResultatsGameIndex({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game: gameSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const game = await prisma.game.findUnique({ where: { slug: gameSlug } });
  if (!game) notFound();

  const competitions = await getOrderedCompetitions(game.id, gameSlug, "FINISHED");
  if (competitions.length > 0) {
    redirect(`/resultats/${gameSlug}/${competitions[0].slug}`);
  }

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold mb-4">Résultats</h1>
      <p className="text-neutral-400">Aucun résultat disponible pour le moment.</p>
    </div>
  );
}
