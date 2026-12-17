export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  clear() {
    this.particles.length = 0;
  }

  emitBurst(x, y, color, count = 14, speed = 85, life = 0.55) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const mag = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 20,
        size: 1.5 + Math.random() * 2,
        color,
        life,
        maxLife: life,
        gravity: 160,
        shape: i % 3 === 0 ? 'star' : 'square',
      });
    }
  }

  emitSparkle(x, y, color = '#fde047') {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 18,
      vy: -24 - Math.random() * 24,
      size: 1.5 + Math.random() * 1.5,
      color,
      life: 0.42,
      maxLife: 0.42,
      gravity: -15,
      shape: 'star',
    });
  }

  emitSplash(x, y) {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: (Math.random() - 0.5) * 75,
        vy: -55 - Math.random() * 60,
        size: 1.5 + Math.random() * 1.5,
        color: i % 2 === 0 ? '#7dd3fc' : '#ffffff',
        life: 0.45,
        maxLife: 0.45,
        gravity: 230,
        shape: 'square',
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
}
