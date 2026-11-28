import type {
  AchievementDefinition,
  DifficultyMode,
  LeaderboardEntry,
  RealityShiftKind,
  RunMetricsForAchievements,
  TurnMutationKind,
} from './types';

export const SHIFT_INTERVAL_SECONDS = 15;
export const SHIFT_WARNING_SECONDS = 3;
export const COMBO_WINDOW_SECONDS = 4.2;
export const MAX_COMBO_MULTIPLIER = 6;
export const BASE_ENERGY_POINTS = 100;

export const REALITY_SHIFT_META: Record<
  RealityShiftKind,
  { label: string; hint: string }
> = {
  standard: {
    label: 'Standard',
    hint: 'Collect energy · Survive the turns',
  },
  gravity: {
    label: 'Gravity Shift',
    hint: 'Directional pull drifts your orb',
  },
  mirror: {
    label: 'Mirror World',
    hint: 'Movement controls are inverted',
  },
  chaos: {
    label: 'Chaos Mode',
    hint: 'Faster hazards · 2× score bonus',
  },
  slowmo: {
    label: 'Slow Motion',
    hint: 'Time dilates · Precision threading',
  },
  color: {
    label: 'Color Shift',
    hint: 'World transforms · Bonus energy triad',
  },
};

export const SHIFT_POOL: Exclude<RealityShiftKind, 'standard'>[] = [
  'gravity',
  'mirror',
  'chaos',
  'slowmo',
  'color',
];

export const TURN_MUTATION_LABELS: Record<TurnMutationKind, string> = {
  reverse_spin: 'Arena Reversed',
  tempo_pulse: 'Tempo Shifted',
  orbit_shift: 'Orbit Tightened',
  gravity_nudge: 'Drift Nudged',
  pattern_twist: 'Pattern Mutated',
};

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_spark',
    title: 'First Spark',
    description: 'Collect your first energy mote.',
    category: 'collection',
  },
  {
    id: 'chain_reactor',
    title: 'Chain Reactor',
    description: 'Reach a 4× energy combo multiplier.',
    category: 'collection',
  },
  {
    id: 'shift_survivor',
    title: 'Shift Survivor',
    description: 'Survive into your first Reality Shift.',
    category: 'shift',
  },
  {
    id: 'looking_glass',
    title: 'Through the Looking Glass',
    description: 'Collect 3 energy motes during Mirror World.',
    category: 'shift',
  },
  {
    id: 'gravity_defier',
    title: 'Gravity Defier',
    description: 'Survive a full Gravity Shift without taking damage.',
    category: 'shift',
  },
  {
    id: 'chaos_dancer',
    title: 'Chaos Dancer',
    description: 'Survive Chaos Mode without taking damage.',
    category: 'shift',
  },
  {
    id: 'one_minute_club',
    title: 'One Minute Club',
    description: 'Survive for 60 seconds in a single run.',
    category: 'survival',
  },
  {
    id: 'energy_hoarder',
    title: 'Energy Hoarder',
    description: 'Collect 25 energy motes in a single run.',
    category: 'collection',
  },
  {
    id: 'untouchable',
    title: 'Untouchable',
    description: 'Reach 1,500 points without losing a shield.',
    category: 'mastery',
  },
  {
    id: 'obsessed',
    title: 'One More Turn',
    description: 'Play 5 runs.',
    category: 'mastery',
  },
];

/**
 * Computes points earned for collecting an energy mote, applying combo
 * multiplier and active Chaos Mode bonus.
 */
export function calculateEnergyPoints(
  combo: number,
  shiftKind: RealityShiftKind
): number {
  const safeCombo = Math.max(1, Math.min(MAX_COMBO_MULTIPLIER, Math.floor(combo)));
  const shiftBonus = shiftKind === 'chaos' ? 2 : 1;
  return BASE_ENERGY_POINTS * safeCombo * shiftBonus;
}

/**
 * Computes next combo multiplier given remaining combo timer.
 */
export function nextComboValue(currentCombo: number, comboTimer: number): number {
  if (comboTimer > 0) {
    return Math.min(MAX_COMBO_MULTIPLIER, Math.max(1, currentCombo) + 1);
  }
  return 1;
}

/**
 * Returns initial shield count for the selected difficulty mode.
 */
export function getInitialShields(difficulty: DifficultyMode): number {
  return difficulty === 'sudden_death' ? 1 : 3;
}

/**
 * Returns true when the Reality Shift countdown is inside the 3-second warning window.
 */
export function isShiftWarningWindow(shiftTimeLeft: number): boolean {
  return Number.isFinite(shiftTimeLeft) && shiftTimeLeft > 0 && shiftTimeLeft <= SHIFT_WARNING_SECONDS;
}

/**
 * Returns brief invulnerability protection duration (in seconds) granted when
 * transitioning into a Reality Shift, giving players extra orientation time for
 * Mirror World and high-velocity shifts.
 */
export function computeShiftTransitionGrace(shiftKind: RealityShiftKind): number {
  switch (shiftKind) {
    case 'mirror':
      return 1.15;
    case 'gravity':
    case 'chaos':
      return 0.95;
    case 'color':
      return 0.85;
    case 'slowmo':
      return 0.7;
    default:
      return 0;
  }
}

/**
 * Computes a bounded scale multiplier relative to the baseline 290px desktop arena
 * so hazard sizes and speeds remain fair across mobile and large desktop screens.
 */
export function computeArenaScale(arenaRadius: number): number {
  if (!Number.isFinite(arenaRadius) || arenaRadius <= 0) return 1;
  return Math.max(0.65, Math.min(1.15, arenaRadius / 290));
}

