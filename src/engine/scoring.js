const HIGH_SCORE_KEY = 'bbmp_high_score';

export function getHighScore() {
  try {
    const saved = localStorage.getItem(HIGH_SCORE_KEY);
    return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score) {
  const currentBest = getHighScore();
  if (score > currentBest) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(score));
    } catch {
      // Ignore storage restrictions
    }
    return { highScore: score, isNewBest: true };
  }
  return { highScore: currentBest, isNewBest: false };
}

/**
 * Calculates points for a single move:
 * - 10 pts per placed block
 * - Multi-line bonus (1 line = 1x, 2 lines = 1.5x, 3 lines = 2.2x, 4+ lines = 3x)
 * - Combo streak bonus scales every consecutive clear
 */
export function calculateMoveScore({ blocksPlaced, clearedCount, currentCombo }) {
  const placementPoints = blocksPlaced * 10;

  if (clearedCount === 0) {
    return {
      pointsAdded: placementPoints,
      nextCombo: 0,
      label: null,
      sublabel: null,
    };
  }

  const nextCombo = currentCombo + 1;
  const multiLineFactor =
    clearedCount === 1
      ? 1
      : clearedCount === 2
      ? 1.5
      : clearedCount === 3
      ? 2.2
      : 3;

  const linePoints = Math.round(clearedCount * 100 * multiLineFactor * nextCombo);
  const pointsAdded = placementPoints + linePoints;

  let label = `+${pointsAdded}`;
  let sublabel = null;

  if (clearedCount >= 4) sublabel = 'MEGA CLEAR!';
  else if (clearedCount === 3) sublabel = 'TRIPLE CLEAR!';
  else if (clearedCount === 2) sublabel = 'DOUBLE CLEAR!';

  if (nextCombo >= 2) {
    sublabel = sublabel
      ? `${sublabel} • COMBO ×${nextCombo}`
      : `COMBO ×${nextCombo}!`;
  }

  return {
    pointsAdded,
    nextCombo,
    label,
    sublabel,
  };
}