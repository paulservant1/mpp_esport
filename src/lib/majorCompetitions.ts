/**
 * PandaScore remonte toutes les ligues, y compris de nombreuses compétitions
 * mineures/régionales de tier 3-4. On ne garde ici que les grosses
 * compétitions par mots-clés (insensible à la casse) pour ne pas noyer
 * l'utilisateur. À ajuster librement si un nom de ligue majeure manque ou si
 * PandaScore la nomme différemment.
 */
export const MAJOR_COMPETITION_KEYWORDS: Record<string, string[]> = {
  valorant: [
    "VCT",
    "VCL",
    "Champions Tour",
    "Masters",
    "Champions",
    "Game Changers",
    "Challengers",
    "Ascension",
    "Kickoff",
    "Convergence",
  ],
  lol: [
    "Worlds",
    "LEC",
    "LCS",
    "LCK",
    "LPL",
    "MSI",
    "Mid-Season Invitational",
    "Champions Korea",
  ],
  csgo: ["IEM", "ESL Pro League", "BLAST", "Major", "PGL", "CCT"],
};

export function isMajorCompetition(gameSlug: string, competitionName: string): boolean {
  const keywords = MAJOR_COMPETITION_KEYWORDS[gameSlug];
  if (!keywords) return true;
  const name = competitionName.toLowerCase();
  return keywords.some((keyword) => name.includes(keyword.toLowerCase()));
}
