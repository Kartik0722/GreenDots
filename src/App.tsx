import { useState, useEffect, useCallback, useRef } from 'react';
import {
  PlayerConfig,
  BoardPreset,
  AIDifficulty,
  CellData,
  CascadeStep,
  GameStats,
  LastMoveData,
  GameStateSnapshot,
  ReconnectionSession,
} from './types/game';
import { THEMES, DEFAULT_PLAYER_COLORS } from './constants/themes';
import { BOARD_PRESETS } from './constants/boardPresets';
import {
  createEmptyGrid,
  cloneGrid,
  isValidMove,
  simulateMove,
  countPlayerOrbs,
} from './engine/gameLogic';
import { getAIMove } from './engine/aiPlayer';
import { soundEngine } from './engine/soundEngine';
import { peerMultiplayer, LobbyState, ChatItem, EmojiReaction } from './engine/peerMultiplayer';
import { loadGameStats, recordGameResult } from './utils/storage';

// Components
import { MainMenu } from './components/MainMenu';
import { GameBoard } from './components/GameBoard';
import { GameHUD } from './components/GameHUD';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { SettingsModal } from './components/SettingsModal';
import { StatsModal } from './components/StatsModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { VictoryModal } from './components/VictoryModal';
import { ChatOverlay } from './components/ChatOverlay';
import { Radio } from 'lucide-react';

