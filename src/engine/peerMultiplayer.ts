import Peer, { DataConnection } from 'peerjs';
import {
  PlayerConfig,
  BoardPreset,
  PublicRoomSummary,
  ReconnectionSession,
  GameStateSnapshot,
} from '../types/game';
import { DEFAULT_PLAYER_COLORS } from '../constants/themes';
import { globalRoomDirectory } from './globalRoomDirectory';

export interface LobbyPlayer extends PlayerConfig {
  peerId?: string;
  isReady: boolean;
  sessionToken?: string;
  isDisconnected?: boolean;
}

export interface LobbyState {
  roomCode: string;
  hostId: string;
  maxPlayers: number;
  players: LobbyPlayer[];
  boardPreset: BoardPreset;
  themeId: string;
  confirmMoves: boolean;
  isGameInProgress: boolean;
  isPublic: boolean;
  createdAt: number;
}

export interface ChatItem {
  id: string;
  senderName: string;
  senderColor: string;
  text: string;
  time: string;
}

export interface EmojiReaction {
  id: string;
  senderName: string;
  emoji: string;
}

type LobbyUpdateCallback = (lobby: LobbyState, myPlayerIndex: number) => void;
type MoveCallback = (row: number, col: number, playerId: number) => void;
type GameStartCallback = (lobby: LobbyState, myPlayerIndex: number) => void;
type SyncGameStateCallback = (lobby: LobbyState, gameState: GameStateSnapshot, myPlayerIndex: number) => void;
type GetGameStateSnapshotCallback = () => GameStateSnapshot | null;
type PlayerDisconnectedCallback = (playerId: number) => void;
type PlayerReconnectedCallback = (playerId: number) => void;
type RestartCallback = () => void;
type ChatCallback = (chat: ChatItem) => void;
type EmojiCallback = (reaction: EmojiReaction) => void;
type ErrorCallback = (err: string) => void;

function cloneLobby(lobby: LobbyState): LobbyState {
  return {
    ...lobby,
    players: lobby.players.map((p) => ({ ...p })),
  };
}

const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      { urls: 'stun:stun.services.mozilla.com' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
    iceCandidatePoolSize: 10,
  },
};

const SESSION_STORAGE_KEY = 'cr_online_active_session';
const CLIENT_TOKEN_KEY = 'cr_client_session_token';

class PeerMultiplayerEngine {
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private hostConnection: DataConnection | null = null;
  private isHost: boolean = false;
  private myPeerId: string = '';
  private roomCode: string = '';
  private myPlayerIndex: number = 0;
  private heartbeatInterval: any = null;

  private currentLobby: LobbyState | null = null;

  private onLobbyUpdateCb: LobbyUpdateCallback | null = null;
  private onMoveCb: MoveCallback | null = null;
  private onGameStartCb: GameStartCallback | null = null;
  private onSyncGameStateCb: SyncGameStateCallback | null = null;
  private onGetGameStateSnapshotCb: GetGameStateSnapshotCallback | null = null;
  private onPlayerDisconnectedCb: PlayerDisconnectedCallback | null = null;
  private onPlayerReconnectedCb: PlayerReconnectedCallback | null = null;
  private onRestartCb: RestartCallback | null = null;
  private onChatCb: ChatCallback | null = null;
  private onEmojiCb: EmojiCallback | null = null;
  private onErrorCb: ErrorCallback | null = null;

  public init(
    onLobbyUpdate: LobbyUpdateCallback,
    onMove: MoveCallback,
    onGameStart: GameStartCallback,
    onRestart: RestartCallback,
    onChat: ChatCallback,
    onEmoji: EmojiCallback,
    onError: ErrorCallback,
    onSyncGameState?: SyncGameStateCallback,
    onGetGameStateSnapshot?: GetGameStateSnapshotCallback,
    onPlayerDisconnected?: PlayerDisconnectedCallback,
    onPlayerReconnected?: PlayerReconnectedCallback
  ) {
    this.onLobbyUpdateCb = onLobbyUpdate;
    this.onMoveCb = onMove;
    this.onGameStartCb = onGameStart;
    this.onRestartCb = onRestart;
    this.onChatCb = onChat;
    this.onEmojiCb = onEmoji;
    this.onErrorCb = onError;
    if (onSyncGameState) this.onSyncGameStateCb = onSyncGameState;
    if (onGetGameStateSnapshot) this.onGetGameStateSnapshotCb = onGetGameStateSnapshot;
    if (onPlayerDisconnected) this.onPlayerDisconnectedCb = onPlayerDisconnected;
    if (onPlayerReconnected) this.onPlayerReconnectedCb = onPlayerReconnected;
  }

