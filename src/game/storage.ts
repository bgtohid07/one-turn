import { mergeLeaderboardEntry } from './rules';
import type {
  AchievementProgress,
  GameSettings,
  LeaderboardEntry,
} from './types';

const KEYS = {
  settings: 'omt_settings_v1',
  leaderboard: 'omt_leaderboard_v1',
  achievements: 'omt_achievements_v1',
  bestScore: 'omt_best_score_v1',
  playerTag: 'omt_player_tag_v1',
} as const;

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  volume: 0.7,
  screenShake: 'normal',
  difficulty: 'standard',
  touchControls: 'auto',
  highContrastHazards: false,
};

export const SEED_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'seed-1',
    name: 'ADA',
    score: 4850,
    energy: 26,
    timeSurvived: 84,
    difficulty: 'standard',
    date: '2026-10-12',
    isSeed: true,
  },
  {
    id: 'seed-2',
    name: 'KAI',
    score: 3400,
    energy: 19,
    timeSurvived: 62,
    difficulty: 'standard',
    date: '2026-10-18',
    isSeed: true,
  },
  {
    id: 'seed-3',
    name: 'REN',
    score: 2150,
    energy: 14,
    timeSurvived: 47,
    difficulty: 'standard',
    date: '2026-10-24',
    isSeed: true,
  },
  {
    id: 'seed-4',
    name: 'SOL',
    score: 1200,
    energy: 9,
    timeSurvived: 31,
    difficulty: 'standard',
    date: '2026-11-01',
    isSeed: true,
  },
  {
    id: 'seed-5',
    name: 'VEX',
    score: 650,
    energy: 5,
    timeSurvived: 19,
    difficulty: 'standard',
    date: '2026-11-08',
    isSeed: true,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

export function loadSettings(): GameSettings {
  const stored = safeRead<Partial<GameSettings>>(KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

export function saveSettings(settings: GameSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadBestScore(): number {
  const val = safeRead<number>(KEYS.bestScore, 0);
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
}

export function saveBestScore(score: number): number {
  const best = Math.max(loadBestScore(), Math.floor(score));
  safeWrite(KEYS.bestScore, best);
  return best;
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const stored = safeRead<LeaderboardEntry[] | null>(KEYS.leaderboard, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    return [...SEED_LEADERBOARD];
  }
  return stored;
}

export function recordLeaderboardScore(entry: LeaderboardEntry): LeaderboardEntry[] {
  const current = loadLeaderboard();
  const next = mergeLeaderboardEntry(current, entry, 10);
  safeWrite(KEYS.leaderboard, next);
  return next;
}

export function resetCustomLeaderboard(): LeaderboardEntry[] {
  safeWrite(KEYS.leaderboard, SEED_LEADERBOARD);
  return [...SEED_LEADERBOARD];
}

export function loadAchievementProgress(): AchievementProgress {
  const stored = safeRead<Partial<AchievementProgress>>(KEYS.achievements, {});
  return {
    unlockedIds: stored.unlockedIds ?? {},
    totalRuns: typeof stored.totalRuns === 'number' ? stored.totalRuns : 0,
    totalEnergy: typeof stored.totalEnergy === 'number' ? stored.totalEnergy : 0,
  };
}

export function saveAchievementProgress(progress: AchievementProgress): void {
  safeWrite(KEYS.achievements, progress);
}

export function loadPlayerTag(): string {
  const tag = safeRead<string>(KEYS.playerTag, 'YOU');
  if (typeof tag === 'string' && tag.trim().length > 0) {
    return tag.trim().slice(0, 8).toUpperCase();
  }
  return 'YOU';
}

export function savePlayerTag(tag: string): string {
  const clean = tag.trim().slice(0, 8).toUpperCase() || 'YOU';
  safeWrite(KEYS.playerTag, clean);
  return clean;
}
