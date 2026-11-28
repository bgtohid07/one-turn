import { rgbCss } from './palettes';
import {
  circleRingCollide,
  circleSegmentCollide,
  circlesCollide,
  computeArenaScale,
  computeDifficultyProfile,
} from './rules';
import type { ObstacleKind, RGB } from './types';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  phase: 'telegraph' | 'active' | 'dissolve';
  age: number;
  telegraphDuration: number;
  activeDuration: number;
  dissolveDuration: number;

  // Position & motion
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  orbitRadius: number;
  length: number;
  thickness: number;

  // For lancers (fixed path across arena)
  startX: number;
  startY: number;
  endX: number;
  endY: number;

  // For pulse mines
  ringRadius: number;
  maxRingRadius: number;
}

/**
 * Manages 4 distinct obstacle archetypes with clear telegraphs,
 * fair spawn spacing, attack token budgets, and dissolve transitions:
 * 1. Sweeper — orbiting geometric bar on concentric arena track
 * 2. Lancer  — edge-to-edge sightline charger with laser telegraph
 * 3. Mine    — area-denial expanding shock-ring pulse
 * 4. Seeker  — drifting intercept diamond with limited turn rate
 */
export class ObstacleManager {
  public obstacles: Obstacle[] = [];
  private nextId = 1;
  private spawnTimer = 1.6; // Grace period so player survives first seconds safely

  public reset(): void {
    this.obstacles = [];
    this.spawnTimer = 1.65;
  }

  /**
   * Reality Shift transition protection: gently pushes or dissolves hazards
   * overlapping the player's immediate safety bubble when a shift triggers.
   */
  public clearNearbyHazards(playerX: number, playerY: number, safeRadius: number): void {
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.phase === 'dissolve') continue;

      if (ob.kind === 'mine') {
        const dist = Math.hypot(ob.x - playerX, ob.y - playerY);
        if (Math.abs(dist - ob.ringRadius) < safeRadius || dist < safeRadius) {
          ob.phase = 'dissolve';
          ob.age = 0;
        }
        continue;
      }

