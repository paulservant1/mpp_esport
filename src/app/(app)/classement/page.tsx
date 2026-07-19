import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function ClassementIndex() {
  const firstGame = await prisma.game.findFirst({ orderBy: { name: "asc" } });
  redirect(`/classement/${firstGame?.slug ?? "valorant"}`);
}
