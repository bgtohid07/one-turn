import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_ENERGY_POINTS,
  MAX_COMBO_MULTIPLIER,
  SHIFT_POOL,
  SHIFT_WARNING_SECONDS,
  calculateEnergyPoints,
  circleRingCollide,
  circleSegmentCollide,
  circlesCollide,
  computeArenaScale,
  computeDifficultyProfile,
  computeShiftTransitionGrace,
  evaluateNewAchievements,
  formatTimeMMSS,
  getInitialShields,
  isShiftWarningWindow,
  mergeLeaderboardEntry,
  nextComboValue,
  pickNextRealityShift,
  pickTurnMutation,
} from './rules';
import type { LeaderboardEntry, RealityShiftKind } from './types';

test('calculateEnergyPoints scales by combo, clamps bounds, and doubles in Chaos Mode', () => {
  assert.equal(calculateEnergyPoints(1, 'standard'), BASE_ENERGY_POINTS);
  assert.equal(calculateEnergyPoints(0, 'standard'), BASE_ENERGY_POINTS);
  assert.equal(calculateEnergyPoints(-5, 'standard'), BASE_ENERGY_POINTS);
  assert.equal(calculateEnergyPoints(3, 'gravity'), BASE_ENERGY_POINTS * 3);
  assert.equal(calculateEnergyPoints(3, 'chaos'), BASE_ENERGY_POINTS * 6);
  assert.equal(
    calculateEnergyPoints(99, 'standard'),
    BASE_ENERGY_POINTS * MAX_COMBO_MULTIPLIER
  );
});

test('nextComboValue chains when combo timer is active and resets when expired', () => {
  assert.equal(nextComboValue(1, 2.5), 2);
  assert.equal(nextComboValue(MAX_COMBO_MULTIPLIER, 1.0), MAX_COMBO_MULTIPLIER);
  assert.equal(nextComboValue(4, 0), 1);
  assert.equal(nextComboValue(4, -0.5), 1);
});

test('pickNextRealityShift cycles all shifts without back-to-back repeats', () => {
  let current: RealityShiftKind = 'standard';
  let bag: Exclude<RealityShiftKind, 'standard'>[] = [];
  const seenFirstCycle = new Set<string>();

  for (let i = 0; i < SHIFT_POOL.length; i++) {
    const res = pickNextRealityShift(current, bag, () => 0);
    assert.notEqual(res.next, current);
    seenFirstCycle.add(res.next);
    current = res.next;
    bag = res.nextBag;
  }

  assert.equal(seenFirstCycle.size, SHIFT_POOL.length);
  const nextCycleFirst = pickNextRealityShift(current, bag, () => 0.99);
  assert.notEqual(nextCycleFirst.next, current);
});

test('Reality Shift warning window and transition protection behave accurately', () => {
  assert.equal(isShiftWarningWindow(SHIFT_WARNING_SECONDS + 0.1), false);
  assert.equal(isShiftWarningWindow(SHIFT_WARNING_SECONDS), true);
  assert.equal(isShiftWarningWindow(0.5), true);
  assert.equal(isShiftWarningWindow(0), false);
  assert.equal(isShiftWarningWindow(-1), false);
  assert.equal(isShiftWarningWindow(Number.NaN), false);

  assert.ok(computeShiftTransitionGrace('mirror') > computeShiftTransitionGrace('slowmo'));
  assert.ok(computeShiftTransitionGrace('gravity') > 0);
  assert.ok(computeShiftTransitionGrace('chaos') > 0);
  assert.ok(computeShiftTransitionGrace('color') > 0);
  assert.equal(computeShiftTransitionGrace('standard'), 0);
});

test('getInitialShields and computeArenaScale handle difficulty modes and extreme viewports', () => {
  assert.equal(getInitialShields('standard'), 3);
  assert.equal(getInitialShields('sudden_death'), 1);

  assert.equal(computeArenaScale(290), 1);
  assert.equal(computeArenaScale(120), 0.65);
  assert.equal(computeArenaScale(800), 1.15);
  assert.equal(computeArenaScale(0), 1);
  assert.equal(computeArenaScale(Number.NaN), 1);
});

test('pickTurnMutation returns deterministic early mutations then varies', () => {
  assert.equal(pickTurnMutation(1), 'reverse_spin');
  assert.equal(pickTurnMutation(2), 'tempo_pulse');
  const m = pickTurnMutation(3, () => 0.5);
  assert.equal(typeof m, 'string');
});

