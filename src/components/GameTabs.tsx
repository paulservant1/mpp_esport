"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Game = { id: string; slug: string; name: string; icon: string | null };

export default function GameTabs({ games }: { games: Game[] }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const section = segments[0] ?? "pronos";
  const activeSlug = segments[1];

  return (
    <div className="flex gap-2 overflow-x-auto px-4 py-3 bg-neutral-900 border-b border-neutral-800">
      {games.map((game) => {
        const isActive = game.slug === activeSlug;
        return (
          <Link
            key={game.id}
            href={`/${section}/${game.slug}`}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition ${
              isActive
                ? "bg-yellow-500 text-black"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
          >
            {game.icon ? `${game.icon} ` : ""}
            {game.name}
          </Link>
        );
      })}
    </div>
  );
}
