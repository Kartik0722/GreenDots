import React from 'react';
import { GameStats } from '../types/game';
import { BarChart2, X, Trophy, Zap, Flame, ShieldAlert } from 'lucide-react';

interface StatsModalProps {
  stats: GameStats;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ stats, onClose }) => {
  const winRate = stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-3xl p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-400" />
            Player Statistics
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overview Stats Cards */}
        <div className="grid grid-cols-2 gap-3 py-4">
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-xs uppercase font-bold text-slate-400">Win Rate</span>
              <span className="text-xl font-extrabold text-white font-mono">{winRate}%</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-xs uppercase font-bold text-slate-400">Games Won</span>
              <span className="text-xl font-extrabold text-white font-mono">
                {stats.gamesWon} / {stats.gamesPlayed}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-xs uppercase font-bold text-slate-400">Max Chain</span>
              <span className="text-xl font-extrabold text-white font-mono">
                {stats.maxChainLength} waves
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-xs uppercase font-bold text-slate-400">Explosions</span>
              <span className="text-xl font-extrabold text-white font-mono">
                {stats.totalExplosions}
              </span>
            </div>
          </div>
        </div>

        {/* Match History */}
        <div className="flex-1 overflow-y-auto pr-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Recent Match Records
          </h3>
          {stats.history.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No games played yet. Start a match!</p>
          ) : (
            <div className="space-y-2">
              {stats.history.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
                >
                  <div>
                    <span className="font-bold text-white block">{h.winner} won</span>
                    <span className="text-[10px] text-slate-400">
                      {h.playersCount} players • {h.turns} turns {h.vsAI && `• vs AI (${h.difficulty || 'Normal'})`}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-bold">
                    {h.maxChain}x chain
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="mt-4 w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
};
