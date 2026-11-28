import { useState } from 'react';
import { X, Trash2, Globe, Monitor, LogIn, LogOut } from 'lucide-react';
import { formatTimeMMSS } from '../game/rules';
import type { LeaderboardEntry } from '../game/types';

export type LeaderboardTab = 'local' | 'global';

interface LeaderboardModalProps {
  localEntries: LeaderboardEntry[];
  globalEntries: LeaderboardEntry[];
  globalLoading: boolean;
  globalError: string | null;
  currentUid: string | null;
  userEmail: string | null;
  authBusy: boolean;
  initialTab?: LeaderboardTab;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetCustom: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  localEntries,
  globalEntries,
  globalLoading,
  globalError,
  currentUid,
  userEmail,
  authBusy,
  initialTab = 'local',
  onSignIn,
  onSignOut,
  onResetCustom,
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<LeaderboardTab>(initialTab);
  const hasCustomScores = localEntries.some((e) => !e.isSeed);
  const activeEntries = tab === 'local' ? localEntries : globalEntries;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/82 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-8 my-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="leaderboard-title"
              className="font-display text-2xl font-bold text-slate-50 tracking-tight"
            >
              Leaderboard
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {tab === 'local'
                ? 'Top 10 runs saved locally on this device.'
                : 'Live top 25 runs synced globally via Firestore.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="w-9 h-9 rounded-lg bg-[#161F33] hover:bg-[#1E2B45] text-slate-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Local / Global Segmented Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090D18] border border-white/8"
            role="tablist"
            aria-label="Leaderboard scope"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'local'}
              onClick={() => setTab('local')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'local'
                  ? 'bg-[#1D2842] text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Local</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'global'}
              onClick={() => setTab('global')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'global'
                  ? 'bg-[#1D2842] text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Global</span>
            </button>
          </div>

          {tab === 'global' && (
            <div className="flex items-center gap-2 text-xs">
              {currentUid ? (
                <>
                  <span
                    className="text-slate-400 max-w-[150px] truncate"
                    title={userEmail ?? 'Signed in'}
                  >
                    {userEmail ?? 'Signed in'}
                  </span>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161F33] hover:bg-[#1E2B45] text-slate-300 hover:text-white border border-white/10 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-3 h-3" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/30 font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Table / Loading / Empty / Error States */}
        <div className="max-h-[340px] overflow-y-auto pr-1">
          {tab === 'global' && globalError ? (
            <div className="py-10 text-center text-xs text-rose-300 leading-relaxed">
              {globalError}
            </div>
          ) : tab === 'global' && globalLoading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Syncing global scores...
            </div>
          ) : activeEntries.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 leading-relaxed">
              {tab === 'global'
                ? 'No global runs published yet. Finish a run and sign in with Google to set the first world record.'
                : 'No local runs recorded yet.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-medium text-slate-400">
                  <th className="py-2 pr-3 font-medium w-10">#</th>
                  <th className="py-2 pr-3 font-medium">Player</th>
                  <th className="py-2 px-3 font-medium text-right">Score</th>
                  <th className="py-2 px-3 font-medium text-right">Energy</th>
                  <th className="py-2 pl-3 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-sm">
                {activeEntries.map((entry, idx) => {
                  const isHighlighted =
                    tab === 'local'
                      ? !entry.isSeed
                      : Boolean(currentUid && entry.uid === currentUid);

                  return (
                    <tr
                      key={entry.id}
                      className={isHighlighted ? 'bg-amber-400/[0.06]' : undefined}
                    >
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-baseline gap-2">
                          <span
                            className={`font-mono text-xs font-bold tracking-wider ${
                              isHighlighted ? 'text-amber-300' : 'text-slate-100'
                            }`}
                          >
                            {entry.name}
                          </span>
                          {entry.difficulty === 'sudden_death' && (
                            <span className="text-[11px] text-rose-300">1-Hit</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-sm font-bold text-slate-50 text-right tabular-nums">
                        {entry.score.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-300 text-right tabular-nums">
                        {entry.energy}
                      </td>
                      <td className="py-2.5 pl-3 font-mono text-xs text-slate-400 text-right tabular-nums">
                        {formatTimeMMSS(entry.timeSurvived)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 mt-6 pt-4 border-t border-white/10">
          {tab === 'local' ? (
            hasCustomScores ? (
              <button
                type="button"
                onClick={onResetCustom}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Custom Scores</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500">
                Complete a run to claim your spot.
              </span>
            )
          ) : (
            <span className="text-xs text-slate-500">
              {currentUid
                ? 'Signed in · New scores sync automatically.'
                : 'Sign in with Google to publish scores globally.'}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#161F33] hover:bg-[#1E2B45] text-slate-100 text-xs font-medium border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
