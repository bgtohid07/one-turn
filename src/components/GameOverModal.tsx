import { useState, type FormEvent } from 'react';
import { RotateCcw, Trophy, Home, Check, Globe } from 'lucide-react';
import { formatTimeMMSS } from '../game/rules';
import { sanitizeArcadeTag } from '../game/globalScoreValidation';
import type { RunSummary } from '../game/types';

export type GlobalPublishStatus = 'idle' | 'saving' | 'saved' | 'error';

interface GameOverModalProps {
  summary: RunSummary;
  initialTag: string;
  scoreSaved: boolean;
  globalStatus: GlobalPublishStatus;
  globalError: string | null;
  isSignedIn: boolean;
  authBusy: boolean;
  onSaveScore: (tag: string) => void;
  onPublishGlobal: (tag: string) => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  initialTag,
  scoreSaved,
  globalStatus,
  globalError,
  isSignedIn,
  authBusy,
  onSaveScore,
  onPublishGlobal,
  onPlayAgain,
  onOpenLeaderboard,
  onMainMenu,
}: GameOverModalProps) {
  const [tag, setTag] = useState(initialTag);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeArcadeTag(tag);
    setTag(clean);
    onSaveScore(clean);
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#060911]/82 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-8 my-auto">
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <div>
            <h2
              id="gameover-title"
              className="font-display text-2xl sm:text-3xl font-extrabold text-slate-50 tracking-tight"
            >
              Run Ended
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {summary.difficulty === 'sudden_death' ? 'Sudden Death' : 'Standard Mode'}
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                ·
              </span>
              {summary.isNewBest ? (
                <span className="text-amber-300 font-semibold">New Personal Best</span>
              ) : (
                <span>Best {summary.bestScore.toLocaleString()}</span>
              )}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Final Score</div>
            <div
              className="font-mono text-3xl font-bold text-amber-300 tabular-nums leading-tight"
              data-testid="gameover-score"
            >
              {summary.score.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Run Progress Metrics */}
        <div className="grid grid-cols-3 gap-4 py-4 mb-5 border-y border-white/10">
          <div>
            <div className="text-xs text-slate-400">Survived</div>
            <div className="font-mono text-base font-bold text-slate-100 tabular-nums mt-0.5">
              {formatTimeMMSS(summary.timeSurvived)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Energy</div>
            <div className="font-mono text-base font-bold text-slate-100 tabular-nums mt-0.5">
              {summary.energy}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Shifts</div>
            <div className="font-mono text-base font-bold text-slate-100 tabular-nums mt-0.5">
              {summary.shiftsSurvived}
            </div>
          </div>
        </div>

        {/* Unlocked Achievements During Run */}
        {summary.unlockedAchievements.length > 0 && (
          <div className="mb-5 pb-4 border-b border-white/10">
            <div className="text-xs font-medium text-amber-300 mb-2">
              Milestones Unlocked
            </div>
            <ul className="space-y-1.5">
              {summary.unlockedAchievements.map((ach) => (
                <li key={ach.id} className="text-xs text-slate-200 flex items-baseline gap-2">
                  <span className="font-semibold text-slate-50">{ach.title}</span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-400">{ach.description}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Save to Local & Global Leaderboards */}
        {summary.score > 0 && (
          <form onSubmit={handleSubmit} className="mb-6">
            <label
              htmlFor="player-tag-input"
              className="block text-xs text-slate-400 mb-1.5"
            >
              Leaderboard Name
            </label>
            <div className="flex items-center gap-2">
              <input
                id="player-tag-input"
                type="text"
                maxLength={8}
                value={tag}
                disabled={scoreSaved && globalStatus === 'saved'}
                onChange={(e) => setTag(e.target.value.toUpperCase())}
                placeholder="YOU"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#090D18] border border-white/15 text-sm font-mono uppercase tracking-wider text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={scoreSaved || globalStatus === 'saving'}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scoreSaved
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 cursor-default'
                    : 'bg-[#19233A] hover:bg-[#23314F] text-slate-100 border border-white/10'
                }`}
              >
                {scoreSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{globalStatus === 'saved' ? 'Synced' : 'Saved'}</span>
                  </>
                ) : (
                  <span>{isSignedIn ? 'Save & Sync' : 'Save Local'}</span>
                )}
              </button>
            </div>

            {/* Global Sync status or 1-click Google sign-in & publish */}
            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
              {globalStatus === 'saved' ? (
                <span className="text-emerald-300">
                  Published to the Global Leaderboard.
                </span>
              ) : globalStatus === 'saving' ? (
                <span className="text-slate-400">Publishing to Global Leaderboard...</span>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    const clean = sanitizeArcadeTag(tag);
                    setTag(clean);
                    onPublishGlobal(clean);
                  }}
                  className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isSignedIn
                      ? 'Publish to Global Leaderboard'
                      : authBusy
                        ? 'Signing in with Google...'
                        : 'Sign in with Google & Publish Globally'}
                  </span>
                </button>
              )}
            </div>

            {globalError && (
              <p className="mt-1.5 text-xs text-rose-300">{globalError}</p>
            )}
          </form>
        )}

        {/* Primary Retry & Secondary Navigation */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#090C14] font-display font-bold text-base tracking-wide shadow-[0_8px_24px_rgba(245,158,11,0.25)] transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Play Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#151D31] hover:bg-[#1E2944] text-slate-200 hover:text-white text-xs font-medium border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#151D31] hover:bg-[#1E2944] text-slate-200 hover:text-white text-xs font-medium border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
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
