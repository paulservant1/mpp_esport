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
    { label: "Pronos", icon: "🎯", href: `/pronos/${currentSlug}`, match: "pronos" },
    { label: "Résultats", icon: "📊", href: `/resultats/${currentSlug}`, match: "resultats" },
    { label: "Classement", icon: "🏆", href: `/classement/${currentSlug}`, match: "classement" },
    { label: "Ligues", icon: "👥", href: "/ligues", match: "ligues" },
    { label: "Profil", icon: "👤", href: "/profil", match: "profil" },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 bg-neutral-900 border-t border-neutral-800 z-10">
      <div className="max-w-md mx-auto flex items-center justify-between px-1 py-2">
        {items.map((item) => {
          const isActive = activeSection === item.match;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[11px] transition-colors ${
                isActive ? "bg-neutral-800 text-yellow-400" : "text-neutral-400"
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
