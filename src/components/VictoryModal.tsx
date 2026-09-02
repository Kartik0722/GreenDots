import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { PlayerConfig } from '../types/game';
import { Trophy, RotateCcw, Home } from 'lucide-react';
import { soundEngine } from '../engine/soundEngine';

interface VictoryModalProps {
  winner: PlayerConfig;
  turns: number;
  maxChainLength: number;
  totalExplosions: number;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  winner,
  turns,
  maxChainLength,
  totalExplosions,
  onPlayAgain,
  onReturnToMenu,
}) => {
  useEffect(() => {
    soundEngine.playVictory();

    // Trigger double confetti blast
    const count = 200;
    const defaults = {
      origin: { y: 0.7 },
    };

    function fire(particleRatio: number, opts: confetti.Options) {
      confetti({
        ...defaults,
        ...opts,
        particleCount: Math.floor(count * particleRatio),
      });
    }

    fire(0.25, {
      spread: 26,
      startVelocity: 55,
      colors: [winner.color, '#ffffff', '#ffd700'],
    });
    fire(0.2, {
      spread: 60,
      colors: [winner.color, '#00e676', '#00b0ff'],
    });
    fire(0.35, {
      spread: 100,
      decay: 0.91,
      scalar: 0.8,
    });
  }, [winner]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700/80 rounded-3xl p-6 shadow-2xl text-center relative overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        {/* Glow backdrop in winner color */}
        <div
          className="absolute -top-20 -left-20 w-48 h-48 rounded-full blur-3xl opacity-30 pointer-events-none"
          style={{ backgroundColor: winner.color }}
        />
        <div
          className="absolute -bottom-20 -right-20 w-48 h-48 rounded-full blur-3xl opacity-30 pointer-events-none"
          style={{ backgroundColor: winner.color }}
        />

        {/* Trophy icon */}
        <div className="inline-flex p-4 rounded-3xl bg-slate-950/80 border border-amber-500/40 shadow-[0_0_25px_rgba(245,158,11,0.3)] mb-4">
          <Trophy className="w-12 h-12 text-amber-400 animate-bounce" />
        </div>

        {/* Winner Name */}
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          <span style={{ color: winner.color }}>{winner.name}</span> Wins!
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
          Total board domination achieved
        </p>

        {/* Game Stats Recap */}
        <div className="grid grid-cols-3 gap-2 my-5 p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
          <div className="text-center">
            <span className="block text-lg font-bold text-sky-400 font-mono">{turns}</span>
            <span className="text-[10px] uppercase font-bold text-slate-400">Turns</span>
          </div>
          <div className="text-center border-x border-slate-800">
            <span className="block text-lg font-bold text-emerald-400 font-mono">{maxChainLength}</span>
            <span className="text-[10px] uppercase font-bold text-slate-400">Max Chain</span>
          </div>
          <div className="text-center">
            <span className="block text-lg font-bold text-amber-400 font-mono">{totalExplosions}</span>
            <span className="text-[10px] uppercase font-bold text-slate-400">Explosions</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="space-y-2.5">
          <button
            onClick={onPlayAgain}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            PLAY AGAIN
          </button>
          <button
            onClick={onReturnToMenu}
            className="w-full py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm border border-slate-700/80 active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
