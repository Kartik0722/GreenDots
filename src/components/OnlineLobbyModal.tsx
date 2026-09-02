import React, { useState, useEffect, useCallback } from 'react';
import { LobbyState, peerMultiplayer } from '../engine/peerMultiplayer';
import { globalRoomDirectory } from '../engine/globalRoomDirectory';
import { BoardPreset, PublicRoomSummary, ReconnectionSession, GameStateSnapshot } from '../types/game';
import { BOARD_PRESETS } from '../constants/boardPresets';
import { THEMES, DEFAULT_PLAYER_COLORS } from '../constants/themes';
import {
  Copy,
  Check,
  Users,
  Play,
  ArrowLeft,
  Globe,
  Loader2,
  Sparkles,
  UserPlus,
  Clock,
  UserX,
  RefreshCw,
  Layers,
  Palette,
  ShieldAlert,
  Radio,
} from 'lucide-react';

interface OnlineLobbyModalProps {
  onClose: () => void;
  onStartMultiplayerGame: (lobby: LobbyState, myPlayerIndex: number) => void;
  onSyncMultiplayerGame?: (lobby: LobbyState, gameState: GameStateSnapshot, myPlayerIndex: number) => void;
  defaultPreset: BoardPreset;
  defaultThemeId: string;
  defaultConfirmMoves: boolean;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  onClose,
  onStartMultiplayerGame,
  onSyncMultiplayerGame,
  defaultPreset,
  defaultThemeId,
  defaultConfirmMoves,
}) => {
  const [tab, setTab] = useState<'CREATE' | 'JOIN_CODE' | 'BROWSE'>('CREATE');
  const [view, setView] = useState<'MAIN' | 'HOST_LOBBY' | 'GUEST_LOBBY'>('MAIN');

  // Player input
  const [playerNameInput, setPlayerNameInput] = useState(() => {
    return localStorage.getItem('cr_online_name') || 'Player';
  });
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  // Independent Custom Room Creation Settings
  const [roomPreset, setRoomPreset] = useState<BoardPreset>(defaultPreset);
  const [roomThemeId, setRoomThemeId] = useState<string>(defaultThemeId);
  const [roomConfirmMoves, setRoomConfirmMoves] = useState<boolean>(defaultConfirmMoves);
  const [roomMaxPlayers, setRoomMaxPlayers] = useState<number>(2);
  const [roomIsPublic, setRoomIsPublic] = useState<boolean>(true);

  // Active rooms list & saved session
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [isRefreshingRooms, setIsRefreshingRooms] = useState(false);
  const [savedSession, setSavedSession] = useState<ReconnectionSession | null>(null);

  // Lobby state
  const [lobbyState, setLobbyState] = useState<LobbyState | null>(null);
  const [myIndex, setMyIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  // Load saved reconnection session on mount
  useEffect(() => {
    const session = peerMultiplayer.loadActiveSession();
    if (session) {
      setSavedSession(session);
    }
  }, []);

  // Real-time Global Room Directory Subscription (Cross-device)
  useEffect(() => {
    const unsubscribe = globalRoomDirectory.subscribe((rooms) => {
      setPublicRooms(rooms);
    });
    return () => unsubscribe();
  }, []);

  // Manual Refresh
  const handleRefreshRooms = useCallback(() => {
    setIsRefreshingRooms(true);
    setPublicRooms(globalRoomDirectory.getActiveRooms());
    setTimeout(() => setIsRefreshingRooms(false), 500);
  }, []);

  // Setup PeerJS engine listeners
  useEffect(() => {
    peerMultiplayer.init(
      (updatedLobby, myPlayerIdx) => {
        setLobbyState({ ...updatedLobby, players: [...updatedLobby.players] });
        setMyIndex(myPlayerIdx);
      },
      () => {}, // Game moves handled in App
      (startedLobby, myPlayerIdx) => {
        onStartMultiplayerGame({ ...startedLobby, players: [...startedLobby.players] }, myPlayerIdx);
      },
      () => {},
      () => {},
      () => {},
      (err) => {
        setErrorMsg(err);
        setIsLoading(false);
      },
      (syncedLobby, gameState, myPlayerIdx) => {
        if (onSyncMultiplayerGame) {
          onSyncMultiplayerGame(syncedLobby, gameState, myPlayerIdx);
        }
      }
    );
  }, [onStartMultiplayerGame, onSyncMultiplayerGame]);

  const handleCreateRoom = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const name = playerNameInput.trim() || 'Host';
      localStorage.setItem('cr_online_name', name);
      await peerMultiplayer.createRoom(
        name,
        roomPreset,
        roomThemeId,
        roomConfirmMoves,
        roomMaxPlayers,
        roomIsPublic
      );
      setIsLoading(false);
      setView('HOST_LOBBY');
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg('Failed to create room. Please try again.');
    }
  };

  const handleJoinByCode = async (codeToJoin?: string) => {
    const code = (codeToJoin || roomCodeInput).trim().toUpperCase();
    if (!code || code.length < 4) {
      setErrorMsg('Please enter a valid room code.');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');
    try {
      const name = playerNameInput.trim() || 'Guest';
      localStorage.setItem('cr_online_name', name);
      await peerMultiplayer.joinRoom(code, name, false);
      setIsLoading(false);
      setView('GUEST_LOBBY');
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg('Could not connect to room. Check the room code and try again.');
    }
  };

  const handleRejoinSession = async () => {
    if (!savedSession) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      await peerMultiplayer.joinRoom(
        savedSession.roomCode,
        savedSession.playerName,
        true,
        savedSession.playerIndex
      );
      setIsLoading(false);
      if (savedSession.isHost) {
        setView('HOST_LOBBY');
      } else {
        setView('GUEST_LOBBY');
      }
      setSavedSession(null);
    } catch {
      setIsLoading(false);
      setErrorMsg(`Failed to rejoin room ${savedSession.roomCode}. Room may no longer be active.`);
      peerMultiplayer.clearActiveSession();
      setSavedSession(null);
    }
  };

  const handleCopyCode = () => {
    if (!lobbyState?.roomCode) return;
    navigator.clipboard.writeText(lobbyState.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleHostStart = () => {
    if (!lobbyState || lobbyState.players.length < 2) {
      setErrorMsg('Cannot start match with only 1 player. Wait for a friend to join!');
      return;
    }
    peerMultiplayer.startGame();
  };

  const handleKickPlayer = (playerId: number) => {
    peerMultiplayer.kickPlayer(playerId);
  };

  const handleGuestColorChange = (idx: number) => {
    setSelectedColorIdx(idx);
    const colorObj = DEFAULT_PLAYER_COLORS[idx];
    peerMultiplayer.updateGuestPlayer(playerNameInput, colorObj.color, colorObj.glow, true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-hidden my-auto">
        {/* Ambient background glows */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-sky-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-sky-400 animate-pulse" />
            <h2 className="text-xl font-bold text-white">Online Multiplayer</h2>
          </div>
          <button
            onClick={() => {
              peerMultiplayer.cleanup();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Error notification */}
        {errorMsg && (
          <div className="mt-3 p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs font-semibold flex items-center justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg('')} className="text-slate-400 hover:text-white text-sm ml-2">
              ✕
            </button>
          </div>
        )}

        {/* Rejoin Prompt Banner */}
        {savedSession && view === 'MAIN' && (
          <div className="mt-3 p-3.5 rounded-2xl bg-amber-950/60 border border-amber-500/40 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-lg">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">
                  Disconnected from Room <span className="font-mono text-amber-300">{savedSession.roomCode}</span>
                </p>
                <p className="text-[11px] text-amber-300/80">
                  Rejoin as {savedSession.playerName} ({savedSession.isHost ? 'Host' : `Player ${savedSession.playerIndex + 1}`})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => {
                  peerMultiplayer.clearActiveSession();
                  setSavedSession(null);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300"
              >
                Dismiss
              </button>
              <button
                disabled={isLoading}
                onClick={handleRejoinSession}
                className="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Rejoin Match'}
              </button>
            </div>
          </div>
        )}

        {/* MAIN VIEW TABS */}
        {view === 'MAIN' && (
          <div className="py-4 space-y-4">
            {/* Global Nickname Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Your Nickname
              </label>
              <input
                type="text"
                maxLength={15}
                value={playerNameInput}
                onChange={(e) => setPlayerNameInput(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-white font-semibold focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Top Navigation Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950/70 border border-slate-800 rounded-2xl">
              <button
                onClick={() => setTab('CREATE')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'CREATE'
                    ? 'bg-sky-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Create Room
              </button>
              <button
                onClick={() => setTab('JOIN_CODE')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'JOIN_CODE'
                    ? 'bg-sky-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Join Code
              </button>
              <button
                onClick={() => setTab('BROWSE')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'BROWSE'
                    ? 'bg-sky-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                Browse ({publicRooms.length})
              </button>
            </div>

            {/* TAB 1: CREATE ROOM WITH INDEPENDENT CUSTOM SETTINGS */}
            {tab === 'CREATE' && (
              <div className="space-y-3 pt-1">
                {/* Max Players */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-400" /> Max Players:
                  </span>
                  <select
                    value={roomMaxPlayers}
                    onChange={(e) => setRoomMaxPlayers(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-bold"
                  >
                    <option value={2}>2 Players (1v1)</option>
                    <option value={3}>3 Players</option>
                    <option value={4}>4 Players</option>
                    <option value={5}>5 Players</option>
                    <option value={6}>6 Players</option>
                    <option value={7}>7 Players</option>
                    <option value={8}>8 Players</option>
                  </select>
                </div>

                {/* Board Grid Size Preset */}
                <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-400" /> Grid Dimensions:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BOARD_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => setRoomPreset(preset)}
                        className={`p-2 rounded-xl text-left border text-xs font-semibold transition-all ${
                          roomPreset.id === preset.id
                            ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <p className="font-bold text-white text-[11px]">{preset.label}</p>
                        <p className="text-[10px] text-slate-400">{preset.cols} × {preset.rows} Grid</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme Selector */}
                <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-emerald-400" /> Visual Theme:
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Object.values(THEMES).map((th) => (
                      <button
                        key={th.id}
                        onClick={() => setRoomThemeId(th.id)}
                        className={`p-2 rounded-xl text-xs font-bold border truncate transition-all ${
                          roomThemeId === th.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {th.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Confirm Moves & Public Listing Toggles */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-300">Public Room</span>
                    <input
                      type="checkbox"
                      checked={roomIsPublic}
                      onChange={(e) => setRoomIsPublic(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-500 focus:ring-0"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-300">Confirm Moves</span>
                    <input
                      type="checkbox"
                      checked={roomConfirmMoves}
                      onChange={(e) => setRoomConfirmMoves(e.target.checked)}
                      className="w-4 h-4 rounded text-sky-500 focus:ring-0"
                    />
                  </label>
                </div>

                <button
                  disabled={isLoading}
                  onClick={handleCreateRoom}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-base shadow-lg shadow-sky-500/20 flex items-center justify-center gap-2 active:scale-95 transition-all mt-2"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                  Create &amp; Host Room
                </button>
              </div>
            )}

            {/* TAB 2: JOIN BY ROOM CODE */}
            {tab === 'JOIN_CODE' && (
              <div className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Enter 6-Letter Room Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. REACT8"
                    className="w-full px-4 py-3.5 rounded-xl bg-slate-800 border border-sky-500/50 text-sky-300 font-mono text-center text-2xl font-bold tracking-widest uppercase focus:outline-none focus:border-sky-400"
                  />
                </div>

                <button
                  disabled={isLoading || !roomCodeInput.trim()}
                  onClick={() => handleJoinByCode()}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Join Room with Code'}
                </button>
              </div>
            )}

            {/* TAB 3: BROWSE ACTIVE PUBLIC ROOMS (CROSS-DEVICE GLOBAL) */}
            {tab === 'BROWSE' && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Live Public Rooms ({publicRooms.length})
                  </span>
                  <button
                    onClick={handleRefreshRooms}
                    disabled={isRefreshingRooms}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingRooms ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {publicRooms.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-950/40 border border-dashed border-slate-800 text-center text-slate-400 text-xs">
                      <p className="font-semibold mb-1">No active public rooms discovered right now.</p>
                      <p className="text-[11px] text-slate-500">
                        Create a room to have it appear live for everyone worldwide!
                      </p>
                    </div>
                  ) : (
                    publicRooms.map((room) => (
                      <div
                        key={room.roomCode}
                        className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-between gap-2 shadow-md hover:border-sky-500/50 transition-all"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-sm text-sky-400">
                              {room.roomCode}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                room.isGameInProgress
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-emerald-500/20 text-emerald-400'
                              }`}
                            >
                              {room.isGameInProgress ? 'In Progress' : 'Open'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 font-medium truncate mt-0.5">
                            Host: <span className="text-white font-bold">{room.hostName}</span>
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {room.boardPreset.label} • {room.playerCount}/{room.maxPlayers} Players
                          </p>
                        </div>

                        <button
                          disabled={isLoading || (room.isGameInProgress && room.playerCount >= room.maxPlayers)}
                          onClick={() => handleJoinByCode(room.roomCode)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-md active:scale-95 transition-all flex-shrink-0"
                        >
                          Join
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* HOST LOBBY & GUEST LOBBY VIEW */}
        {(view === 'HOST_LOBBY' || view === 'GUEST_LOBBY') && lobbyState && (
          <div className="py-3 space-y-3.5">
            {/* Room Code Share Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-sky-500/40 text-center relative">
              <span className="text-[11px] uppercase tracking-widest text-slate-400 font-semibold">
                Share Room Code with friends
              </span>
              <div className="flex items-center justify-center gap-3 mt-1">
                <span className="text-3xl font-mono font-extrabold text-sky-400 tracking-widest select-all">
                  {lobbyState.roomCode}
                </span>
                <button
                  onClick={handleCopyCode}
                  className="p-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 transition-colors"
                  title="Copy Room Code"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Grid: {lobbyState.boardPreset.label} ({lobbyState.boardPreset.cols}×{lobbyState.boardPreset.rows}) • Theme: {lobbyState.themeId}
              </p>
            </div>

            {/* Players in Room */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Players Connected ({lobbyState.players.length}/{lobbyState.maxPlayers})
                </span>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {lobbyState.players.map((p, idx) => {
                  const isMe = idx === myIndex;
                  const isHost = view === 'HOST_LOBBY';
                  const isKickingAllowed = isHost && idx !== 0;

                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full shadow-md flex-shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="font-bold text-xs text-white">
                          {p.name} {isMe && '(You)'}
                        </span>
                        {idx === 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-400 text-[9px] font-bold">
                            HOST
                          </span>
                        )}
                        {p.isDisconnected && (
                          <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-400 text-[9px] font-bold">
                            DISCONNECTED
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Ready
                        </span>
                        {isKickingAllowed && (
                          <button
                            onClick={() => handleKickPlayer(p.id)}
                            className="p-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-400 border border-rose-800/60 transition-colors"
                            title={`Kick ${p.name} from room`}
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Open Waiting Slots */}
                {Array.from({ length: Math.max(0, lobbyState.maxPlayers - lobbyState.players.length) }).map(
                  (_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-dashed border-slate-700/60 text-slate-400"
                    >
                      <div className="flex items-center gap-2">
                        <UserPlus className="w-3.5 h-3.5 text-slate-500" />
                        <span className="text-[11px] font-medium italic">
                          Waiting for Player {lobbyState.players.length + i + 1} to join...
                        </span>
                      </div>
                      <Clock className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Guest color selector */}
            {view === 'GUEST_LOBBY' && (
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Pick your Color:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {DEFAULT_PLAYER_COLORS.map((col, idx) => (
                    <button
                      key={col.color}
                      onClick={() => handleGuestColorChange(idx)}
                      className={`w-6 h-6 rounded-full flex-shrink-0 transition-transform flex items-center justify-center ${
                        selectedColorIdx === idx
                          ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col.color }}
                    >
                      {selectedColorIdx === idx && <Check className="w-3 h-3 text-black stroke-[3]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Host Action or Guest Waiting status */}
            {view === 'HOST_LOBBY' ? (
              <div className="space-y-2">
                <button
                  disabled={!lobbyState || lobbyState.players.length < 2}
                  onClick={handleHostStart}
                  className={`w-full py-3.5 rounded-2xl font-extrabold text-base flex items-center justify-center gap-2 transition-all ${
                    lobbyState && lobbyState.players.length >= 2
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-xl shadow-emerald-500/30 active:scale-95 cursor-pointer animate-pulse'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  }`}
                >
                  <Play className="w-5 h-5 fill-current" />
                  {lobbyState && lobbyState.players.length >= 2
                    ? `START MATCH NOW (${lobbyState.players.length}/${lobbyState.maxPlayers} Players)`
                    : `Waiting for players (${lobbyState?.players.length || 1}/${lobbyState?.maxPlayers || 2})...`}
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700 text-center text-xs text-slate-300 flex items-center justify-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400 animate-spin" />
                Connected! Waiting for host to press Start...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
