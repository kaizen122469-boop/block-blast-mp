import { GARBAGE_COLOR } from './shapes';

export const GRID_SIZE = 8;

export function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

export function canPlace(grid, shape, startRow, startCol) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[0].length; c++) {
      if (shape[r][c] === 1) {
        const nr = startRow + r;
        const nc = startCol + c;
        if (
          nr < 0 ||
          nr >= GRID_SIZE ||
          nc < 0 ||
          nc >= GRID_SIZE ||
          grid[nr][nc] !== null
        ) {
          return false;
        }
      }
    }
  }
  return true;
}

export function placePiece(grid, shape, startRow, startCol, color) {
  const newGrid = grid.map((row) => [...row]);
  let blocksPlaced = 0;

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[0].length; c++) {
      if (shape[r][c] === 1) {
        newGrid[startRow + r][startCol + c] = color;
        blocksPlaced += 1;
      }
    }
  }

  return { newGrid, blocksPlaced };
}

export function clearLines(grid) {
  const fullRows = [];
  const fullCols = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every((cell) => cell !== null)) {
      fullRows.push(r);
    }
  }

  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) fullCols.push(c);
  }

  const clearedCount = fullRows.length + fullCols.length;
  if (clearedCount === 0) {
    return { newGrid: grid, clearedCount: 0, fullRows: [], fullCols: [] };
  }

  const newGrid = grid.map((row) => [...row]);
  fullRows.forEach((r) => {
    for (let c = 0; c < GRID_SIZE; c++) newGrid[r][c] = null;
  });
  fullCols.forEach((c) => {
    for (let r = 0; r < GRID_SIZE; r++) newGrid[r][c] = null;
  });

  return { newGrid, clearedCount, fullRows, fullCols };
}

// Highlights rows/cols that will clear if the dragged piece is dropped here
export function getClearPreview(grid, shape, startRow, startCol) {
  if (!canPlace(grid, shape, startRow, startCol)) {
    return { rows: [], cols: [] };
  }
  const { newGrid } = placePiece(grid, shape, startRow, startCol, '#fff');
  const { fullRows, fullCols } = clearLines(newGrid);
  return { rows: fullRows, cols: fullCols };
}

export function hasAnyValidMove(grid, tray) {
  const activePieces = tray.filter(Boolean);
  if (activePieces.length === 0) return true;

  for (const piece of activePieces) {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (canPlace(grid, piece.shape, r, c)) return true;
      }
    }
  }
  return false;
}

// Drops gray locked blocks onto empty cells (used in 1v1 Attack)
export function addGarbageBlocks(grid, count, rng = Math.random) {
  const newGrid = grid.map((row) => [...row]);
  const emptyCells = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (newGrid[r][c] === null) emptyCells.push([r, c]);
    }
  }

  for (let i = 0; i < count && emptyCells.length > 0; i++) {
    const idx = Math.floor(rng() * emptyCells.length);
    const [r, c] = emptyCells.splice(idx, 1)[0];
    newGrid[r][c] = GARBAGE_COLOR;
  }

  return newGrid;
}