  public getOrCreateSessionToken(): string {
    let token = localStorage.getItem(CLIENT_TOKEN_KEY);
    if (!token) {
      token = 'user-' + Math.random().toString(36).substring(2, 12) + '-' + Date.now().toString(36);
      localStorage.setItem(CLIENT_TOKEN_KEY, token);
    }
    return token;
  }

  public saveActiveSession(
    roomCode: string,
    isHost: boolean,
    playerName: string,
    playerIndex: number,
    boardPreset: BoardPreset,
    themeId: string,
    confirmMoves: boolean
  ) {
    const session: ReconnectionSession = {
      roomCode,
      isHost,
      playerName,
      playerIndex,
      sessionToken: this.getOrCreateSessionToken(),
      boardPreset,
      themeId,
      confirmMoves,
      timestamp: Date.now(),
    };
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {}
  }

  public loadActiveSession(): ReconnectionSession | null {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY) || localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed: ReconnectionSession = JSON.parse(raw);
      if (Date.now() - parsed.timestamp < 2 * 60 * 60 * 1000) {
        return parsed;
      }
      this.clearActiveSession();
    } catch {}
    return null;
  }

  public clearActiveSession() {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {}
  }

  private formatPeerId(code: string): string {
    return `chain-reaction-v2-${code.toLowerCase().trim()}`;
  }

  /**
   * Host creates a new room with independent custom settings.
   */
  public async createRoom(
    hostName: string,
    boardPreset: BoardPreset,
    themeId: string,
    confirmMoves: boolean,
    maxPlayers: number = 2,
    isPublic: boolean = true
  ): Promise<string> {
    this.cleanup();
    this.isHost = true;
    this.myPlayerIndex = 0;

    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.roomCode = code;
    const peerId = this.formatPeerId(code);
    const sessionToken = this.getOrCreateSessionToken();

    return new Promise((resolve, reject) => {
      try {
        this.peer = new Peer(peerId, PEER_CONFIG);

        this.peer.on('open', (id) => {
          this.myPeerId = id;

          const hostPlayer: LobbyPlayer = {
            id: 0,
            name: hostName.trim() || 'Player 1 (Host)',
            color: DEFAULT_PLAYER_COLORS[0].color,
            glowColor: DEFAULT_PLAYER_COLORS[0].glow,
            isAI: false,
            aiDifficulty: 'medium',
            peerId: id,
            isReady: true,
            sessionToken,
            isDisconnected: false,
          };

          this.currentLobby = {
            roomCode: code,
            hostId: id,
            maxPlayers: Math.max(2, Math.min(8, maxPlayers)),
            players: [hostPlayer],
            boardPreset,
            themeId,
            confirmMoves,
            isGameInProgress: false,
            isPublic,
            createdAt: Date.now(),
          };

          this.saveActiveSession(code, true, hostPlayer.name, 0, boardPreset, themeId, confirmMoves);
          this.startHeartbeat();
          this.broadcastLobbyState();
          this.announcePublicRoom();
          resolve(code);
        });

        this.peer.on('connection', (conn) => {
          this.handleIncomingConnectionAsHost(conn);
        });

        this.peer.on('error', (err) => {
          console.error('Peer host error:', err);
          this.onErrorCb?.(`Room error: ${err.message || err.type}`);
          reject(err);
        });
      } catch (err: any) {
        reject(err);
      }
    });
  }

  /**
   * Guest joins an existing room by code
   */
  public async joinRoom(code: string, playerName: string, isReconnecting: boolean = false, rejoiningIndex?: number): Promise<boolean> {
    this.cleanup();
    this.isHost = false;
    this.roomCode = code.toUpperCase().trim();
    const targetHostPeerId = this.formatPeerId(this.roomCode);
    const sessionToken = this.getOrCreateSessionToken();

    return new Promise((resolve, reject) => {
      try {
        this.peer = new Peer(PEER_CONFIG);

        this.peer.on('open', (myId) => {
          this.myPeerId = myId;
          const conn = this.peer!.connect(targetHostPeerId, {
            reliable: true,
            metadata: {
              playerName: playerName.trim() || 'Player 2',
              sessionToken,
              isReconnecting,
              rejoiningIndex,
            },
          });

          this.hostConnection = conn;

          const onOpen = () => {
            this.setupGuestConnectionListeners(conn);
            this.startHeartbeat();

            conn.send({
              type: isReconnecting ? 'RECONNECT_REQUEST' : 'GUEST_JOIN',
              payload: {
                playerName: playerName.trim() || 'Player 2',
                sessionToken,
                rejoiningIndex,
              },
            });
            resolve(true);
          };

          if (conn.open) {
            onOpen();
          } else {
            conn.on('open', onOpen);
          }

          conn.on('error', (err) => {
            console.error('Connection to host error:', err);
            this.onErrorCb?.(`Failed to connect to room ${code}. Make sure room code is correct.`);
            reject(err);
          });
        });

        this.peer.on('error', (err) => {
          console.error('Peer client error:', err);
          this.onErrorCb?.(`Network error: ${err.message || err.type}`);
          reject(err);
        });
      } catch (err: any) {
        reject(err);
      }
    });
  }

  private handleIncomingConnectionAsHost(conn: DataConnection) {
    this.connections.set(conn.peer, conn);

    const handleJoinOrReconnect = (providedName?: string, token?: string, rejoiningIndex?: number, isReconnect: boolean = false) => {
      if (!this.currentLobby) return;

      const metadata = conn.metadata || {};
      const guestName = providedName || metadata.playerName || `Player ${this.currentLobby.players.length + 1}`;
      const sessionToken = token || metadata.sessionToken || '';
      const targetIndex = rejoiningIndex ?? metadata.rejoiningIndex;

      // 1. Check if this is an existing player reconnecting
      let existingPlayer: LobbyPlayer | undefined = undefined;
      if (sessionToken) {
        existingPlayer = this.currentLobby.players.find((p) => p.sessionToken === sessionToken);
      }
      if (!existingPlayer && targetIndex !== undefined && targetIndex >= 0 && targetIndex < this.currentLobby.players.length) {
        existingPlayer = this.currentLobby.players[targetIndex];
      }

      if (existingPlayer) {
        // Player rejoining as their same identity!
        existingPlayer.peerId = conn.peer;
        existingPlayer.name = guestName;
        existingPlayer.isDisconnected = false;
        if (sessionToken) existingPlayer.sessionToken = sessionToken;

        this.broadcastLobbyState();

        // If game is in progress, sync complete state to rejoining player
        if (this.currentLobby.isGameInProgress && this.onGetGameStateSnapshotCb) {
          const snapshot = this.onGetGameStateSnapshotCb();
          if (snapshot) {
            conn.send({
              type: 'SYNC_GAME_STATE',
              payload: {
                lobby: cloneLobby(this.currentLobby),
                gameState: snapshot,
                assignedPlayerIndex: existingPlayer.id,
              },
            });
          }
          this.broadcast({
            type: 'PLAYER_RECONNECTED',
            payload: { playerId: existingPlayer.id },
          });
          this.onPlayerReconnectedCb?.(existingPlayer.id);
        }
        return;
      }

      // 2. New player joining lobby
      if (!this.currentLobby.isGameInProgress && this.currentLobby.players.length < this.currentLobby.maxPlayers) {
        const newId = this.currentLobby.players.length;
        const colorPreset = DEFAULT_PLAYER_COLORS[newId % DEFAULT_PLAYER_COLORS.length];
        this.currentLobby.players.push({
          id: newId,
          name: guestName,
          color: colorPreset.color,
          glowColor: colorPreset.glow,
          isAI: false,
          aiDifficulty: 'medium',
          peerId: conn.peer,
          isReady: true,
          sessionToken,
          isDisconnected: false,
        });

        this.broadcastLobbyState();
        this.announcePublicRoom();
      } else if (this.currentLobby.isGameInProgress) {
        conn.send({
          type: 'KICKED_BY_HOST',
          payload: { message: 'Game is already in progress and full.' },
        });
      }
    };

    if (conn.open) {
      handleJoinOrReconnect();
    } else {
      conn.on('open', () => handleJoinOrReconnect());
    }

    conn.on('data', (data: any) => {
      if (data?.type === 'GUEST_JOIN' || data?.type === 'RECONNECT_REQUEST') {
        handleJoinOrReconnect(
          data.payload?.playerName,
          data.payload?.sessionToken,
          data.payload?.rejoiningIndex,
          data.type === 'RECONNECT_REQUEST'
        );
      } else {
        this.handleMessageAsHost(conn.peer, data);
      }
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
      if (this.currentLobby) {
        const player = this.currentLobby.players.find((p) => p.peerId === conn.peer);
        if (player) {
          if (this.currentLobby.isGameInProgress) {
            // In game: Keep player's orbs on board, mark disconnected so turns skip them
            player.isDisconnected = true;
            this.broadcast({
              type: 'PLAYER_DISCONNECTED',
              payload: { playerId: player.id },
            });
            this.onPlayerDisconnectedCb?.(player.id);
            this.broadcastLobbyState();
          } else {
            // In lobby: Remove player and reopen slot as empty
            this.currentLobby.players = this.currentLobby.players.filter((p) => p.peerId !== conn.peer);
            this.currentLobby.players.forEach((p, idx) => {
              p.id = idx;
            });
            this.broadcastLobbyState();
            this.announcePublicRoom();
          }
        }
      }
    });
  }

  private setupGuestConnectionListeners(conn: DataConnection) {
    conn.on('data', (data: any) => {
      if (!data || !data.type) return;

      switch (data.type) {
        case 'PING':
          break;

        case 'LOBBY_STATE': {
          this.currentLobby = data.payload;
          const sessionToken = this.getOrCreateSessionToken();
          const myIdx =
            this.currentLobby?.players.findIndex(
              (p) => (p.sessionToken && p.sessionToken === sessionToken) || p.peerId === this.myPeerId
            ) ?? -1;
          this.myPlayerIndex = myIdx >= 0 ? myIdx : 1;

          if (this.currentLobby) {
            this.saveActiveSession(
              this.currentLobby.roomCode,
              false,
              this.currentLobby.players[this.myPlayerIndex]?.name || 'Guest',
              this.myPlayerIndex,
              this.currentLobby.boardPreset,
              this.currentLobby.themeId,
              this.currentLobby.confirmMoves
            );
            this.onLobbyUpdateCb?.(cloneLobby(this.currentLobby), this.myPlayerIndex);
          }
          break;
        }

        case 'START_GAME': {
          this.currentLobby = data.payload;
          const sessionToken = this.getOrCreateSessionToken();
          const myIdx =
            this.currentLobby?.players.findIndex(
              (p) => (p.sessionToken && p.sessionToken === sessionToken) || p.peerId === this.myPeerId
            ) ?? -1;
          this.myPlayerIndex = myIdx >= 0 ? myIdx : 1;

          if (this.currentLobby) {
            this.onGameStartCb?.(cloneLobby(this.currentLobby), this.myPlayerIndex);
          }
          break;
        }

        case 'SYNC_GAME_STATE': {
          this.currentLobby = data.payload.lobby;
          this.myPlayerIndex = data.payload.assignedPlayerIndex ?? this.myPlayerIndex;
          if (this.currentLobby && data.payload.gameState) {
            this.onSyncGameStateCb?.(
              cloneLobby(this.currentLobby),
              data.payload.gameState,
              this.myPlayerIndex
            );
          }
          break;
        }

        case 'KICKED_BY_HOST': {
          this.clearActiveSession();
          this.onErrorCb?.(data.payload.message || 'You were removed from the room by the host.');
          this.cleanup();
          break;
        }

        case 'PLAYER_DISCONNECTED':
          this.onPlayerDisconnectedCb?.(data.payload.playerId);
          break;

        case 'PLAYER_RECONNECTED':
          this.onPlayerReconnectedCb?.(data.payload.playerId);
          break;

        case 'MAKE_MOVE':
          this.onMoveCb?.(data.payload.row, data.payload.col, data.payload.playerId);
          break;

        case 'RESTART_GAME':
          this.onRestartCb?.();
          break;

        case 'CHAT_MESSAGE':
          this.onChatCb?.(data.payload);
          break;

        case 'EMOJI_REACTION':
          this.onEmojiCb?.(data.payload);
          break;
      }
    });

    conn.on('close', () => {
      this.onErrorCb?.('Disconnected from host.');
    });
  }

  private handleMessageAsHost(fromPeerId: string, data: any) {
    if (!data || !data.type) return;

    switch (data.type) {
      case 'PING':
        break;

      case 'PLAYER_UPDATE':
        if (this.currentLobby) {
          const player = this.currentLobby.players.find((p) => p.peerId === fromPeerId);
          if (player) {
            if (data.payload.name) player.name = data.payload.name;
            if (data.payload.color) {
              player.color = data.payload.color;
              player.glowColor = data.payload.glowColor || data.payload.color;
            }
            if (data.payload.isReady !== undefined) player.isReady = data.payload.isReady;
            this.broadcastLobbyState();
          }
        }
        break;

      case 'MAKE_MOVE':
        this.broadcast({
          type: 'MAKE_MOVE',
          payload: data.payload,
        });
        this.onMoveCb?.(data.payload.row, data.payload.col, data.payload.playerId);
        break;

      case 'CHAT_MESSAGE':
      case 'EMOJI_REACTION':
        this.broadcast(data);
        if (data.type === 'CHAT_MESSAGE') this.onChatCb?.(data.payload);
        if (data.type === 'EMOJI_REACTION') this.onEmojiCb?.(data.payload);
        break;
    }
  }

  public kickPlayer(playerId: number) {
    if (!this.isHost || !this.currentLobby) return;

    const targetPlayer = this.currentLobby.players.find((p) => p.id === playerId);
    if (!targetPlayer || targetPlayer.id === 0) return;

    if (targetPlayer.peerId && this.connections.has(targetPlayer.peerId)) {
      const conn = this.connections.get(targetPlayer.peerId);
      conn?.send({
        type: 'KICKED_BY_HOST',
        payload: { message: 'You were removed from the room by the host.' },
      });
      setTimeout(() => conn?.close(), 100);
      this.connections.delete(targetPlayer.peerId);
    }

    if (this.currentLobby.isGameInProgress) {
      targetPlayer.isDisconnected = true;
      this.broadcast({
        type: 'PLAYER_DISCONNECTED',
        payload: { playerId: targetPlayer.id },
      });
      this.onPlayerDisconnectedCb?.(targetPlayer.id);
      this.broadcastLobbyState();
    } else {
      this.currentLobby.players = this.currentLobby.players.filter((p) => p.id !== playerId);
      this.currentLobby.players.forEach((p, idx) => {
        p.id = idx;
      });
      this.broadcastLobbyState();
      this.announcePublicRoom();
    }
  }

  public updateHostLobby(updatedLobby: Partial<LobbyState>) {
    if (!this.isHost || !this.currentLobby) return;
    this.currentLobby = { ...this.currentLobby, ...updatedLobby };
    this.broadcastLobbyState();
    this.announcePublicRoom();
  }

  public startGame() {
    if (!this.isHost || !this.currentLobby) return;
    if (this.currentLobby.players.length < 2) return;

    this.currentLobby.players = this.currentLobby.players.map((p) => ({
      ...p,
      isAI: false,
    }));
    this.currentLobby.isGameInProgress = true;

    const cloned = cloneLobby(this.currentLobby);
    this.broadcast({
      type: 'START_GAME',
      payload: cloned,
    });
    this.onGameStartCb?.(cloned, 0);
    this.announcePublicRoom();
  }

  public restartGame() {
    if (this.isHost && this.currentLobby) {
      this.currentLobby.players = this.currentLobby.players.filter((p) => !p.isDisconnected);
      this.currentLobby.players.forEach((p, idx) => {
        p.id = idx;
      });
      this.currentLobby.isGameInProgress = false;

      this.broadcast({
        type: 'RESTART_GAME',
        payload: {},
      });
      this.broadcastLobbyState();
      this.onRestartCb?.();
      this.announcePublicRoom();
    }
  }

  public sendMove(row: number, col: number, playerId: number) {
    const movePayload = {
      type: 'MAKE_MOVE',
      payload: { row, col, playerId },
    };

    if (this.isHost) {
      this.broadcast(movePayload);
      this.onMoveCb?.(row, col, playerId);
    } else if (this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send(movePayload);
    }
  }

  public sendChat(text: string, senderName: string, senderColor: string) {
    const chatPayload: ChatItem = {
      id: Math.random().toString(),
      senderName,
      senderColor,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const msg = {
      type: 'CHAT_MESSAGE',
      payload: chatPayload,
    };

    if (this.isHost) {
      this.broadcast(msg);
      this.onChatCb?.(chatPayload);
    } else if (this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send(msg);
    }
  }

  public sendEmoji(emoji: string, senderName: string) {
    const emojiPayload: EmojiReaction = {
      id: Math.random().toString(),
      senderName,
      emoji,
    };

    const msg = {
      type: 'EMOJI_REACTION',
      payload: emojiPayload,
    };

    if (this.isHost) {
      this.broadcast(msg);
      this.onEmojiCb?.(emojiPayload);
    } else if (this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send(msg);
    }
  }

  public updateGuestPlayer(name: string, color: string, glowColor: string, isReady: boolean) {
    if (!this.isHost && this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send({
        type: 'PLAYER_UPDATE',
        payload: { name, color, glowColor, isReady },
      });
    }
  }

  private broadcastLobbyState() {
    if (!this.isHost || !this.currentLobby) return;
    const cloned = cloneLobby(this.currentLobby);
    this.broadcast({
      type: 'LOBBY_STATE',
      payload: cloned,
    });
    this.onLobbyUpdateCb?.(cloned, 0);
  }

  private broadcast(data: any) {
    this.connections.forEach((conn) => {
      if (conn.open) {
        conn.send(data);
      }
    });
  }

  // --- Global Real-Time Public Room Discovery ---
  private announcePublicRoom() {
    if (!this.isHost || !this.currentLobby || !this.currentLobby.isPublic) return;

    const summary: PublicRoomSummary = {
      roomCode: this.currentLobby.roomCode,
      hostName: this.currentLobby.players[0]?.name || 'Host',
      playerCount: this.currentLobby.players.filter((p) => !p.isDisconnected).length,
      maxPlayers: this.currentLobby.maxPlayers,
      boardPreset: this.currentLobby.boardPreset,
      themeId: this.currentLobby.themeId,
      confirmMoves: this.currentLobby.confirmMoves,
      isGameInProgress: this.currentLobby.isGameInProgress,
      createdAt: this.currentLobby.createdAt,
    };

    globalRoomDirectory.announceRoom(summary);
  }

  public async fetchPublicRooms(): Promise<PublicRoomSummary[]> {
    return globalRoomDirectory.getActiveRooms();
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.isHost) {
        this.broadcast({ type: 'PING' });
        this.announcePublicRoom();
      } else if (this.hostConnection && this.hostConnection.open) {
        this.hostConnection.send({ type: 'PING' });
      }
    }, 4000);
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  public getMyPeerId(): string {
    return this.myPeerId;
  }

  public getIsHost(): boolean {
    return this.isHost;
  }

  public getMyPlayerIndex(): number {
    return this.myPlayerIndex;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public getCurrentLobby(): LobbyState | null {
    return this.currentLobby;
  }

  public cleanup() {
    this.stopHeartbeat();
    if (this.isHost && this.roomCode) {
      globalRoomDirectory.removeRoom(this.roomCode);
    }
    this.connections.forEach((conn) => conn.close());
    this.connections.clear();
    if (this.hostConnection) {
      this.hostConnection.close();
      this.hostConnection = null;
    }
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.isHost = false;
    this.myPeerId = '';
    this.roomCode = '';
    this.myPlayerIndex = 0;
    this.currentLobby = null;
  }
}

export const peerMultiplayer = new PeerMultiplayerEngine();
