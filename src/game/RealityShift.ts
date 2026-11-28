import { ARENA_PALETTES, lerpPalette } from './palettes';
import {
  REALITY_SHIFT_META,
  SHIFT_INTERVAL_SECONDS,
  SHIFT_WARNING_SECONDS,
  isShiftWarningWindow,
  pickNextRealityShift,
} from './rules';
import type { ArenaPalette, RealityShiftKind, TurnMutationKind } from './types';

export interface ShiftTransitionEvent {
  previous: RealityShiftKind;
  next: Exclude<RealityShiftKind, 'standard'>;
  spawnBonusTriad: boolean;
}

/**
 * Manages the 15-second Reality Shift cycle, turn micro-mutations,
 * smooth palette transitions, arena rotation dynamics, and physics modifiers.
 */
export class RealityShiftController {
  public currentShift: RealityShiftKind = 'standard';
  public shiftTimer = SHIFT_INTERVAL_SECONDS;
  public shiftsSurvived = 0;

  // Arena rotational and subtle tempo modifiers mutated on every energy pickup
  public arenaAngle = 0;
  public spinDirection = 1;
  public baseSpinSpeed = 0.24; // radians/sec
  public turnTempoBonus = 0; // subtle speed shift from energy turns
  public orbitTightness = 1;
  public ambientDriftAngle = 0;
  public ambientDriftStrength = 0;

  // Reality shift active physical modifiers
  public gravityAngle = Math.PI * 0.5;
  public gravityStrength = 0; // world units / s^2
  public isMirrored = false;
  public timeScale = 1;
  public obstacleSpeedMultiplier = 1;
  public shiftFlashAlpha = 0;

  // Palette interpolation state
  private currentPaletteIdx = 0;
  private fromPalette: ArenaPalette = ARENA_PALETTES[0];
  private toPalette: ArenaPalette = ARENA_PALETTES[0];
  private paletteBlend = 1;

  private remainingBag: Exclude<RealityShiftKind, 'standard'>[] = [];
  private lastWarnSecond = -1;

  // Per-shift clean tracking for achievements
  public damageDuringCurrentShift = 0;

  public reset(): void {
    this.currentShift = 'standard';
    this.shiftTimer = SHIFT_INTERVAL_SECONDS;
    this.shiftsSurvived = 0;
    this.arenaAngle = 0;
    this.spinDirection = 1;
    this.baseSpinSpeed = 0.24;
    this.turnTempoBonus = 0;
    this.orbitTightness = 1;
    this.ambientDriftAngle = 0;
    this.ambientDriftStrength = 0;

    this.gravityAngle = Math.PI * 0.5;
    this.gravityStrength = 0;
    this.isMirrored = false;
    this.timeScale = 1;
    this.obstacleSpeedMultiplier = 1;
    this.shiftFlashAlpha = 0;

    this.currentPaletteIdx = 0;
    this.fromPalette = ARENA_PALETTES[0];
    this.toPalette = ARENA_PALETTES[0];
    this.paletteBlend = 1;
    this.remainingBag = [];
    this.lastWarnSecond = -1;
    this.damageDuringCurrentShift = 0;
  }

  public get activePalette(): ArenaPalette {
    if (this.paletteBlend >= 0.999) return this.toPalette;
    return lerpPalette(this.fromPalette, this.toPalette, this.paletteBlend);
  }

  public get isWarning(): boolean {
    return isShiftWarningWindow(this.shiftTimer);
  }

  public get meta(): { label: string; hint: string } {
    return REALITY_SHIFT_META[this.currentShift];
  }

  public get effectiveSpinVelocity(): number {
    const chaosBoost = this.currentShift === 'chaos' ? 1.65 : 1;
    return (this.baseSpinSpeed + this.turnTempoBonus * 0.4) * this.spinDirection * chaosBoost;
  }

