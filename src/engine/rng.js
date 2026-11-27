import { SHAPES, COLORS } from './shapes';
import { GRID_SIZE, canPlace, placePiece, clearLines } from './gridLogic';

// Mulberry32 deterministic PRNG
export function createRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBoardFillRatio(grid) {
  let filled = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] !== null) filled += 1;
    }
  }
  return filled / (GRID_SIZE * GRID_SIZE);
}

function isSingleBlock(shape) {
  return shape.length === 1 && shape[0].length === 1;
}

// Finds valid placements for a shape, separating line-clearing moves from normal moves
function analyzeShapeOnGrid(grid, shape) {
  const clearingMoves = [];
  const normalMoves = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (canPlace(grid, shape, r, c)) {
        const { newGrid: placed } = placePiece(grid, shape, r, c, '#fff');
        const { newGrid: afterClear, clearedCount } = clearLines(placed);

        if (clearedCount > 0) {
          clearingMoves.push({ nextGrid: afterClear, clearedCount });
        } else {
          normalMoves.push({ nextGrid: afterClear, clearedCount: 0 });
        }
      }
    }
  }

  return { clearingMoves, normalMoves };
}

/**
 * Generates a 3-piece tray.
 * When `grid` is provided, guarantees at least one valid 3-piece solution
 * exists on the current board and biases toward line-clearing shapes.
 */
export function generateTray(rng, grid = null) {
  // Fallback: pure random (used only if no grid is passed)
  if (!grid) {
    return Array.from({ length: 3 }, () => ({
      id: `p-${Math.floor(rng() * 1e9)}`,
      shape: SHAPES[Math.floor(rng() * SHAPES.length)],
      color: COLORS[Math.floor(rng() * COLORS.length)],
    }));
  }

  let simGrid = grid.map((row) => [...row]);
  const chosenShapes = [];

  for (let i = 0; i < 3; i++) {
    const fillRatio = getBoardFillRatio(simGrid);
    const clearingCandidates = [];
    const normalCandidates = [];

    for (const shape of SHAPES) {
      const { clearingMoves, normalMoves } = analyzeShapeOnGrid(simGrid, shape);
      if (clearingMoves.length > 0) {
        clearingCandidates.push({ shape, moves: clearingMoves });
      } else if (normalMoves.length > 0) {
        normalCandidates.push({ shape, moves: normalMoves });
      }
    }

    // Stronger chance to offer a line-clearing shape as the board gets fuller
    const clearBias = fillRatio > 0.45 ? 0.8 : 0.5;
    let picked = null;

    if (clearingCandidates.length > 0 && rng() < clearBias) {
      picked =
        clearingCandidates[Math.floor(rng() * clearingCandidates.length)];
    } else if (normalCandidates.length > 0) {
      // Avoid spamming 1x1 single blocks unless no other shape fits
      const nonSingle = normalCandidates.filter((c) => !isSingleBlock(c.shape));
      const pool =
        nonSingle.length > 0 && rng() < 0.85 ? nonSingle : normalCandidates;
      picked = pool[Math.floor(rng() * pool.length)];
    } else if (clearingCandidates.length > 0) {
      picked =
        clearingCandidates[Math.floor(rng() * clearingCandidates.length)];
    }

    if (picked) {
      chosenShapes.push(picked.shape);
      // Advance the simulated board so the next piece accounts for clears
      const move = picked.moves[Math.floor(rng() * picked.moves.length)];
      simGrid = move.nextGrid;
    } else {
      // Board is completely locked—pick any random shape
      chosenShapes.push(SHAPES[Math.floor(rng() * SHAPES.length)]);
    }
  }

  // Shuffle the 3 pieces so the player has to spot the right placement order
  for (let i = chosenShapes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosenShapes[i], chosenShapes[j]] = [chosenShapes[j], chosenShapes[i]];
  }

  return chosenShapes.map((shape) => ({
    id: `p-${Math.floor(rng() * 1e9)}`,
    shape,
    color: COLORS[Math.floor(rng() * COLORS.length)],
  }));
}