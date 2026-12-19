// Fireworks: a rocket flies up and bursts into coloured sparks. Pure particles, nothing breaks.
import * as THREE from 'three';

const COLORS = ['#ff4d7d', '#ffd23f', '#3a86ff', '#06d6a0', '#8338ec', '#ff7f50', '#ffffff'];

function spark() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Fireworks {
  constructor(scene, audio) {
    this.scene = scene; this.audio = audio;
    this.tex = spark();
    this.items = [];
  }

  launch(x, y, z) {
    const mat = new THREE.SpriteMaterial({ map: this.tex, color: '#ffe9a8', blending: THREE.AdditiveBlending, depthWrite: false });
    const rocket = new THREE.Sprite(mat); rocket.scale.setScalar(0.5);
    rocket.position.set(x, y, z);
    this.scene.add(rocket);
    this.items.push({ kind: 'rocket', obj: rocket, vy: 16, life: 1.1 + Math.random() * 0.4, drift: new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2) });
    this.audio.tone(300, 0.9, 'sawtooth', 0.03, 900);
  }

  burst(pos) {
    const n = 90, cols = [COLORS[Math.floor(Math.random() * COLORS.length)], COLORS[Math.floor(Math.random() * COLORS.length)]];
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [];
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      p.set([pos.x, pos.y, pos.z], i * 3);
      const v = new THREE.Vector3().randomDirection().multiplyScalar(7 + Math.random() * 3);
      vel.push(v);
      c.set(cols[i % 2]); col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 1.3, map: this.tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.items.push({ kind: 'burst', obj: pts, vel, life: 1.8 });
    this.audio.noise(0.4, 0.18, 500);
    setTimeout(() => this.audio.noise(0.25, 0.06, 3000), 120);
  }

  update(dt) {
    for (const it of this.items) {
      it.life -= dt;
      if (it.kind === 'rocket') {
        it.obj.position.y += it.vy * dt;
        it.obj.position.addScaledVector(it.drift, dt);
        if (it.life <= 0) this.burst(it.obj.position);
      } else {
        const a = it.obj.geometry.attributes.position;
        it.vel.forEach((v, i) => { v.multiplyScalar(1 - dt * 1.6); v.y -= 4 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); });
        a.needsUpdate = true;
        it.obj.material.opacity = Math.min(1, it.life);
      }
    }
    this.items = this.items.filter((it) => {
      if (it.life > 0) return true;
      this.scene.remove(it.obj);
      if (it.kind === 'burst') it.obj.geometry.dispose(); // sprites share one geometry: never dispose it
      it.obj.material.dispose();
      return false;
    });
  }
}
