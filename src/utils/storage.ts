import { GameStats } from '../types/game';

const STATS_STORAGE_KEY = 'chain_reaction_stats_v1';

export const DEFAULT_STATS: GameStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  maxChainLength: 0,
  totalExplosions: 0,
  orbsCaptured: 0,
  history: [],
};

export function loadGameStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveGameStats(stats: GameStats): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error('Failed to save stats', e);
  }
}

export function recordGameResult(
  winnerName: string,
  playersCount: number,
  turns: number,
  maxChain: number,
  totalExp: number,
  isUserWinner: boolean,
  vsAI: boolean,
  aiDifficulty?: any
): GameStats {
  const current = loadGameStats();
  const updated: GameStats = {
    gamesPlayed: current.gamesPlayed + 1,
    gamesWon: current.gamesWon + (isUserWinner ? 1 : 0),
    maxChainLength: Math.max(current.maxChainLength, maxChain),
    totalExplosions: current.totalExplosions + totalExp,
    orbsCaptured: current.orbsCaptured,
    history: [
      {
        date: new Date().toISOString(),
        winner: winnerName,
        playersCount,
        turns,
        maxChain,
        vsAI,
        difficulty: aiDifficulty,
      },
      ...current.history.slice(0, 29), // keep last 30 games
    ],
  };

  saveGameStats(updated);
  return updated;
}
