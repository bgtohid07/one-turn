import { Trophy, Award, SlidersHorizontal, HelpCircle } from 'lucide-react';

interface TitleOverlayProps {
  bestScore: number;
  unlockedCount: number;
  totalAchievements: number;
  onStart: () => void;
  onOpenHowToPlay: () => void;
  onOpenLeaderboard: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
}

export function TitleOverlay({
  bestScore,
  unlockedCount,
  totalAchievements,
  onStart,
  onOpenHowToPlay,
  onOpenLeaderboard,
  onOpenAchievements,
  onOpenSettings,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between px-6 py-8 sm:px-10 sm:py-10">
      {/* Top quiet personal best line (unboxed metadata) */}
      <div className="flex items-center justify-between text-xs font-medium tracking-wide text-slate-400">
        <div className="flex items-center gap-2.5 hud-text-shadow">
          <span>Best</span>
          <span className="font-mono text-slate-100 tabular-nums font-semibold">
            {bestScore.toLocaleString()}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>Milestones</span>
          <span className="font-mono text-slate-200 tabular-nums">
            {unlockedCount}/{totalAchievements}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          aria-label="Settings"
          className="pointer-events-auto inline-flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:text-white bg-[#101624]/90 hover:bg-[#172033] border border-white/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span className="text-xs font-medium">Settings</span>
        </button>
      </div>

      {/* Upper/Lower Complementary Composition leaving Center Hero Orb Unobstructed */}
      <main className="flex-1 flex flex-col items-center justify-between py-6 sm:py-10 text-center">
        {/* Upper Negative-Space Lockup */}
        <div className="flex flex-col items-center mt-2 sm:mt-4">
          <svg
            viewBox="0 0 380 86"
            className="w-[290px] sm:w-[390px] h-auto overflow-visible"
            role="img"
            aria-label="ONE MORE TURN"
          >
            {/* Subtle geometric orbit mark above wordmark */}
            <g transform="translate(190, 16)">
              <circle
                cx="0"
                cy="0"
                r="12"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.75"
                strokeDasharray="52 24"
                strokeLinecap="round"
              />
              <circle cx="0" cy="0" r="4.2" fill="#F8FAFC" />
              <circle cx="12" cy="0" r="2.4" fill="#FBBF24" />
            </g>

            {/* Primary Display Title */}
            <text
              x="190"
              y="62"
              textAnchor="middle"
              fill="#F8FAFC"
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: '40px',
                letterSpacing: '0.08em',
                paintOrder: 'stroke fill',
                stroke: '#090C14',
                strokeWidth: '6px',
                strokeLinejoin: 'round',
              }}
            >
              ONE MORE TURN
            </text>
            <line
              x1="136"
              y1="77"
              x2="244"
              y2="77"
              stroke="rgba(245, 158, 11, 0.55)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

          <p className="text-sm sm:text-base text-slate-300 mt-2.5 hud-text-shadow [text-wrap:balance]">
            A tiny game. A massive obsession.
          </p>
        </div>

        {/* Dedicated Open Center Focal Window for the Live Glowing Orb */}
        <div className="h-28 sm:h-40 shrink-0" aria-hidden="true" />

        {/* Lower Primary CTA + Secondary Actions */}
        <div className="pointer-events-auto flex flex-col items-center gap-3.5 mb-2 sm:mb-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-10 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#090C14] font-display font-bold text-base tracking-wide shadow-[0_10px_32px_rgba(245,158,11,0.28)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            Play Now
          </button>

          <nav
            aria-label="Game menus"
            className="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
          >
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHowToPlay();
              }}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 hover:text-white bg-[#101624]/92 hover:bg-[#182136] border border-white/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-amber-400/90" aria-hidden="true" />
              <span>How to Play</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 hover:text-white bg-[#101624]/92 hover:bg-[#182136] border border-white/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-400/90" aria-hidden="true" />
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAchievements();
              }}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 hover:text-white bg-[#101624]/92 hover:bg-[#182136] border border-white/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-400/90" aria-hidden="true" />
              <span>Achievements</span>
            </button>
          </nav>
        </div>
      </main>

      {/* Bottom Safe-Margin Single Flat Control Hint */}
      <div className="text-center text-xs text-slate-400 hud-text-shadow tracking-wide">
        <span>WASD / Arrows Move</span>
        <span aria-hidden="true" className="mx-2 text-slate-600">
          ·
        </span>
        <span>Space Dash</span>
        <span aria-hidden="true" className="mx-2 text-slate-600">
          ·
        </span>
        <span>Drag to Steer on Touch</span>
        <span aria-hidden="true" className="mx-2 text-slate-600">
          ·
        </span>
        <span>P Pause</span>
      </div>
    </div>
  );
}
