import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/index.js";
import { computeCotes } from "../src/lib/scoring";
import { updateElo } from "../src/lib/elo";

const prisma = new PrismaClient();

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function main() {
  // Ce seed régénère un jeu de données de démo déterministe à chaque
  // exécution (cotes/Elo recalculés proprement), donc on repart d'une table
  // propre plutôt que de dépendre d'upserts partiels fragiles.
  await prisma.prediction.deleteMany({});
  await prisma.match.deleteMany({});
  await prisma.competition.deleteMany({});
  await prisma.team.deleteMany({});

  const passwordHash = await bcrypt.hash("password123", 10);

  const demoUsers = await Promise.all(
    [
      { name: "Demo Player", email: "demo@mpp.gg" },
      { name: "Faker1", email: "faker1@mpp.gg" },
      { name: "Faker2", email: "faker2@mpp.gg" },
    ].map(({ name, email }) =>
      prisma.user.upsert({
        where: { email },
        update: {},
        create: { name, email, passwordHash },
      })
    )
  );
  const [demoUser, faker1, faker2] = demoUsers;

  const valorant = await prisma.game.upsert({
    where: { slug: "valorant" },
    update: {},
    create: { slug: "valorant", name: "Valorant", icon: "🔫" },
  });
  const lol = await prisma.game.upsert({
    where: { slug: "lol" },
    update: {},
    create: { slug: "lol", name: "League of Legends", icon: "⚔️" },
  });
  const csgo = await prisma.game.upsert({
    where: { slug: "csgo" },
    update: {},
    create: { slug: "csgo", name: "CS2", icon: "💣" },
  });

  // Notes de force initiales (avant tout résultat) pour donner du relief à la
  // démo : en production ces ratings démarreraient tous à 1500 et se
  // différencieraient au fil des résultats synchronisés depuis PandaScore.
  async function upsertTeams(gameId: string, entries: [string, number][]) {
    return Promise.all(
      entries.map(([name, eloRating]) =>
        prisma.team.upsert({
          where: { id: `${gameId}-${name}` },
          update: { eloRating },
          create: {
            id: `${gameId}-${name}`,
            name,
            shortName: name.slice(0, 3).toUpperCase(),
            gameId,
            eloRating,
          },
        })
      )
    );
  }

  const [tlValo, fnc, sen, drx, loud, prx] = await upsertTeams(valorant.id, [
    ["Team Liquid", 1480],
    ["Fnatic", 1460],
    ["Sentinels", 1600],
    ["DRX", 1540],
    ["LOUD", 1580],
    ["Paper Rex", 1500],
  ]);
  const [t1, g2lol, jdg, geng, fnclol, mad] = await upsertTeams(lol.id, [
    ["T1", 1620],
    ["G2 Esports", 1520],
    ["JDG", 1560],
    ["Gen.G", 1590],
    ["Fnatic", 1480],
    ["MAD Lions", 1440],
  ]);
  const [navi, vitality, faze, g2cs, astralis, heroic] = await upsertTeams(csgo.id, [
    ["NAVI", 1610],
    ["Vitality", 1630],
    ["FaZe Clan", 1520],
    ["G2", 1490],
    ["Astralis", 1470],
    ["Heroic", 1530],
  ]);

  const valorantComp = await prisma.competition.upsert({
    where: { slug: "vct-champions-2026" },
    update: {},
    create: {
      slug: "vct-champions-2026",
      name: "VCT Champions 2026",
      gameId: valorant.id,
      isLive: true,
      startDate: hoursFromNow(-48),
    },
  });
  const lolComp = await prisma.competition.upsert({
    where: { slug: "lol-worlds-2026" },
    update: {},
    create: {
      slug: "lol-worlds-2026",
      name: "LoL Worlds 2026",
      gameId: lol.id,
      isLive: true,
      startDate: hoursFromNow(-48),
    },
  });
  const csgoComp = await prisma.competition.upsert({
    where: { slug: "iem-katowice-2026" },
    update: {},
    create: {
      slug: "iem-katowice-2026",
      name: "IEM Katowice 2026",
      gameId: csgo.id,
      isLive: true,
      startDate: hoursFromNow(-48),
    },
  });

  /**
   * Crée un match avec les cotes gelées à partir des Elo *au moment du
   * match*, puis, s'il est terminé, met à jour les Elo des deux équipes —
   * exactement le pipeline que suivra la synchronisation PandaScore.
   */
  async function createMatch(params: {
    id: string;
    competitionId: string;
    teamAId: string;
    teamBId: string;
    format: "BO1" | "BO3" | "BO5";
    scheduledAt: Date;
    status: "SCHEDULED" | "FINISHED";
    scoreA?: number;
    scoreB?: number;
  }) {
    const [teamA, teamB] = await Promise.all([
      prisma.team.findUniqueOrThrow({ where: { id: params.teamAId } }),
      prisma.team.findUniqueOrThrow({ where: { id: params.teamBId } }),
    ]);
    const { coteA, coteB } = computeCotes(teamA.eloRating, teamB.eloRating);

    const match = await prisma.match.upsert({
      where: { id: params.id },
      update: {},
      create: {
        id: params.id,
        competitionId: params.competitionId,
        teamAId: params.teamAId,
        teamBId: params.teamBId,
        format: params.format,
        scheduledAt: params.scheduledAt,
        status: params.status,
        scoreA: params.scoreA,
        scoreB: params.scoreB,
        coteA,
        coteB,
        eloProcessed: params.status === "FINISHED",
      },
    });

    if (params.status === "FINISHED" && params.scoreA !== undefined && params.scoreB !== undefined) {
      const aWon = params.scoreA > params.scoreB;
      const updated = updateElo(teamA.eloRating, teamB.eloRating, aWon);
      await Promise.all([
        prisma.team.update({ where: { id: teamA.id }, data: { eloRating: updated.ratingA } }),
        prisma.team.update({ where: { id: teamB.id }, data: { eloRating: updated.ratingB } }),
      ]);
    }

    return match;
  }

  // Matchs terminés (traités en premier : ils font évoluer les Elo avant que
  // les cotes des matchs à venir ne soient calculées)
  const finishedValo1 = await createMatch({
    id: "match-valo-finished-1",
    competitionId: valorantComp.id,
    teamAId: tlValo.id,
    teamBId: fnc.id,
    format: "BO3",
    scheduledAt: hoursFromNow(-24),
    status: "FINISHED",
    scoreA: 2,
    scoreB: 1,
  });
  const finishedLol1 = await createMatch({
    id: "match-lol-finished-1",
    competitionId: lolComp.id,
    teamAId: t1.id,
    teamBId: g2lol.id,
    format: "BO5",
    scheduledAt: hoursFromNow(-20),
    status: "FINISHED",
    scoreA: 3,
    scoreB: 2,
  });
  const finishedCsgo1 = await createMatch({
    id: "match-csgo-finished-1",
    competitionId: csgoComp.id,
    teamAId: navi.id,
    teamBId: vitality.id,
    format: "BO3",
    scheduledAt: hoursFromNow(-12),
    status: "FINISHED",
    scoreA: 1,
    scoreB: 2,
  });

  // Matchs à venir (pour tester Mes Pronos)
  await createMatch({
    id: "match-valo-scheduled-1",
    competitionId: valorantComp.id,
    teamAId: sen.id,
    teamBId: drx.id,
    format: "BO3",
    scheduledAt: hoursFromNow(6),
    status: "SCHEDULED",
  });
  await createMatch({
    id: "match-valo-scheduled-2",
    competitionId: valorantComp.id,
    teamAId: loud.id,
    teamBId: prx.id,
    format: "BO1",
    scheduledAt: hoursFromNow(30),
    status: "SCHEDULED",
  });
  await createMatch({
    id: "match-lol-scheduled-1",
    competitionId: lolComp.id,
    teamAId: jdg.id,
    teamBId: geng.id,
    format: "BO5",
    scheduledAt: hoursFromNow(8),
    status: "SCHEDULED",
  });
  await createMatch({
    id: "match-lol-scheduled-2",
    competitionId: lolComp.id,
    teamAId: fnclol.id,
    teamBId: mad.id,
    format: "BO3",
    scheduledAt: hoursFromNow(32),
    status: "SCHEDULED",
  });
  await createMatch({
    id: "match-csgo-scheduled-1",
    competitionId: csgoComp.id,
    teamAId: faze.id,
    teamBId: g2cs.id,
    format: "BO3",
    scheduledAt: hoursFromNow(10),
    status: "SCHEDULED",
  });
  await createMatch({
    id: "match-csgo-scheduled-2",
    competitionId: csgoComp.id,
    teamAId: astralis.id,
    teamBId: heroic.id,
    format: "BO1",
    scheduledAt: hoursFromNow(34),
    status: "SCHEDULED",
  });

  // Pronos de démo sur les matchs terminés, pour peupler le classement
  const predictionSeeds = [
    { userId: demoUser.id, matchId: finishedValo1.id, a: 2, b: 1, bonus: false },
    { userId: faker1.id, matchId: finishedValo1.id, a: 2, b: 0, bonus: false },
    { userId: faker2.id, matchId: finishedValo1.id, a: 1, b: 2, bonus: false },

    { userId: demoUser.id, matchId: finishedLol1.id, a: 3, b: 1, bonus: true },
    { userId: faker1.id, matchId: finishedLol1.id, a: 3, b: 2, bonus: false },
    { userId: faker2.id, matchId: finishedLol1.id, a: 2, b: 3, bonus: false },

    { userId: demoUser.id, matchId: finishedCsgo1.id, a: 1, b: 2, bonus: false },
    { userId: faker1.id, matchId: finishedCsgo1.id, a: 2, b: 1, bonus: false },
    { userId: faker2.id, matchId: finishedCsgo1.id, a: 0, b: 2, bonus: false },
  ];

  for (const p of predictionSeeds) {
    await prisma.prediction.upsert({
      where: { userId_matchId: { userId: p.userId, matchId: p.matchId } },
      update: {},
      create: {
        userId: p.userId,
        matchId: p.matchId,
        predictedScoreA: p.a,
        predictedScoreB: p.b,
        bonusActive: p.bonus,
      },
    });
  }

  console.log("Seed terminé. Compte de démo : demo@mpp.gg / password123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
