import React from 'react';
import { HelpCircle, X, Zap, Shield, Target, Flame } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-amber-400" />
            How to Play Chain Reaction
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-4 space-y-4 overflow-y-auto flex-1 pr-1 text-slate-300 text-sm leading-relaxed scrollbar-none">
          {/* Section 1: Objective */}
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <h3 className="font-bold text-white flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-emerald-400" />
              Game Objective
            </h3>
            <p className="text-xs text-slate-400">
              The goal of Chain Reaction is to take total control of the board by eliminating all your opponents' orbs.
            </p>
          </div>

          {/* Section 2: Critical Mass Rules */}
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-sky-400" />
              Critical Mass & Cell Capacities
            </h3>
            <p className="text-xs text-slate-400">
              Each cell can only hold a certain amount of orbs before it reaches <strong>Critical Mass</strong> and explodes:
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="block font-extrabold text-amber-400 font-mono text-base">2 Orbs</span>
                <span className="text-[10px] uppercase font-bold text-slate-400">Corners (4)</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="block font-extrabold text-sky-400 font-mono text-base">3 Orbs</span>
                <span className="text-[10px] uppercase font-bold text-slate-400">Edges</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="block font-extrabold text-emerald-400 font-mono text-base">4 Orbs</span>
                <span className="text-[10px] uppercase font-bold text-slate-400">Interior</span>
              </div>
            </div>
          </div>

          {/* Section 3: Explosions & Chain Reactions */}
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-400" />
              Explosions & Cascades
            </h3>
            <p className="text-xs text-slate-400">
              When a cell reaches its critical mass, it explodes! The cell distributes 1 orb to each adjacent orthogonal cell (up, down, left, right).
            </p>
            <p className="text-xs text-slate-400">
              All neighboring cells convert to the exploding player's color. If those cells also reach critical mass, a cascading <strong>Chain Reaction</strong> is triggered!
            </p>
          </div>

          {/* Section 4: Elimination & Strategy Tips */}
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-400" />
              Winning Tactics vs Impossible AI
            </h3>
            <ul className="text-xs text-slate-400 space-y-1 list-disc list-inside">
              <li><strong>Secure Corners Early:</strong> Corners only require 2 orbs to explode and only have 2 vulnerable sides.</li>
              <li><strong>Watch Danger Zones:</strong> Never build 3 orbs in an interior cell if an opponent has a primed neighbor that could explode and capture your cluster.</li>
              <li><strong>Set Chain Traps:</strong> Prime your cells at <em>Critical Mass - 1</em> in a linked line to unleash massive multi-board wipeouts!</li>
            </ul>
          </div>
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="mt-3 w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm"
        >
          Got It, Let's Play!
        </button>
      </div>
    </div>
  );
};
