const EXACT_SCORE_BONUS = 20;
const COTE_MIN = 10;
const COTE_MAX = 150;

const FORMAT_WINS: Record<string, number> = { BO1: 1, BO3: 2, BO5: 3 };

export function isValidSeriesScore(format: string, scoreA: number, scoreB: number): boolean {
  const winsNeeded = FORMAT_WINS[format];
  if (!winsNeeded) return false;
  if (scoreA < 0 || scoreB < 0) return false;
  if (scoreA === scoreB) return false;
  const max = Math.max(scoreA, scoreB);
  const min = Math.min(scoreA, scoreB);
  return max === winsNeeded && min < winsNeeded;
}

/**
 * FNV-1a: small changes in the seed (e.g. matchId "...-1" vs "...-2") must
 * still spread across the whole hash, unlike a plain polynomial rolling hash
 * where trailing-character changes barely move the result.
 */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic pseudo-random "cote" per (user, match) so it's stable across
 * requests without needing to persist a separate odds table.
 */
export function generateCote(userId: string, matchId: string): number {
  const hash = fnv1a(`${userId}:${matchId}`);
  const normalized = (hash % 1000) / 1000;
  return COTE_MIN + Math.round(normalized * (COTE_MAX - COTE_MIN));
}

export function computePoints(params: {
  predictedScoreA: number;
  predictedScoreB: number;
  actualScoreA: number;
  actualScoreB: number;
  cote: number;
  bonusActive: boolean;
}): number {
  const { predictedScoreA, predictedScoreB, actualScoreA, actualScoreB, cote, bonusActive } =
    params;

  const predictedWinnerIsA = predictedScoreA > predictedScoreB;
  const actualWinnerIsA = actualScoreA > actualScoreB;

  let points: number;
  if (predictedWinnerIsA !== actualWinnerIsA) {
    points = 0;
  } else if (predictedScoreA === actualScoreA && predictedScoreB === actualScoreB) {
    points = cote + EXACT_SCORE_BONUS;
  } else {
    points = cote;
  }

  return bonusActive ? points * 2 : points;
}
