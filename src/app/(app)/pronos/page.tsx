import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function PronosIndex() {
  const firstGame = await prisma.game.findFirst({ orderBy: { name: "asc" } });
  redirect(`/pronos/${firstGame?.slug ?? "valorant"}`);
}
