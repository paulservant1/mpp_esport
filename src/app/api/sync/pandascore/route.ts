import { NextResponse } from "next/server";
import { syncGame, SYNCABLE_GAME_SLUGS } from "@/lib/pandascoreSync";

export async function POST(request: Request) {
  const secret = process.env.SYNC_SECRET;
  if (secret) {
    const provided = request.headers.get("x-sync-secret");
    if (provided !== secret) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
  }

  try {
    const results = [];
    for (const gameSlug of SYNCABLE_GAME_SLUGS) {
      results.push(await syncGame(gameSlug));
    }
    return NextResponse.json({ results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
