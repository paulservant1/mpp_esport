import { winProbability } from "./elo";

const EXACT_SCORE_BONUS = 20;
const COTE_MIN = 10;
const COTE_MAX = 150;
const ODDS_SCALE = 40;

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

function probabilityToPoints(probability: number): number {
  const raw = ODDS_SCALE / probability;
  return Math.round(Math.min(COTE_MAX, Math.max(COTE_MIN, raw)));
}

/**
 * Points at stake for each side of a match, derived from the teams' Elo
 * ratings: the underdog (lower win probability) is worth more points than
 * the favorite, so correctly calling an upset pays off more.
 */
export function computeCotes(
  ratingA: number,
  ratingB: number
): { coteA: number; coteB: number; probA: number } {
  const probA = winProbability(ratingA, ratingB);
  return {
    coteA: probabilityToPoints(probA),
    coteB: probabilityToPoints(1 - probA),
    probA,
  };
}

export function computePoints(params: {
  predictedScoreA: number;
  predictedScoreB: number;
  actualScoreA: number;
  actualScoreB: number;
  coteA: number;
  coteB: number;
  bonusActive: boolean;
}): number {
  const {
    predictedScoreA,
    predictedScoreB,
    actualScoreA,
    actualScoreB,
    coteA,
    coteB,
    bonusActive,
  } = params;

  const predictedWinnerIsA = predictedScoreA > predictedScoreB;
  const actualWinnerIsA = actualScoreA > actualScoreB;

  let points: number;
  if (predictedWinnerIsA !== actualWinnerIsA) {
    points = 0;
  } else {
    const cote = actualWinnerIsA ? coteA : coteB;
    const isExact = predictedScoreA === actualScoreA && predictedScoreB === actualScoreB;
    points = isExact ? cote + EXACT_SCORE_BONUS : cote;
  }

  return bonusActive ? points * 2 : points;
}
