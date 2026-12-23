import * as THREE from 'three';
import { ALL_SEATS } from './seatingData.js';

/**
 * Isolated First-Person Office Paintball / Paper-Ball / Bug-Hunter Mini-Game.
 * Zero impact on normal seating view; restores every modified mesh & cleans up
 * all splats/particles/targets on exit.
 */

const B2T = (bx, by, bz) => new THREE.Vector3(bx, bz, -by);

const PAINT_COLORS = [0xff3b5c, 0xffbe0b, 0x3a86ff, 0x06d6a0, 0x8338ec, 0xfb5607, 0xff5ca8];

const BUG_LABELS = [
  { text: '🐛 线上白屏', score: 100, color: '#e11d48', boss: false },
  { text: '🔥 临时加需求', score: 150, color: '#ea580c', boss: false },
  { text: '💥 502 报错', score: 100, color: '#dc2626', boss: false },
  { text: '⚡ 代码冲突', score: 120, color: '#7c3aed', boss: false },
  { text: '🚨 P0 紧急发版', score: 250, color: '#d97706', boss: true },
  { text: '🍵 谁点奶茶', score: 120, color: '#0d9488', boss: false },
];

// ---------------------------------------------------------------------------
// Tiny 8-bit Web Audio SFX Synthesizer (zero external files!)
// ---------------------------------------------------------------------------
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
  playTone(freq, endFreq, dur, type = 'square', vol = 0.12) {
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
  shootPaint() {
    this.playTone(520, 140, 0.09, 'square', 0.11);
  }
  shootPaper() {
    this.playTone(300, 180, 0.07, 'triangle', 0.12);
  }
  shootBomb() {
    this.playTone(220, 75, 0.18, 'sawtooth', 0.13);
  }
  splat() {
    this.playTone(180, 65, 0.08, 'sawtooth', 0.09);
  }
  boom() {
    this.playTone(130, 28, 0.32, 'sawtooth', 0.18);
  }
  bsod() {
    this.playTone(880, 220, 0.14, 'square', 0.09);
  }
  bugHit(combo = 1) {
    const base = 520 + Math.min(combo, 8) * 70;
    this.playTone(base, base * 1.35, 0.11, 'square', 0.12);
  }
  roundEnd() {
    this.playTone(523, 784, 0.18, 'triangle', 0.14);
    setTimeout(() => this.playTone(784, 1046, 0.25, 'triangle', 0.14), 160);
  }
}

