import React from 'react';
import { PlayerConfig, ThemeConfig } from '../types/game';
import { Volume2, VolumeX, RotateCcw, Menu, MessageSquare, HelpCircle, UserCheck } from 'lucide-react';
import { soundEngine } from '../engine/soundEngine';

interface GameHUDProps {
  players: PlayerConfig[];
  activePlayer: PlayerConfig;
  eliminatedPlayerIds: number[];
  orbCounts: Record<number, number>;
  theme: ThemeConfig;
  isMuted: boolean;
  canUndo: boolean;
  isOnline: boolean;
  myPlayerIndex: number;
  isAIThinking: boolean;
  onToggleMute: () => void;
  onUndo: () => void;
  onOpenMenu: () => void;
  onOpenRules: () => void;
  onToggleChat?: () => void;
  unreadChatCount?: number;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  players,
  activePlayer,
  eliminatedPlayerIds,
  orbCounts,
  isMuted,
  canUndo,
  isOnline,
  myPlayerIndex,
  isAIThinking,
  onToggleMute,
  onUndo,
  onOpenMenu,
  onOpenRules,
  onToggleChat,
  unreadChatCount = 0,
}) => {
  const isMyTurn = !isOnline || activePlayer.id === myPlayerIndex;

  return (
    <header className="w-full max-w-2xl px-2 sm:px-3 py-1 sm:py-1.5 flex flex-col gap-1.5 z-20">
      {/* Top action row */}
      <div className="flex items-center justify-between gap-2">
        {/* Left: Menu & Rules */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            onClick={onOpenMenu}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/50 shadow-md backdrop-blur transition-all active:scale-95"
            title="Menu & Settings"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            onClick={onOpenRules}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/50 shadow-md backdrop-blur transition-all active:scale-95"
            title="How to Play"
          >
            <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Center: Active Player Turn Pill */}
        <div
          className={`flex items-center gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border shadow-lg backdrop-blur bg-slate-950/80 transition-all duration-300 ${
            isOnline && isMyTurn ? 'ring-2 ring-emerald-400/80 animate-pulse' : ''
          }`}
          style={{
            borderColor: `${activePlayer.color}66`,
            boxShadow: `0 0 15px ${activePlayer.color}40`,
          }}
        >
          <span
            className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full animate-pulse shadow-sm"
            style={{
              backgroundColor: activePlayer.color,
              boxShadow: `0 0 10px ${activePlayer.glowColor || activePlayer.color}`,
            }}
          />
          <span className="font-bold text-xs sm:text-sm md:text-base tracking-wide text-white flex items-center gap-1.5">
            {isOnline ? (
              isMyTurn ? (
                <>
                  <span className="text-emerald-400 font-extrabold">YOUR TURN</span>
                  <span className="text-[11px] text-slate-300 font-normal">({activePlayer.name})</span>
                </>
              ) : (
                <span className="text-slate-300 font-medium">Waiting for {activePlayer.name}...</span>
              )
            ) : isAIThinking ? (
              `${activePlayer.name} (Thinking...)`
            ) : (
              `${activePlayer.name}'s Turn`
            )}
          </span>
        </div>

        {/* Right: Sound, Undo, Chat */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {isOnline && onToggleChat && (
            <button
              onClick={onToggleChat}
              className="relative p-1.5 sm:p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/50 shadow-md backdrop-blur transition-all active:scale-95"
              title="Chat & Emojis"
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-rose-500 text-[10px] font-bold rounded-full text-white animate-bounce">
                  {unreadChatCount}
                </span>
              )}
            </button>
          )}

          {!isOnline && canUndo && (
            <button
              onClick={onUndo}
              className="p-1.5 sm:p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/50 shadow-md backdrop-blur transition-all active:scale-95"
              title="Undo Move"
            >
              <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          <button
            onClick={() => {
              onToggleMute();
              soundEngine.setMuted(!isMuted);
            }}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/50 shadow-md backdrop-blur transition-all active:scale-95"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Bottom: Player Badges & Orb Counters */}
      <div className="flex items-center justify-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
        {players.map((p, idx) => {
          const isCurrent = p.id === activePlayer.id;
          const isEliminated = eliminatedPlayerIds.includes(p.id);
          const count = orbCounts[p.id] || 0;
          const isMe = isOnline && idx === myPlayerIndex;

          return (
            <div
              key={p.id}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition-all duration-200 ${
                isEliminated
                  ? 'opacity-35 line-through bg-slate-900/40 border-slate-800 text-slate-400'
                  : isCurrent
                  ? 'bg-slate-900/90 border-slate-400 shadow-md scale-105'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-300'
              }`}
              style={{
                borderColor: isCurrent ? p.color : undefined,
              }}
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: p.color,
                  boxShadow: isCurrent ? `0 0 8px ${p.color}` : undefined,
                }}
              />
              <span className="truncate max-w-[65px] sm:max-w-[90px] flex items-center gap-1">
                {p.name} {isMe && <UserCheck className="w-2.5 h-2.5 text-emerald-400 inline" />}
              </span>
              <span className="px-1 py-0.2 rounded bg-black/40 text-[10px] font-mono font-bold text-white">
                {count}
              </span>
            </div>
          );
        })}
      </div>
    </header>
  );
};
