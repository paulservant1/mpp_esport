/**
 * Exécuté une seule fois à chaque (re)démarrage du serveur Next.js (pas à
 * chaque rechargement à chaud en dev). On lance la synchro PandaScore en
 * tâche de fond pour que les données soient à jour sans action manuelle,
 * sans retarder la disponibilité du serveur (on ne l'attend pas).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { syncAllGames } = await import("@/lib/pandascoreSync");

  void (async () => {
    console.log("[sync] Synchronisation PandaScore au démarrage…");
    const results = await syncAllGames();
    for (const result of results) {
      if (result.status === "ok") {
        console.log(
          `[sync] ${result.gameSlug} : ${result.pastImported} terminés, ${result.upcomingImported} à venir`
        );
      } else {
        console.error(`[sync] ${result.gameSlug} a échoué : ${result.error}`);
      }
    }
  })();
}