  public applyTurnMutation(mutation: TurnMutationKind): void {
    switch (mutation) {
      case 'reverse_spin':
        this.spinDirection *= -1;
        this.baseSpinSpeed = Math.min(0.65, this.baseSpinSpeed + 0.03);
        break;
      case 'tempo_pulse':
        this.turnTempoBonus = Math.min(0.32, this.turnTempoBonus + 0.045);
        break;
      case 'orbit_shift':
        this.orbitTightness = this.orbitTightness > 0.88 ? 0.82 : 1.04;
        break;
      case 'gravity_nudge':
        this.ambientDriftAngle = (this.ambientDriftAngle + Math.PI * 0.65) % (Math.PI * 2);
        this.ambientDriftStrength = 55;
        break;
      case 'pattern_twist':
        this.spinDirection *= -1;
        this.orbitTightness = 0.92;
        break;
    }
  }

  private transitionPalette(nextIdx?: number): void {
    this.fromPalette = this.activePalette;
    if (typeof nextIdx === 'number') {
      this.currentPaletteIdx = nextIdx % ARENA_PALETTES.length;
    } else {
      this.currentPaletteIdx = (this.currentPaletteIdx + 1) % ARENA_PALETTES.length;
    }
    this.toPalette = ARENA_PALETTES[this.currentPaletteIdx];
    this.paletteBlend = 0;
  }

  public update(
    realDt: number,
    onWarnTick?: () => void
  ): ShiftTransitionEvent | null {
    // Palette transition ticks smoothly in real time
    if (this.paletteBlend < 1) {
      this.paletteBlend = Math.min(1, this.paletteBlend + realDt * 1.4);
    }
    if (this.shiftFlashAlpha > 0) {
      this.shiftFlashAlpha = Math.max(0, this.shiftFlashAlpha - realDt * 2.4);
    }

    // Smoothly decay ambient gravity nudge if not in Gravity Shift
    if (this.currentShift !== 'gravity' && this.ambientDriftStrength > 0) {
      this.ambientDriftStrength = Math.max(0, this.ambientDriftStrength - realDt * 16);
    }

    // Rotate arena smoothly using effective spin and timeScale
    this.arenaAngle += this.effectiveSpinVelocity * realDt * this.timeScale;

    // Count down Reality Shift in real seconds (so Slow Motion still exits cleanly after 15s)
    this.shiftTimer -= realDt;

    if (this.shiftTimer <= SHIFT_WARNING_SECONDS && this.shiftTimer > 0) {
      const sec = Math.ceil(this.shiftTimer);
      if (sec !== this.lastWarnSecond) {
        this.lastWarnSecond = sec;
        onWarnTick?.();
      }
    }

    if (this.shiftTimer <= 0) {
      this.shiftTimer = SHIFT_INTERVAL_SECONDS;
      this.lastWarnSecond = -1;
      const previous = this.currentShift;
      const { next, nextBag } = pickNextRealityShift(previous, this.remainingBag);
      this.remainingBag = nextBag;
      this.currentShift = next;
      this.shiftsSurvived += 1;
      this.shiftFlashAlpha = 0.55;
      this.applyShiftEffects(next);
      return {
        previous,
        next,
        spawnBonusTriad: next === 'color',
      };
    }

    return null;
  }

  private applyShiftEffects(kind: Exclude<RealityShiftKind, 'standard'>): void {
    // Reset shift-specific modifiers first
    this.gravityStrength = 0;
    this.isMirrored = false;
    this.timeScale = 1;
    this.obstacleSpeedMultiplier = 1;

    switch (kind) {
      case 'gravity': {
        const cardinalAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, Math.PI * 0.25, Math.PI * 1.25];
        this.gravityAngle = cardinalAngles[Math.floor(Math.random() * cardinalAngles.length)];
        this.gravityStrength = 250;
        this.transitionPalette(1); // Cobalt Mint
        break;
      }
      case 'mirror': {
        this.isMirrored = true;
        this.spinDirection *= -1;
        this.transitionPalette(2); // Crimson Dusk
        break;
      }
      case 'chaos': {
        this.obstacleSpeedMultiplier = 1.42;
        this.transitionPalette(3); // Emerald Void
        break;
      }
      case 'slowmo': {
        this.timeScale = 0.56;
        this.transitionPalette(4); // Slate Solar
        break;
      }
      case 'color': {
        this.spinDirection *= -1;
        this.transitionPalette();
        break;
      }
    }
  }
}
