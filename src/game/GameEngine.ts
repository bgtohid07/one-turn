import { ObstacleManager } from './ObstacleManager';
import { ParticleSystem } from './ParticleSystem';
import { RealityShiftController } from './RealityShift';
import { SoundEngine } from './SoundEngine';
import { rgbCss } from './palettes';
import {
  COMBO_WINDOW_SECONDS,
  TURN_MUTATION_LABELS,
  calculateEnergyPoints,
  circlesCollide,
  computeShiftTransitionGrace,
  evaluateNewAchievements,
  getInitialShields,
  nextComboValue,
  pickTurnMutation,
} from './rules';
import {
  loadAchievementProgress,
  loadBestScore,
  saveAchievementProgress,
  saveBestScore,
} from './storage';
import type {
  AchievementDefinition,
  GamePhase,
  GameSettings,
  HUDState,
  RGB,
  RunSummary,
} from './types';

interface EnergyMote {
  id: number;
  x: number;
  y: number;
  radius: number;
  age: number;
  spin: number;
  bonus: boolean;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  color: RGB;
}

export interface GameEngineCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onGameOver: (summary: RunSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onAchievementsUpdated: (unlockedIds: Record<string, string>) => void;
  onToggleMuteShortcut: () => void;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameEngineCallbacks;

  private readonly sound = new SoundEngine();
  private readonly particles = new ParticleSystem(240, 36, 26);
  private readonly shifts = new RealityShiftController();
  private readonly obstacles = new ObstacleManager();

  private settings: GameSettings;
  private phase: GamePhase = 'title';
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTimestamp = 0;

  // Viewport & arena dimensions (world origin is center of arena)
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private arenaRadius = 290;

  // Player state
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private readonly playerRadius = 13;
  private playerScaleX = 1;
  private playerScaleY = 1;
  private playerHitFlash = 0;
  private invulnTimer = 0;
  private shiftGraceTimer = 0;

  // Dash mechanics (one-button skill expression with input buffer)
  private dashTimer = 0;
  private dashCooldown = 0;
  private readonly dashDuration = 0.14;
  private readonly dashCooldownDuration = 1.65;
  private dashBufferTimer = 0;
  private lastMoveDirX = 1;
  private lastMoveDirY = 0;

  // Run telemetry
  private score = 0;
  private bestScore = 0;
  private energyCollected = 0;
  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private timeSurvived = 0;
  private shields = 3;
  private maxShields = 3;
  private damageTaken = 0;
  private lastHitAt = 0;
  private mirrorEnergyCollected = 0;
  private survivedGravityClean = false;
  private survivedChaosClean = false;
  private runUnlockedAchievements: AchievementDefinition[] = [];

  // Juice timers
  private hitstopTimer = 0;
  private trauma = 0;
  private dyingTimer = 0;
  private isDying = false;

  // Energy motes & pooled floating text popups
  private motes: EnergyMote[] = [];
  private nextMoteId = 1;
  private readonly floatingTexts: FloatingText[];
  private floatCursor = 0;

  // Toast state
  private turnToast: { id: number; label: string; timer: number } | null = null;
  private nextToastId = 1;
  private achievementToast: {
    id: string;
    title: string;
    description: string;
    timer: number;
  } | null = null;

  // Unified input state
  private readonly keysHeld = new Set<string>();
  private pointerActive = false;
  private pointerOriginX = 0;
  private pointerOriginY = 0;
  private pointerCurrX = 0;
  private pointerCurrY = 0;
  private hoverNormX = 0;
  private hoverNormY = 0;

  // Showcase ambient animation clock
  private ambientClock = 0;

  // Throttled HUD sync & dirty render flag for paused/gameover zero-CPU idle
  private hudSyncAccum = 0;
  private lastHudKey = '';
  private needsStaticRender = true;

  constructor(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameEngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.bestScore = loadBestScore();
    this.sound.configure(settings.muted, settings.volume);

    this.floatingTexts = Array.from({ length: 16 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: 0,
      text: '',
      life: 0,
      maxLife: 0.85,
      color: { r: 251, g: 191, b: 36 },
    }));

    this.syncViewportSize();
    this.bindEvents();
    this.emitHUD(true);
    this.startLoop();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sound.configure(next.muted, next.volume);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startGame(fromUserGesture = true): void {
    if (fromUserGesture) {
      this.sound.unlock();
    }
    this.clearInputs();
    this.phase = 'playing';
    this.needsStaticRender = true;
    this.isDying = false;
    this.dyingTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    // Reset player at center with brief welcoming invulnerability
    this.px = 0;
    this.py = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.playerScaleX = 1;
    this.playerScaleY = 1;
    this.playerHitFlash = 0;
    this.invulnTimer = 0.85;
    this.shiftGraceTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashBufferTimer = 0;
    this.lastMoveDirX = 1;
    this.lastMoveDirY = 0;

    // Reset run metrics
    this.score = 0;
    this.bestScore = loadBestScore();
    this.energyCollected = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.timeSurvived = 0;
    this.maxShields = getInitialShields(this.settings.difficulty);
    this.shields = this.maxShields;
    this.damageTaken = 0;
    this.lastHitAt = 0;
    this.mirrorEnergyCollected = 0;
    this.survivedGravityClean = false;
    this.survivedChaosClean = false;
    this.runUnlockedAchievements = [];
    this.turnToast = null;
    this.achievementToast = null;

    this.shifts.reset();
    this.obstacles.reset();
    this.particles.clear();
    for (let i = 0; i < this.floatingTexts.length; i++) {
      this.floatingTexts[i].active = false;
    }

    // Track total runs in storage & check "One More Turn" achievement
    const progress = loadAchievementProgress();
    progress.totalRuns += 1;
    saveAchievementProgress(progress);
    this.checkLiveAchievements(progress.totalRuns);

    // Spawn 2 clearly visible starter energy motes
    this.motes = [];
    this.spawnEnergyMote(false, Math.PI * 0.25, this.arenaRadius * 0.42);
    this.spawnEnergyMote(false, Math.PI * 1.15, this.arenaRadius * 0.56);

    this.particles.emitRing(0, 0, 12, 95, this.shifts.activePalette.playerHalo, 0.45, 2.5);

    this.callbacks.onPhaseChange('playing');
    this.emitHUD(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing' || this.isDying) return;
    this.phase = 'paused';
    this.needsStaticRender = true;
    this.clearInputs();
    this.callbacks.onPhaseChange('paused');
    this.emitHUD(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.clearInputs();
    this.phase = 'playing';
    this.needsStaticRender = true;
    this.lastTimestamp = performance.now();
    this.callbacks.onPhaseChange('playing');
    this.emitHUD(true);
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.phase = 'title';
    this.needsStaticRender = true;
    this.isDying = false;
    this.dyingTimer = 0;
    this.shifts.reset();
    this.obstacles.reset();
    this.particles.clear();
    this.motes = [];
    this.callbacks.onPhaseChange('title');
    this.emitHUD(true);
  }

  public triggerDash(): void {
    if (this.phase !== 'playing' || this.isDying) return;
    this.dashBufferTimer = 0.13;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.unbindEvents();
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.pointerActive = false;
    this.dashBufferTimer = 0;
  }

  private syncViewportSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(320, Math.floor(rect.height || window.innerHeight));
    this.width = w;
    this.height = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);

    // Arena fits comfortably with generous perimeter HUD breathing room
    const minDim = Math.min(w, h);
    const padding = minDim < 520 ? 34 : 78;
    this.arenaRadius = Math.max(135, Math.min(340, minDim * 0.5 - padding));

    // Keep active player and energy motes safely inside bounds after a viewport resize
    const maxPlayerDist = this.arenaRadius - this.playerRadius - 4;
    const pDist = Math.hypot(this.px, this.py);
    if (pDist > maxPlayerDist && pDist > 0.01) {
      this.px = (this.px / pDist) * maxPlayerDist;
      this.py = (this.py / pDist) * maxPlayerDist;
    }
    const maxMoteDist = this.arenaRadius * 0.82;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const mDist = Math.hypot(m.x, m.y);
      if (mDist > maxMoteDist && mDist > 0.01) {
        m.x = (m.x / mDist) * maxMoteDist;
        m.y = (m.y / mDist) * maxMoteDist;
      }
    }

    this.needsStaticRender = true;
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left - rect.width * 0.5,
      y: clientY - rect.top - rect.height * 0.5,
    };
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    // Allow typing inside inputs (e.g. leaderboard arcade tag on Game Over)
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = e.code;
    this.sound.unlock();
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'playing' && !this.isDying) {
      if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        this.dashBufferTimer = 0.13;
      } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
        this.pauseGame();
        return;
      } else if (code === 'KeyR' && !e.repeat) {
        this.startGame();
        return;
      } else if (code === 'KeyM' && !e.repeat) {
        this.callbacks.onToggleMuteShortcut();
        return;
      }
    } else if (this.phase === 'paused') {
      if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
        this.resumeGame();
        return;
      }
    }

    this.keysHeld.add(code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private readonly handleBlur = (): void => {
    // Release held keys so nothing ever sticks on tab switch/blur
    this.clearInputs();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.isDying) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.sound.unlock();
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.pointerActive = true;
    this.pointerOriginX = world.x;
    this.pointerOriginY = world.y;
    this.pointerCurrX = world.x;
    this.pointerCurrY = world.y;
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.hoverNormX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      this.hoverNormY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (!this.pointerActive) return;
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.pointerCurrX = world.x;
    this.pointerCurrY = world.y;
  };

  private readonly handlePointerUp = (): void => {
    this.pointerActive = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncViewportSize());
      this.resizeObserver.observe(this.canvas);
    }
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      // Strict clamped dt so tab switches never cause tunneling
      const dt = Math.min(rawDt, 0.05);

      if (this.phase === 'paused' || this.phase === 'gameover') {
        if (this.needsStaticRender) {
          this.render();
          this.needsStaticRender = false;
        }
      } else {
        this.update(dt);
        this.render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(realDt: number): void {
    this.ambientClock += realDt;

    if (this.phase === 'title') {
      this.shifts.arenaAngle += 0.16 * realDt;
      this.particles.update(realDt);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    // Visual trauma & hit flash always tick in real time
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - realDt * 2.3);
    }
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - realDt * 6);
    }
    if (this.turnToast) {
      this.turnToast.timer -= realDt;
      if (this.turnToast.timer <= 0) this.turnToast = null;
    }
    if (this.achievementToast) {
      this.achievementToast.timer -= realDt;
      if (this.achievementToast.timer <= 0) this.achievementToast = null;
    }

    // Update floating text popups in real time
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= realDt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * realDt;
    }

    // Shatter final beat before Game Over modal
    if (this.isDying) {
      this.particles.update(realDt * 0.65);
      this.dyingTimer -= realDt;
      if (this.dyingTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    // Real sim-level hitstop (particles & shake still tick cleanly)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
      this.particles.update(realDt * 0.3);
      return;
    }

    // Reality Shift clock & transitions
    const shiftEvent = this.shifts.update(realDt, () => {
      this.sound.playShiftWarning();
    });

    if (shiftEvent) {
      // Check clean shift survival achievements for the shift that just ended
      if (shiftEvent.previous === 'gravity' && this.shifts.damageDuringCurrentShift === 0) {
        this.survivedGravityClean = true;
      }
      if (shiftEvent.previous === 'chaos' && this.shifts.damageDuringCurrentShift === 0) {
        this.survivedChaosClean = true;
      }
      this.shifts.damageDuringCurrentShift = 0;

      this.sound.playRealityShift(shiftEvent.next);
      this.addTrauma(0.38);

      // Reality Shift transition protection: brief invulnerability + nearby hazard clearance
      const grace = computeShiftTransitionGrace(shiftEvent.next);
      this.invulnTimer = Math.max(this.invulnTimer, grace);
      this.shiftGraceTimer = grace;
      this.obstacles.clearNearbyHazards(this.px, this.py, Math.max(76, this.arenaRadius * 0.3));

      this.particles.emitRing(
        0,
        0,
        24,
        this.arenaRadius * 1.05,
        this.shifts.activePalette.accent,
        0.65,
        3.5
      );
      this.showTurnToast(`Reality Shift · ${this.shifts.meta.label}`);

      if (shiftEvent.spawnBonusTriad) {
        for (let i = 0; i < 3; i++) {
          const angle = (Math.PI * 2 * i) / 3 + this.shifts.arenaAngle;
          this.spawnEnergyMote(true, angle, this.arenaRadius * 0.52);
        }
      }

      const progress = loadAchievementProgress();
      this.checkLiveAchievements(progress.totalRuns);
      this.emitHUD(true);
    }

    const simDt = realDt * this.shifts.timeScale;
    this.timeSurvived += realDt;

    // Gentle passive survival score (+10 pts/sec)
    this.score += realDt * 10 * (this.shifts.currentShift === 'chaos' ? 2 : 1);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - realDt);
      if (this.comboTimer === 0) {
        this.combo = 1;
      }
    }

    // Invulnerability, shift transition grace, & dash cooldown timers
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - realDt);
    }
    if (this.shiftGraceTimer > 0) {
      this.shiftGraceTimer = Math.max(0, this.shiftGraceTimer - realDt);
    }
    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - realDt);
    }
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = Math.max(0, this.dashBufferTimer - realDt);
    }

    // Player movement input
    this.updatePlayer(simDt, realDt);

    // Update energy motes & pickups
    this.updateEnergyMotes(simDt);

    // Update obstacles & check collisions
    this.obstacles.update(
      simDt,
      this.arenaRadius,
      this.px,
      this.py,
      this.timeSurvived,
      this.energyCollected,
      this.shifts.obstacleSpeedMultiplier,
      this.shifts.spinDirection,
      this.shifts.orbitTightness,
      () => this.sound.playTelegraph()
    );

    if (this.invulnTimer <= 0 && this.dashTimer <= 0) {
      const hit = this.obstacles.checkPlayerHit(this.px, this.py, this.playerRadius);
      if (hit) {
        this.handlePlayerHit(hit.nx, hit.ny);
      }
    }

    this.particles.update(realDt);

    // Periodically evaluate time/score achievements
    if (Math.floor(this.timeSurvived) === 60 || Math.floor(this.score) >= 1500) {
      const progress = loadAchievementProgress();
      this.checkLiveAchievements(progress.totalRuns);
    }

    // Throttled HUD sync
    this.hudSyncAccum += realDt;
    if (this.hudSyncAccum >= 0.085) {
      this.hudSyncAccum = 0;
      this.emitHUD(false);
    }
  }

  private updatePlayer(simDt: number, realDt: number): void {
    let ix = 0;
    let iy = 0;

    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;

    // Touch / pointer virtual joystick fallback when no keyboard direction is pressed
    if (ix === 0 && iy === 0 && this.pointerActive) {
      const dx = this.pointerCurrX - this.pointerOriginX;
      const dy = this.pointerCurrY - this.pointerOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        const mag = Math.min(1, dist / 52);
        ix = (dx / dist) * mag;
        iy = (dy / dist) * mag;
      }
    }

    // Normalize diagonal keyboard movement
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    // Apply Mirror World inversion
    if (this.shifts.isMirrored) {
      ix = -ix;
      iy = -iy;
    }

    if (Math.hypot(ix, iy) > 0.12) {
      const n = Math.hypot(ix, iy);
      this.lastMoveDirX = ix / n;
      this.lastMoveDirY = iy / n;
    }

    // Execute buffered Dash on first legal frame
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = this.dashDuration;
      this.dashCooldown = this.dashCooldownDuration;
      const dashSpeed = 760;
      this.pvx = this.lastMoveDirX * dashSpeed;
      this.pvy = this.lastMoveDirY * dashSpeed;
      this.playerScaleX = 1.32;
      this.playerScaleY = 0.72;
      this.sound.playDash();
      this.particles.emitBurst(
        this.px,
        this.py,
        10,
        this.shifts.activePalette.playerHalo,
        70,
        190,
        0.18,
        0.35,
        'dot'
      );
      this.particles.emitRing(
        this.px,
        this.py,
        8,
        42,
        this.shifts.activePalette.playerCore,
        0.26,
        2
      );
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - realDt);
      this.px += this.pvx * realDt;
      this.py += this.pvy * realDt;
    } else {
      const moveAccel = 2050 * (1 + this.shifts.turnTempoBonus * 0.45);
      const maxSpeed = 325 * (1 + this.shifts.turnTempoBonus * 0.35);

      this.pvx += ix * moveAccel * simDt;
      this.pvy += iy * moveAccel * simDt;

      // Apply active Gravity Shift or subtle Turn Drift nudge
      const gravStrength =
        this.shifts.currentShift === 'gravity'
          ? this.shifts.gravityStrength
          : this.shifts.ambientDriftStrength;
      const gravAngle =
        this.shifts.currentShift === 'gravity'
          ? this.shifts.gravityAngle
          : this.shifts.ambientDriftAngle;

      if (gravStrength > 0) {
        this.pvx += Math.cos(gravAngle) * gravStrength * simDt;
        this.pvy += Math.sin(gravAngle) * gravStrength * simDt;
      }

      // Snappy arcade damping
      const damp = Math.pow(0.84, simDt * 60);
      this.pvx *= damp;
      this.pvy *= damp;

      const speed = Math.hypot(this.pvx, this.pvy);
      if (speed > maxSpeed) {
        this.pvx = (this.pvx / speed) * maxSpeed;
        this.pvy = (this.pvy / speed) * maxSpeed;
      }

      this.px += this.pvx * simDt;
      this.py += this.pvy * simDt;
    }

    // Smooth elastic boundary constraint inside the circular arena
    const maxDist = this.arenaRadius - this.playerRadius - 4;
    const dist = Math.hypot(this.px, this.py);
    if (dist > maxDist) {
      const nx = this.px / dist;
      const ny = this.py / dist;
      this.px = nx * maxDist;
      this.py = ny * maxDist;
      // Softly absorb outward velocity component
      const outward = this.pvx * nx + this.pvy * ny;
      if (outward > 0) {
        this.pvx -= nx * outward * 1.15;
        this.pvy -= ny * outward * 1.15;
      }
    }

    // Damped squash-and-stretch back to (1, 1)
    const speedNorm = Math.min(1, Math.hypot(this.pvx, this.pvy) / 360);
    const targetSX = 1 + speedNorm * 0.14;
    const targetSY = 1 - speedNorm * 0.1;
    const lerpK = 1 - Math.exp(-14 * realDt);
    this.playerScaleX += (targetSX - this.playerScaleX) * lerpK;
    this.playerScaleY += (targetSY - this.playerScaleY) * lerpK;

    this.particles.pushTrail(this.px, this.py, realDt);
  }

  private updateEnergyMotes(simDt: number): void {
    // Always maintain at least 1 standard mote on field
    const standardCount = this.motes.filter((m) => !m.bonus).length;
    if (standardCount === 0) {
      this.spawnEnergyMote(false);
    }

    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.age += simDt;
      m.spin += simDt * 2.4;

      // Gentle magnetic pull when player approaches close
      const dx = this.px - m.x;
      const dy = this.py - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 76 && dist > 1) {
        const pull = (1 - dist / 76) * 260 * simDt;
        m.x += (dx / dist) * pull;
        m.y += (dy / dist) * pull;
      }

      if (circlesCollide(this.px, this.py, this.playerRadius + 4, m.x, m.y, m.radius)) {
        this.collectEnergyMote(m);
        this.motes.splice(i, 1);
      }
    }
  }

  private spawnEnergyMote(bonus: boolean, forcedAngle?: number, forcedRadius?: number): void {
    let x = 0;
    let y = 0;
    if (typeof forcedAngle === 'number' && typeof forcedRadius === 'number') {
      x = Math.cos(forcedAngle) * forcedRadius;
      y = Math.sin(forcedAngle) * forcedRadius;
    } else {
      for (let attempt = 0; attempt < 12; attempt++) {
        const a = Math.random() * Math.PI * 2;
        const r = this.arenaRadius * (0.2 + Math.random() * 0.58);
        x = Math.cos(a) * r;
        y = Math.sin(a) * r;
        const farFromPlayer = Math.hypot(x - this.px, y - this.py) >= 115;
        const farFromMotes = this.motes.every((m) => Math.hypot(x - m.x, y - m.y) >= 65);
        if (farFromPlayer && farFromMotes) break;
      }
    }

    this.motes.push({
      id: this.nextMoteId++,
      x,
      y,
      radius: bonus ? 10 : 11,
      age: 0,
      spin: Math.random() * Math.PI,
      bonus,
    });
  }

  private collectEnergyMote(mote: EnergyMote): void {
    this.energyCollected += 1;
    this.combo = nextComboValue(this.combo, this.comboTimer);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = COMBO_WINDOW_SECONDS;

    if (this.shifts.currentShift === 'mirror') {
      this.mirrorEnergyCollected += 1;
    }

    const pts = calculateEnergyPoints(this.combo, this.shifts.currentShift);
    this.score += pts;

    // Trigger subtle "One More Turn" rule mutation on every pickup!
    const mutation = pickTurnMutation(this.energyCollected);
    this.shifts.applyTurnMutation(mutation);
    if (mutation === 'pattern_twist' || mutation === 'orbit_shift') {
      this.obstacles.nudgePatterns(this.arenaRadius);
    }

    // Multi-channel juice: sound, burst, shock-ring, squash bounce, floating score
    this.sound.playPickup(this.combo);
    this.playerScaleX = 1.24;
    this.playerScaleY = 1.24;
    this.particles.emitBurst(
      mote.x,
      mote.y,
      11,
      this.shifts.activePalette.energy,
      65,
      210,
      0.24,
      0.52,
      'dot'
    );
    this.particles.emitRing(
      mote.x,
      mote.y,
      8,
      62,
      this.shifts.activePalette.energy,
      0.38,
      2
    );
    this.spawnFloatingText(
      mote.x,
      mote.y - 12,
      this.combo > 1 ? `+${pts} ×${this.combo}` : `+${pts}`,
      this.shifts.activePalette.energy
    );

    // Show crisp turn mutation feedback
    if (this.energyCollected <= 3 || this.energyCollected % 2 === 1) {
      this.showTurnToast(TURN_MUTATION_LABELS[mutation]);
    }

    // Keep 2 motes active on field once run warms up
    const desiredStandard = this.energyCollected >= 4 ? 2 : 1;
    const currentStandard = this.motes.filter((m) => !m.bonus && m.id !== mote.id).length;
    if (!mote.bonus && currentStandard < desiredStandard) {
      this.spawnEnergyMote(false);
    }

    const progress = loadAchievementProgress();
    progress.totalEnergy += 1;
    saveAchievementProgress(progress);
    this.checkLiveAchievements(progress.totalRuns);

    this.emitHUD(true);
  }

  private handlePlayerHit(nx: number, ny: number): void {
    this.shields = Math.max(0, this.shields - 1);
    this.damageTaken += 1;
    this.shifts.damageDuringCurrentShift += 1;
    this.lastHitAt = performance.now();
    this.combo = 1;
    this.comboTimer = 0;
    this.playerHitFlash = 1;

    // Knockback + hitstop + trauma shake + shard burst
    this.pvx = nx * 340;
    this.pvy = ny * 340;
    this.hitstopTimer = 0.065;
    this.addTrauma(0.68);
    this.particles.emitBurst(
      this.px,
      this.py,
      22,
      this.shifts.activePalette.hazard,
      90,
      300,
      0.3,
      0.68,
      'shard'
    );
    this.particles.emitRing(
      this.px,
      this.py,
      10,
      95,
      this.shifts.activePalette.hazard,
      0.45,
      3
    );

    if (this.shields <= 0) {
      this.isDying = true;
      this.dyingTimer = 0.55;
      this.sound.playGameOver();
      this.particles.emitBurst(
        this.px,
        this.py,
        32,
        this.shifts.activePalette.playerCore,
        80,
        340,
        0.4,
        0.85,
        'shard'
      );
    } else {
      this.invulnTimer = 1.15;
      this.sound.playShieldHit();
      this.showTurnToast(`Shield Cracked · ${this.shields} Left`);
    }

    this.emitHUD(true);
  }

  private finalizeGameOver(): void {
    this.isDying = false;
    this.phase = 'gameover';
    this.needsStaticRender = true;
    this.clearInputs();

    const finalScore = Math.round(this.score);
    const prevBest = loadBestScore();
    const bestScore = saveBestScore(finalScore);
    this.bestScore = bestScore;

    const progress = loadAchievementProgress();
    this.checkLiveAchievements(progress.totalRuns);

    const summary: RunSummary = {
      score: finalScore,
      bestScore,
      isNewBest: finalScore > prevBest && finalScore > 0,
      energy: this.energyCollected,
      maxCombo: this.maxCombo,
      timeSurvived: Math.round(this.timeSurvived),
      shiftsSurvived: this.shifts.shiftsSurvived,
      damageTaken: this.damageTaken,
      difficulty: this.settings.difficulty,
      unlockedAchievements: [...this.runUnlockedAchievements],
    };

    this.callbacks.onPhaseChange('gameover');
    this.emitHUD(true);
    this.callbacks.onGameOver(summary);
  }

  private checkLiveAchievements(totalRuns: number): void {
    const progress = loadAchievementProgress();
    const newly = evaluateNewAchievements(
      {
        score: Math.round(this.score),
        energy: this.energyCollected,
        maxCombo: this.maxCombo,
        timeSurvived: this.timeSurvived,
        shiftsSurvived: this.shifts.shiftsSurvived,
        damageTaken: this.damageTaken,
        mirrorEnergyCollected: this.mirrorEnergyCollected,
        survivedGravityClean: this.survivedGravityClean,
        survivedChaosClean: this.survivedChaosClean,
        totalRuns,
      },
      progress.unlockedIds
    );

    if (newly.length === 0) return;

    const nowIso = new Date().toISOString();
    for (const def of newly) {
      progress.unlockedIds[def.id] = nowIso;
      this.runUnlockedAchievements.push(def);
    }
    saveAchievementProgress(progress);
    this.callbacks.onAchievementsUpdated({ ...progress.unlockedIds });

    const first = newly[0];
    this.achievementToast = {
      id: first.id,
      title: first.title,
      description: first.description,
      timer: 3.2,
    };
    this.sound.playAchievement();
  }

  private showTurnToast(label: string): void {
    this.turnToast = {
      id: this.nextToastId++,
      label,
      timer: 1.75,
    };
  }

  private spawnFloatingText(x: number, y: number, text: string, color: RGB): void {
    const ft = this.floatingTexts[this.floatCursor];
    this.floatCursor = (this.floatCursor + 1) % this.floatingTexts.length;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -42;
    ft.text = text;
    ft.maxLife = 0.85;
    ft.life = 0.85;
    ft.color = color;
  }

  private addTrauma(amount: number): void {
    const mult = this.settings.screenShake === 'reduced' ? 0.35 : 1;
    this.trauma = Math.min(1, this.trauma + amount * mult);
  }

  private emitHUD(force: boolean): void {
    const roundedScore = Math.round(this.score);
    const roundedTime = Math.floor(this.timeSurvived);
    const roundedShiftLeft = Math.max(0, Math.ceil(this.shifts.shiftTimer));
    const dashRatio = Number((this.dashCooldown / this.dashCooldownDuration).toFixed(2));
    const comboProg = Number((this.comboTimer / COMBO_WINDOW_SECONDS).toFixed(2));

    const key = [
      this.phase,
      roundedScore,
      this.energyCollected,
      this.combo,
      comboProg,
      roundedTime,
      this.shields,
      dashRatio,
      this.shifts.currentShift,
      roundedShiftLeft,
      this.turnToast?.id ?? 0,
      this.achievementToast?.id ?? '',
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHUDUpdate({
      phase: this.phase,
      score: roundedScore,
      bestScore: Math.max(this.bestScore, roundedScore),
      energy: this.energyCollected,
      combo: this.combo,
      comboProgress: comboProg,
      timeSurvived: this.timeSurvived,
      shields: this.shields,
      maxShields: this.maxShields,
      lastHitAt: this.lastHitAt,
      dashCooldownRatio: dashRatio,
      shiftKind: this.shifts.currentShift,
      shiftLabel: this.shifts.meta.label,
      shiftHint: this.shifts.meta.hint,
      shiftTimeLeft: this.shifts.shiftTimer,
      shiftWarning: this.shifts.isWarning,
      gravityAngle: this.shifts.gravityAngle,
      shiftsSurvived: this.shifts.shiftsSurvived,
      turnToast: this.turnToast
        ? { id: this.turnToast.id, label: this.turnToast.label }
        : null,
      achievementToast: this.achievementToast
        ? {
            id: this.achievementToast.id,
            title: this.achievementToast.title,
            description: this.achievementToast.description,
          }
        : null,
    });
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    const pal = this.shifts.activePalette;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Fast solid architectural background + subtle concentric ambient halo around arena
    ctx.fillStyle = rgbCss(pal.bg);
    ctx.fillRect(0, 0, this.width, this.height);

    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    // Trauma-squared camera shake
    const shakeMag = this.trauma * this.trauma * 15;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    // Gentle parallax offset in Title showcase mode
    const titleOffsetX = this.phase === 'title' ? this.hoverNormX * -12 : 0;
    const titleOffsetY = this.phase === 'title' ? this.hoverNormY * -10 : 0;

    ctx.translate(cx + shakeX + titleOffsetX, cy + shakeY + titleOffsetY);

    // Lightweight soft outer atmosphere ring (zero per-frame gradient allocation)
    ctx.fillStyle = rgbCss(pal.arenaFloor, 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, this.arenaRadius * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // 1. Arena floor & rotating geometric architecture
    this.renderArena(ctx, pal);

    // 2. Title Showcase ambient orb & satellites vs active gameplay entities
    if (this.phase === 'title') {
      this.renderTitleShowcase(ctx, pal);
    } else {
      this.renderShiftOverlays(ctx, pal);
      this.renderEnergyMotes(ctx, pal);
      this.obstacles.render(ctx, pal.hazard, this.settings.highContrastHazards);

      if (!this.isDying) {
        this.particles.renderTrail(ctx, pal.playerHalo, this.playerRadius);
        this.renderPlayer(ctx, pal);
      }
      this.particles.render(ctx);
      this.renderFloatingTexts(ctx);
      this.renderTouchJoystick(ctx, pal);
    }

    // Subtle Reality Shift flash ring across the arena
    if (this.shifts.shiftFlashAlpha > 0.01) {
      ctx.strokeStyle = rgbCss(pal.accent, this.shifts.shiftFlashAlpha);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, this.arenaRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Critical 1-shield peripheral danger rim pulse (zero per-frame radial gradient)
    if (this.phase === 'playing' && !this.isDying && this.shields === 1 && this.maxShields > 1) {
      const pulse = 0.25 + 0.18 * Math.sin(this.ambientClock * 5.2);
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, this.arenaRadius + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderArena(ctx: CanvasRenderingContext2D, pal: typeof this.shifts.activePalette): void {
    const r = this.arenaRadius;

    // Arena floor disk
    ctx.fillStyle = rgbCss(pal.arenaFloor, 0.94);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rotating internal architectural rings and 12 radial spokes
    ctx.save();
    ctx.rotate(this.shifts.arenaAngle);

    ctx.strokeStyle = rgbCss(pal.gridLine, 0.75);
    ctx.lineWidth = 1;
    const rings = [0.28, 0.56, 0.82];
    for (const frac of rings) {
      ctx.beginPath();
      ctx.arc(0, 0, r * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 12 precision dial ticks
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const inner = i % 3 === 0 ? r * 0.28 : r * 0.82;
      ctx.strokeStyle = rgbCss(pal.gridLine, i % 3 === 0 ? 0.6 : 0.85);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.stroke();
    }

    // Subtle dodecagon geometric accent inside rim
    ctx.strokeStyle = rgbCss(pal.arenaRim, 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const vx = Math.cos(a) * (r * 0.965);
      const vy = Math.sin(a) * (r * 0.965);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.stroke();
    ctx.restore();

    // Outer solid arena boundary rim
    const warnPulse = this.shifts.isWarning
      ? 0.55 + 0.45 * Math.sin(this.ambientClock * 12)
      : 0;
    ctx.strokeStyle = this.shifts.isWarning
      ? rgbCss(pal.accent, 0.5 + warnPulse * 0.5)
      : rgbCss(pal.arenaRim, 0.72);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Diegetic 15-second Reality Shift progress arc hugging the outer rim
    if (this.phase !== 'title') {
      const progress = Math.max(0, Math.min(1, 1 - this.shifts.shiftTimer / 15));
      const startA = -Math.PI * 0.5;
      const endA = startA + Math.PI * 2 * progress;
      ctx.strokeStyle = rgbCss(pal.accent, this.shifts.isWarning ? 0.95 : 0.65);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, startA, endA);
      ctx.stroke();
    }
  }

  private renderTitleShowcase(
    ctx: CanvasRenderingContext2D,
    pal: typeof this.shifts.activePalette
  ): void {
    const r = this.arenaRadius;

    // Three gentle orbiting energy satellites + arcs
    for (let i = 0; i < 3; i++) {
      const orbitR = r * (0.48 + i * 0.16);
      const speed = (i % 2 === 0 ? 0.42 : -0.34) * (1 + i * 0.12);
      const a = this.ambientClock * speed + i * 2.1;
      const x = Math.cos(a) * orbitR;
      const y = Math.sin(a) * orbitR;

      // Subtle trailing arc
      ctx.strokeStyle = rgbCss(i === 1 ? pal.hazard : pal.energy, 0.25);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, a - 0.55, a);
      ctx.stroke();

      // Orb satellite
      const col = i === 1 ? pal.hazard : pal.energy;
      ctx.fillStyle = rgbCss(col, 0.22);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgbCss(col, 0.92);
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center hero orb gently breathing + tracking cursor slightly
    const ox = this.hoverNormX * 14;
    const oy = this.hoverNormY * 14;
    const breathe = 1 + Math.sin(this.ambientClock * 2.6) * 0.08;

    ctx.fillStyle = rgbCss(pal.playerHalo, 0.16);
    ctx.beginPath();
    ctx.arc(ox, oy, 30 * breathe, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbCss(pal.playerHalo, 0.34);
    ctx.beginPath();
    ctx.arc(ox, oy, 18 * breathe, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbCss(pal.playerCore, 0.96);
    ctx.beginPath();
    ctx.arc(ox, oy, 10.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderShiftOverlays(
    ctx: CanvasRenderingContext2D,
    pal: typeof this.shifts.activePalette
  ): void {
    const r = this.arenaRadius;

    if (this.shifts.currentShift === 'gravity') {
      // Crisp animated directional drift chevrons inside arena floor
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(this.shifts.gravityAngle);

      const flow = (this.ambientClock * 70) % 72;
      ctx.strokeStyle = rgbCss(pal.accent, 0.22);
      ctx.lineWidth = 2;
      for (let gx = -r - 72; gx <= r + 72; gx += 72) {
        for (let gy = -r * 0.7; gy <= r * 0.7; gy += 78) {
          const x = gx + flow;
          ctx.beginPath();
          ctx.moveTo(x - 7, gy - 7);
          ctx.lineTo(x + 4, gy);
          ctx.lineTo(x - 7, gy + 7);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (this.shifts.currentShift === 'mirror') {
      // Crisp diagonal reflection symmetry line
      ctx.save();
      ctx.strokeStyle = rgbCss(pal.accent, 0.32);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.72);
      ctx.lineTo(r * 0.72, r * 0.72);
      ctx.moveTo(r * 0.72, -r * 0.72);
      ctx.lineTo(-r * 0.72, r * 0.72);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (this.shifts.currentShift === 'slowmo') {
      const wave = ((this.ambientClock * 0.6) % 1) * r;
      ctx.strokeStyle = rgbCss(pal.accent, (1 - wave / r) * 0.28);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wave, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private renderEnergyMotes(
    ctx: CanvasRenderingContext2D,
    pal: typeof this.shifts.activePalette
  ): void {
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const spawnScale = Math.min(1, m.age * 4.5);
      const pulse = 1 + Math.sin(m.age * 5.4) * 0.1;
      const r = m.radius * spawnScale * pulse;

      ctx.save();
      ctx.translate(m.x, m.y);

      // Soft outer halo
      ctx.fillStyle = rgbCss(pal.energy, 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Rotating crystalline diamond
      ctx.rotate(m.spin);
      ctx.fillStyle = rgbCss(pal.energy, 1);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.9, 0);
      ctx.closePath();
      ctx.fill();

      // Crisp inner highlight core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(r * 0.42, 0);
      ctx.lineTo(0, r * 0.5);
      ctx.lineTo(-r * 0.42, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  private renderPlayer(
    ctx: CanvasRenderingContext2D,
    pal: typeof this.shifts.activePalette
  ): void {
    ctx.save();
    ctx.translate(this.px, this.py);

    // Invulnerability blink after taking a hit (distinct from calm shift protection ring)
    const isHitInvuln = this.invulnTimer > 0 && this.shiftGraceTimer <= 0;
    const blinkDim =
      isHitInvuln && Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.45 : 1;
    ctx.globalAlpha = blinkDim;

    // Calm diegetic protection ring during Reality Shift transition grace
    if (this.shiftGraceTimer > 0) {
      const graceAlpha = Math.min(0.8, this.shiftGraceTimer * 0.9);
      ctx.strokeStyle = rgbCss(pal.playerCore, graceAlpha);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.playerRadius + 15, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Diegetic Mirror World indicator ring around the orb
    if (this.shifts.isMirrored) {
      ctx.strokeStyle = rgbCss(pal.accent, 0.72);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, this.playerRadius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Diegetic Dash cooldown arc tightly hugging the orb
    if (this.dashCooldown > 0) {
      const readyFrac = 1 - this.dashCooldown / this.dashCooldownDuration;
      ctx.strokeStyle = rgbCss(pal.playerHalo, 0.65);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        this.playerRadius + 7,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * readyFrac
      );
      ctx.stroke();
    }

    // Rotate along velocity direction for subtle tactile squash-and-stretch
    const velAngle = Math.atan2(this.pvy, this.pvx);
    if (Math.hypot(this.pvx, this.pvy) > 15) {
      ctx.rotate(velAngle);
    }
    ctx.scale(this.playerScaleX, this.playerScaleY);

    // Outer luminous halo
    const haloRadius = this.dashTimer > 0 ? this.playerRadius * 2.2 : this.playerRadius * 1.75;
    ctx.fillStyle = rgbCss(pal.playerHalo, this.dashTimer > 0 ? 0.36 : 0.24);
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // Accent ring
    ctx.fillStyle = rgbCss(pal.playerHalo, 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, this.playerRadius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright ivory core (flashes pure white on impact)
    ctx.fillStyle = this.playerHitFlash > 0.2 ? '#FFFFFF' : rgbCss(pal.playerCore, 1);
    ctx.beginPath();
    ctx.arc(0, 0, this.playerRadius * 0.66, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.fillStyle = `rgba(9, 12, 20, ${(alpha * 0.75).toFixed(3)})`;
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = rgbCss(ft.color, alpha);
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private renderTouchJoystick(
    ctx: CanvasRenderingContext2D,
    pal: typeof this.shifts.activePalette
  ): void {
    if (!this.pointerActive || this.settings.touchControls === 'off') return;
    ctx.save();
    ctx.strokeStyle = rgbCss(pal.playerHalo, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.pointerOriginX, this.pointerOriginY, 44, 0, Math.PI * 2);
    ctx.stroke();

    const dx = this.pointerCurrX - this.pointerOriginX;
    const dy = this.pointerCurrY - this.pointerOriginY;
    const dist = Math.hypot(dx, dy);
    const clampDist = Math.min(40, dist);
    const kx = dist > 0.1 ? this.pointerOriginX + (dx / dist) * clampDist : this.pointerOriginX;
    const ky = dist > 0.1 ? this.pointerOriginY + (dy / dist) * clampDist : this.pointerOriginY;

    ctx.fillStyle = rgbCss(pal.playerHalo, 0.55);
    ctx.beginPath();
    ctx.arc(kx, ky, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
