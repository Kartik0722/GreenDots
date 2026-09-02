import { CellData, PlayerConfig, AIDifficulty } from '../types/game';
import {
  getValidMoves,
  simulateMove,
  getNeighbors,
  countPlayerOrbs,
  countPlayerCells,
  getCriticalMass,
} from './gameLogic';

/**
 * Heuristic evaluation function for the Impossible AI.
 * Higher scores mean a stronger position for playerId.
 */
function evaluateBoardImpossible(
  grid: CellData[][],
  playerId: number,
  opponents: PlayerConfig[],
  turnCounts: Record<number, number>
): number {
  const rows = grid.length;
  const cols = grid[0].length;
  const orbCounts = countPlayerOrbs(grid);
  const cellCounts = countPlayerCells(grid);

  const myOrbs = orbCounts[playerId] || 0;
  const myCells = cellCounts[playerId] || 0;

  // If AI has 0 orbs and game has progressed, it's a loss
  if (myOrbs === 0 && (turnCounts[playerId] || 0) > 0) {
    return -1000000;
  }

  // Calculate opponents' total orbs & cells
  let totalEnemyOrbs = 0;
  let totalEnemyCells = 0;
  let activeEnemiesCount = 0;

  for (const opp of opponents) {
    const oppOrbs = orbCounts[opp.id] || 0;
    if (oppOrbs > 0) {
      totalEnemyOrbs += oppOrbs;
      totalEnemyCells += (cellCounts[opp.id] || 0);
      activeEnemiesCount++;
    }
  }

  // Win condition
  if (activeEnemiesCount === 0 && myOrbs > 0 && (turnCounts[playerId] || 0) > 0) {
    return 1000000;
  }

  let score = 0;

  // 1. Orb Advantage & Cell Control
  score += (myOrbs - totalEnemyOrbs) * 35;
  score += (myCells - totalEnemyCells) * 20;

  // 2. Positional Fortress & Critical Mass Analysis
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.playerId === null || cell.orbs === 0) continue;

      const isMe = cell.playerId === playerId;
      const isCorner = cell.criticalMass === 2;
      const isEdge = cell.criticalMass === 3;
      const isCritical = cell.orbs === cell.criticalMass - 1; // 1 step from explosion
      const neighbors = getNeighbors(r, c, rows, cols);

      // Check if this cell is threatened by any neighboring enemy at critical mass
      let isThreatened = false;

      for (const n of neighbors) {
        const neighborCell = grid[n.r][n.c];
        if (neighborCell.playerId !== null && neighborCell.playerId !== cell.playerId) {
          if (neighborCell.orbs === neighborCell.criticalMass - 1) {
            isThreatened = true;
          }
        }
      }

      if (isMe) {
        // Safe corner/edge control
        if (isCorner) {
          score += 45;
          if (isCritical) score += 30; // Primed corner is powerful
        } else if (isEdge) {
          score += 25;
          if (isCritical) score += 18;
        } else {
          score += 10;
        }

        // Primed cells create chain threats
        if (isCritical) {
          score += 20;
        }

        // Penalty if our cell is vulnerable to immediate enemy detonation
        if (isThreatened) {
          // If we are threatened, having many orbs in this cell is a severe liability
          score -= 60 + cell.orbs * 30;
        } else {
          // If safe and near critical mass, reward stability
          score += cell.orbs * 12;
        }
      } else {
        // Enemy cell
        if (isCorner) {
          score -= 45;
        } else if (isEdge) {
          score -= 25;
        }

        if (isThreatened) {
          // Enemy is threatened by our primed cells! Huge tactical advantage
          score += 55 + cell.orbs * 25;
        }
      }
    }
  }

  return score;
}

/**
 * Minimax algorithm with Alpha-Beta Pruning for Grandmaster/Impossible AI.
 */
