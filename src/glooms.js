// "Glooms": soft night creatures that appear in Adventure mode. Original design.
import * as THREE from 'three';
import { moveBox, inWater } from './world.js';

const bodyMat = new THREE.MeshLambertMaterial({ color: '#6b4fa0', transparent: true, opacity: 0.92 });
const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffe36e' });
const hurtMat = new THREE.MeshLambertMaterial({ color: '#ff8fb0' });

export class Gloom {
  constructor(scene, pos) {
    this.root = new THREE.Group();
    this.bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), bodyMat);
    this.bodyMesh.scale.set(1, 0.85, 1);
    this.bodyMesh.position.y = 0.38;
    this.root.add(this.bodyMesh);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
      eye.position.set(sx * 0.14, 0.48, 0.36);
      this.root.add(eye);
    }
    // little antenna puff
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bodyMat);
    puff.position.set(0, 0.85, 0);
    this.root.add(puff);
    scene.add(this.root);
    this.scene = scene;
    this.pos = pos.clone();
    this.vel = new THREE.Vector3();
    this.hp = 3;
    this.dead = false;
    this.hurtTimer = 0;
    this.attackCooldown = 0;
    this.hopTimer = Math.random();
    this.fade = 1;
    this.leaving = false;
  }

  hurt(n, from, game) {
    if (this.dead) return;
    this.hp -= n;
    this.hurtTimer = 0.25;
    const push = new THREE.Vector3().subVectors(this.pos, from).setY(0).normalize().multiplyScalar(6);
    this.vel.x = push.x; this.vel.z = push.z; this.vel.y = 5;
    if (this.hp <= 0) { this.dead = true; game.onGloomDefeated(this); }
  }

  update(dt, world, player, game) {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.bodyMesh.material = this.hurtTimer > 0 ? hurtMat : bodyMat;
    if (this.leaving) {
      this.fade -= dt;
      this.root.scale.setScalar(Math.max(0.01, this.fade));
      if (this.fade <= 0) this.dead = true;
      return;
    }
    const to = new THREE.Vector3().subVectors(player.pos, this.pos);
    const dist = to.length();
    to.y = 0;
    if (to.lengthSq() > 0.01) to.normalize();
    const speed = 2.3;
    if (this.hurtTimer <= 0) {
      this.vel.x += (to.x * speed - this.vel.x) * Math.min(1, dt * 4);
      this.vel.z += (to.z * speed - this.vel.z) * Math.min(1, dt * 4);
    }
    this.root.rotation.y = Math.atan2(to.x, to.z);
    const water = inWater(world, this.pos);
    this.vel.y -= (water ? 6 : 22) * dt;
    if (water) this.vel.y += 12 * dt;
    const r = moveBox(world, this.pos, this.vel, 0.35, 0.8, dt);
    this.hopTimer -= dt;
    if ((r.onGround && this.hopTimer <= 0) || (r.hitWall && r.onGround)) { this.vel.y = r.hitWall ? 8 : 5; this.hopTimer = 0.6 + Math.random() * 0.5; }
    // squash & stretch
    const sq = 1 + Math.max(-0.15, Math.min(0.2, this.vel.y * 0.03));
    this.bodyMesh.scale.set(1 / sq, 0.85 * sq, 1 / sq);
    this.root.position.copy(this.pos);
    if (dist < 1.1 && this.attackCooldown <= 0 && !player.dead) {
      this.attackCooldown = 1.2;
      game.hurtPlayer(1, this.pos);
    }
    if (dist > 60 || this.pos.y < -10) this.dead = true;
  }

  dispose() { this.scene.remove(this.root); }
}
