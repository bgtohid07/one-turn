export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type RealityShiftKind =
  | 'standard'
  | 'gravity'
  | 'mirror'
  | 'chaos'
  | 'slowmo'
  | 'color';

export type TurnMutationKind =
  | 'reverse_spin'
  | 'tempo_pulse'
  | 'orbit_shift'
  | 'gravity_nudge'
  | 'pattern_twist';

export type ObstacleKind = 'sweeper' | 'lancer' | 'mine' | 'seeker';

export type DifficultyMode = 'standard' | 'sudden_death';
export type ScreenShakeLevel = 'normal' | 'reduced';
export type TouchControlsMode = 'auto' | 'always' | 'off';

export interface GameSettings {
  muted: boolean;
  volume: number; // 0 to 1
  screenShake: ScreenShakeLevel;
  difficulty: DifficultyMode;
  touchControls: TouchControlsMode;
  highContrastHazards: boolean;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface ArenaPalette {
  id: string;
  name: string;
  bg: RGB;
  arenaFloor: RGB;
  arenaRim: RGB;
  gridLine: RGB;
  playerCore: RGB;
  playerHalo: RGB;
  energy: RGB;
  hazard: RGB;
  accent: RGB;
}

export interface HUDState {
  phase: GamePhase;
  score: number;
  bestScore: number;
  energy: number;
  combo: number;
  comboProgress: number; // 0..1
  timeSurvived: number; // seconds
  shields: number;
  maxShields: number;
  lastHitAt: number;
  dashCooldownRatio: number; // 0 = ready, 1 = just dashed
  shiftKind: RealityShiftKind;
  shiftLabel: string;
  shiftHint: string;
  shiftTimeLeft: number; // seconds until next shift
  shiftWarning: boolean;
  gravityAngle: number;
  shiftsSurvived: number;
  turnToast: {
    id: number;
    label: string;
  } | null;
  achievementToast: {
    id: string;
    title: string;
    description: string;
  } | null;
}

export interface RunSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  energy: number;
  maxCombo: number;
  timeSurvived: number;
  shiftsSurvived: number;
  damageTaken: number;
  difficulty: DifficultyMode;
  unlockedAchievements: AchievementDefinition[];
}

export interface LeaderboardEntry {
  id: string;
  uid?: string;
  name: string;
  score: number;
  energy: number;
  timeSurvived: number;
  difficulty: DifficultyMode;
  date: string;
  isSeed?: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: 'collection' | 'survival' | 'shift' | 'mastery';
}

export interface AchievementProgress {
  unlockedIds: Record<string, string>; // id -> ISO date
  totalRuns: number;
  totalEnergy: number;
}

export interface RunMetricsForAchievements {
  score: number;
  energy: number;
  maxCombo: number;
  timeSurvived: number;
  shiftsSurvived: number;
  damageTaken: number;
  mirrorEnergyCollected: number;
  survivedGravityClean: boolean;
  survivedChaosClean: boolean;
  totalRuns: number;
}
