import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function ResultatsIndex() {
  const firstGame = await prisma.game.findFirst({ orderBy: { name: "asc" } });
  redirect(`/resultats/${firstGame?.slug ?? "valorant"}`);
}