function minimaxImpossible(
  grid: CellData[][],
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  aiPlayer: PlayerConfig,
  opponents: PlayerConfig[],
  turnCounts: Record<number, number>,
  allPlayers: PlayerConfig[]
): number {
  if (depth === 0) {
    return evaluateBoardImpossible(grid, aiPlayer.id, opponents, turnCounts);
  }

  const currentPlayer = isMaximizing ? aiPlayer : opponents[0];
  const validMoves = getValidMoves(grid, currentPlayer.id);

  if (validMoves.length === 0) {
    return evaluateBoardImpossible(grid, aiPlayer.id, opponents, turnCounts);
  }

  // Move ordering: Sort moves by quick heuristic (captures/corners first)
  validMoves.sort((a, b) => {
    const cmA = getCriticalMass(a.row, a.col, grid.length, grid[0].length);
    const cmB = getCriticalMass(b.row, b.col, grid.length, grid[0].length);
    return cmA - cmB; // Prioritize corners (2) and edges (3)
  });

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of validMoves) {
      const sim = simulateMove(grid, move.row, move.col, aiPlayer.id, turnCounts, allPlayers, 150);

      // Instant win
      if (sim.winnerId === aiPlayer.id) {
        return 999999 + depth * 1000;
      }

      const updatedTurns = { ...turnCounts, [aiPlayer.id]: (turnCounts[aiPlayer.id] || 0) + 1 };
      const evaluation = minimaxImpossible(
        sim.finalGrid,
        depth - 1,
        alpha,
        beta,
        false,
        aiPlayer,
        opponents,
        updatedTurns,
        allPlayers
      );

      maxEval = Math.max(maxEval, evaluation);
      alpha = Math.max(alpha, evaluation);
      if (beta <= alpha) {
        break; // Alpha-beta cutoff
      }
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    // Opponent move
    for (const move of validMoves) {
      const sim = simulateMove(grid, move.row, move.col, currentPlayer.id, turnCounts, allPlayers, 150);

      // Opponent wins
      if (sim.winnerId !== null && sim.winnerId !== aiPlayer.id) {
        return -999999 - depth * 1000;
      }

      const updatedTurns = { ...turnCounts, [currentPlayer.id]: (turnCounts[currentPlayer.id] || 0) + 1 };
      const evaluation = minimaxImpossible(
        sim.finalGrid,
        depth - 1,
        alpha,
        beta,
        true,
        aiPlayer,
        opponents,
        updatedTurns,
        allPlayers
      );

      minEval = Math.min(minEval, evaluation);
      beta = Math.min(beta, evaluation);
      if (beta <= alpha) {
        break; // Alpha-beta cutoff
      }
    }
    return minEval;
  }
}

/**
 * Main AI decision engine entry point.
 */
