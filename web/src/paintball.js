import * as THREE from 'three';

/**
 * Clean, zero-text-popup First-Person Paintball / Physics Sandbox.
 * Pure visual fun (paint splats + knocking desk props) with instant clean restore on exit.
 */

const PAINT_COLORS = [0xff3b5c, 0xffbe0b, 0x3a86ff, 0x06d6a0, 0x8338ec, 0xfb5607, 0xff5ca8];

class PixelSFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  playTone(freq, endFreq, dur, type = 'square', vol = 0.1) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  shoot(w) {
    if (w === 1) this.playTone(480, 140, 0.08, 'square', 0.09);
    else if (w === 2) this.playTone(290, 170, 0.06, 'triangle', 0.1);
    else this.playTone(200, 70, 0.16, 'sawtooth', 0.11);
  }
  splat() {
    this.playTone(170, 65, 0.07, 'sawtooth', 0.08);
  }
  boom() {
    this.playTone(125, 28, 0.28, 'sawtooth', 0.15);
  }
}

function makeSplatTexture(hexColor) {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${hexColor.toString(16).padStart(6, '0')}`;
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      const dx = x - 12;
      const dy = y - 12;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const lobe = 7.2 + Math.sin(ang * 5 + hexColor) * 2.2 + Math.cos(ang * 3) * 1.4;
      if (d < lobe || (d < lobe + 3.2 && (x * 13 + y * 7 + hexColor) % 11 === 0)) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPaintballGame({ scene, camera, canvas, getOfficeRoot, onEnterGame, onExitGame }) {
  const sfx = new PixelSFX();
  const splatTexCache = new Map();
  const getSplatTex = (hex) => {
    if (!splatTexCache.has(hex)) splatTexCache.set(hex, makeSplatTexture(hex));
    return splatTexCache.get(hex);
  };

  let active = false;
  let weapon = 1; // 1: Paintball, 2: Paper Ball, 3: Shockwave Ball
  let recoil = 0;
  let verticalVel = 0;
  let jumpOffset = 0;

  const gameGroup = new THREE.Group();
  gameGroup.name = 'PaintballGameGroup';
  scene.add(gameGroup);

  const projectiles = [];
  const particles = [];
  const splats = [];
  const knockedProps = new Map();
  let officeMeshes = [];

  const hud = document.getElementById('game-hud');
  const elWeaponBox = document.getElementById('gh-viewmodel');
  const elLockBanner = document.getElementById('gh-lock-banner');
  const raycaster = new THREE.Raycaster();
  const tmpVec = new THREE.Vector3();

  function refreshOfficeMeshes() {
    officeMeshes = [];
    const root = getOfficeRoot();
    if (!root) return;
    root.traverse((n) => {
      if (n.isMesh && n.visible) officeMeshes.push(n);
    });
  }

  function updateHUD() {
    document.querySelectorAll('.gh-wbtn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.weapon) === weapon);
    });
    const labels = { 1: '🎨 彩弹', 2: '🧻 纸团', 3: '💥 冲击球' };
    elWeaponBox.dataset.weapon = String(weapon);
    elWeaponBox.querySelector('.vm-label').textContent = labels[weapon];
  }

  function setWeapon(w) {
    weapon = ((w - 1 + 3) % 3) + 1;
    updateHUD();
  }

  function clearArenaObjects(restoreProps = true) {
    for (const p of projectiles) gameGroup.remove(p.mesh);
    projectiles.length = 0;
    for (const pt of particles) gameGroup.remove(pt.mesh);
    particles.length = 0;
    for (const sp of splats) gameGroup.remove(sp);
    splats.length = 0;

    if (restoreProps) {
      for (const [obj, st] of knockedProps.entries()) {
        obj.position.copy(st.origPos);
        obj.rotation.copy(st.origRot);
      }
      knockedProps.clear();
    }
  }

  function spawnBurstParticles(pos, hexColor, count = 9, speed = 3.0) {
    const geo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const mat = new THREE.MeshBasicMaterial({ color: hexColor });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      gameGroup.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * speed * 1.4 + 0.5,
          (Math.random() - 0.5) * speed * 2
        ),
        life: 0.4 + Math.random() * 0.3,
      });
    }
  }

  function addPaintSplat(point, normal, hexColor) {
    const size = 0.3 + Math.random() * 0.24;
    const geo = new THREE.PlaneGeometry(size, size);
    const mat = new THREE.MeshBasicMaterial({
      map: getSplatTex(hexColor),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const decal = new THREE.Mesh(geo, mat);
    decal.position.copy(point).addScaledVector(normal, 0.015);
    decal.lookAt(point.clone().add(normal));
    decal.rotateZ(Math.random() * Math.PI * 2);
    gameGroup.add(decal);
    splats.push(decal);
    if (splats.length > 200) gameGroup.remove(splats.shift());
  }

  function knockProp(mesh, impulseDir, power = 3.2) {
    const name = mesh.name || '';
    const isKnockable =
      name.includes('Mug') ||
      name.includes('Cup') ||
      name.includes('Lid') ||
      name.includes('Tissue') ||
      name.includes('Box') ||
      name.includes('Trash') ||
      name.includes('Bin') ||
      name.includes('Plant') ||
      name.includes('Leaf') ||
      name.includes('Pot') ||
      name.includes('Panel') ||
      name.includes('Mon') ||
      name.includes('Kb') ||
      name.includes('Mouse') ||
      name.includes('Backpack') ||
      name.includes('Award');

    if (!isKnockable) return false;
    if (!knockedProps.has(mesh)) {
      knockedProps.set(mesh, {
        origPos: mesh.position.clone(),
        origRot: mesh.rotation.clone(),
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        active: false,
      });
    }
    const st = knockedProps.get(mesh);
    st.vel.set(
      impulseDir.x * power + (Math.random() - 0.5) * 1.4,
      Math.max(1.2, power * 0.55),
      impulseDir.z * power + (Math.random() - 0.5) * 1.4
    );
    st.angVel.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    st.active = true;
    return true;
  }

  function shockwaveBlast(center) {
    sfx.boom();
    spawnBurstParticles(center, 0xff3b5c, 18, 5.0);
    spawnBurstParticles(center, 0xffbe0b, 14, 4.4);
    const wp = new THREE.Vector3();
    for (const m of officeMeshes) {
      m.getWorldPosition(wp);
      if (wp.distanceTo(center) < 2.1) {
        knockProp(m, wp.clone().sub(center).normalize(), 4.2);
      }
    }
  }

  function fire() {
    if (!active) return;
    recoil = 1.0;
    sfx.shoot(weapon);

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const spawnPos = camera.position.clone().addScaledVector(dir, 0.45);
    spawnPos.y -= 0.08;

    let color = PAINT_COLORS[Math.floor(Math.random() * PAINT_COLORS.length)];
    let radius = 0.065;
    let speed = 22;
    let gravity = 7.5;
    let bounces = 0;

    if (weapon === 2) {
      color = 0xf4f4f0;
      radius = 0.08;
      speed = 15;
      gravity = 13.5;
      bounces = 2;
    } else if (weapon === 3) {
      color = 0xe11d48;
      radius = 0.1;
      speed = 13.5;
      gravity = 15.0;
    }

    const geo =
      weapon === 3
        ? new THREE.BoxGeometry(radius * 1.7, radius * 1.7, radius * 1.7)
        : new THREE.IcosahedronGeometry(radius, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
    mesh.position.copy(spawnPos);
    gameGroup.add(mesh);

    projectiles.push({
      mesh,
      vel: dir.clone().multiplyScalar(speed),
      gravity,
      color,
      weapon,
      bounces,
      life: 3.5,
    });
  }

  canvas.addEventListener('mousedown', (e) => {
    if (!active || e.button !== 0 || e.target !== canvas) return;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    fire();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active) return;
      e.preventDefault();
      setWeapon(weapon + (e.deltaY > 0 ? 1 : -1));
    },
    { passive: false }
  );
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'Digit1') setWeapon(1);
    else if (e.code === 'Digit2') setWeapon(2);
    else if (e.code === 'Digit3') setWeapon(3);
    else if (e.code === 'Space' && jumpOffset <= 0.01) {
      e.preventDefault();
      verticalVel = 4.6;
    } else if (e.code === 'KeyR') {
      clearArenaObjects(true);
    }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!active) return;
    elLockBanner.classList.toggle('hidden', document.pointerLockElement === canvas);
  });

  document.getElementById('btn-gh-exit').addEventListener('click', () => exit());
  document.getElementById('btn-gh-clean').addEventListener('click', () => clearArenaObjects(true));
  document.getElementById('btn-gh-mute').addEventListener('click', (e) => {
    sfx.muted = !sfx.muted;
    e.currentTarget.textContent = sfx.muted ? '🔇 静音' : '🔊 音效';
  });
  document.querySelectorAll('.gh-wbtn').forEach((b) => {
    b.addEventListener('click', () => setWeapon(Number(b.dataset.weapon)));
  });

  function enter() {
    if (active) return;
    active = true;
    refreshOfficeMeshes();
    hud.classList.remove('hidden');
    elLockBanner.classList.remove('hidden');
    updateHUD();
    onEnterGame?.();
  }

  function exit() {
    if (!active) return;
    active = false;
    jumpOffset = 0;
    verticalVel = 0;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    clearArenaObjects(true);
    hud.classList.add('hidden');
    onExitGame?.();
  }

  function update(dt) {
    if (!active) return;

    if (jumpOffset > 0 || verticalVel > 0) {
      jumpOffset += verticalVel * dt;
      verticalVel -= 14.5 * dt;
      if (jumpOffset <= 0) {
        jumpOffset = 0;
        verticalVel = 0;
      }
      camera.position.y = 1.56 + jumpOffset;
    }

    if (recoil > 0) {
      recoil = Math.max(0, recoil - dt * 7);
      elWeaponBox.style.transform = `translateY(${(recoil * 16).toFixed(1)}px) rotate(${(recoil * -6).toFixed(1)}deg)`;
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        gameGroup.remove(p.mesh);
        projectiles.splice(i, 1);
        continue;
      }

      const prevPos = p.mesh.position.clone();
      p.vel.y -= p.gravity * dt;
      const stepVec = p.vel.clone().multiplyScalar(dt);
      const nextPos = prevPos.clone().add(stepVec);

      const stepLen = stepVec.length();
      if (stepLen > 0.0001) {
        raycaster.set(prevPos, tmpVec.copy(stepVec).normalize());
        raycaster.far = stepLen + 0.06;
        const hitsList = raycaster.intersectObjects(officeMeshes, false);
        if (hitsList.length > 0) {
          const hit = hitsList[0];
          const normal = hit.face
            ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
            : new THREE.Vector3(0, 1, 0);

          if (p.weapon === 3) {
            shockwaveBlast(hit.point);
            gameGroup.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
          }

          const knocked = knockProp(hit.object, p.vel.clone().normalize(), p.weapon === 2 ? 3.2 : 2.6);
          sfx.splat();

          if (p.weapon === 1) {
            spawnBurstParticles(hit.point, p.color, 8, 2.6);
            if (!knocked) addPaintSplat(hit.point, normal, p.color);
            gameGroup.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
          } else {
            spawnBurstParticles(hit.point, 0xffffff, 5, 2.0);
            if (p.bounces > 0) {
              p.bounces--;
              p.mesh.position.copy(hit.point).addScaledVector(normal, 0.05);
              p.vel.reflect(normal).multiplyScalar(0.55);
              continue;
            } else {
              gameGroup.remove(p.mesh);
              projectiles.splice(i, 1);
              continue;
            }
          }
        }
      }

      p.mesh.position.copy(nextPos);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
    }

    for (const [obj, st] of knockedProps.entries()) {
      if (!st.active) continue;
      st.vel.y -= 13.5 * dt;
      obj.position.addScaledVector(st.vel, dt);
      obj.rotation.x += st.angVel.x * dt;
      obj.rotation.y += st.angVel.y * dt;
      obj.rotation.z += st.angVel.z * dt;
      if (obj.position.y < st.origPos.y - 0.65) {
        obj.position.y = st.origPos.y - 0.65;
        st.vel.multiplyScalar(0.4);
        st.angVel.multiplyScalar(0.5);
        if (st.vel.lengthSq() < 0.05) st.active = false;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        gameGroup.remove(pt.mesh);
        particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= 12.0 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 1.4));
    }
  }

  return { enter, exit, update, isActive: () => active };
}
