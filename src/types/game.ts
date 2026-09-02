export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'impossible';

export interface PlayerConfig {
  id: number;
  name: string;
  color: string; // Hex color code
  glowColor: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  isDisconnected?: boolean;
}

export interface CellData {
  row: number;
  col: number;
  orbs: number;
  playerId: number | null; // null if empty, otherwise PlayerConfig.id
  criticalMass: number;
}

export interface FlyingOrb {
  id: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  playerId: number;
  color: string;
  progress: number; // 0 to 1
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

export interface CascadeStep {
  explodingCells: { row: number; col: number; playerId: number; orbsExploded: number }[];
  flyingOrbs: { fromRow: number; fromCol: number; toRow: number; toCol: number; playerId: number }[];
  gridSnapshot: CellData[][];
  eliminatedPlayerIds: number[];
  isTerminal: boolean;
  winnerPlayerId: number | null;
}

export interface LastMoveData {
  row: number;
  col: number;
  playerId: number;
  color: string;
}

export interface MoveRecord {
  row: number;
  col: number;
  playerId: number;
  stepCount: number;
  capturedOrbsCount: number;
}

export interface BoardPreset {
  id: string;
  label: string;
  rows: number;
  cols: number;
}

export interface ThemeConfig {
  id: string;
  name: string;
  boardBg: string;
  gridLineColor: string;
  gridLineWidth: number;
  cellHoverColor: string;
  wallGlow: string;
  hudBg: string;
  textColor: string;
}

export interface GameStats {
  gamesPlayed: number;
  gamesWon: number;
  maxChainLength: number;
  totalExplosions: number;
  orbsCaptured: number;
  history: {
    date: string;
    winner: string;
    playersCount: number;
    turns: number;
    maxChain: number;
    vsAI: boolean;
    difficulty?: AIDifficulty;
  }[];
}

export interface PublicRoomSummary {
  roomCode: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  boardPreset: BoardPreset;
  themeId: string;
  confirmMoves: boolean;
  isGameInProgress: boolean;
  createdAt: number;
}

export interface ReconnectionSession {
  roomCode: string;
  isHost: boolean;
  playerName: string;
  playerIndex: number;
  sessionToken: string;
  boardPreset: BoardPreset;
  themeId: string;
  confirmMoves: boolean;
  timestamp: number;
}

export interface GameStateSnapshot {
  grid: CellData[][];
  activePlayerIndex: number;
  playerTurnCounts: Record<number, number>;
  eliminatedPlayerIds: number[];
  disconnectedPlayerIds: number[];
  lastMove: LastMoveData | null;
  turnsCount: number;
  maxChainLengthInGame: number;
  totalExplosionsInGame: number;
}

export interface MultiplayerMessage {
  type:
    | 'LOBBY_STATE'
    | 'START_GAME'
    | 'MAKE_MOVE'
    | 'EMOJI_REACTION'
    | 'CHAT_MESSAGE'
    | 'PLAYER_LEFT'
    | 'RESTART_GAME'
    | 'GUEST_JOIN'
    | 'RECONNECT_REQUEST'
    | 'SYNC_GAME_STATE'
    | 'KICK_PLAYER'
    | 'KICKED_BY_HOST'
    | 'PLAYER_DISCONNECTED'
    | 'PLAYER_RECONNECTED';
  senderId: string;
  payload: any;
}
