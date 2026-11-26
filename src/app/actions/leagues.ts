"use server";

import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

function generateInviteCode(): string {
  return randomBytes(5).toString("hex").toUpperCase();
}

export async function createLeague(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Non authentifié");

  const name = (formData.get("name") as string)?.trim();
  const competitionId = formData.get("competitionId") as string;

  if (!name || name.length < 2) throw new Error("Nom de ligue invalide");

  const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
  if (!competition) throw new Error("Compétition introuvable");

  let league;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      league = await prisma.league.create({
        data: {
          name,
          competitionId,
          ownerId: session.user.id,
          inviteCode: generateInviteCode(),
          members: { create: { userId: session.user.id } },
        },
      });
      break;
    } catch {
      // Collision improbable sur le code d'invitation : on réessaie.
    }
  }
  if (!league) throw new Error("Impossible de créer la ligue, réessaie");

  redirect(`/ligues/${league.id}`);
}

export async function joinLeague(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Non authentifié");

  const inviteCode = (formData.get("inviteCode") as string)?.trim().toUpperCase();
  if (!inviteCode) throw new Error("Code d'invitation invalide");

  const league = await prisma.league.findUnique({ where: { inviteCode } });
  if (!league) throw new Error("Aucune ligue ne correspond à ce code");

  await prisma.leagueMembership.upsert({
    where: { leagueId_userId: { leagueId: league.id, userId: session.user.id } },
    update: {},
    create: { leagueId: league.id, userId: session.user.id },
  });

  redirect(`/ligues/${league.id}`);
}

export async function leaveLeague(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Non authentifié");

  const leagueId = formData.get("leagueId") as string;
  const league = await prisma.league.findUnique({ where: { id: leagueId } });
  if (!league) throw new Error("Ligue introuvable");

  if (league.ownerId === session.user.id) {
    throw new Error("Le créateur ne peut pas quitter sa propre ligue");
  }

  await prisma.leagueMembership.delete({
    where: { leagueId_userId: { leagueId, userId: session.user.id } },
  });

  redirect("/ligues");
}
