import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatTimeMMSS } from '../game/rules';
import type { HUDState, RealityShiftKind } from '../game/types';

interface GameHUDProps {
  hud: HUDState;
  muted: boolean;
  showTouchDash: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onTriggerDash: () => void;
}

function ShieldSocket({ state }: { state: 'full' | 'cracked' | 'empty' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 shrink-0"
      aria-hidden="true"
    >
      {/* Dark outer silhouette */}
      <path
        d="M12 2.4L20 6v6.2c0 4.6-3.4 8.3-8 9.6-4.6-1.3-8-5-8-9.6V6l8-3.6z"
        fill="#090C14"
        stroke="rgba(9,12,20,0.95)"
        strokeWidth="2"
      />
      {state === 'full' && (
        <>
          <path
            d="M12 3.8L18.6 6.8v5.2c0 3.9-2.8 7-6.6 8.2-3.8-1.2-6.6-4.3-6.6-8.2V6.8L12 3.8z"
            fill="#F59E0B"
          />
          <path
            d="M12 5.3L17.1 7.6v1.8L12 7.1 6.9 9.4V7.6L12 5.3z"
            fill="#FEF3C7"
            opacity="0.72"
          />
        </>
      )}
      {state === 'cracked' && (
        <>
          <path
            d="M12 3.8L18.6 6.8v5.2c0 3.9-2.8 7-6.6 8.2-3.8-1.2-6.6-4.3-6.6-8.2V6.8L12 3.8z"
            fill="#F43F5E"
            opacity="0.65"
          />
          <path
            d="M13 6l-2.2 4.2 2.5 1.8-2.6 5.2"
            fill="none"
            stroke="#090C14"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {state === 'empty' && (
        <path
          d="M12 4.2L18.1 7v5c0 3.6-2.6 6.5-6.1 7.6-3.5-1.1-6.1-4-6.1-7.6V7L12 4.2z"
          fill="rgba(255,255,255,0.06)"
          stroke="rgba(148,163,184,0.38)"
          strokeWidth="1.25"
        />
      )}
    </svg>
  );
}

function ShiftGlyph({ kind, gravityAngle }: { kind: RealityShiftKind; gravityAngle: number }) {
  if (kind === 'gravity') {
    const deg = Math.round((gravityAngle * 180) / Math.PI);
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 shrink-0 text-teal-300"
        style={{ transform: `rotate(${deg}deg)` }}
        aria-hidden="true"
      >
        <path
          d="M5 12h13m0 0l-5-5m5 5l-5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'mirror') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-pink-300" aria-hidden="true">
        <path
          d="M12 4v16M7 8l-4 4 4 4M17 8l4 4-4 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'chaos') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-lime-300" aria-hidden="true">
        <path
          d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'slowmo') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12 8v4l2.5 2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'color') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true">
      <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

export function GameHUD({
  hud,
  muted,
  showTouchDash,
  onPause,
  onRestart,
  onToggleMute,
  onTriggerDash,
}: GameHUDProps) {
  const shiftProgressPct = Math.max(
    0,
    Math.min(100, ((15 - hud.shiftTimeLeft) / 15) * 100)
  );
  const recentlyHit = hud.lastHitAt > 0 && performance.now() - hud.lastHitAt < 900;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6"
      data-testid="game-hud"
    >
      {/* Top Perimeter Row: 3 Compact World-Matched Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Cluster 1: Score, Energy/Combo, Vitality Sockets */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-baseline gap-2.5">
            <span
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-50 tabular-nums hud-text-shadow leading-none"
              aria-label={`Score ${hud.score}`}
              data-testid="hud-score"
            >
              {hud.score.toLocaleString()}
            </span>
            {hud.combo > 1 && (
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-sm font-bold text-amber-300 tabular-nums hud-text-shadow leading-none">
                  ×{hud.combo}
                </span>
                <div className="w-8 h-0.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-300 origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.comboProgress)).toFixed(2)})` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-300 hud-text-shadow whitespace-nowrap">
            <span>Energy</span>
            <span
              className="font-mono font-semibold text-amber-300 tabular-nums"
              data-testid="hud-energy"
            >
              {hud.energy}
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="hidden sm:inline">Time</span>
            <span
              className="font-mono font-semibold text-slate-100 tabular-nums"
              data-testid="hud-timer"
            >
              {formatTimeMMSS(hud.timeSurvived)}
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 mt-0.5"
            aria-label={`Shields ${hud.shields} of ${hud.maxShields}`}
            data-testid="hud-shields"
          >
            {Array.from({ length: hud.maxShields }).map((_, idx) => {
              let state: 'full' | 'cracked' | 'empty' = 'empty';
              if (idx < hud.shields) {
                state = 'full';
              } else if (idx === hud.shields && recentlyHit) {
                state = 'cracked';
              }
              return <ShieldSocket key={idx} state={state} />;
            })}
          </div>
        </div>

        {/* Cluster 2: Reality Shift State + Hairline 15s Countdown */}
        <div
          className="flex flex-col items-center text-center max-w-[120px] sm:max-w-[260px]"
          data-testid="hud-shift"
        >
          <div className="flex items-center gap-1.5 hud-text-shadow">
            <ShiftGlyph kind={hud.shiftKind} gravityAngle={hud.gravityAngle} />
            <span className="font-display text-xs sm:text-base font-bold tracking-wide text-slate-100 whitespace-nowrap">
              {hud.shiftLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-300 hud-text-shadow mt-0.5">
            <span className="hidden sm:inline truncate">{hud.shiftHint}</span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-500">
              ·
            </span>
            <span
              className={`font-mono tabular-nums font-semibold shrink-0 ${
                hud.shiftWarning ? 'text-amber-300' : 'text-slate-200'
              }`}
            >
              {Math.max(0, Math.ceil(hud.shiftTimeLeft))}s
            </span>
          </div>

          {/* Hairline progress meter (compositor transform scaleX) */}
          <div className="w-16 sm:w-48 h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
            <div
              className={`h-full origin-left ${
                hud.shiftWarning ? 'bg-amber-300' : 'bg-amber-400/80'
              }`}
              style={{ transform: `scaleX(${(shiftProgressPct / 100).toFixed(3)})` }}
            />
          </div>
        </div>

        {/* Cluster 3: Compact Utility Buttons (Mute [M], Restart [R], Pause [P]) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title="Mute (M)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0E1422]/88 hover:bg-[#192338] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart run (R)"
            title="Restart (R)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0E1422]/88 hover:bg-[#192338] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game (P)"
            title="Pause (P)"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0E1422]/88 hover:bg-[#192338] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
          >
            <Pause className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter: Subtle Turn Mutation Callout, Achievement Toast, & Optional Touch Dash */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Dash Ready Indicator */}
        <div className="text-xs text-slate-400 hud-text-shadow hidden sm:flex items-center gap-2">
          <span className="font-mono text-slate-300">Space</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className={hud.dashCooldownRatio <= 0.01 ? 'text-amber-300 font-medium' : 'text-slate-400'}>
            {hud.dashCooldownRatio <= 0.01 ? 'Dash Ready' : 'Recharging'}
          </span>
        </div>

        {/* Bottom-Center: Quiet Turn / Shift / Achievement Callout */}
        <div className="mx-auto flex flex-col items-center gap-1.5 text-center">
          {hud.achievementToast && (
            <div
              role="status"
              className="px-4 py-2 rounded-lg bg-[#101829]/95 border border-amber-400/35 shadow-xl text-xs"
            >
              <span className="font-semibold text-amber-300">Unlocked</span>
              <span aria-hidden="true" className="mx-1.5 text-slate-500">
                ·
              </span>
              <span className="font-semibold text-slate-100">
                {hud.achievementToast.title}
              </span>
            </div>
          )}

          {hud.turnToast && (
            <div
              key={hud.turnToast.id}
              className="text-xs sm:text-sm font-display font-semibold tracking-wide text-amber-200 hud-text-shadow"
            >
              {hud.turnToast.label}
            </div>
          )}
        </div>

        {/* Bottom-Right: Touch Dash Button (only on touch/coarse devices or Always On) */}
        <div className="shrink-0">
          {showTouchDash ? (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                onTriggerDash();
              }}
              aria-label="Dash"
              className={`pointer-events-auto w-14 h-14 rounded-full border font-display text-xs font-bold tracking-wide transition-transform active:scale-95 cursor-pointer ${
                hud.dashCooldownRatio <= 0.01
                  ? 'bg-amber-400/90 text-[#090C14] border-amber-200 shadow-lg'
                  : 'bg-[#101624]/85 text-slate-400 border-white/15'
              }`}
            >
              Dash
            </button>
          ) : (
            <div className="w-14" aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