/**
 * Selects the next Reality Shift from a shuffled non-repeating cycle,
 * guaranteeing it never repeats the currently active shift.
 */
export function pickNextRealityShift(
  current: RealityShiftKind,
  remainingBag: Exclude<RealityShiftKind, 'standard'>[],
  rng: () => number = Math.random
): {
  next: Exclude<RealityShiftKind, 'standard'>;
  nextBag: Exclude<RealityShiftKind, 'standard'>[];
} {
  let pool = [...remainingBag];
  if (pool.length === 0) {
    pool = [...SHIFT_POOL];
  }

  // Filter out the current shift if alternatives exist
  const candidates = pool.filter((s) => s !== current);
  const pickSource = candidates.length > 0 ? candidates : pool;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pickSource.length);
  const next = pickSource[idx];

  const nextBag = pool.filter((s) => s !== next);
  return { next, nextBag };
}

/**
 * Selects the turn mutation triggered when collecting an energy mote.
 * Deterministic cycle mixed with mild variation so every pickup feels fresh.
 */
export function pickTurnMutation(
  energyCount: number,
  rng: () => number = Math.random
): TurnMutationKind {
  const mutations: TurnMutationKind[] = [
    'reverse_spin',
    'tempo_pulse',
    'orbit_shift',
    'gravity_nudge',
    'pattern_twist',
  ];
  if (energyCount === 1) return 'reverse_spin';
  if (energyCount === 2) return 'tempo_pulse';
  const index = Math.floor(Math.max(0, Math.min(0.999999, rng())) * mutations.length);
  return mutations[index];
}

export interface DifficultyProfile {
  speedScale: number;
  spawnInterval: number;
  maxActiveObstacles: number;
  maxConcurrentLancers: number;
  unlockedKinds: Array<'sweeper' | 'lancer' | 'mine' | 'seeker'>;
}

/**
 * Multi-knob difficulty ramp that keeps the first 8-12 seconds welcoming
 * and progressively unlocks obstacle archetypes, speed, and density.
 */
export function computeDifficultyProfile(
  timeSurvived: number,
  energyCollected: number
): DifficultyProfile {
  const t = Math.max(0, timeSurvived);
  const e = Math.max(0, energyCollected);
  const intensity = Math.min(1, t / 90 + e * 0.012);

  const unlockedKinds: Array<'sweeper' | 'lancer' | 'mine' | 'seeker'> = ['sweeper'];
  if (t >= 7 || e >= 2) unlockedKinds.push('lancer');
  if (t >= 16 || e >= 5) unlockedKinds.push('mine');
  if (t >= 26 || e >= 9) unlockedKinds.push('seeker');

  return {
    speedScale: 1 + intensity * 0.55,
    spawnInterval: Math.max(1.05, 2.75 - intensity * 1.55),
    maxActiveObstacles: Math.round(3 + intensity * 6),
    maxConcurrentLancers: intensity > 0.55 ? 3 : 2,
    unlockedKinds,
  };
}

/**
 * Circle vs Circle collision check.
 */
export function circlesCollide(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const sum = ar + br;
  return dx * dx + dy * dy <= sum * sum;
}

/**
 * Circle vs Line Segment collision check (used for orbiting sweeper beams and lancers).
 */
export function circleSegmentCollide(
  cx: number,
  cy: number,
  cr: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfThickness = 0
): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  let t = 0;
  if (lenSq > 0.00001) {
    t = ((cx - x1) * vx + (cy - y1) * vy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const px = x1 + t * vx;
  const py = y1 + t * vy;
  const dx = cx - px;
  const dy = cy - py;
  const threshold = cr + halfThickness;
  return dx * dx + dy * dy <= threshold * threshold;
}

/**
 * Circle vs Hollow Ring collision check (used for Pulse Mine expanding shockwaves).
 */
export function circleRingCollide(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  ringRadius: number,
  ringHalfWidth: number
): boolean {
  const dist = Math.hypot(cx - rx, cy - ry);
  return Math.abs(dist - ringRadius) <= cr + ringHalfWidth;
}

/**
 * Evaluates which achievements are newly satisfied given run metrics
 * and the set of already-unlocked achievement IDs.
 */
export function evaluateNewAchievements(
  metrics: RunMetricsForAchievements,
  alreadyUnlocked: Record<string, string>
): AchievementDefinition[] {
  const checks: Record<string, boolean> = {
    first_spark: metrics.energy >= 1,
    chain_reactor: metrics.maxCombo >= 4,
    shift_survivor: metrics.shiftsSurvived >= 1,
    looking_glass: metrics.mirrorEnergyCollected >= 3,
    gravity_defier: metrics.survivedGravityClean,
    chaos_dancer: metrics.survivedChaosClean,
    one_minute_club: metrics.timeSurvived >= 60,
    energy_hoarder: metrics.energy >= 25,
    untouchable: metrics.score >= 1500 && metrics.damageTaken === 0,
    obsessed: metrics.totalRuns >= 5,
  };

  return ACHIEVEMENTS.filter(
    (def) => checks[def.id] && !alreadyUnlocked[def.id]
  );
}

/**
 * Inserts a new score into a leaderboard list, sorts descending by score then time,
 * and caps at maxEntries.
 */
export function mergeLeaderboardEntry(
  existing: LeaderboardEntry[],
  entry: LeaderboardEntry,
  maxEntries = 10
): LeaderboardEntry[] {
  const filtered = existing.filter((e) => e.id !== entry.id);
  const combined = [...filtered, entry];
  combined.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.timeSurvived - a.timeSurvived;
  });
  return combined.slice(0, maxEntries);
}

export function formatTimeMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
