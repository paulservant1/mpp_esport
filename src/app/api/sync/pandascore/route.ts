import { NextResponse } from "next/server";
import { syncAllGames } from "@/lib/pandascoreSync";

export async function POST(request: Request) {
  const secret = process.env.SYNC_SECRET;
  if (secret) {
    const provided = request.headers.get("x-sync-secret");
    if (provided !== secret) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
  }

  const results = await syncAllGames();
  return NextResponse.json({ results });
}
