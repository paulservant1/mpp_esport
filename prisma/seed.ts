import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/index.js";

const prisma = new PrismaClient();

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function main() {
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

  async function upsertTeams(gameId: string, names: string[]) {
    return Promise.all(
      names.map((name) =>
        prisma.team.upsert({
          where: { id: `${gameId}-${name}` },
          update: {},
          create: {
            id: `${gameId}-${name}`,
            name,
            shortName: name.slice(0, 3).toUpperCase(),
            gameId,
          },
        })
      )
    );
  }

  const [tlValo, fnc, sen, drx, loud, prx] = await upsertTeams(valorant.id, [
    "Team Liquid",
    "Fnatic",
    "Sentinels",
    "DRX",
    "LOUD",
    "Paper Rex",
  ]);
  const [t1, g2lol, jdg, geng, fnclol, mad] = await upsertTeams(lol.id, [
    "T1",
    "G2 Esports",
    "JDG",
    "Gen.G",
    "Fnatic",
    "MAD Lions",
  ]);
  const [navi, vitality, faze, g2cs, astralis, heroic] = await upsertTeams(csgo.id, [
    "NAVI",
    "Vitality",
    "FaZe Clan",
    "G2",
    "Astralis",
    "Heroic",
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
    return prisma.match.upsert({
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
      },
    });
  }

  // Matchs terminés (pour tester Résultats / Classement)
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
    { userId: demoUser.id, matchId: finishedValo1.id, a: 2, b: 1, cote: 60, bonus: false },
    { userId: faker1.id, matchId: finishedValo1.id, a: 2, b: 0, cote: 45, bonus: false },
    { userId: faker2.id, matchId: finishedValo1.id, a: 1, b: 2, cote: 90, bonus: false },

    { userId: demoUser.id, matchId: finishedLol1.id, a: 3, b: 1, cote: 55, bonus: true },
    { userId: faker1.id, matchId: finishedLol1.id, a: 3, b: 2, cote: 70, bonus: false },
    { userId: faker2.id, matchId: finishedLol1.id, a: 2, b: 3, cote: 40, bonus: false },

    { userId: demoUser.id, matchId: finishedCsgo1.id, a: 1, b: 2, cote: 80, bonus: false },
    { userId: faker1.id, matchId: finishedCsgo1.id, a: 2, b: 1, cote: 65, bonus: false },
    { userId: faker2.id, matchId: finishedCsgo1.id, a: 0, b: 2, cote: 50, bonus: false },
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
        cote: p.cote,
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
