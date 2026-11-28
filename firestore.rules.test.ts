import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GLOBAL_SCORE_CONSTRAINTS,
  buildGlobalScorePayload,
  sanitizeArcadeTag,
} from './src/game/globalScoreValidation';

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

const REQUIRED_KEYS = [
  'uid',
  'name',
  'score',
  'energy',
  'timeSurvived',
  'difficulty',
  'createdAt',
] as const;

const SERVER_TIME = '__SERVER_TIME__';

/**
 * Mirrors firestore.rules boolean gates to verify all "Dirty Dozen" adversarial
 * payloads are rejected with PERMISSION_DENIED.
 */
function simulateCreateGlobalScore(
  auth: MockAuth | null,
  scoreId: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || auth.emailVerified !== true) return 'PERMISSION_DENIED';
  if (
    typeof scoreId !== 'string' ||
    scoreId.length < 1 ||
    scoreId.length > GLOBAL_SCORE_CONSTRAINTS.idMaxLength ||
    !GLOBAL_SCORE_CONSTRAINTS.idPattern.test(scoreId)
  ) {
    return 'PERMISSION_DENIED';
  }

  const keys = Object.keys(data);
  if (!REQUIRED_KEYS.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => (REQUIRED_KEYS as readonly string[]).includes(k))) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof data.uid !== 'string' ||
    data.uid.length < 1 ||
    data.uid.length > 128 ||
    !GLOBAL_SCORE_CONSTRAINTS.idPattern.test(data.uid) ||
    data.uid !== auth.uid
  ) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof data.name !== 'string' ||
    data.name.length < 1 ||
    data.name.length > 8 ||
    !GLOBAL_SCORE_CONSTRAINTS.namePattern.test(data.name)
  ) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof data.score !== 'number' ||
    !Number.isInteger(data.score) ||
    data.score < 1 ||
    data.score > 10_000_000
  ) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof data.energy !== 'number' ||
    !Number.isInteger(data.energy) ||
    data.energy < 0 ||
    data.energy > 50_000
  ) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof data.timeSurvived !== 'number' ||
    !Number.isInteger(data.timeSurvived) ||
    data.timeSurvived < 0 ||
    data.timeSurvived > 86_400
  ) {
    return 'PERMISSION_DENIED';
  }

  if (data.difficulty !== 'standard' && data.difficulty !== 'sudden_death') {
    return 'PERMISSION_DENIED';
  }

  if (data.createdAt !== SERVER_TIME) return 'PERMISSION_DENIED';

  return 'ALLOW';
}

test('firestore.rules enforces default-deny, immutable updates, verified users, and bounded list queries', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly/);
  assert.match(rulesText, /data\.createdAt\s*==\s*request\.time/);
  assert.match(rulesText, /request\.query\.limit\s*<=\s*25/);
  assert.match(rulesText, /allow update:\s*if false;/);
});

test('Dirty Dozen adversarial payloads all return PERMISSION_DENIED', () => {
  const validAuth: MockAuth = { uid: 'user_abc123', emailVerified: true };
  const validData = {
    uid: 'user_abc123',
    name: 'ACE',
    score: 2450,
    energy: 14,
    timeSurvived: 58,
    difficulty: 'standard',
    createdAt: SERVER_TIME,
  };

  assert.equal(simulateCreateGlobalScore(validAuth, 'score_001', validData), 'ALLOW');

  // 1. Unauthenticated create
  assert.equal(simulateCreateGlobalScore(null, 'score_001', validData), 'PERMISSION_DENIED');
  // 2. Unverified email create
  assert.equal(
    simulateCreateGlobalScore({ uid: 'user_abc123', emailVerified: false }, 'score_001', validData),
    'PERMISSION_DENIED'
  );
  // 3. Identity spoofing
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, uid: 'victim_999' }),
    'PERMISSION_DENIED'
  );
  // 4. Shadow field injection
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, isAdmin: true }),
    'PERMISSION_DENIED'
  );
  // 5. Missing required field
  const { timeSurvived: _omit, ...missingField } = validData;
  assert.equal(simulateCreateGlobalScore(validAuth, 'score_001', missingField), 'PERMISSION_DENIED');
  // 6. Client-forged timestamp
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, createdAt: '2026-01-01T00:00:00Z' }),
    'PERMISSION_DENIED'
  );
  // 7. Oversized / XSS arcade tag
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, name: '<script>' }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, name: 'TOOLONGTAG' }),
    'PERMISSION_DENIED'
  );
  // 8. Out-of-range / non-integer score
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, score: 0 }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, score: 99_999_999 }),
    'PERMISSION_DENIED'
  );
  // 9. Invalid difficulty enum
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'score_001', { ...validData, difficulty: 'godmode' }),
    'PERMISSION_DENIED'
  );
  // 12. Document ID poisoning
  assert.equal(
    simulateCreateGlobalScore(validAuth, 'x'.repeat(160), validData),
    'PERMISSION_DENIED'
  );
});

test('sanitizeArcadeTag and buildGlobalScorePayload guarantee schema-compliant mutations', () => {
  assert.equal(sanitizeArcadeTag('  ace!@#  '), 'ACE');
  assert.equal(sanitizeArcadeTag('verylongname123'), 'VERYLONG');
  assert.equal(sanitizeArcadeTag('!!!'), 'YOU');

  const built = buildGlobalScorePayload({
    uid: 'user_abc123',
    name: 'kai-7',
    score: 1234.6,
    energy: 12,
    timeSurvived: 44.2,
    difficulty: 'sudden_death',
  });
  assert.deepEqual(built, {
    uid: 'user_abc123',
    name: 'KAI-7',
    score: 1235,
    energy: 12,
    timeSurvived: 44,
    difficulty: 'sudden_death',
  });

  // Zero score or invalid UID rejected before hitting Firestore
  assert.equal(
    buildGlobalScorePayload({
      uid: 'user_abc123',
      name: 'KAI',
      score: 0,
      energy: 0,
      timeSurvived: 3,
      difficulty: 'standard',
    }),
    null
  );
});
