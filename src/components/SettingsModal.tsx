import React from 'react';
import { PlayerConfig, AIDifficulty } from '../types/game';
import { DEFAULT_PLAYER_COLORS } from '../constants/themes';
import { X, User, Bot, Check } from 'lucide-react';

interface SettingsModalProps {
  players: PlayerConfig[];
  onUpdatePlayers: (players: PlayerConfig[]) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  players,
  onUpdatePlayers,
  onClose,
}) => {
  const [currentPlayers, setCurrentPlayers] = React.useState<PlayerConfig[]>(players);

  const handleNameChange = (idx: number, name: string) => {
    const updated = [...currentPlayers];
    updated[idx] = { ...updated[idx], name };
    setCurrentPlayers(updated);
  };

  const handleColorChange = (idx: number, color: string, glow: string) => {
    const updated = [...currentPlayers];
    updated[idx] = { ...updated[idx], color, glowColor: glow };
    setCurrentPlayers(updated);
  };

  const handleToggleAI = (idx: number) => {
    const updated = [...currentPlayers];
    updated[idx] = { ...updated[idx], isAI: !updated[idx].isAI };
    setCurrentPlayers(updated);
  };

  const handleDifficultyChange = (idx: number, diff: AIDifficulty) => {
    const updated = [...currentPlayers];
    updated[idx] = { ...updated[idx], aiDifficulty: diff };
    setCurrentPlayers(updated);
  };

  const handleSave = () => {
    onUpdatePlayers(currentPlayers);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <User className="w-5 h-5 text-sky-400" />
            Player Customization
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player list */}
        <div className="py-4 space-y-3 overflow-y-auto flex-1 pr-1 scrollbar-none">
          {currentPlayers.map((player, idx) => (
            <div
              key={player.id}
              className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  maxLength={15}
                  value={player.name}
                  onChange={(e) => handleNameChange(idx, e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold text-sm focus:outline-none focus:border-sky-500 max-w-[140px] sm:max-w-none"
                />

                <button
                  onClick={() => handleToggleAI(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                    player.isAI
                      ? 'bg-purple-950/80 border-purple-500/60 text-purple-300'
                      : 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                  }`}
                >
                  {player.isAI ? (
                    <>
                      <Bot className="w-3.5 h-3.5" /> CPU
                    </>
                  ) : (
                    <>
                      <User className="w-3.5 h-3.5" /> Human
                    </>
                  )}
                </button>
              </div>

              {/* AI difficulty per player if AI */}
              {player.isAI && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-semibold text-slate-400">AI Difficulty:</span>
                  <select
                    value={player.aiDifficulty}
                    onChange={(e) => handleDifficultyChange(idx, e.target.value as AIDifficulty)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white font-medium"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                    <option value="impossible">Impossible (GM)</option>
                  </select>
                </div>
              )}

              {/* Color picker palette */}
              <div className="flex items-center gap-2 pt-1 overflow-x-auto">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">Color:</span>
                {DEFAULT_PLAYER_COLORS.map((col) => {
                  const isSelected = player.color === col.color;
                  return (
                    <button
                      key={col.color}
                      onClick={() => handleColorChange(idx, col.color, col.glow)}
                      className={`w-6 h-6 rounded-full flex-shrink-0 transition-transform flex items-center justify-center ${
                        isSelected ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col.color }}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 text-black stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer actions */}
        <div className="pt-3 border-t border-slate-800 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-bold text-sm shadow-md"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
