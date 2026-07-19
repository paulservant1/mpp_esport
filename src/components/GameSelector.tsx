import { prisma } from "@/lib/prisma";
import GameTabs from "./GameTabs";

export default async function GameSelector() {
  const games = await prisma.game.findMany({ orderBy: { name: "asc" } });
  return <GameTabs games={games} />;
}