test('computeDifficultyProfile starts approachable, clamps negatives, and ramps multi-knob challenge', () => {
  const neg = computeDifficultyProfile(-10, -3);
  const early = computeDifficultyProfile(2, 0);
  const mid = computeDifficultyProfile(20, 6);
  const late = computeDifficultyProfile(75, 22);

  assert.deepEqual(neg.unlockedKinds, ['sweeper']);
  assert.deepEqual(early.unlockedKinds, ['sweeper']);
  assert.ok(mid.unlockedKinds.includes('lancer'));
  assert.ok(mid.unlockedKinds.includes('mine'));
  assert.ok(late.unlockedKinds.includes('seeker'));

  assert.ok(late.speedScale > mid.speedScale && mid.speedScale > early.speedScale);
  assert.ok(late.spawnInterval < mid.spawnInterval && mid.spawnInterval < early.spawnInterval);
  assert.ok(late.maxActiveObstacles > early.maxActiveObstacles);
});

test('collision geometry helpers detect hits, misses, and zero-length segments accurately', () => {
  assert.equal(circlesCollide(0, 0, 10, 15, 0, 6), true);
  assert.equal(circlesCollide(0, 0, 10, 20, 0, 6), false);

  assert.equal(circleSegmentCollide(50, 8, 10, 0, 0, 100, 0, 2), true);
  assert.equal(circleSegmentCollide(50, 20, 10, 0, 0, 100, 0, 2), false);
  assert.equal(circleSegmentCollide(-20, 0, 10, 0, 0, 100, 0, 2), false);
  // Degenerate zero-length segment acts like a point circle
  assert.equal(circleSegmentCollide(5, 0, 6, 0, 0, 0, 0, 1), true);

  assert.equal(circleRingCollide(105, 0, 10, 0, 0, 100, 5), true);
  assert.equal(circleRingCollide(50, 0, 10, 0, 0, 100, 5), false);
  assert.equal(circleRingCollide(130, 0, 10, 0, 0, 100, 5), false);
});

test('evaluateNewAchievements unlocks only newly earned achievements and respects damage rules', () => {
  const newly = evaluateNewAchievements(
    {
      score: 1600,
      energy: 5,
      maxCombo: 4,
      timeSurvived: 25,
      shiftsSurvived: 1,
      damageTaken: 0,
      mirrorEnergyCollected: 3,
      survivedGravityClean: true,
      survivedChaosClean: false,
      totalRuns: 5,
    },
    { first_spark: '2026-01-01T00:00:00.000Z' }
  );

  const ids = newly.map((a) => a.id);
  assert.equal(ids.includes('first_spark'), false);
  assert.equal(ids.includes('chain_reactor'), true);
  assert.equal(ids.includes('shift_survivor'), true);
  assert.equal(ids.includes('looking_glass'), true);
  assert.equal(ids.includes('gravity_defier'), true);
  assert.equal(ids.includes('untouchable'), true);
  assert.equal(ids.includes('obsessed'), true);
  assert.equal(ids.includes('one_minute_club'), false);

  // Taking damage blocks Untouchable even above 1500 points
  const damaged = evaluateNewAchievements(
    {
      score: 2400,
      energy: 10,
      maxCombo: 2,
      timeSurvived: 30,
      shiftsSurvived: 1,
      damageTaken: 1,
      mirrorEnergyCollected: 0,
      survivedGravityClean: false,
      survivedChaosClean: false,
      totalRuns: 1,
    },
    {}
  );
  assert.equal(damaged.some((a) => a.id === 'untouchable'), false);
});

test('mergeLeaderboardEntry sorts descending, breaks score ties by survival time, and deduplicates IDs', () => {
  const base: LeaderboardEntry[] = [
    { id: '1', name: 'ADA', score: 1000, energy: 8, timeSurvived: 40, difficulty: 'standard', date: '2026-01-01' },
    { id: '2', name: 'KAI', score: 1000, energy: 7, timeSurvived: 52, difficulty: 'standard', date: '2026-01-01' },
  ];
  const merged = mergeLeaderboardEntry(
    base,
    { id: '3', name: 'YOU', score: 1500, energy: 12, timeSurvived: 55, difficulty: 'sudden_death', date: '2026-01-02' },
    3
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].name, 'YOU');
  assert.equal(merged[1].name, 'KAI');
  assert.equal(merged[2].name, 'ADA');

  // Updating an existing ID replaces rather than duplicating
  const replaced = mergeLeaderboardEntry(
    merged,
    { id: '3', name: 'PRO', score: 2000, energy: 15, timeSurvived: 65, difficulty: 'sudden_death', date: '2026-01-02' },
    3
  );
  assert.equal(replaced.length, 3);
  assert.equal(replaced[0].name, 'PRO');
});

test('formatTimeMMSS formats seconds cleanly', () => {
  assert.equal(formatTimeMMSS(0), '00:00');
  assert.equal(formatTimeMMSS(65.8), '01:05');
  assert.equal(formatTimeMMSS(-3), '00:00');
});

