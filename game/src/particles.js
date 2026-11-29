// Particles: sand grains, water drops, sparks, smoke and debris. Pure visuals with
// their own tiny gravity, so a collapse always reads as weight and force.
import { mulberry32 } from './physics.js';

export class ParticleSystem {
  constructor() {
    this.items = [];
    this.random = mulberry32(1234567);
  }

  burst(x, y, options) {
    const count = options.count || 12;
    for (let i = 0; i < count; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const speed = (options.speed || 160) * (0.3 + this.random() * 0.9);
      this.items.push({
        kind: options.kind || 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed + (options.vx || 0),
        vy: Math.sin(angle) * speed + (options.vy || 0),
        life: options.life || 0.7,
        maxLife: options.life || 0.7,
        size: (options.size || 3) * (0.6 + this.random() * 0.8),
        color: options.color || '#ffcf5c',
        gravity: options.gravity ?? 500,
      });
    }
  }

  pour(x, y, kind, count) {
    for (let i = 0; i < count; i += 1) {
      this.items.push({
        kind,
        x: x + (this.random() - 0.5) * 10,
        y: y + (this.random() - 0.5) * 6,
        vx: (this.random() - 0.5) * 40,
        vy: 40 + this.random() * 60,
        life: kind === 'sand' ? 2.2 : 1.6,
        maxLife: kind === 'sand' ? 2.2 : 1.6,
        size: kind === 'sand' ? 2.5 : 3,
        color: kind === 'sand' ? '#e0b25e' : '#5db7e8',
        gravity: 900,
      });
    }
  }

  confetti(x, y, count) {
    const colors = ['#ff5d5d', '#ffd23e', '#4ecb71', '#4ea8ff', '#c77dff'];
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (this.random() - 0.5) * 2.2;
      const speed = 220 + this.random() * 260;
      this.items.push({
        kind: 'confetti',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.6 + this.random(),
        maxLife: 2.4,
        size: 4 + this.random() * 3,
        color: colors[Math.floor(this.random() * colors.length)],
        gravity: 420,
        spin: (this.random() - 0.5) * 12,
        angle: this.random() * Math.PI,
      });
    }
  }

  update(dt, floorY) {
    for (const p of this.items) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin !== undefined) p.angle += p.spin * dt;
      if (p.y > floorY - p.size) {
        p.y = floorY - p.size;
        p.vy *= -0.3;
        p.vx *= 0.7;
      }
    }
    this.items = this.items.filter((p) => p.life > 0);
    if (this.items.length > 900) this.items.splice(0, this.items.length - 900);
  }

  draw(ctx) {
    for (const p of this.items) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
