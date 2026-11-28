import { X } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
  onStart?: () => void;
}

const SHIFTS = [
  {
    name: 'Gravity Shift',
    effect: 'Directional pull drifts your orb across the arena.',
  },
  {
    name: 'Mirror World',
    effect: 'Movement controls invert until the next shift.',
  },
  {
    name: 'Chaos Mode',
    effect: 'Obstacles accelerate sharply, while every point counts double.',
  },
  {
    name: 'Slow Motion',
    effect: 'Time dilates so you can thread dense hazard patterns.',
  },
  {
    name: 'Color Shift',
    effect: 'The arena transforms palette, reverses spin, and drops bonus energy.',
  },
];

export function HowToPlayModal({ onClose, onStart }: HowToPlayModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/82 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-8 my-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id="howto-title"
              className="font-display text-2xl font-bold text-slate-50 tracking-tight"
            >
              How to Play
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Understand in five seconds. Survive as the arena evolves.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Play"
            className="w-9 h-9 rounded-lg bg-[#161F33] hover:bg-[#1E2B45] text-slate-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Core Loop */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 mb-6 border-b border-white/10">
          <div>
            <div className="font-display text-sm font-bold text-slate-100">
              01. Move & Dash
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              Steer with WASD, Arrow keys, or touch drag. Press Space to phase-dash through tight gaps.
            </p>
          </div>
          <div>
            <div className="font-display text-sm font-bold text-amber-300">
              02. Collect Energy
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              Grab glowing crystals to chain score combos. Every pickup mutates arena spin or tempo.
            </p>
          </div>
          <div>
            <div className="font-display text-sm font-bold text-rose-300">
              03. Read Telegraphs
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              Sweepers, Lancers, Pulse Mines, and Seekers preview their path before striking.
            </p>
          </div>
        </div>

        {/* Reality Shifts Breakdown */}
        <div className="mb-6">
          <h3 className="font-display text-sm font-bold text-slate-100 mb-3">
            Reality Shifts · Every 15 Seconds
          </h3>
          <div className="divide-y divide-white/8">
            {SHIFTS.map((shift) => (
              <div
                key={shift.name}
                className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
              >
                <span className="text-xs font-semibold text-slate-100 whitespace-nowrap shrink-0">
                  {shift.name}
                </span>
                <span className="text-xs text-slate-400 sm:text-right">
                  {shift.effect}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-[#161F33] hover:bg-[#1E2B45] text-slate-200 text-xs font-medium border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            Close
          </button>
          {onStart && (
            <button
              type="button"
              onClick={onStart}
              className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#090C14] font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap cursor-pointer"
            >
              Play Now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
