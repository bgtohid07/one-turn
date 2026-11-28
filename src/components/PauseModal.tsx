import { Play, RotateCcw, SlidersHorizontal, Home } from 'lucide-react';
import { formatTimeMMSS } from '../game/rules';

interface PauseModalProps {
  score: number;
  energy: number;
  timeSurvived: number;
  shiftLabel: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  score,
  energy,
  timeSurvived,
  shiftLabel,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#060911]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-7">
        <div className="mb-6">
          <h2
            id="pause-title"
            className="font-display text-2xl font-bold text-slate-50 tracking-tight"
          >
            Paused
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {shiftLabel} · Run frozen
          </p>
        </div>

        {/* Snapshot Stats */}
        <div className="grid grid-cols-3 gap-3 pb-6 mb-6 border-b border-white/10">
          <div>
            <div className="text-xs text-slate-400">Score</div>
            <div className="font-mono text-lg font-bold text-slate-50 tabular-nums mt-0.5">
              {score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Energy</div>
            <div className="font-mono text-lg font-bold text-amber-300 tabular-nums mt-0.5">
              {energy}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Time</div>
            <div className="font-mono text-lg font-bold text-slate-100 tabular-nums mt-0.5">
              {formatTimeMMSS(timeSurvived)}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#090C14] font-display font-bold text-sm transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#182136] hover:bg-[#202c47] text-slate-100 font-medium text-sm border border-white/10 transition-colors duration-150 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Restart Run</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#131A2C] hover:bg-[#1B253D] text-slate-300 hover:text-white text-xs font-medium border border-white/10 transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#131A2C] hover:bg-[#1B253D] text-slate-300 hover:text-white text-xs font-medium border border-white/10 transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