export function App() {
  // Screen state
  const [screen, setScreen] = useState<'MENU' | 'GAME'>('MENU');

  // Game configuration (Offline / Local)
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [selectedPreset, setSelectedPreset] = useState<BoardPreset>(BOARD_PRESETS[0]); // Classic 6x10
  const [selectedThemeId, setSelectedThemeId] = useState<string>('ocean');
  const [confirmMoves, setConfirmMoves] = useState<boolean>(false);
  const [playVsCPU, setPlayVsCPU] = useState<boolean>(true);
  const [cpuDifficulty, setCpuDifficulty] = useState<AIDifficulty>('impossible');

  // Players
  const [players, setPlayers] = useState<PlayerConfig[]>(() => {
    return Array.from({ length: 2 }).map((_, idx) => ({
      id: idx,
      name: idx === 0 ? 'Player 1' : 'Player 2 (AI)',
      color: DEFAULT_PLAYER_COLORS[idx].color,
      glowColor: DEFAULT_PLAYER_COLORS[idx].glow,
      isAI: idx > 0,
      aiDifficulty: 'impossible',
    }));
  });

  // Active game state
  const [grid, setGrid] = useState<CellData[][]>(() =>
    createEmptyGrid(BOARD_PRESETS[0].rows, BOARD_PRESETS[0].cols)
  );
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [playerTurnCounts, setPlayerTurnCounts] = useState<Record<number, number>>({});
  const [eliminatedPlayerIds, setEliminatedPlayerIds] = useState<number[]>([]);
  const [disconnectedPlayerIds, setDisconnectedPlayerIds] = useState<number[]>([]);
  const [lastMove, setLastMove] = useState<LastMoveData | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [currentStepData, setCurrentStepData] = useState<CascadeStep | null>(null);
  const [isAIThinking, setIsAIThinking] = useState<boolean>(false);
  const [turnsCount, setTurnsCount] = useState<number>(0);
  const [maxChainLengthInGame, setMaxChainLengthInGame] = useState<number>(0);
  const [totalExplosionsInGame, setTotalExplosionsInGame] = useState<number>(0);
  const [winner, setWinner] = useState<PlayerConfig | null>(null);

  // Undo history
  const [history, setHistory] = useState<
    {
      grid: CellData[][];
      activePlayerIndex: number;
      turnCounts: Record<number, number>;
      eliminatedIds: number[];
      lastMove: LastMoveData | null;
    }[]
  >([]);

  // Sound & Stats
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [stats, setStats] = useState<GameStats>(loadGameStats);

  // Online Multiplayer State
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [myPlayerIndex, setMyPlayerIndex] = useState<number>(0);
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([]);
  const [activeEmojis, setActiveEmojis] = useState<EmojiReaction[]>([]);
  const [showChat, setShowChat] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [savedSession, setSavedSession] = useState<ReconnectionSession | null>(null);

  // Modals
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  // Ref to hold live state snapshot for host reconnection responses
  const stateSnapshotRef = useRef<GameStateSnapshot>({
    grid,
    activePlayerIndex,
    playerTurnCounts,
    eliminatedPlayerIds,
    disconnectedPlayerIds,
    lastMove,
    turnsCount,
    maxChainLengthInGame,
    totalExplosionsInGame,
  });

  useEffect(() => {
    stateSnapshotRef.current = {
      grid,
      activePlayerIndex,
      playerTurnCounts,
      eliminatedPlayerIds,
      disconnectedPlayerIds,
      lastMove,
      turnsCount,
      maxChainLengthInGame,
      totalExplosionsInGame,
    };
  }, [
    grid,
    activePlayerIndex,
    playerTurnCounts,
    eliminatedPlayerIds,
    disconnectedPlayerIds,
    lastMove,
    turnsCount,
    maxChainLengthInGame,
    totalExplosionsInGame,
  ]);

  // Check saved session on mount
  useEffect(() => {
    const session = peerMultiplayer.loadActiveSession();
    if (session && screen === 'MENU') {
      setSavedSession(session);
    }
  }, [screen]);

  // Sync player count changes with players array (local game)
  const handlePlayerCountChange = (count: number) => {
    setPlayerCount(count);
    const newPlayers: PlayerConfig[] = [];
    for (let i = 0; i < count; i++) {
      if (players[i]) {
        newPlayers.push(players[i]);
      } else {
        const colorPreset = DEFAULT_PLAYER_COLORS[i % DEFAULT_PLAYER_COLORS.length];
        newPlayers.push({
          id: i,
          name: i === 0 ? 'Player 1' : playVsCPU ? `Player ${i + 1} (AI)` : `Player ${i + 1}`,
          color: colorPreset.color,
          glowColor: colorPreset.glow,
          isAI: playVsCPU && i > 0,
          aiDifficulty: cpuDifficulty,
        });
      }
    }
    setPlayers(newPlayers);
  };

  // Sync playVsCPU toggle
  const handleTogglePlayVsCPU = () => {
    const nextVal = !playVsCPU;
    setPlayVsCPU(nextVal);
    setPlayers((prev) =>
      prev.map((p, idx) => ({
        ...p,
        isAI: nextVal && idx > 0,
        aiDifficulty: cpuDifficulty,
        name: idx === 0 ? p.name : nextVal ? `Player ${idx + 1} (AI)` : `Player ${idx + 1}`,
      }))
    );
  };

  const handleCpuDifficultyChange = (diff: AIDifficulty) => {
    setCpuDifficulty(diff);
    setPlayers((prev) =>
      prev.map((p) => (p.isAI ? { ...p, aiDifficulty: diff } : p))
    );
  };

  // Start new local match
  const startNewGame = useCallback(() => {
    const newGrid = createEmptyGrid(selectedPreset.rows, selectedPreset.cols);
    setGrid(newGrid);
    setActivePlayerIndex(0);
    setPlayerTurnCounts({});
    setEliminatedPlayerIds([]);
    setDisconnectedPlayerIds([]);
    setLastMove(null);
    setIsAnimating(false);
    setCurrentStepData(null);
    setIsAIThinking(false);
    setTurnsCount(0);
    setMaxChainLengthInGame(0);
    setTotalExplosionsInGame(0);
    setWinner(null);
    setHistory([]);
    setIsOnline(false);
    setMyPlayerIndex(0);
    setScreen('GAME');
  }, [selectedPreset]);

  // Start online multiplayer match
  const handleStartOnlineMatch = (lobby: LobbyState, assignedIndex: number) => {
    setShowOnlineModal(false);
    setIsOnline(true);
    setMyPlayerIndex(assignedIndex);
    setSelectedPreset(lobby.boardPreset);
    setSelectedThemeId(lobby.themeId);
    setConfirmMoves(lobby.confirmMoves);

    const convertedPlayers: PlayerConfig[] = lobby.players.map((p, idx) => ({
      id: idx,
      name: p.name,
      color: p.color,
      glowColor: p.glowColor || p.color,
      isAI: false,
      aiDifficulty: 'medium',
      isDisconnected: p.isDisconnected || false,
    }));
    setPlayers(convertedPlayers);

    const newGrid = createEmptyGrid(lobby.boardPreset.rows, lobby.boardPreset.cols);
    setGrid(newGrid);
    setActivePlayerIndex(0);
    setPlayerTurnCounts({});
    setEliminatedPlayerIds([]);
    setDisconnectedPlayerIds([]);
    setLastMove(null);
    setIsAnimating(false);
    setCurrentStepData(null);
    setIsAIThinking(false);
    setTurnsCount(0);
    setMaxChainLengthInGame(0);
    setTotalExplosionsInGame(0);
    setWinner(null);
    setHistory([]);
    setScreen('GAME');
  };

  // Sync game state when rejoining an ongoing match
  const handleSyncMultiplayerGame = (
    lobby: LobbyState,
    gameState: GameStateSnapshot,
    assignedIndex: number
  ) => {
    setShowOnlineModal(false);
    setIsOnline(true);
    setMyPlayerIndex(assignedIndex);
    setSelectedPreset(lobby.boardPreset);
    setSelectedThemeId(lobby.themeId);
    setConfirmMoves(lobby.confirmMoves);

    const convertedPlayers: PlayerConfig[] = lobby.players.map((p, idx) => ({
      id: idx,
      name: p.name,
      color: p.color,
      glowColor: p.glowColor || p.color,
      isAI: false,
      aiDifficulty: 'medium',
      isDisconnected: p.isDisconnected || false,
    }));
    setPlayers(convertedPlayers);

    setGrid(gameState.grid);
    setActivePlayerIndex(gameState.activePlayerIndex);
    setPlayerTurnCounts(gameState.playerTurnCounts);
    setEliminatedPlayerIds(gameState.eliminatedPlayerIds);
    setDisconnectedPlayerIds(gameState.disconnectedPlayerIds || []);
    setLastMove(gameState.lastMove);
    setTurnsCount(gameState.turnsCount);
    setMaxChainLengthInGame(gameState.maxChainLengthInGame);
    setTotalExplosionsInGame(gameState.totalExplosionsInGame);
    setWinner(null);
    setIsAnimating(false);
    setCurrentStepData(null);
    setScreen('GAME');
  };

  const restartOnlineMatch = useCallback(() => {
    const newGrid = createEmptyGrid(selectedPreset.rows, selectedPreset.cols);
    setGrid(newGrid);
    setActivePlayerIndex(0);
    setPlayerTurnCounts({});
    setEliminatedPlayerIds([]);
    setDisconnectedPlayerIds([]);
    setLastMove(null);
    setIsAnimating(false);
    setCurrentStepData(null);
    setIsAIThinking(false);
    setTurnsCount(0);
    setMaxChainLengthInGame(0);
    setTotalExplosionsInGame(0);
    setWinner(null);
    setHistory([]);
  }, [selectedPreset]);

  const activePlayer = players[activePlayerIndex] || players[0];

  // Advance to next active non-eliminated, non-disconnected player
  const advanceTurn = useCallback(
    (currentEliminated: number[], currentDisconnected: number[], currentTurnIndex: number) => {
      let nextIdx = (currentTurnIndex + 1) % players.length;
      let count = 0;
      while (
        (currentEliminated.includes(players[nextIdx].id) || currentDisconnected.includes(players[nextIdx].id)) &&
        count < players.length
      ) {
        nextIdx = (nextIdx + 1) % players.length;
        count++;
      }
      setActivePlayerIndex(nextIdx);
    },
    [players]
  );

  // Execute Move handler
  const executeMove = useCallback(
    (row: number, col: number, broadcastIfOnline: boolean = true) => {
      if (isAnimating || winner) return;

      const currentActive = players[activePlayerIndex];
      if (!currentActive) return;

      // In online multiplayer: only the player whose turn it is can make a move locally
      if (isOnline && broadcastIfOnline && activePlayerIndex !== myPlayerIndex) {
        return;
      }

      // Check if current active player is eliminated or disconnected
      if (eliminatedPlayerIds.includes(currentActive.id) || disconnectedPlayerIds.includes(currentActive.id)) {
        advanceTurn(eliminatedPlayerIds, disconnectedPlayerIds, activePlayerIndex);
        return;
      }

      if (!isValidMove(grid, row, col, currentActive.id)) return;

      if (isOnline && broadcastIfOnline) {
        peerMultiplayer.sendMove(row, col, currentActive.id);
      }

      // Save state to undo history before moving (if not online)
      if (!isOnline) {
        setHistory((prev) => [
          ...prev.slice(-10),
          {
            grid: cloneGrid(grid),
            activePlayerIndex,
            turnCounts: { ...playerTurnCounts },
            eliminatedIds: [...eliminatedPlayerIds],
            lastMove,
          },
        ]);
      }

      // Update Last Move highlight
      setLastMove({
        row,
        col,
        playerId: currentActive.id,
        color: currentActive.color,
      });

      // Simulate the entire chain reaction cascade
      const result = simulateMove(
        grid,
        row,
        col,
        currentActive.id,
        playerTurnCounts,
        players,
        300,
        eliminatedPlayerIds
      );

      const updatedTurnCounts = {
        ...playerTurnCounts,
        [currentActive.id]: (playerTurnCounts[currentActive.id] || 0) + 1,
      };
      setPlayerTurnCounts(updatedTurnCounts);
      setTurnsCount((t) => t + 1);
      setTotalExplosionsInGame((e) => e + result.totalExplosions);

      const chainLength = result.steps.length;
      if (chainLength > maxChainLengthInGame) {
        setMaxChainLengthInGame(chainLength);
      }

      // If explosions occurred, animate step by step
      if (result.steps.length > 0) {
        setIsAnimating(true);
        let stepIdx = 0;

        const processNextStep = () => {
          if (stepIdx < result.steps.length) {
            const step = result.steps[stepIdx];
            setCurrentStepData(step);
            setGrid(step.gridSnapshot);

            soundEngine.playExplosion(stepIdx);

            if (step.eliminatedPlayerIds.length > 0) {
              soundEngine.playElimination();
            }

            stepIdx++;
            setTimeout(processNextStep, 230);
          } else {
            // Animation finished
            setIsAnimating(false);
            setCurrentStepData(null);
            setGrid(result.finalGrid);
            setEliminatedPlayerIds(result.eliminatedPlayers);

            // Check Winner
            if (result.winnerId !== null) {
              const winningPlayer = players.find((p) => p.id === result.winnerId) || currentActive;
              setWinner(winningPlayer);
              const updatedStats = recordGameResult(
                winningPlayer.name,
                players.length,
                turnsCount + 1,
                Math.max(maxChainLengthInGame, result.steps.length),
                totalExplosionsInGame + result.totalExplosions,
                !winningPlayer.isAI,
                players.some((p) => p.isAI),
                cpuDifficulty
              );
              setStats(updatedStats);
            } else {
              advanceTurn(result.eliminatedPlayers, disconnectedPlayerIds, activePlayerIndex);
            }
          }
        };

        processNextStep();
      } else {
        // No explosions: instant placement
        setGrid(result.finalGrid);
        setEliminatedPlayerIds(result.eliminatedPlayers);

        if (result.winnerId !== null) {
          const winningPlayer = players.find((p) => p.id === result.winnerId) || currentActive;
          setWinner(winningPlayer);
          const updatedStats = recordGameResult(
            winningPlayer.name,
            players.length,
            turnsCount + 1,
            maxChainLengthInGame,
            totalExplosionsInGame,
            !winningPlayer.isAI,
            players.some((p) => p.isAI),
            cpuDifficulty
          );
          setStats(updatedStats);
        } else {
          advanceTurn(result.eliminatedPlayers, disconnectedPlayerIds, activePlayerIndex);
        }
      }
    },
    [
      isAnimating,
      winner,
      players,
      activePlayerIndex,
      grid,
      isOnline,
      myPlayerIndex,
      lastMove,
      playerTurnCounts,
      eliminatedPlayerIds,
      disconnectedPlayerIds,
      maxChainLengthInGame,
      totalExplosionsInGame,
      turnsCount,
      cpuDifficulty,
      advanceTurn,
    ]
  );

  // Setup PeerJS listeners for moves/chat during online game
  useEffect(() => {
    if (!isOnline) return;

    peerMultiplayer.init(
      () => {},
      (row, col) => {
        executeMove(row, col, false);
      },
      () => {},
      () => {
        restartOnlineMatch();
      },
      (chat) => {
        setChatMessages((prev) => [...prev, chat]);
        if (!showChat) {
          setUnreadChatCount((c) => c + 1);
        }
      },
      (reaction) => {
        setActiveEmojis((prev) => [...prev, reaction]);
        setTimeout(() => {
          setActiveEmojis((prev) => prev.filter((e) => e.id !== reaction.id));
        }, 1500);
      },
      (err) => console.warn('Multiplayer notice:', err),
      (syncedLobby, gameState, assignedPlayerIdx) => {
        handleSyncMultiplayerGame(syncedLobby, gameState, assignedPlayerIdx);
      },
      () => {
        return stateSnapshotRef.current;
      },
      (discPlayerId) => {
        setDisconnectedPlayerIds((prev) => Array.from(new Set([...prev, discPlayerId])));
        setPlayers((prev) =>
          prev.map((p) => (p.id === discPlayerId ? { ...p, isDisconnected: true } : p))
        );
        if (activePlayerIndex === discPlayerId) {
          advanceTurn(eliminatedPlayerIds, [...disconnectedPlayerIds, discPlayerId], activePlayerIndex);
        }
      },
      (reconnPlayerId) => {
        setDisconnectedPlayerIds((prev) => prev.filter((id) => id !== reconnPlayerId));
        setPlayers((prev) =>
          prev.map((p) => (p.id === reconnPlayerId ? { ...p, isDisconnected: false } : p))
        );
      }
    );
  }, [isOnline, showChat, executeMove, restartOnlineMatch, activePlayerIndex, eliminatedPlayerIds, disconnectedPlayerIds, advanceTurn]);

  // AI Turn Trigger Hook (Only active in offline vs AI mode)
  useEffect(() => {
    if (screen !== 'GAME' || isAnimating || winner || isOnline) return;

    const current = players[activePlayerIndex];
    if (!current || !current.isAI || eliminatedPlayerIds.includes(current.id)) return;

    setIsAIThinking(true);
    const timer = setTimeout(() => {
      const aiMove = getAIMove(
        grid,
        current,
        players.filter((p) => !eliminatedPlayerIds.includes(p.id)),
        playerTurnCounts,
        current.aiDifficulty || cpuDifficulty
      );

      setIsAIThinking(false);
      if (aiMove) {
        soundEngine.playPlaceOrb();
        executeMove(aiMove.row, aiMove.col, false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [
    screen,
    activePlayerIndex,
    isAnimating,
    winner,
    isOnline,
    players,
    grid,
    eliminatedPlayerIds,
    playerTurnCounts,
    cpuDifficulty,
    executeMove,
  ]);

  // Undo Move handler (local only)
  const handleUndo = () => {
    if (history.length === 0 || isAnimating || isOnline) return;
    const last = history[history.length - 1];
    setGrid(last.grid);
    setActivePlayerIndex(last.activePlayerIndex);
    setPlayerTurnCounts(last.turnCounts);
    setEliminatedPlayerIds(last.eliminatedIds);
    setLastMove(last.lastMove);
    setWinner(null);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handlePlayAgain = () => {
    if (isOnline) {
      if (peerMultiplayer.getIsHost()) {
        peerMultiplayer.restartGame();
      }
      restartOnlineMatch();
    } else {
      startNewGame();
    }
  };

  const handleReturnToMenu = () => {
    if (isOnline) {
      peerMultiplayer.cleanup();
      setIsOnline(false);
    }
    setWinner(null);
    setScreen('MENU');
  };

  const currentTheme = THEMES[selectedThemeId] || THEMES.ocean;
  const currentOrbCounts = countPlayerOrbs(grid);
  const isMyTurn = !isOnline || (activePlayer.id === myPlayerIndex && !eliminatedPlayerIds.includes(myPlayerIndex));

  return (
    <main className="relative w-full h-screen h-[100dvh] flex flex-col items-center justify-between bg-slate-950 text-slate-100 overflow-hidden select-none font-sans pb-[max(4px,env(safe-area-inset-bottom))]">
      {/* Background ambient gradient glow */}
      <div className="absolute inset-0 bg-radial-gradient from-slate-900 via-slate-950 to-black pointer-events-none" />

      {screen === 'MENU' ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          {/* Rejoin Prompt Banner on Menu if available */}
          {savedSession && (
            <div className="absolute top-3 z-30 max-w-md w-[92%] px-4 py-2.5 rounded-2xl bg-amber-950/80 border border-amber-500/50 shadow-xl flex items-center justify-between gap-2 text-xs text-amber-200 animate-bounce">
              <div className="flex items-center gap-2 truncate">
                <Radio className="w-4 h-4 text-amber-400 flex-shrink-0 animate-pulse" />
                <span className="truncate">
                  Active Room: <strong>{savedSession.roomCode}</strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={() => setShowOnlineModal(true)}
                  className="px-3 py-1 bg-amber-500 text-slate-950 font-bold rounded-lg hover:bg-amber-400"
                >
                  Rejoin
                </button>
                <button
                  onClick={() => {
                    peerMultiplayer.clearActiveSession();
                    setSavedSession(null);
                  }}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          <MainMenu
            playerCount={playerCount}
            onPlayerCountChange={handlePlayerCountChange}
            selectedPreset={selectedPreset}
            onPresetChange={setSelectedPreset}
            selectedThemeId={selectedThemeId}
            onThemeChange={setSelectedThemeId}
            confirmMoves={confirmMoves}
            onToggleConfirmMoves={() => setConfirmMoves(!confirmMoves)}
            playVsCPU={playVsCPU}
            onTogglePlayVsCPU={handleTogglePlayVsCPU}
            cpuDifficulty={cpuDifficulty}
            onCpuDifficultyChange={handleCpuDifficultyChange}
            onStartGame={startNewGame}
            onOpenOnlineLobby={() => setShowOnlineModal(true)}
            onOpenPlayerSettings={() => setShowSettingsModal(true)}
            onOpenStats={() => setShowStatsModal(true)}
            onOpenRules={() => setShowRulesModal(true)}
          />
        </div>
      ) : (
        <div className="relative w-full h-full flex flex-col items-center justify-between py-1 px-1 sm:px-3 overflow-hidden">
          <GameHUD
            players={players}
            activePlayer={activePlayer}
            eliminatedPlayerIds={eliminatedPlayerIds}
            orbCounts={currentOrbCounts}
            theme={currentTheme}
            isMuted={isMuted}
            canUndo={history.length > 0 && !isOnline}
            isOnline={isOnline}
            myPlayerIndex={myPlayerIndex}
            isAIThinking={isAIThinking}
            onToggleMute={() => setIsMuted(!isMuted)}
            onUndo={handleUndo}
            onOpenMenu={handleReturnToMenu}
            onOpenRules={() => setShowRulesModal(true)}
            onToggleChat={() => {
              setShowChat(!showChat);
              setUnreadChatCount(0);
            }}
            unreadChatCount={unreadChatCount}
          />

          <section className="flex-1 w-full max-w-2xl flex items-center justify-center min-h-0 py-0.5 overflow-hidden my-auto max-h-[calc(100dvh-120px)]" aria-label="Game board area">
            <GameBoard
              grid={grid}
              players={players}
              activePlayer={activePlayer}
              theme={currentTheme}
              confirmMoves={confirmMoves}
              isAnimating={isAnimating}
              isMyTurn={isMyTurn}
              lastMove={lastMove}
              onCellClick={(r, c) => executeMove(r, c, true)}
              currentStepData={currentStepData}
            />
          </section>

          {/* Status Helper */}
          {isOnline && eliminatedPlayerIds.includes(myPlayerIndex) && (
            <footer className="text-[10px] sm:text-[11px] text-rose-300 font-semibold bg-rose-950/70 px-3 py-0.5 rounded-full border border-rose-500/40">
              You were eliminated! Spectating match...
            </footer>
          )}

          {isOnline && disconnectedPlayerIds.includes(activePlayer.id) && (
            <footer className="text-[10px] sm:text-[11px] text-amber-300 font-semibold bg-amber-950/70 px-3 py-0.5 rounded-full border border-amber-500/40 animate-pulse">
              {activePlayer.name} disconnected. Skipping turn...
            </footer>
          )}

          {isOnline && !eliminatedPlayerIds.includes(myPlayerIndex) && !disconnectedPlayerIds.includes(activePlayer.id) && !isMyTurn && (
            <footer className="text-[10px] sm:text-[11px] text-amber-300 font-semibold bg-amber-950/60 px-3 py-0.5 rounded-full border border-amber-500/30">
              Waiting for {activePlayer.name}'s move...
            </footer>
          )}

          {isOnline && !eliminatedPlayerIds.includes(myPlayerIndex) && isMyTurn && !confirmMoves && (
            <footer className="text-[10px] sm:text-[11px] text-emerald-300 font-bold bg-emerald-950/60 px-3 py-0.5 rounded-full border border-emerald-500/30 animate-pulse">
              Your turn! Tap any valid cell to place orb.
            </footer>
          )}

          {confirmMoves && isMyTurn && (
            <footer className="text-[10px] sm:text-[11px] text-sky-300 font-semibold bg-sky-950/60 px-3 py-0.5 rounded-full border border-sky-500/30 animate-pulse">
              Confirm moves enabled: Tap once to preview, tap again to place orb
            </footer>
          )}
        </div>
      )}

      {/* MODALS */}
      {showOnlineModal && (
        <OnlineLobbyModal
          onClose={() => setShowOnlineModal(false)}
          onStartMultiplayerGame={handleStartOnlineMatch}
          onSyncMultiplayerGame={handleSyncMultiplayerGame}
          defaultPreset={selectedPreset}
          defaultThemeId={selectedThemeId}
          defaultConfirmMoves={confirmMoves}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          players={players}
          onUpdatePlayers={setPlayers}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showStatsModal && (
        <StatsModal stats={stats} onClose={() => setShowStatsModal(false)} />
      )}

      {showRulesModal && (
        <HowToPlayModal onClose={() => setShowRulesModal(false)} />
      )}

      {winner && (
        <VictoryModal
          winner={winner}
          turns={turnsCount}
          maxChainLength={maxChainLengthInGame}
          totalExplosions={totalExplosionsInGame}
          onPlayAgain={handlePlayAgain}
          onReturnToMenu={handleReturnToMenu}
        />
      )}

      {isOnline && showChat && (
        <ChatOverlay
          chatMessages={chatMessages}
          activeEmojis={activeEmojis}
          currentPlayerName={players[myPlayerIndex]?.name || 'Player'}
          currentPlayerColor={players[myPlayerIndex]?.color || '#00e676'}
          onClose={() => setShowChat(false)}
        />
      )}
    </main>
  );
}

export default App;
