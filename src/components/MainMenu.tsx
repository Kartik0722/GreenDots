import React, { useState, useEffect } from 'react';
import { BoardPreset, AIDifficulty } from '../types/game';
import { BOARD_PRESETS } from '../constants/boardPresets';
import { THEMES } from '../constants/themes';
import {
  Play,
  Globe,
  BarChart2,
  Settings,
  HelpCircle,
  Bot,
  ShieldAlert,
  Download,
  Check,
  Smartphone,
  Share2,
  MoreVertical,
  X,
} from 'lucide-react';

interface MainMenuProps {
  playerCount: number;
  onPlayerCountChange: (count: number) => void;
  selectedPreset: BoardPreset;
  onPresetChange: (preset: BoardPreset) => void;
  selectedThemeId: string;
  onThemeChange: (themeId: string) => void;
  confirmMoves: boolean;
  onToggleConfirmMoves: () => void;
  playVsCPU: boolean;
  onTogglePlayVsCPU: () => void;
  cpuDifficulty: AIDifficulty;
  onCpuDifficultyChange: (diff: AIDifficulty) => void;
  onStartGame: () => void;
  onOpenOnlineLobby: () => void;
  onOpenPlayerSettings: () => void;
  onOpenStats: () => void;
  onOpenRules: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  playerCount,
  onPlayerCountChange,
  selectedPreset,
  onPresetChange,
  selectedThemeId,
  onThemeChange,
  confirmMoves,
  onToggleConfirmMoves,
  playVsCPU,
  onTogglePlayVsCPU,
  cpuDifficulty,
  onCpuDifficultyChange,
  onStartGame,
  onOpenOnlineLobby,
  onOpenPlayerSettings,
  onOpenStats,
  onOpenRules,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } else {
      // If browser blocks native prompt (e.g. on HTTP LAN IP or iOS/Brave), show step-by-step guide
      setShowInstallGuide(true);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto h-full flex flex-col justify-between py-5 px-4 sm:px-6 overflow-y-auto scrollbar-none">
      {/* Header Title */}
      <div className="text-center pt-1 pb-2">
        <div className="inline-flex items-center justify-center gap-2 mb-1">
          <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#00e676]" />
          <span className="w-3.5 h-3.5 rounded-full bg-rose-500 shadow-[0_0_12px_#ff1744]" />
          <span className="w-3.5 h-3.5 rounded-full bg-sky-400 shadow-[0_0_12px_#00b0ff]" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-md">
          Chain Reaction
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          The ultimate tactical explosion board game
        </p>

        {/* ALWAYS VISIBLE PWA Install Button for Android / Mobile */}
        {!isInstalled && (
          <div className="mt-2">
            <button
              onClick={handleInstallClick}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-sky-500/30 flex items-center justify-center gap-1.5 mx-auto animate-pulse transition-all active:scale-95 cursor-pointer border border-sky-400/40"
            >
              <Download className="w-3.5 h-3.5" />
              Install App on Android (Home Screen)
            </button>
          </div>
        )}
      </div>

      {/* Main Form Settings */}
      <div className="space-y-3 bg-slate-900/60 p-4 sm:p-5 rounded-2xl border border-slate-800/80 backdrop-blur-md shadow-xl">
        {/* Players Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Number of Players
          </label>
          <select
            value={playerCount}
            onChange={(e) => onPlayerCountChange(Number(e.target.value))}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 text-white font-medium border border-slate-700/60 focus:outline-none focus:border-sky-500 transition-colors"
          >
            {[2, 3, 4, 5, 6, 7, 8].map((num) => (
              <option key={num} value={num}>
                {num} Player Game
              </option>
            ))}
          </select>
        </div>

        {/* Board Size */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Board Size
          </label>
          <select
            value={selectedPreset.id}
            onChange={(e) => {
              const p = BOARD_PRESETS.find((b) => b.id === e.target.value);
              if (p) onPresetChange(p);
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 text-white font-medium border border-slate-700/60 focus:outline-none focus:border-sky-500 transition-colors"
          >
            {BOARD_PRESETS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        {/* Theme Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Theme
          </label>
          <select
            value={selectedThemeId}
            onChange={(e) => onThemeChange(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 text-white font-medium border border-slate-700/60 focus:outline-none focus:border-sky-500 transition-colors"
          >
            {Object.values(THEMES).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Confirm Moves Toggle */}
        <label className="flex items-center gap-3 cursor-pointer py-1 select-none">
          <input
            type="checkbox"
            checked={confirmMoves}
            onChange={onToggleConfirmMoves}
            className="w-5 h-5 rounded bg-slate-800 border-slate-600 text-sky-500 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-sky-500"
          />
          <div className="text-sm font-medium text-slate-200">
            Confirm moves (tap twice)
          </div>
        </label>

        {/* Play vs CPU Toggle */}
        <label className="flex items-center gap-3 cursor-pointer py-1 select-none">
          <input
            type="checkbox"
            checked={playVsCPU}
            onChange={onTogglePlayVsCPU}
            className="w-5 h-5 rounded bg-slate-800 border-slate-600 text-emerald-500 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-emerald-500"
          />
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <Bot className="w-4 h-4 text-emerald-400" />
            Play vs CPU (Bots)
          </div>
        </label>

        {/* CPU Difficulty Selector */}
        {playVsCPU && (
          <div className="pt-1 transition-all">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1 flex items-center justify-between">
              <span>CPU Difficulty</span>
              {cpuDifficulty === 'impossible' && (
                <span className="flex items-center gap-1 text-[11px] font-bold text-rose-400 animate-pulse">
                  <ShieldAlert className="w-3.5 h-3.5" /> Grandmaster AI
                </span>
              )}
            </label>
            <select
              value={cpuDifficulty}
              onChange={(e) => onCpuDifficultyChange(e.target.value as AIDifficulty)}
              className={`w-full px-3.5 py-2 rounded-xl text-white font-semibold border transition-all ${
                cpuDifficulty === 'impossible'
                  ? 'bg-rose-950/80 border-rose-500/60 shadow-[0_0_15px_rgba(244,63,94,0.3)]'
                  : 'bg-slate-800/90 border-slate-700/60'
              }`}
            >
              <option value="easy">Easy (Casual)</option>
              <option value="medium">Medium (Tactical)</option>
              <option value="hard">Hard (Lookahead Minimax)</option>
              <option value="impossible">🔥 IMPOSSIBLE (Grandmaster Minimax)</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Action Buttons */}
      <div className="space-y-2.5 my-3">
        {/* PLAY BUTTON */}
        <button
          onClick={onStartGame}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-extrabold text-lg shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:shadow-[0_0_30px_rgba(16,185,129,0.6)] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Play className="w-6 h-6 fill-current" />
          PLAY NOW
        </button>

        {/* ONLINE MULTIPLAYER */}
        <button
          onClick={onOpenOnlineLobby}
          className="w-full py-3 px-6 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 text-sky-400 border border-sky-500/40 hover:border-sky-400 font-bold text-sm shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Globe className="w-5 h-5 text-sky-400 animate-pulse" />
          ONLINE MULTIPLAYER (ROOMS)
        </button>
      </div>

      {/* Game Objective Description */}
      <p className="text-center text-[11px] sm:text-xs text-slate-400 px-3">
        The objective of Chain Reaction is to take control of the board by eliminating your opponents' orbs.
      </p>

      {/* Bottom Navigation Buttons */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800/80">
        <button
          onClick={onOpenStats}
          className="py-2 px-2 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex flex-col items-center gap-1 transition-all"
        >
          <BarChart2 className="w-4 h-4 text-emerald-400" />
          STATS
        </button>

        <button
          onClick={onOpenPlayerSettings}
          className="py-2 px-2 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex flex-col items-center gap-1 transition-all"
        >
          <Settings className="w-4 h-4 text-sky-400" />
          PLAYERS
        </button>

        <button
          onClick={onOpenRules}
          className="py-2 px-2 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex flex-col items-center gap-1 transition-all"
        >
          <HelpCircle className="w-4 h-4 text-amber-400" />
          RULES
        </button>
      </div>

      {/* HOW TO INSTALL MODAL */}
      {showInstallGuide && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/80 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-sky-400" />
                <h3 className="font-bold text-white text-base">Install on Android / iOS</h3>
              </div>
              <button
                onClick={() => setShowInstallGuide(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3.5 text-xs text-slate-300">
              <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <p className="font-bold text-sky-300 text-sm flex items-center gap-1.5">
                  <MoreVertical className="w-4 h-4" /> Android (Chrome, Brave, Edge):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  <li>Tap the <strong>3 dots (⋮)</strong> in browser menu.</li>
                  <li>Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</li>
                  <li>Tap <strong>Install / Add</strong>.</li>
                </ol>
              </div>

              <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <p className="font-bold text-emerald-300 text-sm flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" /> iOS (Safari):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  <li>Tap the <strong>Share (⎙ / ↥)</strong> button.</li>
                  <li>Scroll down and tap <strong>"Add to Home Screen"</strong>.</li>
                </ol>
              </div>

              <p className="text-[11px] text-center text-slate-400">
                🚀 When installed, the app runs in full-screen standalone mode with zero browser address bars!
              </p>
            </div>

            <button
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
