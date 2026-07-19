const K_FACTOR = 32;

/** Probability that A beats B, from the standard Elo logistic curve. */
export function winProbability(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

export function updateElo(
  ratingA: number,
  ratingB: number,
  aWon: boolean
): { ratingA: number; ratingB: number } {
  const expectedA = winProbability(ratingA, ratingB);
  const scoreA = aWon ? 1 : 0;

  return {
    ratingA: ratingA + K_FACTOR * (scoreA - expectedA),
    ratingB: ratingB + K_FACTOR * (1 - scoreA - (1 - expectedA)),
  };
}
