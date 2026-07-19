"use client";

import { signOut } from "next-auth/react";

export default function TopBar({ userName }: { userName: string }) {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-yellow-600 to-yellow-500 text-black">
      <span className="font-black text-lg tracking-wide">MPP ESPORT</span>
      <div className="flex items-center gap-3 text-sm font-medium">
        <span>{userName}</span>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="underline underline-offset-2"
        >
          Déconnexion
        </button>
      </div>
    </header>
  );
}