      const dist = Math.hypot(ob.x - playerX, ob.y - playerY);
      if (dist < safeRadius) {
        if (ob.kind === 'lancer') {
          ob.phase = 'dissolve';
          ob.age = 0;
        } else {
          const nx = dist > 0.01 ? (ob.x - playerX) / dist : 1;
          const ny = dist > 0.01 ? (ob.y - playerY) / dist : 0;
          ob.x = playerX + nx * safeRadius;
          ob.y = playerY + ny * safeRadius;
          if (ob.kind === 'sweeper') {
            ob.angle = Math.atan2(ob.y, ob.x);
          }
        }
      }
    }
  }

  public nudgePatterns(arenaRadius: number): void {
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.kind === 'sweeper') {
        ob.angularVel *= -1;
        ob.orbitRadius = Math.max(
          arenaRadius * 0.28,
          Math.min(arenaRadius * 0.84, ob.orbitRadius + (Math.random() - 0.5) * 44)
        );
      } else if (ob.kind === 'seeker' && ob.phase === 'active') {
        // Gentle lateral impulse on pattern mutation
        const perpX = -ob.vy * 0.35;
        const perpY = ob.vx * 0.35;
        ob.vx += perpX;
        ob.vy += perpY;
      }
    }
  }

  public update(
    simDt: number,
    arenaRadius: number,
    playerX: number,
    playerY: number,
    timeSurvived: number,
    energyCollected: number,
    shiftSpeedMult: number,
    spinDir: number,
    orbitTightness: number,
    onTelegraph?: () => void
  ): void {
    const profile = computeDifficultyProfile(timeSurvived, energyCollected);
    const speedMult = profile.speedScale * shiftSpeedMult;

    // Spawn budget
    this.spawnTimer -= simDt;
    const activeCount = this.obstacles.filter((o) => o.phase !== 'dissolve').length;
    if (this.spawnTimer <= 0 && activeCount < profile.maxActiveObstacles) {
      this.spawnNext(
        profile.unlockedKinds,
        profile.maxConcurrentLancers,
        arenaRadius,
        playerX,
        playerY,
        spinDir,
        orbitTightness,
        onTelegraph
      );
      this.spawnTimer = profile.spawnInterval / Math.max(0.8, Math.min(1.5, shiftSpeedMult));
    }

    // Update each obstacle
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.age += simDt;

      if (ob.phase === 'telegraph') {
        if (ob.age >= ob.telegraphDuration) {
          ob.phase = 'active';
          ob.age = 0;
        }
        continue;
      }

      if (ob.phase === 'dissolve') {
        if (ob.age >= ob.dissolveDuration) {
          this.obstacles.splice(i, 1);
        }
        continue;
      }

      // Active behavior per archetype
      switch (ob.kind) {
        case 'sweeper': {
          ob.angle += ob.angularVel * speedMult * simDt;
          const targetR = ob.orbitRadius * orbitTightness;
          ob.x = Math.cos(ob.angle) * targetR;
          ob.y = Math.sin(ob.angle) * targetR;
          if (ob.age >= ob.activeDuration) {
            ob.phase = 'dissolve';
            ob.age = 0;
          }
          break;
        }

        case 'lancer': {
          ob.x += ob.vx * speedMult * simDt;
          ob.y += ob.vy * speedMult * simDt;
          const distFromCenter = Math.hypot(ob.x, ob.y);
          if (distFromCenter > arenaRadius + 90 || ob.age >= ob.activeDuration) {
            ob.phase = 'dissolve';
            ob.age = 0;
          }
          break;
        }

        case 'mine': {
          const progress = Math.min(1, ob.age / ob.activeDuration);
          ob.ringRadius = 12 + (ob.maxRingRadius - 12) * progress;
          if (ob.age >= ob.activeDuration) {
            ob.phase = 'dissolve';
            ob.age = 0;
          }
          break;
        }

        case 'seeker': {
          // Steer toward player with capped turn rate (fair flanker)
          const dx = playerX - ob.x;
          const dy = playerY - ob.y;
          const desiredAngle = Math.atan2(dy, dx);
          let diff = desiredAngle - ob.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 2.05 * simDt;
          ob.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));

          const baseSpeed = 148 * computeArenaScale(arenaRadius) * speedMult;
          ob.vx = Math.cos(ob.angle) * baseSpeed;
          ob.vy = Math.sin(ob.angle) * baseSpeed;
          ob.x += ob.vx * simDt;
          ob.y += ob.vy * simDt;

          // Keep gently inside outer rim
          const dist = Math.hypot(ob.x, ob.y);
          if (dist > arenaRadius - 14) {
            const nx = ob.x / dist;
            const ny = ob.y / dist;
            ob.x = nx * (arenaRadius - 14);
            ob.y = ny * (arenaRadius - 14);
          }

          if (ob.age >= ob.activeDuration) {
            ob.phase = 'dissolve';
            ob.age = 0;
          }
          break;
        }
      }
    }
  }

  private spawnNext(
    unlockedKinds: ObstacleKind[],
    maxConcurrentLancers: number,
    arenaRadius: number,
    playerX: number,
    playerY: number,
    spinDir: number,
    orbitTightness: number,
    onTelegraph?: () => void
  ): void {
    const activeLancers = this.obstacles.filter(
      (o) => o.kind === 'lancer' && o.phase !== 'dissolve'
    ).length;

    const candidates = unlockedKinds.filter(
      (k) => !(k === 'lancer' && activeLancers >= maxConcurrentLancers)
    );
    const kind = candidates[Math.floor(Math.random() * candidates.length)] ?? 'sweeper';

    const arenaScale = computeArenaScale(arenaRadius);
    const minSafeDist = Math.max(82, arenaRadius * 0.36);

    if (kind === 'sweeper') {
      const orbitR = arenaRadius * (0.34 + Math.random() * 0.46);
      // Spawn on opposite hemisphere from player for fair sightlines
      const playerAngle = Math.atan2(playerY, playerX);
      let startAngle = playerAngle + Math.PI * (0.65 + Math.random() * 0.7);
      const angularVel = (0.72 + Math.random() * 0.45) * (Math.random() > 0.4 ? spinDir : -spinDir);
      const rEff = orbitR * orbitTightness;
      let sx = Math.cos(startAngle) * rEff;
      let sy = Math.sin(startAngle) * rEff;
      if (Math.hypot(sx - playerX, sy - playerY) < minSafeDist) {
        startAngle = playerAngle + Math.PI;
        sx = Math.cos(startAngle) * rEff;
        sy = Math.sin(startAngle) * rEff;
      }
      this.obstacles.push({
        id: this.nextId++,
        kind: 'sweeper',
        phase: 'telegraph',
        age: 0,
        telegraphDuration: 0.7,
        activeDuration: 8.5,
        dissolveDuration: 0.35,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        angle: startAngle,
        angularVel,
        orbitRadius: orbitR,
        length: Math.max(40, (62 + Math.random() * 22) * arenaScale),
        thickness: 7,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        ringRadius: 0,
        maxRingRadius: 0,
      });
    } else if (kind === 'lancer') {
      // Edge-to-edge dash aimed slightly near player with clear 0.75s laser sightline
      const entryAngle = Math.random() * Math.PI * 2;
      const sx = Math.cos(entryAngle) * (arenaRadius + 16);
      const sy = Math.sin(entryAngle) * (arenaRadius + 16);
      // Aim through an offset near player so player can dodge smoothly
      const offsetAngle = (Math.random() - 0.5) * 0.22;
      const aimAngle = Math.atan2(playerY - sy, playerX - sx) + offsetAngle;
      const speed = 385 * arenaScale;
      const ex = sx + Math.cos(aimAngle) * (arenaRadius * 2.2);
      const ey = sy + Math.sin(aimAngle) * (arenaRadius * 2.2);

      this.obstacles.push({
        id: this.nextId++,
        kind: 'lancer',
        phase: 'telegraph',
        age: 0,
        telegraphDuration: 0.75,
        activeDuration: 2.2,
        dissolveDuration: 0.25,
        x: sx,
        y: sy,
        vx: Math.cos(aimAngle) * speed,
        vy: Math.sin(aimAngle) * speed,
        angle: aimAngle,
        angularVel: 0,
        orbitRadius: 0,
        length: Math.max(24, 34 * arenaScale),
        thickness: 7,
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        ringRadius: 0,
        maxRingRadius: 0,
      });
      onTelegraph?.();
    } else if (kind === 'mine') {
      // Pick a point inside arena safely away from player
      let mx = 0;
      let my = 0;
      for (let attempt = 0; attempt < 10; attempt++) {
        const a = Math.random() * Math.PI * 2;
        const r = arenaRadius * (0.18 + Math.random() * 0.56);
        mx = Math.cos(a) * r;
        my = Math.sin(a) * r;
        if (Math.hypot(mx - playerX, my - playerY) >= minSafeDist) break;
      }
      this.obstacles.push({
        id: this.nextId++,
        kind: 'mine',
        phase: 'telegraph',
        age: 0,
        telegraphDuration: 0.85,
        activeDuration: 1.65,
        dissolveDuration: 0.3,
        x: mx,
        y: my,
        vx: 0,
        vy: 0,
        angle: 0,
        angularVel: 0,
        orbitRadius: 0,
        length: 0,
        thickness: 5,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        ringRadius: 10,
        maxRingRadius: Math.max(68, Math.min(114, arenaRadius * 0.4)),
      });
      onTelegraph?.();
    } else {
      // Seeker spawns along perimeter away from player
      const playerAngle = Math.atan2(playerY, playerX);
      const spawnAngle = playerAngle + Math.PI + (Math.random() - 0.5) * 1.1;
      const sx = Math.cos(spawnAngle) * (arenaRadius * 0.84);
      const sy = Math.sin(spawnAngle) * (arenaRadius * 0.84);
      const aimAngle = Math.atan2(playerY - sy, playerX - sx);

      this.obstacles.push({
        id: this.nextId++,
        kind: 'seeker',
        phase: 'telegraph',
        age: 0,
        telegraphDuration: 0.65,
        activeDuration: 6.2,
        dissolveDuration: 0.35,
        x: sx,
        y: sy,
        vx: Math.cos(aimAngle) * 120 * arenaScale,
        vy: Math.sin(aimAngle) * 120 * arenaScale,
        angle: aimAngle,
        angularVel: 0,
        orbitRadius: 0,
        length: 14,
        thickness: 11,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        ringRadius: 0,
        maxRingRadius: 0,
      });
    }
  }

  /**
   * Checks whether the player orb collides with any active obstacle.
   * Returns the hit obstacle (and knockback direction vector) or null.
   */
  public checkPlayerHit(
    px: number,
    py: number,
    pr: number
  ): { obstacle: Obstacle; nx: number; ny: number } | null {
    const forgivingRadius = Math.max(4, pr - 2.5);

    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.phase !== 'active') continue;

      if (ob.kind === 'sweeper') {
        // Tangent bar perpendicular to radial vector
        const tangentAngle = ob.angle + Math.PI * 0.5;
        const halfLen = ob.length * 0.5;
        const x1 = ob.x - Math.cos(tangentAngle) * halfLen;
        const y1 = ob.y - Math.sin(tangentAngle) * halfLen;
        const x2 = ob.x + Math.cos(tangentAngle) * halfLen;
        const y2 = ob.y + Math.sin(tangentAngle) * halfLen;

        if (circleSegmentCollide(px, py, forgivingRadius, x1, y1, x2, y2, ob.thickness * 0.5)) {
          const dist = Math.hypot(px - ob.x, py - ob.y) || 1;
          return { obstacle: ob, nx: (px - ob.x) / dist, ny: (py - ob.y) / dist };
        }
      } else if (ob.kind === 'lancer') {
        const halfLen = ob.length * 0.5;
        const x1 = ob.x - Math.cos(ob.angle) * halfLen;
        const y1 = ob.y - Math.sin(ob.angle) * halfLen;
        const x2 = ob.x + Math.cos(ob.angle) * halfLen;
        const y2 = ob.y + Math.sin(ob.angle) * halfLen;
        if (circleSegmentCollide(px, py, forgivingRadius, x1, y1, x2, y2, ob.thickness * 0.45)) {
          const dist = Math.hypot(px - ob.x, py - ob.y) || 1;
          return { obstacle: ob, nx: (px - ob.x) / dist, ny: (py - ob.y) / dist };
        }
      } else if (ob.kind === 'mine') {
        // Hollow shockwave ring (player can safely stand inside after it passes or stay outside)
        if (circleRingCollide(px, py, forgivingRadius, ob.x, ob.y, ob.ringRadius, ob.thickness * 0.5)) {
          const dist = Math.hypot(px - ob.x, py - ob.y) || 1;
          return { obstacle: ob, nx: (px - ob.x) / dist, ny: (py - ob.y) / dist };
        }
      } else if (ob.kind === 'seeker') {
        if (circlesCollide(px, py, forgivingRadius, ob.x, ob.y, ob.thickness)) {
          const dist = Math.hypot(px - ob.x, py - ob.y) || 1;
          return { obstacle: ob, nx: (px - ob.x) / dist, ny: (py - ob.y) / dist };
        }
      }
    }

    return null;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    hazardColor: RGB,
    highContrast: boolean
  ): void {
    const color: RGB = highContrast
      ? { r: 255, g: 56, b: 92 }
      : hazardColor;

    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];

      if (ob.phase === 'telegraph') {
        const t = Math.min(1, ob.age / ob.telegraphDuration);
        const pulse = 0.4 + 0.6 * Math.sin(t * Math.PI * 4);
        this.renderTelegraph(ctx, ob, color, t, pulse);
        continue;
      }

      const alpha =
        ob.phase === 'dissolve'
          ? Math.max(0, 1 - ob.age / ob.dissolveDuration)
          : 1;

      this.renderActive(ctx, ob, color, alpha, highContrast);
    }
  }

  private renderTelegraph(
    ctx: CanvasRenderingContext2D,
    ob: Obstacle,
    color: RGB,
    progress: number,
    pulse: number
  ): void {
    ctx.save();
    if (ob.kind === 'lancer') {
      // Crisp dashed aim sightline across arena
      ctx.strokeStyle = rgbCss(color, 0.25 + progress * 0.5);
      ctx.lineWidth = 1.5 + progress * 1.2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(ob.startX, ob.startY);
      ctx.lineTo(ob.endX, ob.endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Origin chevron warning dot
      ctx.fillStyle = rgbCss(color, 0.55 + pulse * 0.45);
      ctx.beginPath();
      ctx.arc(ob.startX, ob.startY, 5 + progress * 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === 'mine') {
      // Target lock ring shrinking inward
      const outer = 34 * (1 - progress * 0.55);
      ctx.strokeStyle = rgbCss(color, 0.35 + progress * 0.55);
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, outer, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = rgbCss(color, 0.3 + progress * 0.5);
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, 4 + progress * 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === 'sweeper') {
      ctx.translate(ob.x, ob.y);
      ctx.rotate(ob.angle + Math.PI * 0.5);
      ctx.strokeStyle = rgbCss(color, 0.25 + progress * 0.5);
      ctx.lineWidth = 2;
      ctx.strokeRect(-ob.length * 0.5, -ob.thickness * 0.5, ob.length, ob.thickness);
    } else {
      // Seeker telegraph ring
      ctx.strokeStyle = rgbCss(color, 0.3 + progress * 0.55);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, 22 * (1 - progress * 0.45), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderActive(
    ctx: CanvasRenderingContext2D,
    ob: Obstacle,
    color: RGB,
    alpha: number,
    highContrast: boolean
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    if (ob.kind === 'sweeper') {
      ctx.translate(ob.x, ob.y);
      ctx.rotate(ob.angle + Math.PI * 0.5);
      const halfLen = ob.length * 0.5;
      const halfT = ob.thickness * 0.5;

      // Soft outer halo
      ctx.fillStyle = rgbCss(color, 0.24);
      ctx.beginPath();
      ctx.roundRect(-halfLen - 4, -halfT - 4, ob.length + 8, ob.thickness + 8, 8);
      ctx.fill();

      // Solid blade body
      ctx.fillStyle = rgbCss(color, 1);
      ctx.beginPath();
      ctx.roundRect(-halfLen, -halfT, ob.length, ob.thickness, 4);
      ctx.fill();

      // Inner bright core spine
      ctx.fillStyle = highContrast ? '#FFFFFF' : 'rgba(255, 244, 246, 0.85)';
      ctx.beginPath();
      ctx.roundRect(-halfLen + 5, -1.5, ob.length - 10, 3, 2);
      ctx.fill();
    } else if (ob.kind === 'lancer') {
      ctx.translate(ob.x, ob.y);
      ctx.rotate(ob.angle);
      const halfLen = ob.length * 0.5;

      // Wake trail
      ctx.strokeStyle = rgbCss(color, 0.35);
      ctx.lineWidth = ob.thickness * 0.9;
      ctx.beginPath();
      ctx.moveTo(-halfLen - 28, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();

      // Sharp dart silhouette
      ctx.fillStyle = rgbCss(color, 1);
      ctx.beginPath();
      ctx.moveTo(halfLen + 6, 0);
      ctx.lineTo(-halfLen, ob.thickness * 0.95);
      ctx.lineTo(-halfLen + 7, 0);
      ctx.lineTo(-halfLen, -ob.thickness * 0.95);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(halfLen, 0);
      ctx.lineTo(-halfLen + 10, 2.2);
      ctx.lineTo(-halfLen + 10, -2.2);
      ctx.closePath();
      ctx.fill();
    } else if (ob.kind === 'mine') {
      const fade = Math.max(0.25, 1 - (ob.ringRadius / ob.maxRingRadius) * 0.55);
      // Outer glow ring
      ctx.strokeStyle = rgbCss(color, 0.25 * fade);
      ctx.lineWidth = ob.thickness + 8;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp shock ring
      ctx.strokeStyle = rgbCss(color, 0.95 * fade);
      ctx.lineWidth = ob.thickness;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Core beacon
      ctx.fillStyle = rgbCss(color, 0.65 * fade);
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === 'seeker') {
      ctx.translate(ob.x, ob.y);
      ctx.rotate(ob.angle);
      const r = ob.thickness;

      // Halo
      ctx.fillStyle = rgbCss(color, 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.fill();

      // Diamond hull
      ctx.fillStyle = rgbCss(color, 1);
      ctx.beginPath();
      ctx.moveTo(r + 4, 0);
      ctx.lineTo(0, r * 0.85);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, -r * 0.85);
      ctx.closePath();
      ctx.fill();

      // White directional eye
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(3, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
