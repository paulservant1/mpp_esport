import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function RootPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const firstGame = await prisma.game.findFirst({ orderBy: { name: "asc" } });
  redirect(`/pronos/${firstGame?.slug ?? "valorant"}`);
}