export function getAIMove(
  grid: CellData[][],
  aiPlayer: PlayerConfig,
  allPlayers: PlayerConfig[],
  turnCounts: Record<number, number>,
  difficulty: AIDifficulty
): { row: number; col: number } | null {
  const validMoves = getValidMoves(grid, aiPlayer.id);
  if (validMoves.length === 0) return null;

  const opponents = allPlayers.filter(p => p.id !== aiPlayer.id);
  const rows = grid.length;
  const cols = grid[0].length;

  // ===================== EASY =====================
  if (difficulty === 'easy') {
    // 25% chance to do a random corner, otherwise random valid move
    if (Math.random() < 0.25) {
      const corners = validMoves.filter(m => getCriticalMass(m.row, m.col, rows, cols) === 2);
      if (corners.length > 0) {
        return corners[Math.floor(Math.random() * corners.length)];
      }
    }
    return validMoves[Math.floor(Math.random() * validMoves.length)];
  }

  // ===================== MEDIUM =====================
  if (difficulty === 'medium') {
    let bestMove = validMoves[0];
    let bestScore = -Infinity;

    for (const move of validMoves) {
      const sim = simulateMove(grid, move.row, move.col, aiPlayer.id, turnCounts, allPlayers, 100);

      // Check instant win
      if (sim.winnerId === aiPlayer.id) {
        return move;
      }

      let score = 0;
      const cm = getCriticalMass(move.row, move.col, rows, cols);

      if (cm === 2) score += 30; // Corner
      else if (cm === 3) score += 15; // Edge

      score += sim.totalExplosions * 10;
      score += sim.eliminatedPlayers.length * 100;

      // Check danger: is neighbor enemy primed?
      const neighbors = getNeighbors(move.row, move.col, rows, cols);
      for (const n of neighbors) {
        const cell = grid[n.r][n.c];
        if (cell.playerId !== null && cell.playerId !== aiPlayer.id) {
          if (cell.orbs === cell.criticalMass - 1) {
            score -= 40; // Avoid walking into enemy trap
          }
        }
      }

      // Add a little randomness
      score += Math.random() * 5;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
    return bestMove;
  }

  // ===================== HARD =====================
  if (difficulty === 'hard') {
    let bestMove = validMoves[0];
    let bestScore = -Infinity;

    for (const move of validMoves) {
      const sim = simulateMove(grid, move.row, move.col, aiPlayer.id, turnCounts, allPlayers, 150);

      if (sim.winnerId === aiPlayer.id) {
        return move;
      }

      // 1-ply deep + heuristic
      const updatedTurns = { ...turnCounts, [aiPlayer.id]: (turnCounts[aiPlayer.id] || 0) + 1 };
      const score = evaluateBoardImpossible(sim.finalGrid, aiPlayer.id, opponents, updatedTurns) + Math.random() * 2;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
    return bestMove;
  }

  // ===================== IMPOSSIBLE (GRANDMASTER) =====================
  // 1. Instant Win Check & Critical Chain Reaction Simulation
  let bestMove = validMoves[0];
  let bestScore = -Infinity;

  // Search Depth: 2 plies on larger boards, 3 plies on small boards or late game
  const searchDepth = (rows * cols > 60) ? 2 : (validMoves.length < 20 ? 3 : 2);

  // Move ordering: evaluate high potential moves first
  const scoredCandidateMoves: { move: { row: number; col: number }; initialScore: number }[] = [];

  for (const move of validMoves) {
    const sim = simulateMove(grid, move.row, move.col, aiPlayer.id, turnCounts, allPlayers, 200);

    // Instant Win condition -> Play it immediately!
    if (sim.winnerId === aiPlayer.id) {
      return move;
    }

    const cm = getCriticalMass(move.row, move.col, rows, cols);
    let initialScore = 0;
    if (cm === 2) initialScore += 40; // Corner dominance
    else if (cm === 3) initialScore += 20; // Edge
    initialScore += sim.totalExplosions * 15;
    initialScore += sim.eliminatedPlayers.length * 200;

    scoredCandidateMoves.push({ move, initialScore });
  }

  // Sort candidate moves in descending order of initialScore
  scoredCandidateMoves.sort((a, b) => b.initialScore - a.initialScore);

  let alpha = -Infinity;
  const beta = Infinity;

  for (const candidate of scoredCandidateMoves) {
    const move = candidate.move;
    const sim = simulateMove(grid, move.row, move.col, aiPlayer.id, turnCounts, allPlayers, 200);

    const updatedTurns = { ...turnCounts, [aiPlayer.id]: (turnCounts[aiPlayer.id] || 0) + 1 };

    // Minimax search
    const moveScore = minimaxImpossible(
      sim.finalGrid,
      searchDepth - 1,
      alpha,
      beta,
      false,
      aiPlayer,
      opponents,
      updatedTurns,
      allPlayers
    );

    if (moveScore > bestScore) {
      bestScore = moveScore;
      bestMove = move;
    }

    alpha = Math.max(alpha, bestScore);
  }

  return bestMove;
}
