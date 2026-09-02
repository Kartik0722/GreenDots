import { CellData, CascadeStep, PlayerConfig } from '../types/game';

export function getCriticalMass(row: number, col: number, rows: number, cols: number): number {
  const isTopOrBottom = row === 0 || row === rows - 1;
  const isLeftOrRight = col === 0 || col === cols - 1;

  if (isTopOrBottom && isLeftOrRight) {
    return 2; // Corner
  }
  if (isTopOrBottom || isLeftOrRight) {
    return 3; // Edge
  }
  return 4; // Interior
}

export function createEmptyGrid(rows: number, cols: number): CellData[][] {
  const grid: CellData[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: CellData[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        row: r,
        col: c,
        orbs: 0,
        playerId: null,
        criticalMass: getCriticalMass(r, c, rows, cols),
      });
    }
    grid.push(row);
  }
  return grid;
}

export function cloneGrid(grid: CellData[][]): CellData[][] {
  return grid.map(row =>
    row.map(cell => ({
      ...cell,
    }))
  );
}

export function getNeighbors(row: number, col: number, rows: number, cols: number): { r: number; c: number }[] {
  const neighbors: { r: number; c: number }[] = [];
  if (row > 0) neighbors.push({ r: row - 1, c: col });
  if (row < rows - 1) neighbors.push({ r: row + 1, c: col });
  if (col > 0) neighbors.push({ r: row, c: col - 1 });
  if (col < cols - 1) neighbors.push({ r: row, c: col + 1 });
  return neighbors;
}

export function isValidMove(grid: CellData[][], row: number, col: number, playerId: number): boolean {
  if (row < 0 || row >= grid.length || col < 0 || col >= grid[0].length) {
    return false;
  }
  const cell = grid[row][col];
  return cell.playerId === null || cell.playerId === playerId || cell.orbs === 0;
}

export function getValidMoves(grid: CellData[][], playerId: number): { row: number; col: number }[] {
  const moves: { row: number; col: number }[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (isValidMove(grid, r, c, playerId)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}

export function countPlayerOrbs(grid: CellData[][]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const cell = grid[r][c];
      if (cell.playerId !== null && cell.orbs > 0) {
        counts[cell.playerId] = (counts[cell.playerId] || 0) + cell.orbs;
      }
    }
  }
  return counts;
}

export function countPlayerCells(grid: CellData[][]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const cell = grid[r][c];
      if (cell.playerId !== null && cell.orbs > 0) {
        counts[cell.playerId] = (counts[cell.playerId] || 0) + 1;
      }
    }
  }
  return counts;
}

export interface SimulationResult {
  finalGrid: CellData[][];
  steps: CascadeStep[];
  eliminatedPlayers: number[];
  winnerId: number | null;
  totalExplosions: number;
}

export function simulateMove(
  initialGrid: CellData[][],
  row: number,
  col: number,
  activePlayerId: number,
  playerTurnCounts: Record<number, number>,
  activePlayersList: PlayerConfig[],
  maxIterations: number = 300,
  previouslyEliminatedPlayers: number[] = []
): SimulationResult {
  const rows = initialGrid.length;
  const cols = initialGrid[0].length;
  let currentGrid = cloneGrid(initialGrid);

  // Apply initial placement
  const targetCell = currentGrid[row][col];
  targetCell.orbs += 1;
  targetCell.playerId = activePlayerId;

  const steps: CascadeStep[] = [];
  const eliminatedPlayers: number[] = [...previouslyEliminatedPlayers];
  let totalExplosions = 0;
  let winnerId: number | null = null;

  // Track turns taken
  const updatedTurns = { ...playerTurnCounts };
  updatedTurns[activePlayerId] = (updatedTurns[activePlayerId] || 0) + 1;

  let iteration = 0;

  while (iteration < maxIterations) {
    iteration++;

    // Find all cells that have reached or exceeded critical mass
    const explodingCells: { row: number; col: number; playerId: number; orbsExploded: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = currentGrid[r][c];
        if (cell.orbs >= cell.criticalMass && cell.playerId !== null) {
          explodingCells.push({
            row: r,
            col: c,
            playerId: cell.playerId,
            orbsExploded: cell.criticalMass,
          });
        }
      }
    }

    if (explodingCells.length === 0) {
      // Board is stable
      break;
    }

    totalExplosions += explodingCells.length;

    // Create next grid state for this cascade step
    const nextGrid = cloneGrid(currentGrid);
    const flyingOrbs: { fromRow: number; fromCol: number; toRow: number; toCol: number; playerId: number }[] = [];

    // Deduct exploding orbs
    for (const exp of explodingCells) {
      const cell = nextGrid[exp.row][exp.col];
      cell.orbs -= exp.orbsExploded;
      if (cell.orbs <= 0) {
        cell.orbs = 0;
        cell.playerId = null;
      }
    }

    // Add orbs to neighboring cells
    for (const exp of explodingCells) {
      const neighbors = getNeighbors(exp.row, exp.col, rows, cols);
      for (const n of neighbors) {
        flyingOrbs.push({
          fromRow: exp.row,
          fromCol: exp.col,
          toRow: n.r,
          toCol: n.c,
          playerId: exp.playerId,
        });

        const target = nextGrid[n.r][n.c];
        target.orbs += 1;
        target.playerId = exp.playerId; // Converts ownership
      }
    }

    currentGrid = nextGrid;

    // Check for player eliminations during this cascade wave
    const orbCounts = countPlayerOrbs(currentGrid);
    const stepEliminated: number[] = [];

    for (const player of activePlayersList) {
      const turns = updatedTurns[player.id] || 0;
      const count = orbCounts[player.id] || 0;
      if (turns > 0 && count === 0 && !eliminatedPlayers.includes(player.id)) {
        eliminatedPlayers.push(player.id);
        stepEliminated.push(player.id);
      }
    }

    // Check for victory during cascade
    const remainingPlayers = activePlayersList.filter(p => !eliminatedPlayers.includes(p.id));
    const allPlayedAtLeastOnce = activePlayersList.every(p => (updatedTurns[p.id] || 0) > 0);

    if (allPlayedAtLeastOnce && remainingPlayers.length === 1) {
      winnerId = remainingPlayers[0].id;
    }

    steps.push({
      explodingCells,
      flyingOrbs,
      gridSnapshot: cloneGrid(currentGrid),
      eliminatedPlayerIds: stepEliminated,
      isTerminal: winnerId !== null,
      winnerPlayerId: winnerId,
    });

    if (winnerId !== null) {
      break;
    }
  }

  // Always perform final comprehensive elimination & victory check on finalGrid
  const finalOrbCounts = countPlayerOrbs(currentGrid);
  for (const player of activePlayersList) {
    const turns = updatedTurns[player.id] || 0;
    const count = finalOrbCounts[player.id] || 0;
    if (turns > 0 && count === 0 && !eliminatedPlayers.includes(player.id)) {
      eliminatedPlayers.push(player.id);
    }
  }

  const finalRemaining = activePlayersList.filter(p => !eliminatedPlayers.includes(p.id));
  const allPlayedAtLeastOnce = activePlayersList.every(p => (updatedTurns[p.id] || 0) > 0);

  if (allPlayedAtLeastOnce && finalRemaining.length === 1) {
    winnerId = finalRemaining[0].id;
  }

  return {
    finalGrid: currentGrid,
    steps,
    eliminatedPlayers,
    winnerId,
    totalExplosions,
  };
}
