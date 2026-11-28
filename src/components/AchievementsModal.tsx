import { useState } from 'react';
import { X, Check, Lock } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/rules';

interface AchievementsModalProps {
  unlockedIds: Record<string, string>;
  totalRuns: number;
  totalEnergy: number;
  onClose: () => void;
}

type FilterMode = 'all' | 'unlocked' | 'locked';

export function AchievementsModal({
  unlockedIds,
  totalRuns,
  totalEnergy,
  onClose,
}: AchievementsModalProps) {
  const [filter, setFilter] = useState<FilterMode>('all');

  const unlockedCount = Object.keys(unlockedIds).length;
  const visible = ACHIEVEMENTS.filter((ach) => {
    const isUnlocked = Boolean(unlockedIds[ach.id]);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/82 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0F1524] border border-white/10 shadow-2xl p-6 sm:p-8 my-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="achievements-title"
              className="font-display text-2xl font-bold text-slate-50 tracking-tight"
            >
              Achievements
            </h2>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">
              {unlockedCount} of {ACHIEVEMENTS.length} unlocked
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                ·
              </span>
              {totalRuns} runs
              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                ·
              </span>
              {totalEnergy} total energy
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Achievements"
            className="w-9 h-9 rounded-lg bg-[#161F33] hover:bg-[#1E2B45] text-slate-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Interactive Filter Tabs */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090D18] border border-white/8 mb-5"
          role="tablist"
          aria-label="Filter achievements"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unlocked', label: 'Unlocked' },
              { id: 'locked', label: 'Locked' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#1D2842] text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Achievement List */}
        <div className="max-h-[340px] overflow-y-auto divide-y divide-white/8 pr-1">
          {visible.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {filter === 'unlocked'
                ? 'No milestones unlocked yet. Play a run to earn your first spark.'
                : 'Every milestone unlocked. Remarkable.'}
            </div>
          ) : (
            visible.map((ach) => {
              const unlockedAt = unlockedIds[ach.id];
              const isUnlocked = Boolean(unlockedAt);
              return (
                <div
                  key={ach.id}
                  className="py-3 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                        isUnlocked
                          ? 'bg-amber-400/18 text-amber-300'
                          : 'bg-white/5 text-slate-500'
                      }`}
                      aria-hidden="true"
                    >
                      {isUnlocked ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          isUnlocked ? 'text-slate-100' : 'text-slate-400'
                        }`}
                      >
                        {ach.title}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {ach.description}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0 mt-0.5">
                    {isUnlocked ? 'Unlocked' : 'Locked'}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end mt-5 pt-4 border-t border-white/10">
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
