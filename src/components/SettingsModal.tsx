import { X } from 'lucide-react';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const patch = (partial: Partial<GameSettings>) => {
    onChange({ ...settings, ...partial });
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/82 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-8 my-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id="settings-title"
              className="font-display text-2xl font-bold text-slate-50 tracking-tight"
            >
              Settings
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Preferences are saved automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 rounded-lg bg-[#161F33] hover:bg-[#1E2B45] text-slate-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Audio Toggle + Volume */}
          <div className="pb-5 border-b border-white/10">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <div className="text-sm font-medium text-slate-100">Sound Effects</div>
                <div className="text-xs text-slate-400">Procedural arcade chimes and cues</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!settings.muted}
                aria-label="Toggle sound effects"
                onClick={() => patch({ muted: !settings.muted })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !settings.muted
                    ? 'bg-amber-400 text-[#090C14]'
                    : 'bg-[#161F33] text-slate-400 border border-white/10'
                }`}
              >
                {settings.muted ? 'Muted' : 'On'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="volume-slider" className="text-xs text-slate-400 whitespace-nowrap">
                Volume
              </label>
              <input
                id="volume-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                disabled={settings.muted}
                onChange={(e) => patch({ volume: Number(e.target.value) / 100 })}
                className="flex-1 accent-amber-400 cursor-pointer disabled:opacity-40"
              />
              <span className="font-mono text-xs text-slate-300 tabular-nums w-9 text-right">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
          </div>

          {/* Difficulty Mode */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">Difficulty</div>
              <div className="text-xs text-slate-400">
                Applies on your next run
              </div>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090D18] border border-white/8 shrink-0">
              <button
                type="button"
                onClick={() => patch({ difficulty: 'standard' })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.difficulty === 'standard'
                    ? 'bg-[#1D2842] text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                3 Shields
              </button>
              <button
                type="button"
                onClick={() => patch({ difficulty: 'sudden_death' })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.difficulty === 'sudden_death'
                    ? 'bg-rose-500/25 text-rose-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                1-Hit
              </button>
            </div>
          </div>

          {/* Screen Shake */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">Screen Shake</div>
              <div className="text-xs text-slate-400">Impact feedback on hits and shifts</div>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090D18] border border-white/8 shrink-0">
              <button
                type="button"
                onClick={() => patch({ screenShake: 'normal' })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.screenShake === 'normal'
                    ? 'bg-[#1D2842] text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => patch({ screenShake: 'reduced' })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.screenShake === 'reduced'
                    ? 'bg-[#1D2842] text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Reduced
              </button>
            </div>
          </div>

          {/* Touch Controls */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">Touch Controls</div>
              <div className="text-xs text-slate-400">On-screen Dash button & drag ring</div>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090D18] border border-white/8 shrink-0">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'always', label: 'On' },
                  { id: 'off', label: 'Off' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ touchControls: opt.id })}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    settings.touchControls === opt.id
                      ? 'bg-[#1D2842] text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* High Contrast Hazards */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">High-Contrast Hazards</div>
              <div className="text-xs text-slate-400">Bright white spines on obstacles</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.highContrastHazards}
              aria-label="Toggle high contrast hazards"
              onClick={() => patch({ highContrastHazards: !settings.highContrastHazards })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.highContrastHazards
                  ? 'bg-amber-400 text-[#090C14]'
                  : 'bg-[#161F33] text-slate-400 border border-white/10'
              }`}
            >
              {settings.highContrastHazards ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="flex justify-end mt-7 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#090C14] font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
