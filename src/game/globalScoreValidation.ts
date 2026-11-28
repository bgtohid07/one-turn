import type { DifficultyMode } from './types';

/**
 * Constants synchronized verbatim with firebase-blueprint.json and firestore.rules.
 */
export const GLOBAL_SCORE_CONSTRAINTS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  namePattern: /^[A-Z0-9 _-]+$/,
  nameMinLength: 1,
  nameMaxLength: 8,
  scoreMin: 1,
  scoreMax: 10_000_000,
  energyMin: 0,
  energyMax: 50_000,
  timeSurvivedMin: 0,
  timeSurvivedMax: 86_400,
  allowedDifficulties: ['standard', 'sudden_death'] as const,
  maxQueryLimit: 25,
} as const;

export interface SanitizedGlobalScorePayload {
  uid: string;
  name: string;
  score: number;
  energy: number;
  timeSurvived: number;
  difficulty: DifficultyMode;
}

/**
 * Sanitizes an arcade player tag so it strictly conforms to the
 * `^[A-Z0-9 _-]+$` (1..8 chars) rule in firebase-blueprint.json and firestore.rules.
 */
export function sanitizeArcadeTag(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9 _-]/g, '')
    .trim()
    .slice(0, GLOBAL_SCORE_CONSTRAINTS.nameMaxLength);
  return cleaned.length >= GLOBAL_SCORE_CONSTRAINTS.nameMinLength ? cleaned : 'YOU';
}

/**
 * Builds a bounded, blueprint-compliant global score payload ready for Firestore.
 * Returns null if uid or score cannot satisfy the schema invariants.
 */
export function buildGlobalScorePayload(input: {
  uid: string;
  name: string;
  score: number;
  energy: number;
  timeSurvived: number;
  difficulty: DifficultyMode;
}): SanitizedGlobalScorePayload | null {
  const uid = input.uid.trim();
  if (
    uid.length < 1 ||
    uid.length > GLOBAL_SCORE_CONSTRAINTS.idMaxLength ||
    !GLOBAL_SCORE_CONSTRAINTS.idPattern.test(uid)
  ) {
    return null;
  }

  const score = Math.round(input.score);
  if (
    !Number.isFinite(score) ||
    score < GLOBAL_SCORE_CONSTRAINTS.scoreMin ||
    score > GLOBAL_SCORE_CONSTRAINTS.scoreMax
  ) {
    return null;
  }

  const energy = Math.max(
    GLOBAL_SCORE_CONSTRAINTS.energyMin,
    Math.min(GLOBAL_SCORE_CONSTRAINTS.energyMax, Math.round(input.energy || 0))
  );

  const timeSurvived = Math.max(
    GLOBAL_SCORE_CONSTRAINTS.timeSurvivedMin,
    Math.min(GLOBAL_SCORE_CONSTRAINTS.timeSurvivedMax, Math.round(input.timeSurvived || 0))
  );

  const difficulty: DifficultyMode =
    input.difficulty === 'sudden_death' ? 'sudden_death' : 'standard';

  return {
    uid,
    name: sanitizeArcadeTag(input.name),
    score,
    energy,
    timeSurvived,
    difficulty,
  };
}
