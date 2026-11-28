import { rgbCss } from './palettes';
import type { RGB } from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  drag: number;
  shape: 'dot' | 'shard';
  angle: number;
  spin: number;
}

interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  lineWidth: number;
  r: number;
  g: number;
  b: number;
}

interface TrailNode {
  x: number;
  y: number;
  age: number;
  active: boolean;
}

/**
 * Zero-GC fixed-capacity pooled particle, shock-ring, and orb ribbon trail system.
 */
export class ParticleSystem {
  private readonly particles: Particle[];
  private readonly rings: ShockRing[];
  private readonly trail: TrailNode[];
  private particleCursor = 0;
  private ringCursor = 0;
  private trailCursor = 0;
  private trailAccum = 0;

  constructor(maxParticles = 240, maxRings = 36, maxTrail = 24) {
    this.particles = Array.from({ length: maxParticles }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      r: 255,
      g: 255,
      b: 255,
      drag: 0.96,
      shape: 'dot',
      angle: 0,
      spin: 0,
    }));

    this.rings = Array.from({ length: maxRings }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 0,
      maxRadius: 100,
      life: 0,
      maxLife: 0.5,
      lineWidth: 2,
      r: 255,
      g: 255,
      b: 255,
    }));

    this.trail = Array.from({ length: maxTrail }, () => ({
      x: 0,
      y: 0,
      age: 1,
      active: false,
    }));
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
    for (let i = 0; i < this.trail.length; i++) this.trail[i].active = false;
    this.trailAccum = 0;
  }

  public emitBurst(
    x: number,
    y: number,
    count: number,
    color: RGB,
    speedMin: number,
    speedMax: number,
    lifeMin = 0.28,
    lifeMax = 0.62,
    shape: 'dot' | 'shard' = 'dot'
  ): void {
    const len = this.particles.length;
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % len;

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.life = p.maxLife;
      p.size = shape === 'shard' ? 3.5 + Math.random() * 3.5 : 2 + Math.random() * 2.8;
      p.r = color.r;
      p.g = color.g;
      p.b = color.b;
      p.drag = shape === 'shard' ? 0.94 : 0.92;
      p.shape = shape;
      p.angle = angle;
      p.spin = (Math.random() - 0.5) * 8;
    }
  }

  public emitRing(
    x: number,
    y: number,
    startRadius: number,
    maxRadius: number,
    color: RGB,
    maxLife = 0.48,
    lineWidth = 2.5
  ): void {
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.radius = startRadius;
    ring.maxRadius = maxRadius;
    ring.life = maxLife;
    ring.maxLife = maxLife;
    ring.lineWidth = lineWidth;
    ring.r = color.r;
    ring.g = color.g;
    ring.b = color.b;
  }

  public pushTrail(x: number, y: number, dt: number): void {
    this.trailAccum += dt;
    if (this.trailAccum < 0.016) return;
    this.trailAccum = 0;

    const node = this.trail[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % this.trail.length;
    node.x = x;
    node.y = y;
    node.age = 0;
    node.active = true;
  }

  public update(dt: number): void {
    const dragPow = dt * 60;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const damp = Math.pow(p.drag, dragPow);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      r.radius = r.maxRadius * eased;
    }

    for (let i = 0; i < this.trail.length; i++) {
      const n = this.trail[i];
      if (!n.active) continue;
      n.age += dt * 3.1;
      if (n.age >= 1) {
        n.active = false;
      }
    }
  }

  public renderTrail(ctx: CanvasRenderingContext2D, haloColor: RGB, radius: number): void {
    for (let i = 0; i < this.trail.length; i++) {
      const n = this.trail[i];
      if (!n.active) continue;
      const alpha = (1 - n.age) * 0.36;
      const r = radius * (1 - n.age * 0.72);
      ctx.fillStyle = rgbCss(haloColor, alpha);
      ctx.beginPath();
      ctx.arc(n.x, n.y, Math.max(1.2, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Shock rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      const alpha = (r.life / r.maxLife) * 0.75;
      ctx.strokeStyle = `rgba(${Math.round(r.r)}, ${Math.round(r.g)}, ${Math.round(r.b)}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = r.lineWidth * (0.4 + 0.6 * (r.life / r.maxLife));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const alpha = Math.min(1, ratio * 1.15);
      ctx.fillStyle = `rgba(${Math.round(p.r)}, ${Math.round(p.g)}, ${Math.round(p.b)}, ${alpha.toFixed(3)})`;

      if (p.shape === 'shard') {
        const s = p.size * (0.4 + 0.6 * ratio);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.moveTo(s * 1.6, 0);
        ctx.lineTo(-s, s * 0.75);
        ctx.lineTo(-s * 0.5, 0);
        ctx.lineTo(-s, -s * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        const s = p.size * (0.35 + 0.65 * ratio);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
