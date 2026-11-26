import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/index.js";
import { isMajorCompetition } from "../src/lib/majorCompetitions";
import { UPCOMING_HORIZON_DAYS } from "../src/lib/competitions";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const horizon = new Date(now.getTime() + UPCOMING_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  console.log(`Maintenant : ${now.toISOString()}`);
  console.log(`Horizon (+${UPCOMING_HORIZON_DAYS}j) : ${horizon.toISOString()}`);
  console.log("");

  const games = await prisma.game.findMany();

  for (const game of games) {
    console.log(`=== ${game.name} (${game.slug}) ===`);

    const totalScheduled = await prisma.match.count({
      where: { competition: { gameId: game.id }, status: "SCHEDULED" },
    });
    const inFuture = await prisma.match.count({
      where: { competition: { gameId: game.id }, status: "SCHEDULED", scheduledAt: { gt: now } },
    });
    const inHorizon = await prisma.match.count({
      where: {
        competition: { gameId: game.id },
        status: "SCHEDULED",
        scheduledAt: { gt: now, lte: horizon },
      },
    });

    console.log(
      `Matchs SCHEDULED : ${totalScheduled} total, ${inFuture} dans le futur, ${inHorizon} dans la fenêtre de ${UPCOMING_HORIZON_DAYS}j`
    );

    const upcoming = await prisma.match.findMany({
      where: { competition: { gameId: game.id }, status: "SCHEDULED", scheduledAt: { gt: now } },
      include: { competition: true },
      orderBy: { scheduledAt: "asc" },
      take: 15,
    });

    if (upcoming.length === 0) {
      console.log("  (aucun match futur du tout pour ce jeu)");
    }

    const seenCompetitions = new Set<string>();
    for (const match of upcoming) {
      const isMajor = isMajorCompetition(game.slug, match.competition.name);
      const marker = isMajor ? "[MAJOR] " : "[filtré]";
      if (!seenCompetitions.has(match.competition.name)) {
        seenCompetitions.add(match.competition.name);
        console.log(
          `  ${marker} "${match.competition.name}" — prochain match ${match.scheduledAt.toISOString()}`
        );
      }
    }
    console.log("");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