// ---------------------------------------------------------------------------
// Crisp Pixel Textures for Splat Decals, BSOD Screen & Bug Targets
// ---------------------------------------------------------------------------
function makeSplatTexture(hexColor) {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  const col = `#${hexColor.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = col;
  // Irregular pixel splat blob
  const cx = 12;
  const cy = 12;
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const lobe = 7.2 + Math.sin(ang * 5 + hexColor) * 2.2 + Math.cos(ang * 3) * 1.4;
      if (d < lobe || (d < lobe + 3.2 && ((x * 13 + y * 7 + hexColor) % 11 === 0))) {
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

function makeBSODMaterial() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e52c8';
  ctx.fillRect(0, 0, 64, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(':(', 6, 14);
  ctx.fillRect(6, 20, 44, 2);
  ctx.fillRect(6, 25, 36, 2);
  ctx.fillRect(6, 30, 28, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

function makeBugSpriteTexture(label, bgColor, isBoss) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 68;
  const ctx = c.getContext('2d');
  // Outer pixel card
  ctx.fillStyle = '#1f232c';
  ctx.fillRect(2, 2, 156, 60);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 154, 58);
  ctx.strokeStyle = isBoss ? '#fde047' : '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 150, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 77, 29);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Main Paintball Controller Factory
// ---------------------------------------------------------------------------
export function createPaintballGame({ scene, camera, canvas, getOfficeRoot, onEnterGame, onExitGame }) {
  const sfx = new PixelSFX();
  const bsodMat = makeBSODMaterial();
  const splatTexCache = new Map();
  const getSplatTex = (hex) => {
    if (!splatTexCache.has(hex)) splatTexCache.set(hex, makeSplatTexture(hex));
    return splatTexCache.get(hex);
  };

  let active = false;
  let subMode = 'challenge'; // 'challenge' (60s Bug Hunter) | 'sandbox' (Free Paintball)
  let weapon = 1; // 1: Paintball, 2: Paper Ball, 3: P0 Bomb
  let score = 0;
  let shots = 0;
  let hits = 0;
  let combo = 0;
  let maxCombo = 0;
  let lastHitTime = 0;
  let timeLeft = 60.0;
  let roundRunning = false;
  let recoil = 0;
  let verticalVel = 0;
  let jumpOffset = 0;

  // Dynamic game objects group (completely cleared on exit!)
  const gameGroup = new THREE.Group();
  gameGroup.name = 'PaintballGameGroup';
  scene.add(gameGroup);

  const projectiles = [];
  const particles = [];
  const splats = [];
  const bugTargets = [];
  const knockedProps = new Map(); // mesh -> { origPos, origRot, origMat, vel, angVel, active }

  // Cached raycast targets inside the office
  let officeMeshes = [];

  // DOM HUD elements
  const hud = document.getElementById('game-hud');
  const elScore = document.getElementById('gh-score');
  const elTimer = document.getElementById('gh-timer');
  const elCombo = document.getElementById('gh-combo');
  const elFeed = document.getElementById('gh-feed');
  const elSummary = document.getElementById('gh-summary');
  const elSumScore = document.getElementById('gh-sum-score');
  const elSumMeta = document.getElementById('gh-sum-meta');
  const elSumTitle = document.getElementById('gh-sum-title');
  const elSumBoard = document.getElementById('gh-sum-board');
  const elWeaponBox = document.getElementById('gh-viewmodel');
  const elLockBanner = document.getElementById('gh-lock-banner');

  const raycaster = new THREE.Raycaster();
  const tmpVec = new THREE.Vector3();

  function refreshOfficeMeshes() {
    officeMeshes = [];
    const root = getOfficeRoot();
    if (!root) return;
    root.traverse((n) => {
      if (n.isMesh && n.visible) {
        officeMeshes.push(n);
      }
    });
  }

  function showFeed(msg, color = '#ffd464') {
    const item = document.createElement('div');
    item.className = 'gh-feed-item';
    item.style.color = color;
    item.textContent = msg;
    elFeed.prepend(item);
    while (elFeed.children.length > 4) elFeed.lastElementChild.remove();
    setTimeout(() => item.remove(), 2200);
  }

  function updateHUD() {
    elScore.textContent = String(score);
    elTimer.textContent = subMode === 'challenge' ? `${Math.max(0, Math.ceil(timeLeft))}s` : '自由模式';
    elCombo.textContent = combo >= 2 ? `🔥 x${combo}` : '';
    document.querySelectorAll('.gh-wbtn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.weapon) === weapon);
    });
    document.querySelectorAll('.gh-mbtn').forEach((b) => {
      b.classList.toggle('active', b.dataset.gmode === subMode);
    });
    const labels = { 1: '🎨 彩弹枪', 2: '🧻 纸团弹弓', 3: '💥 需求炸弹' };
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
    for (const bt of bugTargets) gameGroup.remove(bt.mesh);
    bugTargets.length = 0;

    if (restoreProps) {
      for (const [obj, st] of knockedProps.entries()) {
        obj.position.copy(st.origPos);
        obj.rotation.copy(st.origRot);
        if (st.origMat) obj.material = st.origMat;
      }
      knockedProps.clear();
    }
  }

  function spawnBugTarget() {
    // Pick a random seat or iconic landmark!
    const pick = Math.random();
    let bx, by, bz, locName;
    if (pick < 0.78) {
      const seat = ALL_SEATS[Math.floor(Math.random() * ALL_SEATS.length)];
      bx = seat.bx;
      by = seat.by;
      bz = 1.48;
      locName = seat.isFlex ? seat.id : `${seat.id} ${seat.name}`;
    } else if (pick < 0.88) {
      bx = 3.2;
      by = 3.4;
      bz = 1.55;
      locName = '茶水间';
    } else if (pick < 0.94) {
      bx = 1.25;
      by = 10 + Math.random() * 12;
      bz = 1.55;
      locName = '主走廊';
    } else {
      bx = 8.9;
      by = 26.8;
      bz = 1.55;
      locName = '东北角 TV';
    }

    const cfg = BUG_LABELS[Math.floor(Math.random() * BUG_LABELS.length)];
    const mat = new THREE.SpriteMaterial({
      map: makeBugSpriteTexture(cfg.text, cfg.color, cfg.boss),
      transparent: true,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(B2T(bx, by, bz));
    sprite.scale.set(cfg.boss ? 1.35 : 1.05, cfg.boss ? 0.56 : 0.44, 1);
    gameGroup.add(sprite);

    bugTargets.push({
      mesh: sprite,
      baseY: sprite.position.y,
      phase: Math.random() * Math.PI * 2,
      score: cfg.score,
      label: cfg.text,
      locName,
      color: cfg.color,
      radius: cfg.boss ? 0.65 : 0.52,
    });
  }

  function startChallenge() {
    subMode = 'challenge';
    clearArenaObjects(true);
    score = 0;
    shots = 0;
    hits = 0;
    combo = 0;
    maxCombo = 0;
    timeLeft = 60.0;
    roundRunning = true;
    elSummary.classList.add('hidden');
    for (let i = 0; i < 6; i++) spawnBugTarget();
    showFeed('🎯 60秒清 Bug 挑战开始！消灭红色弹窗！', '#ffd464');
    updateHUD();
  }

  function startSandbox() {
    subMode = 'sandbox';
    clearArenaObjects(false);
    roundRunning = false;
    elSummary.classList.add('hidden');
    showFeed('🎨 自由涂鸦模式：随便喷彩弹、打翻杯子和显示器！', '#7dd3fc');
    updateHUD();
  }

  function saveLocalScore(finalScore, acc) {
    const key = 'noah_office_fps_board_v1';
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      list = [];
    }
    list.push({ score: finalScore, acc, combo: maxCombo, date: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
    list.sort((a, b) => b.score - a.score);
    list = list.slice(0, 5);
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
    return list;
  }

  function finishChallenge() {
    roundRunning = false;
    sfx.roundEnd();
    if (document.pointerLockElement === canvas) document.exitPointerLock();

    const acc = shots > 0 ? Math.round((hits / shots) * 100) : 0;
    const title =
      score >= 2200
        ? '🏆 诺亚方舟 P0 终结者'
        : score >= 1400
          ? '🎯 产研神枪手'
          : score >= 700
            ? '⚡ 敏捷清 Bug 达人'
            : '🧻 茶水间摸鱼射手';

    const board = saveLocalScore(score, acc);
    elSumTitle.textContent = title;
    elSumScore.textContent = `${score} 分`;
    elSumMeta.textContent = `命中 ${hits}/${shots}（${acc}%） · 最高连击 x${maxCombo}`;
    elSumBoard.innerHTML = board
      .map(
        (r, i) =>
          `<div class="gh-b-row"><span>#${i + 1} · ${r.score} 分</span><span>命中 ${r.acc}% · ${r.date}</span></div>`
      )
      .join('');
    elSummary.classList.remove('hidden');
  }

  function spawnBurstParticles(pos, hexColor, count = 10, speed = 3.2) {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    const mat = new THREE.MeshBasicMaterial({ color: hexColor });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      gameGroup.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * speed * 1.4 + 0.6,
          (Math.random() - 0.5) * speed * 2
        ),
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  function addPaintSplat(point, normal, hexColor) {
    const size = 0.32 + Math.random() * 0.24;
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
    // Keep performance silky smooth (cap at 180 splats)
    if (splats.length > 180) {
      const old = splats.shift();
      gameGroup.remove(old);
    }
  }

  function knockProp(mesh, impulseDir, power = 3.5) {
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
        origMat: mesh.material,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        active: false,
      });
    }
    const st = knockedProps.get(mesh);
    // Turn monitors into hilarious pixel BSOD on hit!
    if (name.includes('Panel') || name.includes('Mon')) {
      mesh.material = bsodMat;
      sfx.bsod();
      showFeed('💻 命中显示器：触发蓝屏！', '#60a5fa');
    }
    st.vel.set(
      impulseDir.x * power + (Math.random() - 0.5) * 1.4,
      Math.max(1.2, power * 0.55),
      impulseDir.z * power + (Math.random() - 0.5) * 1.4
    );
    st.angVel.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    st.active = true;
    return true;
  }

  function triggerEasterEgg(mesh, hitPoint) {
    const name = mesh.name || '';
    if (name.includes('Pennant') || name.includes('Hangbaole')) {
      spawnBurstParticles(hitPoint, 0xfacc15, 18, 4.2);
      spawnBurstParticles(hitPoint, 0xe11d48, 14, 3.8);
      showFeed('🚩 命中「夯爆了」锦旗：本周上线 0 Bug！', '#facc15');
      sfx.bugHit(6);
      return true;
    }
    if (name.includes('Recliner')) {
      spawnBurstParticles(hitPoint, 0x60a5fa, 12, 3.0);
      showFeed('😴 躺平同事：别打了，让我再睡 5 分钟…', '#93c5fd');
      return true;
    }
    if (name.includes('Coffee') || name.includes('Microwave')) {
      spawnBurstParticles(hitPoint, 0xfb923c, 12, 3.0);
      showFeed('☕ 茶水间续命 +1！', '#fdba74');
      return true;
    }
    return false;
  }

  function shockwaveBlast(center) {
    sfx.boom();
    spawnBurstParticles(center, 0xff3b5c, 22, 5.5);
    spawnBurstParticles(center, 0xffbe0b, 18, 4.8);
    // Check nearby Bug targets
    for (let i = bugTargets.length - 1; i >= 0; i--) {
      const bt = bugTargets[i];
      if (bt.mesh.position.distanceTo(center) < 2.6) {
        scoreBugHit(i);
      }
    }
    // Knock nearby props!
    const wp = new THREE.Vector3();
    for (const m of officeMeshes) {
      m.getWorldPosition(wp);
      const dist = wp.distanceTo(center);
      if (dist < 2.1) {
        const dir = wp.clone().sub(center).normalize();
        knockProp(m, dir, 4.2);
      }
    }
  }

  function scoreBugHit(idx) {
    const bt = bugTargets[idx];
    if (!bt) return;
    hits++;
    const now = performance.now();
    combo = now - lastHitTime < 3500 ? combo + 1 : 1;
    lastHitTime = now;
    if (combo > maxCombo) maxCombo = combo;
    const gained = Math.round(bt.score * (1 + Math.min(combo - 1, 5) * 0.2));
    score += gained;
    sfx.bugHit(combo);
    spawnBurstParticles(bt.mesh.position, 0xfde047, 16, 4.4);
    showFeed(`${bt.label}（${bt.locName}） +${gained}${combo >= 2 ? ` 🔥x${combo}` : ''}`, '#4ade80');
    gameGroup.remove(bt.mesh);
    bugTargets.splice(idx, 1);
    if (subMode === 'challenge' && roundRunning) {
      spawnBugTarget();
    }
    updateHUD();
  }

  function fire() {
    if (!active) return;
    if (subMode === 'challenge' && !roundRunning) return;

    shots++;
    recoil = 1.0;

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const spawnPos = camera.position.clone().addScaledVector(dir, 0.45);
    spawnPos.y -= 0.08;

    let color = PAINT_COLORS[Math.floor(Math.random() * PAINT_COLORS.length)];
    let radius = 0.065;
    let speed = 22;
    let gravity = 7.5;
    let bounces = 0;

    if (weapon === 1) {
      sfx.shootPaint();
    } else if (weapon === 2) {
      color = 0xf4f4f0;
      radius = 0.08;
      speed = 15;
      gravity = 13.5;
      bounces = 2;
      sfx.shootPaper();
    } else {
      color = 0xe11d48;
      radius = 0.11;
      speed = 13.5;
      gravity = 15.0;
      sfx.shootBomb();
    }

    const geo =
      weapon === 3
        ? new THREE.BoxGeometry(radius * 1.7, radius * 1.7, radius * 1.7)
        : new THREE.IcosahedronGeometry(radius, 0);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    const mesh = new THREE.Mesh(geo, mat);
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
    updateHUD();
  }

  // Input listeners (active only while in game mode!)
  function onMouseDown(e) {
    if (!active || e.button !== 0) return;
    if (e.target !== canvas) return;
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.();
    }
    fire();
  }

  function onWheel(e) {
    if (!active) return;
    e.preventDefault();
    setWeapon(weapon + (e.deltaY > 0 ? 1 : -1));
  }

  function onKeyDown(e) {
    if (!active) return;
    if (e.code === 'Digit1') setWeapon(1);
    else if (e.code === 'Digit2') setWeapon(2);
    else if (e.code === 'Digit3') setWeapon(3);
    else if (e.code === 'Space' && jumpOffset <= 0.01) {
      e.preventDefault();
      verticalVel = 4.6;
    } else if (e.code === 'KeyR') {
      clearArenaObjects(true);
      if (subMode === 'challenge') startChallenge();
      else showFeed('🧹 办公室已一键复原！', '#7dd3fc');
    }
  }

  function onPointerLockChange() {
    if (!active) return;
    const locked = document.pointerLockElement === canvas;
    elLockBanner.classList.toggle('hidden', locked);
  }

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerlockchange', onPointerLockChange);

  // Game HUD button wiring
  document.getElementById('btn-gh-exit').addEventListener('click', () => exit());
  document.getElementById('btn-gh-clean').addEventListener('click', () => {
    clearArenaObjects(true);
    if (subMode === 'challenge') startChallenge();
    else showFeed('🧹 现场已一键复原！', '#7dd3fc');
  });
  document.getElementById('btn-gh-mute').addEventListener('click', (e) => {
    sfx.muted = !sfx.muted;
    e.currentTarget.textContent = sfx.muted ? '🔇 静音' : '🔊 音效';
  });
  document.getElementById('btn-gh-retry').addEventListener('click', () => startChallenge());
  document.getElementById('btn-gh-sandbox').addEventListener('click', () => startSandbox());
  document.getElementById('btn-gh-sum-exit').addEventListener('click', () => exit());

  document.querySelectorAll('.gh-wbtn').forEach((b) => {
    b.addEventListener('click', () => setWeapon(Number(b.dataset.weapon)));
  });
  document.querySelectorAll('.gh-mbtn').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.gmode === 'challenge') startChallenge();
      else startSandbox();
    });
  });

  function enter() {
    if (active) return;
    active = true;
    refreshOfficeMeshes();
    hud.classList.remove('hidden');
    elLockBanner.classList.remove('hidden');
    onEnterGame?.();
    startChallenge();
  }

  function exit() {
    if (!active) return;
    active = false;
    roundRunning = false;
    jumpOffset = 0;
    verticalVel = 0;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    clearArenaObjects(true);
    hud.classList.add('hidden');
    elSummary.classList.add('hidden');
    onExitGame?.();
  }

  function update(dt, elapsed) {
    if (!active) return;

    // Jump physics
    if (jumpOffset > 0 || verticalVel > 0) {
      jumpOffset += verticalVel * dt;
      verticalVel -= 14.5 * dt;
      if (jumpOffset <= 0) {
        jumpOffset = 0;
        verticalVel = 0;
      }
      camera.position.y = 1.56 + jumpOffset;
    }

    // Viewmodel recoil animation
    if (recoil > 0) {
      recoil = Math.max(0, recoil - dt * 7);
      elWeaponBox.style.transform = `translateY(${(recoil * 16).toFixed(1)}px) rotate(${(recoil * -6).toFixed(1)}deg)`;
    }

    // Challenge countdown
    if (subMode === 'challenge' && roundRunning) {
      timeLeft -= dt;
      elTimer.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
      if (timeLeft <= 0) {
        finishChallenge();
      }
    }

    // Animate Bug targets
    for (const bt of bugTargets) {
      bt.mesh.position.y = bt.baseY + Math.sin(elapsed * 3.8 + bt.phase) * 0.12;
    }

    // Step projectiles with raycast collision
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

      // 1) Check hit against Bug targets first!
      let hitBug = false;
      for (let b = bugTargets.length - 1; b >= 0; b--) {
        if (nextPos.distanceTo(bugTargets[b].mesh.position) < bugTargets[b].radius + 0.14) {
          if (p.weapon === 3) shockwaveBlast(nextPos);
          else scoreBugHit(b);
          hitBug = true;
          break;
        }
      }
      if (hitBug) {
        gameGroup.remove(p.mesh);
        projectiles.splice(i, 1);
        continue;
      }

      // 2) Raycast against office geometry
      const stepLen = stepVec.length();
      if (stepLen > 0.0001) {
        raycaster.set(prevPos, tmpVec.copy(stepVec).normalize());
        raycaster.far = stepLen + 0.06;
        const hitsList = raycaster.intersectObjects(officeMeshes, false);
        if (hitsList.length > 0) {
          const hit = hitsList[0];
          const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);

          if (p.weapon === 3) {
            shockwaveBlast(hit.point);
            gameGroup.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
          }

          triggerEasterEgg(hit.object, hit.point);
          const knocked = knockProp(hit.object, p.vel.clone().normalize(), p.weapon === 2 ? 3.2 : 2.6);

          if (p.weapon === 1) {
            sfx.splat();
            spawnBurstParticles(hit.point, p.color, 9, 2.8);
            if (!knocked) addPaintSplat(hit.point, normal, p.color);
            gameGroup.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
          } else if (p.weapon === 2) {
            // Bouncy paper ball!
            sfx.splat();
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

    // Step knocked props simple physics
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

    // Step pixel burst particles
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
      const s = Math.max(0.01, pt.life * 1.4);
      pt.mesh.scale.setScalar(s);
    }
  }

  return {
    enter,
    exit,
    update,
    isActive: () => active,
  };
}
