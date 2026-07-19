"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const DEFAULT_GAME_SLUG = "valorant";

export default function BottomNav() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const currentSlug = segments[1] ?? DEFAULT_GAME_SLUG;
  const activeSection = segments[0];

  const items = [
    { label: "Mes Pronos", href: `/pronos/${currentSlug}`, match: "pronos" },
    { label: "Résultats", href: `/resultats/${currentSlug}`, match: "resultats" },
    { label: "Classement", href: `/classement/${currentSlug}`, match: "classement" },
    { label: "Profil", href: "/profil", match: "profil" },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 bg-neutral-900 border-t border-neutral-800 flex justify-around py-2 z-10">
      {items.map((item) => {
        const isActive = activeSection === item.match;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center text-xs px-3 py-1 rounded ${
              isActive ? "text-yellow-400" : "text-neutral-400"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
