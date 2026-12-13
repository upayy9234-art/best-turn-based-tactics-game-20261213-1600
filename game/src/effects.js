// Particles, floating combat text and projectiles. Pure presentation:
// nothing here touches game state.
export class Effects {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.projectiles = [];
    this.shake = 0;
  }
  burst(px, py, color, n = 16, speed = 130) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        life: 0, ttl: 0.45 + Math.random() * 0.5, color, r: 2 + Math.random() * 3.5,
      });
    }
  }
  ring(px, py, color) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.particles.push({
        x: px, y: py, vx: Math.cos(a) * 170, vy: Math.sin(a) * 110,
        life: 0, ttl: 0.5, color, r: 3,
      });
    }
  }
  text(px, py, str, color = '#fff', size = 22) {
    this.floaters.push({ x: px, y: py - 34, str, color, size, life: 0, ttl: 1.25 });
  }
  projectile(from, to, kind, onArrive) {
    this.projectiles.push({ from, to, kind, t: 0, dur: kind === 'arrow' ? 0.34 : 0.45, onArrive });
  }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 26);
    for (const p of this.particles) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.ttl);
    for (const f of this.floaters) { f.life += dt; f.y -= 42 * dt; }
    this.floaters = this.floaters.filter((f) => f.life < f.ttl);
    const arrived = [];
    for (const pr of this.projectiles) {
      pr.t += dt;
      if (pr.t >= pr.dur) arrived.push(pr);
    }
    this.projectiles = this.projectiles.filter((p) => p.t < p.dur);
    for (const pr of arrived) pr.onArrive && pr.onArrive();
  }
  draw(ctx) {
    for (const pr of this.projectiles) {
      const t = pr.t / pr.dur;
      const x = pr.from.px + (pr.to.px - pr.from.px) * t;
      const y = pr.from.py + (pr.to.py - pr.from.py) * t - Math.sin(t * Math.PI) * 46;
      ctx.save();
      if (pr.kind === 'arrow') {
        const ang = Math.atan2(pr.to.py - pr.from.py, pr.to.px - pr.from.px);
        ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
        ctx.fillStyle = '#cfd8dc';
        ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6, -4); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(x, y, 1, x, y, 15);
        grad.addColorStop(0, '#fff3cf'); grad.addColorStop(0.45, '#f2994a'); grad.addColorStop(1, 'rgba(242,153,74,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.life / p.ttl;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.min(1, (f.ttl - f.life) * 2.2);
      ctx.font = `800 ${f.size}px Georgia, serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,8,0.85)';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
