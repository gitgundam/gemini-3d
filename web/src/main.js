import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createFloorplan } from './floorplan.js';
import { ALL_SEATS, GROUPS_META, ROW_YS, SEAT_MAP } from './seatingData.js';
import { createPaintballGame } from './paintball.js';

/**
 * Coordinate note (glTF Y-up export from Blender Z-up):
 *   Blender (X, Y, Z) -> Three.js (X, Z, -Y)
 */
const B2T = (bx, by, bz) => new THREE.Vector3(bx, bz, -by);

// Lock iPadOS / iOS Safari native page pinch-zoom & double-tap zoom so ONLY the 3D model zooms!
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1 || (typeof e.scale === 'number' && e.scale !== 1)) {
      e.preventDefault();
    }
  },
  { passive: false }
);

// ---------------------------------------------------------------------------
// 1. Renderer, Scene & Dual Cameras
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const BG_ISO = new THREE.Color(0xf4f5f7);
const BG_WALK = new THREE.Color(0xdfe8f0);
scene.background = BG_ISO.clone();

const frustumSize = 24.5;
const aspect = window.innerWidth / window.innerHeight;
const orthoCam = new THREE.OrthographicCamera(
  (-frustumSize * aspect) / 2,
  (frustumSize * aspect) / 2,
  frustumSize / 2,
  -frustumSize / 2,
  -90,
  180
);
orthoCam.position.copy(B2T(29.0, -8.5, 23.0));

const walkCam = new THREE.PerspectiveCamera(62, aspect, 0.08, 140);
walkCam.position.copy(B2T(1.25, 7.2, 1.58));

let activeCamera = orthoCam;
let mode = 'iso';

const orbit = new OrbitControls(orthoCam, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.target.copy(B2T(4.2, 14.4, 0.7));
orbit.minZoom = 0.45;
orbit.maxZoom = 5.0;
orbit.maxPolarAngle = Math.PI * 0.485;
orbit.minPolarAngle = 0.15;
orbit.update();

// ---------------------------------------------------------------------------
// 2. Lighting & Selected Seat 3D Pulsing Beacon
// ---------------------------------------------------------------------------
const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xcbd3df, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7ea, 1.25);
sunLight.position.copy(B2T(24, -6, 30));
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -24;
sunLight.shadow.camera.right = 24;
sunLight.shadow.camera.top = 24;
sunLight.shadow.camera.bottom = -24;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 80;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.025;
sunLight.target.position.copy(B2T(4.0, 14.0, 0.0));
scene.add(sunLight);
scene.add(sunLight.target);

const fillLight = new THREE.DirectionalLight(0xdce8fa, 0.42);
fillLight.position.copy(B2T(-16, 30, 14));
scene.add(fillLight);

const interiorLightsGroup = new THREE.Group();
for (const [bx, by] of [
  [4.5, 3.0],
  [1.3, 10.0],
  [5.5, 11.0],
  [1.3, 17.0],
  [5.5, 17.5],
  [5.5, 23.5],
  [4.0, 26.5],
  [-1.5, 27.0],
]) {
  const pl = new THREE.PointLight(0xfffaf0, 0.0, 13, 1.4);
  pl.position.copy(B2T(bx, by, 2.65));
  interiorLightsGroup.add(pl);
}
scene.add(interiorLightsGroup);

// 3D Floating Green Downward Arrow Beacon for Selected Teammate Seat
const beaconGroup = new THREE.Group();
beaconGroup.visible = false;

const beaconRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.56, 24),
  new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
);
beaconRing.rotation.x = -Math.PI / 2;
beaconRing.position.y = 0.78;
beaconGroup.add(beaconRing);

const beaconArrow = new THREE.Group();
const arrowHeadMat = new THREE.MeshLambertMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.45 });
const arrowShaftMat = new THREE.MeshLambertMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.35 });
const arrowOutlineMat = new THREE.LineBasicMaterial({ color: 0x0f291a });

const arrowHeadGeo = new THREE.ConeGeometry(0.32, 0.46, 4);
const arrowHead = new THREE.Mesh(arrowHeadGeo, arrowHeadMat);
arrowHead.rotation.x = Math.PI;
arrowHead.rotation.y = Math.PI / 4;
arrowHead.position.y = 0.23;
arrowHead.add(new THREE.LineSegments(new THREE.EdgesGeometry(arrowHeadGeo, 20), arrowOutlineMat));

const arrowShaftGeo = new THREE.BoxGeometry(0.20, 0.46, 0.20);
const arrowShaft = new THREE.Mesh(arrowShaftGeo, arrowShaftMat);
arrowShaft.position.y = 0.68;
arrowShaft.add(new THREE.LineSegments(new THREE.EdgesGeometry(arrowShaftGeo, 20), arrowOutlineMat));

beaconArrow.add(arrowHead, arrowShaft);
beaconArrow.position.y = 1.95;
beaconGroup.add(beaconArrow);
scene.add(beaconGroup);

// 3D Glowing Row Highlight Pad & Border Frame (lights up entire row when clicking A~F!)
const rowHighlight3d = new THREE.Group();
rowHighlight3d.visible = false;
const rowPadMat = new THREE.MeshBasicMaterial({
  color: 0xe11d48,
  transparent: true,
  opacity: 0.16,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const rowPad = new THREE.Mesh(new THREE.PlaneGeometry(7.55, 2.75), rowPadMat);
rowPad.rotation.x = -Math.PI / 2;
rowPad.position.y = 0.035;
rowHighlight3d.add(rowPad);

// Crisp thick glowing border around the whole row (plant cabinet + 5x2 desks!)
const bw = 7.55;
const bd = 2.75;
const bt = 0.14;
const borderMat = new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.88 });
const bN = new THREE.Mesh(new THREE.BoxGeometry(bw + bt, 0.06, bt), borderMat);
bN.position.set(0, 0.05, -bd / 2);
const bS = new THREE.Mesh(new THREE.BoxGeometry(bw + bt, 0.06, bt), borderMat);
bS.position.set(0, 0.05, bd / 2);
const bW = new THREE.Mesh(new THREE.BoxGeometry(bt, 0.06, bd), borderMat);
bW.position.set(-bw / 2, 0.05, 0);
const bE = new THREE.Mesh(new THREE.BoxGeometry(bt, 0.06, bd), borderMat);
bE.position.set(bw / 2, 0.05, 0);
rowHighlight3d.add(bN, bS, bW, bE);
scene.add(rowHighlight3d);

// 3D Glowing Walking Route (Entrance Glass Door -> Main Corridor -> Aisle -> Exact Chair!)
const route3dGroup = new THREE.Group();
route3dGroup.visible = false;
scene.add(route3dGroup);

const ENTRANCE_DOORS = {
  south: {
    id: 'south',
    name: '南侧门（茶水间/HONOR墙旁）',
    short: '南门',
    bx: 0.25,
    by: 6.2,
  },
  mid: {
    id: 'mid',
    name: '中侧玻璃门（D/E组旁）',
    short: '中门',
    bx: 0.25,
    by: 19.0,
  },
};

let activeDoorId = 'south';

function pickNearestDoor(seat) {
  const aisleY = seat.side === 'S' ? seat.rowY - 1.45 : seat.rowY + 1.45;
  const dSouth = Math.abs(aisleY - ENTRANCE_DOORS.south.by);
  const dMid = Math.abs(aisleY - ENTRANCE_DOORS.mid.by);
  return dMid < dSouth ? 'mid' : 'south';
}

function buildSeatWaypoints(seat, doorId = activeDoorId) {
  const door = ENTRANCE_DOORS[doorId] || ENTRANCE_DOORS.south;
  const aisleY = seat.side === 'S' ? seat.rowY - 1.45 : seat.rowY + 1.45;
  return [
    [door.bx, door.by],
    [1.25, door.by],
    [1.25, aisleY],
    [seat.bx, aisleY],
    [seat.bx, seat.chairY],
  ];
}

function update3DRoute(routes) {
  while (route3dGroup.children.length > 0) route3dGroup.remove(route3dGroup.children[0]);
  if (!routes || routes.length === 0) {
    route3dGroup.visible = false;
    return;
  }
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Draw secondary route first, then primary route slightly higher so primary wins on shared aisle
  for (const r of routes) {
    const waypoints = r.waypoints;
    if (!waypoints || waypoints.length < 2) continue;
    const isPrimary = Boolean(r.primary);
    const colorHex = isPrimary ? 0x16a34a : 0x0284c7;
    const barW = isPrimary ? 0.20 : 0.14;
    const yLift = isPrimary ? 0.052 : 0.042;
    const segMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: isPrimary ? 0.92 : 0.72,
    });
    const startMat = new THREE.MeshBasicMaterial({ color: colorHex });

    // Start marker at each entrance door
    const startDot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), startMat);
    startDot.position.copy(B2T(waypoints[0][0], waypoints[0][1], yLift + 0.01));
    route3dGroup.add(startDot);

    for (let i = 0; i < waypoints.length - 1; i++) {
      const [x0, y0] = waypoints[i];
      const [x1, y1] = waypoints[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.05) continue;
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      const isHoriz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(isHoriz ? len + barW : barW, 0.048, isHoriz ? barW : len + barW),
        segMat
      );
      bar.position.copy(B2T(mx, my, yLift));
      route3dGroup.add(bar);

      // Stepping dots along each segment
      const steps = Math.max(1, Math.floor(len / 0.9));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.10), dotMat);
        dot.position.copy(B2T(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, yLift + 0.012));
        route3dGroup.add(dot);
      }
    }
  }
  route3dGroup.visible = true;
}

// ---------------------------------------------------------------------------
// 3. Load Blender GLB + Nearest-Neighbor Pixel Art & Ink Outlines
// ---------------------------------------------------------------------------
const namedGroups = {};
const outlineLines = [];
const animatedChars = [];
const walkableFloors = [];

let showOutlines = true;
let showCeiling = false;
let showFrontWindows = false;
let showNameplates = true;
let showFloorplan = true;
let selectedSeatId = null;
let activeGroupCode = '';

const inkLineMaterial = new THREE.LineBasicMaterial({
  color: 0x22252f,
  transparent: true,
  opacity: 0.76,
});

const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');

let officeRoot = null;
const gltfLoader = new GLTFLoader();
gltfLoader.load(
  `${import.meta.env.BASE_URL}office_diorama.glb`,
  (gltf) => {
    const root = gltf.scene;
    officeRoot = root;
    scene.add(root);

    for (const gName of [
      'ArchitectureGroup',
      'CutawayFrontGroup',
      'CeilingGroup',
      'HangingSignsGroup',
      'PantryGroup',
      'WorkstationsGroup',
      'UserDeskGroup',
      'HeroDetailsGroup',
      'CharactersGroup',
    ]) {
      const found = root.getObjectByName(gName);
      if (found) namedGroups[gName] = found;
    }

    if (namedGroups.CharactersGroup) {
      for (const child of namedGroups.CharactersGroup.children) {
        animatedChars.push({
          obj: child,
          baseY: child.position.y,
          baseRotY: child.rotation.y,
          phase: Math.random() * Math.PI * 2,
          isWalker: child.name.includes('Walk'),
          isRecliner: child.name.includes('Recliner'),
          baseZ: child.position.z,
        });
      }
    }

    // Ensure world matrices are fresh before batch-merging static outlines
    root.updateMatrixWorld(true);
    const outlineBuckets = {
      main: [],
      ceiling: [],
      hanging: [],
      cutaway: [],
    };
    const tmpEdgeV = new THREE.Vector3();

    function getOutlineBucket(node) {
      let cur = node;
      while (cur && cur !== root) {
        if (cur === namedGroups.CharactersGroup) return 'dynamic';
        if (cur === namedGroups.CeilingGroup) return 'ceiling';
        if (cur === namedGroups.HangingSignsGroup) return 'hanging';
        if (cur === namedGroups.CutawayFrontGroup) return 'cutaway';
        cur = cur.parent;
      }
      return 'main';
    }

    root.traverse((node) => {
      if (!node.isMesh) return;

      const mats = Array.isArray(node.material) ? node.material : [node.material];
      let isTransparentOrGlass = false;
      let isEmissiveOnly = false;

      for (const mat of mats) {
        if (!mat) continue;
        for (const mapKey of ['map', 'emissiveMap', 'alphaMap']) {
          const tex = mat[mapKey];
          if (tex) {
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.NearestFilter;
            tex.generateMipmaps = false;
            tex.anisotropy = 1;
            tex.needsUpdate = true;
          }
        }
        if (typeof mat.roughness === 'number') mat.roughness = Math.max(mat.roughness, 0.85);
        if (typeof mat.metalness === 'number') mat.metalness = Math.min(mat.metalness, 0.08);

        const mName = mat.name || '';
        if (mName.includes('Pennant')) {
          mat.alphaTest = 0.45;
          mat.transparent = false;
          mat.depthWrite = true;
          mat.side = THREE.FrontSide;
          mat.needsUpdate = true;
        } else if (mName.includes('WuhanGlass') || mName.includes('GlassClear')) {
          mat.transparent = true;
          mat.depthWrite = false;
          mat.side = THREE.DoubleSide;
          mat.needsUpdate = true;
          isTransparentOrGlass = true;
        } else if (mName.includes('LedGlow')) {
          isEmissiveOnly = true;
        }
      }

      const nName = node.name || '';
      const isFloor = nName.startsWith('Floor_') || nName.startsWith('Plinth_');
      node.receiveShadow = true;
      node.castShadow =
        !isFloor && !isTransparentOrGlass && !nName.startsWith('Ceiling_') && !nName.startsWith('Decal_');

      if (nName.startsWith('Floor_')) walkableFloors.push(node);

      const skipOutline =
        isTransparentOrGlass ||
        isEmissiveOnly ||
        nName.includes('Wheel') ||
        nName.includes('Coil') ||
        nName.includes('Decal_') ||
        nName.includes('Pennant') ||
        nName.includes('Downlight') ||
        nName.includes('Wire') ||
        nName.includes('Baseboard') ||
        nName.includes('Mousepad') ||
        nName.includes('Soil');

      if (!skipOutline && node.geometry) {
        const edgesGeo = new THREE.EdgesGeometry(node.geometry, 28);
        const bucket = getOutlineBucket(node);
        if (bucket === 'dynamic') {
          const line = new THREE.LineSegments(edgesGeo, inkLineMaterial);
          line.renderOrder = 1;
          node.add(line);
          outlineLines.push(line);
        } else {
          const posAttr = edgesGeo.attributes.position;
          const arr = outlineBuckets[bucket];
          for (let i = 0; i < posAttr.count; i++) {
            tmpEdgeV.fromBufferAttribute(posAttr, i).applyMatrix4(node.matrixWorld);
            arr.push(tmpEdgeV.x, tmpEdgeV.y, tmpEdgeV.z);
          }
          edgesGeo.dispose();
        }
      }
    });

    // Build 1 merged LineSegments per static layer (~900 draw calls -> 4!)
    const bucketParents = {
      main: root,
      ceiling: namedGroups.CeilingGroup || root,
      hanging: namedGroups.HangingSignsGroup || root,
      cutaway: namedGroups.CutawayFrontGroup || root,
    };
    for (const [bKey, arr] of Object.entries(outlineBuckets)) {
      if (arr.length === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const mergedLine = new THREE.LineSegments(geo, inkLineMaterial);
      mergedLine.renderOrder = 1;
      mergedLine.frustumCulled = false;
      const parent = bucketParents[bKey];
      if (parent !== root) {
        // Convert world coords into parent local space if parent has a transform
        const inv = parent.matrixWorld.clone().invert();
        geo.applyMatrix4(inv);
      }
      parent.add(mergedLine);
      outlineLines.push(mergedLine);
    }

    applyLayerVisibility();
    renderer.shadowMap.needsUpdate = true;
    handleInitialUrlQuery();

    loaderFill.style.width = '100%';
    setTimeout(() => {
      loaderEl.classList.add('fade-out');
      setTimeout(() => {
        loaderEl.style.display = 'none';
        window.__DIORAMA_READY__ = true;
      }, 360);
    }, 120);
  },
  (evt) => {
    if (evt.total > 0) {
      loaderFill.style.width = `${Math.min(95, Math.round((evt.loaded / evt.total) * 100))}%`;
    }
  },
  (err) => {
    console.error('Failed to load office_diorama.glb:', err);
    document.querySelector('.loader-title').textContent = '模型加载失败，请刷新重试';
  }
);

function applyLayerVisibility() {
  if (namedGroups.CeilingGroup) namedGroups.CeilingGroup.visible = showCeiling;
  if (namedGroups.HangingSignsGroup) namedGroups.HangingSignsGroup.visible = showCeiling;
  if (namedGroups.CutawayFrontGroup) namedGroups.CutawayFrontGroup.visible = showFrontWindows;
  for (const l of outlineLines) l.visible = showOutlines;
  renderer.shadowMap.needsUpdate = true;

  const interiorPower = showCeiling ? 1.55 : 0.0;
  for (const pl of interiorLightsGroup.children) pl.intensity = interiorPower;
  hemiLight.intensity = showCeiling ? 1.25 : 1.05;

  document.getElementById('btn-toggle-names').classList.toggle('active', showNameplates);
  document.getElementById('btn-toggle-outlines').classList.toggle('active', showOutlines);
  document.getElementById('btn-toggle-ceiling').classList.toggle('active', showCeiling);
  document.getElementById('btn-toggle-windows').classList.toggle('active', showFrontWindows);
  document.getElementById('seats-3d-layer').classList.toggle('hidden', !showNameplates);
  document.getElementById('pins-layer').classList.toggle('hidden', mode === 'walk');
}

// ---------------------------------------------------------------------------
// 4. Landmark Bookmarks & 3D Floating Seat Nameplates
// ---------------------------------------------------------------------------
const SPOTS = {
  overview: {
    label: '全景微缩',
    preferredMode: 'iso',
    isoPos: B2T(29.0, -8.5, 23.0),
    isoTarget: B2T(4.2, 14.4, 0.7),
    isoZoom: 0.96,
    walkPos: B2T(1.3, 6.8, 1.58),
    walkLook: B2T(1.8, 18.0, 1.45),
  },
  hangbaole: {
    label: '🚩 夯爆了门',
    pinPos: B2T(2.5, 0.9, 2.35),
    preferredMode: 'walk',
    isoPos: B2T(15.0, -4.5, 10.5),
    isoTarget: B2T(3.5, 1.6, 1.0),
    isoZoom: 2.4,
    walkPos: B2T(5.2, 3.5, 1.54),
    walkLook: B2T(2.3, 1.2, 1.26),
  },
  pantry: {
    label: '☕ 茶水间',
    pinPos: B2T(2.6, 3.6, 2.55),
    preferredMode: 'walk',
    isoPos: B2T(15.0, -3.5, 11.0),
    isoTarget: B2T(3.6, 3.5, 1.0),
    isoZoom: 2.3,
    walkPos: B2T(5.0, 4.6, 1.56),
    walkLook: B2T(2.4, 3.4, 1.25),
  },
  doorSouth: {
    label: '🚪 南门入口',
    pinPos: B2T(0.1, 6.2, 2.55),
    preferredMode: 'walk',
    isoPos: B2T(15.0, -1.0, 11.0),
    isoTarget: B2T(1.5, 6.4, 1.1),
    isoZoom: 2.2,
    walkPos: B2T(0.5, 6.2, 1.56),
    walkLook: B2T(4.5, 8.2, 1.35),
  },
  doorMid: {
    label: '🚪 中门入口',
    pinPos: B2T(0.1, 19.0, 2.55),
    preferredMode: 'walk',
    isoPos: B2T(15.5, 11.5, 11.0),
    isoTarget: B2T(2.0, 19.0, 1.1),
    isoZoom: 2.2,
    walkPos: B2T(0.5, 19.0, 1.56),
    walkLook: B2T(5.5, 18.8, 1.35),
  },
  honor: {
    label: '🏆 HONOR墙',
    pinPos: B2T(0.2, 8.8, 2.65),
    preferredMode: 'walk',
    isoPos: B2T(14.5, 1.0, 11.0),
    isoTarget: B2T(1.6, 8.6, 1.3),
    isoZoom: 2.3,
    walkPos: B2T(2.0, 6.7, 1.56),
    walkLook: B2T(0.0, 9.2, 1.5),
  },
  mydesk: {
    label: '💻 D05 王威',
    preferredMode: 'walk',
    isoPos: B2T(17.5, 9.2, 9.0),
    isoTarget: B2T(8.7, 16.8, 0.9),
    isoZoom: 3.1,
    walkPos: B2T(8.4, 15.65, 1.54),
    walkLook: B2T(8.75, 16.9, 0.92),
  },
  corridor: {
    label: '🪴 绿萝长廊',
    preferredMode: 'walk',
    isoPos: B2T(19.0, 3.0, 14.0),
    isoTarget: B2T(2.2, 15.5, 1.0),
    isoZoom: 1.5,
    walkPos: B2T(1.25, 7.6, 1.58),
    walkLook: B2T(1.8, 22.0, 1.45),
  },
  wuhan: {
    label: '🏢 武汉会议室',
    pinPos: B2T(-1.4, 27.0, 2.6),
    preferredMode: 'walk',
    isoPos: B2T(12.5, 16.5, 11.5),
    isoTarget: B2T(0.8, 26.8, 1.0),
    isoZoom: 2.1,
    walkPos: B2T(1.4, 24.4, 1.58),
    walkLook: B2T(-0.6, 27.2, 1.45),
  },
  tvcorner: {
    label: '📺 东北角 TV',
    pinPos: B2T(9.25, 27.6, 2.2),
    preferredMode: 'walk',
    isoPos: B2T(18.5, 17.5, 10.5),
    isoTarget: B2T(8.2, 26.9, 1.1),
    isoZoom: 2.2,
    walkPos: B2T(6.6, 24.8, 1.58),
    walkLook: B2T(9.25, 27.8, 1.38),
  },
};

// Landmark 3D Pins
const pinsLayer = document.getElementById('pins-layer');
const pinEntries = [];
for (const [key, spot] of Object.entries(SPOTS)) {
  if (!spot.pinPos) continue;
  const el = document.createElement('button');
  el.className = 'pin-tag';
  el.textContent = spot.label;
  el.addEventListener('click', () => jumpToSpot(key, false));
  pinsLayer.appendChild(el);
  pinEntries.push({ el, worldPos: spot.pinPos, key });
}

// 3D Seat Nameplates (All 60 seats + 6 Group Headers!)
const seats3dLayer = document.getElementById('seats-3d-layer');
const seat3dEntries = [];
const group3dEntries = [];

for (const grp of GROUPS_META) {
  const el = document.createElement('button');
  el.className = 'group-3d-tag';
  el.textContent = `${grp.code} ${grp.name}`;
  el.addEventListener('click', () => setGroupFilter(activeGroupCode === grp.code ? '' : grp.code));
  seats3dLayer.appendChild(el);
  group3dEntries.push({ el, grp, worldPos: B2T(2.15, ROW_YS[grp.rowIdx], 1.52) });
}

for (const seat of ALL_SEATS) {
  const el = document.createElement('button');
  el.className = 'seat-3d-tag';
  el.textContent = seat.isFlex ? seat.id : seat.name;
  el.style.background = seat.roleMeta.bg;
  el.style.color = seat.roleMeta.text;
  el.style.borderColor = seat.roleMeta.border;
  if (seat.roleMeta.dashed) el.style.borderStyle = 'dashed';
  el.title = `${seat.id} ${seat.name} · ${seat.roleMeta.label} (${seat.groupCode} ${seat.groupName})`;
  el.addEventListener('click', () => selectSeat(seat, false));
  seats3dLayer.appendChild(el);
  seat3dEntries.push({
    el,
    seat,
    worldPos: B2T(seat.bx, seat.by, 1.32),
  });
}

// ---------------------------------------------------------------------------
// 5. Seat Selection, Search, Group Filter & URL Sharing
// ---------------------------------------------------------------------------
const seatCard = document.getElementById('seat-card');
const scCode = document.getElementById('sc-code');
const scRole = document.getElementById('sc-role');
const scName = document.getElementById('sc-name');
const scGroup = document.getElementById('sc-group');
const scSteps = document.getElementById('sc-steps');
const scNeighbors = document.getElementById('sc-neighbors');
const btnScWalk = document.getElementById('btn-sc-walk');
const btnScShare = document.getElementById('btn-sc-share');
const btnDoorSouth = document.getElementById('btn-door-south');
const btnDoorMid = document.getElementById('btn-door-mid');

let guidedWalkPath = null; // Animated first-person walk from entrance door to seat!

function getNeighborText(seat) {
  // Neighbor on corridor side (-1 slot) / window side (+1 slot) / across desk (opposite side)
  const grp = GROUPS_META[seat.rowIdx];
  const baseOffset = seat.side === 'S' ? 0 : 5;
  const oppOffset = seat.side === 'S' ? 5 : 0;

  const leftSeat = seat.slotIdx > 0 ? SEAT_MAP.get(grp.seats[baseOffset + seat.slotIdx - 1][0]) : null;
  const rightSeat = seat.slotIdx < 4 ? SEAT_MAP.get(grp.seats[baseOffset + seat.slotIdx + 1][0]) : null;
  const oppSeat = SEAT_MAP.get(grp.seats[oppOffset + seat.slotIdx][0]);

  const fmt = (s) => (!s ? '过道/窗边' : s.isFlex ? '机动空位' : s.name);
  // Facing desk: if on South side facing North (+Y), Left is corridor (-X), Right is window (+X)
  // If on North side facing South (-Y), Left is window (+X), Right is corridor (-X)
  const trueLeft = seat.side === 'S' ? leftSeat : rightSeat;
  const trueRight = seat.side === 'S' ? rightSeat : leftSeat;
  return {
    left: fmt(trueLeft),
    right: fmt(trueRight),
    opposite: fmt(oppSeat),
  };
}

function buildFoolproofSteps(seat, doorId = activeDoorId) {
  const rowNum = seat.rowIdx + 1;
  const slotNum = seat.slotIdx + 1;
  const aisleY = seat.side === 'S' ? seat.rowY - 1.45 : seat.rowY + 1.45;
  const sideLabel = seat.side === 'S' ? '前侧过道' : '后侧过道';
  const lookSide = seat.side === 'S' ? '看<b>左手边</b>（面向北）' : '看<b>右手边</b>（面向南）';
  const posHint =
    slotNum === 1
      ? `紧挨绿萝矮柜的<b>第 1 个工位</b>`
      : slotNum === 5
        ? `最靠东侧落地窗的<b>第 5 个工位</b>`
        : `从绿萝矮柜往窗边数<b>第 ${slotNum} 个工位</b>`;

  let step1 = '';
  let step2 = '';

  if (doorId === 'south') {
    step1 = `从<b>南侧门</b>（茶水间/HONOR墙旁）进来，沿主走廊往前数到<b>第 ${rowNum} 组绿萝矮柜</b>（${seat.groupCode} ${seat.groupName}）`;
    step2 = `右转走进<b>第 ${rowNum} 排${sideLabel}</b>，${lookSide}`;
  } else {
    const dy = aisleY - ENTRANCE_DOORS.mid.by;
    if (Math.abs(dy) < 0.7) {
      step1 = `推开<b>中侧玻璃门</b>（D/E 组之间），<b>直走一步</b>正对的就是 <b>${seat.groupCode} ${seat.groupName}</b>（第 ${rowNum} 排）`;
      step2 = `直接走进眼前的<b>${sideLabel}</b>，${lookSide}`;
    } else if (dy > 0) {
      step1 = `推开<b>中侧玻璃门</b>（D/E 组之间），<b>左转往北</b>走到 <b>${seat.groupCode} ${seat.groupName}</b>（第 ${rowNum} 排）`;
      step2 = `右转走进<b>第 ${rowNum} 排${sideLabel}</b>，${lookSide}`;
    } else {
      step1 = `推开<b>中侧玻璃门</b>（D/E 组之间），<b>右转往南</b>走到 <b>${seat.groupCode} ${seat.groupName}</b>（第 ${rowNum} 排）`;
      step2 = `左转走进<b>第 ${rowNum} 排${sideLabel}</b>，${lookSide}`;
    }
  }

  return [step1, step2, `${posHint}，桌号 <b>${seat.id}</b> 就是你的位置！`];
}

function refreshSeatGuideRoute(seat) {
  const otherDoorId = activeDoorId === 'south' ? 'mid' : 'south';
  const routes = [
    { doorId: otherDoorId, waypoints: buildSeatWaypoints(seat, otherDoorId), primary: false },
    { doorId: activeDoorId, waypoints: buildSeatWaypoints(seat, activeDoorId), primary: true },
  ];
  update3DRoute(routes);
  floorplan.setRoutePaths(routes);

  btnDoorSouth.classList.toggle('active', activeDoorId === 'south');
  btnDoorMid.classList.toggle('active', activeDoorId === 'mid');

  const steps = buildFoolproofSteps(seat, activeDoorId);
  scSteps.innerHTML = steps
    .map((s, i) => `<div class="sc-step"><span class="sc-step-num">${i + 1}</span><span>${s}</span></div>`)
    .join('');

  const doorShort = ENTRANCE_DOORS[activeDoorId].short;
  btnScWalk.textContent = `🚶 从${doorShort}带我走过去`;
}

function selectSeat(seat, enterWalk = false, keepDoor = false) {
  selectedSeatId = seat.id;
  guidedWalkPath = null;
  groupCard.classList.add('hidden');

  if (!keepDoor) {
    activeDoorId = pickNearestDoor(seat);
  }

  // Highlight that seat's row + draw 3D & 2D walking route from chosen entrance door!
  rowHighlight3d.position.copy(B2T(5.95, seat.rowY, 0.0));
  rowHighlight3d.visible = true;
  refreshSeatGuideRoute(seat);

  beaconGroup.position.copy(B2T(seat.bx, seat.by, 0.0));
  beaconGroup.visible = true;

  // Populate Foolproof Seat Guide Card
  scCode.textContent = seat.id;
  scRole.textContent = seat.roleMeta.label;
  scRole.style.background = seat.roleMeta.bg;
  scRole.style.color = seat.roleMeta.text;
  scRole.style.borderColor = seat.roleMeta.border;
  scName.textContent = seat.isFlex ? `${seat.id} 机动位` : seat.name;
  const sideLabel = seat.side === 'S' ? '南侧' : '北侧';
  scGroup.textContent = `${seat.groupCode} 组 · ${seat.groupName}（第 ${seat.rowIdx + 1} 排 ${sideLabel}第 ${seat.slotIdx + 1} 席）`;

  const nb = getNeighborText(seat);
  scNeighbors.innerHTML = `
    <span class="sc-nb-pill">左手边：<b>${nb.left}</b></span>
    <span class="sc-nb-pill">右手边：<b>${nb.right}</b></span>
    <span class="sc-nb-pill">对面：<b>${nb.opposite}</b></span>
  `;
  seatCard.classList.remove('hidden');

  const url = new URL(window.location.href);
  url.searchParams.set('seat', seat.id);
  window.history.replaceState({}, '', url.toString());

  syncSeatHighlightUI();

  if (enterWalk || mode === 'walk') {
    setMode('walk');
    const standY = seat.side === 'S' ? seat.rowY - 1.55 : seat.rowY + 1.55;
    glideWalkCamera(B2T(seat.bx - 0.25, standY, 1.52), B2T(seat.bx, seat.by, 0.95));
  } else {
    // Medium-wide zoom centered between the chosen entrance door and the exact desk!
    const door = ENTRANCE_DOORS[activeDoorId];
    const target = B2T(seat.bx * 0.65 + 1.2, (seat.by + door.by) * 0.5, 0.8);
    const offset = new THREE.Vector3(22.0, 18.0, 17.0);
    startTween({
      type: 'iso',
      fromPos: orthoCam.position.clone(),
      toPos: target.clone().add(offset),
      fromTarget: orbit.target.clone(),
      toTarget: target,
      fromZoom: orthoCam.zoom,
      toZoom: 1.55,
      duration: 620,
    });
  }
}

function startGuidedWalkToSeat(seat) {
  setMode('walk');
  tween = null;
  const wps = buildSeatWaypoints(seat, activeDoorId);
  const pts3d = wps.map(([bx, by]) => B2T(bx, by, EYE_HEIGHT));
  // Start just inside the chosen entrance door facing corridor
  walkCam.position.copy(pts3d[0]);
  guidedWalkPath = {
    points: pts3d,
    segIdx: 0,
    finalLook: B2T(seat.bx, seat.by, 0.95),
  };
}

const groupCard = document.getElementById('group-card');
const gcCode = document.getElementById('gc-code');
const gcTitle = document.getElementById('gc-title');
const gcCount = document.getElementById('gc-count');
const gcLoc = document.getElementById('gc-loc');
const gcMembers = document.getElementById('gc-members');

document.getElementById('btn-gc-close').addEventListener('click', () => setGroupFilter(''));

function clearSeatSelection() {
  selectedSeatId = null;
  guidedWalkPath = null;
  beaconGroup.visible = false;
  update3DRoute(null);
  floorplan.setRoutePaths(null);
  seatCard.classList.add('hidden');
  if (activeGroupCode) {
    const grp = GROUPS_META.find((g) => g.code === activeGroupCode);
    if (grp) {
      rowHighlight3d.position.copy(B2T(5.95, ROW_YS[grp.rowIdx], 0.0));
      rowHighlight3d.visible = true;
      groupCard.classList.remove('hidden');
    }
  } else {
    rowHighlight3d.visible = false;
  }
  syncSeatHighlightUI();
}

function setGroupFilter(groupCode) {
  activeGroupCode = groupCode;
  selectedSeatId = null;
  guidedWalkPath = null;
  beaconGroup.visible = false;
  update3DRoute(null);
  floorplan.setRoutePaths(null);
  seatCard.classList.add('hidden');

  document.querySelectorAll('.gpill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.group === groupCode);
  });

  const grp = groupCode ? GROUPS_META.find((g) => g.code === groupCode) : null;
  if (grp) {
    const ry = ROW_YS[grp.rowIdx];
    // Light up the ENTIRE row in 3D!
    rowHighlight3d.position.copy(B2T(5.95, ry, 0.0));
    rowHighlight3d.visible = true;

    // Populate Group Quick Roster Card (shows position in office + clickable members!)
    const assignedCount = grp.seats.filter(([, , r]) => r !== 'flex').length;
    gcCode.textContent = `${grp.code} 组`;
    gcTitle.textContent = grp.name;
    gcCount.textContent = `${assignedCount}/10 人`;
    gcLoc.textContent = grp.locationHint;
    gcMembers.innerHTML = '';
    for (const [sid] of grp.seats) {
      const sObj = SEAT_MAP.get(sid);
      if (!sObj) continue;
      const b = document.createElement('button');
      b.className = 'gc-member-btn';
      b.style.background = sObj.roleMeta.bg;
      b.style.color = sObj.roleMeta.text;
      b.style.borderColor = sObj.roleMeta.border;
      if (sObj.roleMeta.dashed) b.style.borderStyle = 'dashed';
      b.innerHTML = `<span>${sObj.isFlex ? '机动' : sObj.name}</span><span class="gc-m-id">${sObj.id}</span>`;
      b.addEventListener('click', () => selectSeat(sObj, false));
      gcMembers.appendChild(b);
    }
    groupCard.classList.remove('hidden');

    // Smart medium-wide framing in Diorama Mode so you see BOTH the highlighted row AND surrounding office context!
    if (mode === 'iso') {
      const target = B2T(5.2, ry, 0.75);
      const offset = new THREE.Vector3(24.0, 19.5, 19.0);
      startTween({
        type: 'iso',
        fromPos: orthoCam.position.clone(),
        toPos: target.clone().add(offset),
        fromTarget: orbit.target.clone(),
        toTarget: target,
        fromZoom: orthoCam.zoom,
        toZoom: 1.48,
        duration: 580,
      });
    } else {
      // In Walk-In Mode, step to corridor facing that group's row!
      glideWalkCamera(B2T(1.35, ry - 0.6, 1.58), B2T(6.5, ry, 1.05));
    }
  } else {
    rowHighlight3d.visible = false;
    groupCard.classList.add('hidden');
  }

  syncSeatHighlightUI();
}

function syncSeatHighlightUI() {
  for (const gEntry of group3dEntries) {
    const isAct = gEntry.grp.code === activeGroupCode;
    gEntry.el.classList.toggle('active', isAct);
    gEntry.el.classList.toggle('dimmed', Boolean(activeGroupCode) && !isAct);
  }
  for (const entry of seat3dEntries) {
    const isSel = entry.seat.id === selectedSeatId;
    const inGrp = !activeGroupCode || entry.seat.groupCode === activeGroupCode;
    entry.el.classList.toggle('selected', isSel);
    entry.el.classList.toggle('row-active', Boolean(activeGroupCode) && inGrp && !isSel);
    entry.el.classList.toggle('dimmed', !inGrp && !isSel);
  }
  floorplan.setSelection(selectedSeatId, activeGroupCode);
}

document.getElementById('btn-sc-close').addEventListener('click', clearSeatSelection);
btnDoorSouth.addEventListener('click', () => {
  activeDoorId = 'south';
  const seat = SEAT_MAP.get(selectedSeatId);
  if (seat) refreshSeatGuideRoute(seat);
});
btnDoorMid.addEventListener('click', () => {
  activeDoorId = 'mid';
  const seat = SEAT_MAP.get(selectedSeatId);
  if (seat) refreshSeatGuideRoute(seat);
});
btnScWalk.addEventListener('click', () => {
  const seat = SEAT_MAP.get(selectedSeatId);
  if (seat) startGuidedWalkToSeat(seat);
});
btnScShare.addEventListener('click', async () => {
  const seat = SEAT_MAP.get(selectedSeatId);
  if (!seat) return;
  const shareUrl = `${window.location.origin}${window.location.pathname}?seat=${seat.id}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    btnScShare.textContent = '✅ 已复制链接';
    setTimeout(() => (btnScShare.textContent = '🔗 复制工位链接'), 1800);
  } catch {
    prompt('复制工位链接发到群里：', shareUrl);
  }
});

// Search box wiring
const searchInput = document.getElementById('seat-search');
const searchResults = document.getElementById('search-results');
const btnSearchClear = document.getElementById('btn-search-clear');

function renderSearchResults(q) {
  const kw = q.trim().toLowerCase();
  btnSearchClear.classList.toggle('hidden', !kw);
  if (!kw) {
    searchResults.classList.add('hidden');
    searchResults.innerHTML = '';
    return;
  }
  const matches = ALL_SEATS.filter(
    (s) =>
      s.name.toLowerCase().includes(kw) ||
      s.id.toLowerCase().includes(kw) ||
      s.roleMeta.label.includes(kw) ||
      s.roleMeta.short.includes(kw) ||
      s.groupName.includes(kw)
  ).slice(0, 12);

  if (matches.length === 0) {
    searchResults.innerHTML = `<div class="sr-meta" style="padding:4px 6px;">没找到“${kw}”，试试输入姓名或工位号如 D05</div>`;
  } else {
    searchResults.innerHTML = '';
    for (const s of matches) {
      const btn = document.createElement('button');
      btn.className = 'sr-item';
      btn.innerHTML = `
        <span class="sr-left">
          <span class="sr-code" style="background:${s.roleMeta.bg};color:${s.roleMeta.text};border-color:${s.roleMeta.border}">${s.id}</span>
          <span>${s.isFlex ? '机动位' : s.name}</span>
        </span>
        <span class="sr-meta">${s.groupCode}·${s.roleMeta.short}</span>
      `;
      btn.addEventListener('click', () => {
        selectSeat(s, false);
        searchResults.classList.add('hidden');
      });
      searchResults.appendChild(btn);
    }
  }
  searchResults.classList.remove('hidden');
}

searchInput.addEventListener('input', (e) => renderSearchResults(e.target.value));
searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim()) renderSearchResults(searchInput.value);
});
btnSearchClear.addEventListener('click', () => {
  searchInput.value = '';
  renderSearchResults('');
  clearSeatSelection();
});
document.querySelectorAll('.gpill').forEach((btn) => {
  btn.addEventListener('click', () => setGroupFilter(btn.dataset.group));
});

function handleInitialUrlQuery() {
  const params = new URLSearchParams(window.location.search);
  const seatParam = params.get('seat')?.toUpperCase();
  const nameParam = params.get('name');
  let found = seatParam ? SEAT_MAP.get(seatParam) : null;
  if (!found && nameParam) {
    found = ALL_SEATS.find((s) => s.name === nameParam);
  }
  if (found) {
    setTimeout(() => selectSeat(found, false), 400);
  }
}

// ---------------------------------------------------------------------------
// 6. Camera Tween, Modes & First-Person Walk-In Controller
// ---------------------------------------------------------------------------
let tween = null;
function startTween(config) {
  tween = { start: performance.now(), duration: config.duration || 620, ...config };
}

function setMode(newMode) {
  if (mode === newMode) return;
  mode = newMode;
  tween = null;

  document.getElementById('btn-mode-iso').classList.toggle('active', mode === 'iso');
  document.getElementById('btn-mode-walk').classList.toggle('active', mode === 'walk');
  document.getElementById('walk-hint').classList.toggle('hidden', mode !== 'walk');

  if (mode === 'iso') {
    activeCamera = orthoCam;
    orbit.enabled = true;
    scene.background = BG_ISO.clone();
    showCeiling = false;
    showFrontWindows = false;
  } else {
    activeCamera = walkCam;
    orbit.enabled = false;
    scene.background = BG_WALK.clone();
    showCeiling = true;
    showFrontWindows = true;
  }
  applyLayerVisibility();
}

let walkYaw = 0;
let walkPitch = -0.06;
const EYE_HEIGHT = 1.56;
const keysPressed = new Set();
let walkMoveTarget = null;

function applyWalkOrientation() {
  const euler = new THREE.Euler(walkPitch, walkYaw, 0, 'YXZ');
  walkCam.quaternion.setFromEuler(euler);
}

function glideWalkCamera(toPos, lookTarget) {
  const startPos = walkCam.position.clone();
  const startYaw = walkYaw;
  const startPitch = walkPitch;
  const dir = new THREE.Vector3().subVectors(lookTarget, toPos).normalize();
  let targetYaw = Math.atan2(-dir.x, -dir.z);
  let diff = ((targetYaw - startYaw + Math.PI) % (2 * Math.PI)) - Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  targetYaw = startYaw + diff;
  const targetPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));

  startTween({
    type: 'walk',
    fromPos: startPos,
    toPos: toPos.clone(),
    fromYaw: startYaw,
    toYaw: targetYaw,
    fromPitch: startPitch,
    toPitch: targetPitch,
    duration: 600,
  });
}

// Init walk camera
walkCam.position.copy(SPOTS.overview.walkPos);
applyWalkOrientation();

let isDragging = false;
let dragMoved = 0;
let lastPointerX = 0;
let lastPointerY = 0;
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'walk') return;
  isDragging = true;
  dragMoved = 0;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (mode !== 'walk') return;
  if (document.pointerLockElement === canvas) {
    walkYaw -= e.movementX * 0.0024;
    walkPitch = THREE.MathUtils.clamp(walkPitch - e.movementY * 0.0022, -1.15, 0.95);
    applyWalkOrientation();
    return;
  }
  if (!isDragging) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  walkYaw -= dx * 0.0042;
  walkPitch = THREE.MathUtils.clamp(walkPitch - dy * 0.0036, -1.15, 0.95);
  applyWalkOrientation();
});

window.addEventListener('pointerup', (e) => {
  if (mode !== 'walk') return;
  if (!paintballGame.isActive() && isDragging && dragMoved < 6 && walkableFloors.length > 0) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, walkCam);
    const hits = raycaster.intersectObjects(walkableFloors, false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      walkMoveTarget = clampWalkPosition(new THREE.Vector3(pt.x, EYE_HEIGHT, pt.z));
    }
  }
  isDragging = false;
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement === searchInput) return;
  if (e.code === 'Escape' && mode === 'walk' && !paintballGame.isActive()) {
    setMode('iso');
    return;
  }
  if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey && !paintballGame.isActive()) {
    showFloorplan = !showFloorplan;
    syncFloorplanUI();
    return;
  }
  keysPressed.add(e.code);
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    walkMoveTarget = null;
  }
});
window.addEventListener('keyup', (e) => keysPressed.delete(e.code));

function clampWalkPosition(pos) {
  const by = THREE.MathUtils.clamp(-pos.z, 0.55, 28.15);
  let minBx = 0.35;
  if (by < 5.3) minBx = 2.95;
  else if (by > 25.4) minBx = -2.65;
  const bx = THREE.MathUtils.clamp(pos.x, minBx, 9.75);
  return new THREE.Vector3(bx, EYE_HEIGHT, -by);
}

// ---------------------------------------------------------------------------
// 7. Spot Navigation, 2D Floorplan & UI Controls
// ---------------------------------------------------------------------------
function highlightSpot(spotKey) {
  document.querySelectorAll('.spot-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.spot === spotKey);
  });
}

function jumpToSpot(spotKey, keepCurrentMode = true) {
  if (spotKey === 'mydesk') {
    highlightSpot('mydesk');
    const owner = SEAT_MAP.get('D05');
    if (owner) selectSeat(owner, mode === 'walk' || !keepCurrentMode);
    return;
  }
  const spot = SPOTS[spotKey];
  if (!spot) return;
  highlightSpot(spotKey);

  if (spotKey === 'overview') {
    setMode('iso');
    clearSeatSelection();
    setGroupFilter('');
  } else if (!keepCurrentMode && spot.preferredMode) {
    setMode(spot.preferredMode);
  }

  walkMoveTarget = null;
  if (mode === 'iso') {
    startTween({
      type: 'iso',
      fromPos: orthoCam.position.clone(),
      toPos: spot.isoPos.clone(),
      fromTarget: orbit.target.clone(),
      toTarget: spot.isoTarget.clone(),
      fromZoom: orthoCam.zoom,
      toZoom: spot.isoZoom,
    });
  } else {
    glideWalkCamera(spot.walkPos, spot.walkLook);
  }
}

document.getElementById('btn-mode-iso').addEventListener('click', () => setMode('iso'));
document.getElementById('btn-mode-walk').addEventListener('click', () => {
  setMode('walk');
  jumpToSpot('corridor', true);
});
document.getElementById('btn-toggle-names').addEventListener('click', () => {
  showNameplates = !showNameplates;
  applyLayerVisibility();
});
document.getElementById('btn-toggle-outlines').addEventListener('click', () => {
  showOutlines = !showOutlines;
  applyLayerVisibility();
});
document.getElementById('btn-toggle-ceiling').addEventListener('click', () => {
  showCeiling = !showCeiling;
  applyLayerVisibility();
});
document.getElementById('btn-toggle-windows').addEventListener('click', () => {
  showFrontWindows = !showFrontWindows;
  applyLayerVisibility();
});
document.getElementById('btn-reset').addEventListener('click', () => jumpToSpot('overview', false));

// Isolated Paintball / Bug-Hunter FPS mode (zero impact on default seating view!)
const normalHudEls = [
  document.querySelector('.hud-top-left'),
  document.querySelector('.hud-top-right'),
  document.querySelector('.hud-bottom'),
  document.getElementById('floorplan-panel'),
  document.getElementById('seat-card'),
  document.getElementById('group-card'),
  document.getElementById('walk-hint'),
];

let savedModeBeforeGame = 'iso';
let savedFloorplanBeforeGame = true;

const paintballGame = createPaintballGame({
  scene,
  camera: walkCam,
  canvas,
  getOfficeRoot: () => officeRoot,
  onEnterGame: () => {
    savedModeBeforeGame = mode;
    savedFloorplanBeforeGame = showFloorplan;
    setMode('walk');
    glideWalkCamera(B2T(1.3, 8.2, 1.56), B2T(5.5, 16.0, 1.35));
    for (const el of normalHudEls) if (el) el.classList.add('hidden');
    const seatsLayer = document.getElementById('seats-3d-layer');
    seatsLayer.classList.remove('hidden');
    seatsLayer.classList.add('paintball-passive');
    document.getElementById('pins-layer').classList.add('hidden');
  },
  onExitGame: () => {
    document.getElementById('seats-3d-layer')?.classList.remove('paintball-passive');
    document.querySelector('.hud-top-left')?.classList.remove('hidden');
    document.querySelector('.hud-top-right')?.classList.remove('hidden');
    document.querySelector('.hud-bottom')?.classList.remove('hidden');
    showFloorplan = savedFloorplanBeforeGame;
    syncFloorplanUI();
    setMode(savedModeBeforeGame);
    applyLayerVisibility();
  },
});

document.getElementById('btn-play-fps').addEventListener('click', () => paintballGame.enter());

document.querySelectorAll('.spot-btn').forEach((btn) => {
  btn.addEventListener('click', () => jumpToSpot(btn.dataset.spot, true));
});

// 2D Floorplan panel wiring
const fpPanel = document.getElementById('floorplan-panel');
const btnToggleMap = document.getElementById('btn-toggle-map');
const btnFpExpand = document.getElementById('btn-fp-expand');
const btnFpClose = document.getElementById('btn-fp-close');

function syncFloorplanUI() {
  fpPanel.classList.toggle('hidden', !showFloorplan);
  btnToggleMap.classList.toggle('active', showFloorplan);
}
btnToggleMap.addEventListener('click', () => {
  showFloorplan = !showFloorplan;
  syncFloorplanUI();
});
btnFpClose.addEventListener('click', () => {
  showFloorplan = false;
  fpPanel.classList.remove('expanded');
  syncFloorplanUI();
});
btnFpExpand.addEventListener('click', () => {
  const expanded = fpPanel.classList.toggle('expanded');
  btnFpExpand.textContent = expanded ? '⤡' : '⤢';
});

const floorplan = createFloorplan({
  container: document.getElementById('floorplan-body'),
  onSelectSeat: (seat) => {
    if (fpPanel.classList.contains('expanded')) {
      fpPanel.classList.remove('expanded');
      btnFpExpand.textContent = '⤢';
    }
    selectSeat(seat, false);
  },
  onJumpSpot: (spotKey) => {
    if (fpPanel.classList.contains('expanded')) {
      fpPanel.classList.remove('expanded');
      btnFpExpand.textContent = '⤢';
    }
    jumpToSpot(spotKey, false);
  },
  onTeleport: (bx, by) => {
    if (fpPanel.classList.contains('expanded')) {
      fpPanel.classList.remove('expanded');
      btnFpExpand.textContent = '⤢';
    }
    if (mode === 'walk') {
      const target = clampWalkPosition(B2T(bx, by, EYE_HEIGHT));
      startTween({
        type: 'walk',
        fromPos: walkCam.position.clone(),
        toPos: target,
        fromYaw: walkYaw,
        toYaw: walkYaw,
        fromPitch: walkPitch,
        toPitch: -0.05,
        duration: 480,
      });
    } else {
      const target = B2T(bx, by, 0.8);
      const offset = orthoCam.position.clone().sub(orbit.target);
      startTween({
        type: 'iso',
        fromPos: orthoCam.position.clone(),
        toPos: target.clone().add(offset),
        fromTarget: orbit.target.clone(),
        toTarget: target,
        fromZoom: orthoCam.zoom,
        toZoom: Math.max(orthoCam.zoom, 1.85),
        duration: 520,
      });
    }
  },
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const a = w / h;
  renderer.setSize(w, h);
  orthoCam.left = (-frustumSize * a) / 2;
  orthoCam.right = (frustumSize * a) / 2;
  orthoCam.top = frustumSize / 2;
  orthoCam.bottom = -frustumSize / 2;
  orthoCam.updateProjectionMatrix();
  walkCam.aspect = a;
  walkCam.updateProjectionMatrix();
});

// ---------------------------------------------------------------------------
// 8. Main Render Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const tmpProj = new THREE.Vector3();
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();

const fpsBadgeEl = document.getElementById('fps-badge');
let fpsFrames = 0;
let fpsLastTime = performance.now();
let lastCamKey = '';

function animate() {
  requestAnimationFrame(animate);
  const nowMs = performance.now();
  fpsFrames++;
  if (nowMs - fpsLastTime >= 500) {
    const fps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastTime));
    if (fpsBadgeEl) {
      fpsBadgeEl.textContent = `${fps} FPS`;
      fpsBadgeEl.classList.toggle('high', fps >= 90);
    }
    fpsFrames = 0;
    fpsLastTime = nowMs;
  }
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (tween) {
    const t = Math.min(1, (performance.now() - tween.start) / tween.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    if (tween.type === 'iso') {
      orthoCam.position.lerpVectors(tween.fromPos, tween.toPos, ease);
      orbit.target.lerpVectors(tween.fromTarget, tween.toTarget, ease);
      orthoCam.zoom = THREE.MathUtils.lerp(tween.fromZoom, tween.toZoom, ease);
      orthoCam.updateProjectionMatrix();
    } else if (tween.type === 'walk') {
      walkCam.position.lerpVectors(tween.fromPos, tween.toPos, ease);
      walkYaw = THREE.MathUtils.lerp(tween.fromYaw, tween.toYaw, ease);
      walkPitch = THREE.MathUtils.lerp(tween.fromPitch, tween.toPitch, ease);
      applyWalkOrientation();
    }
    if (t >= 1) tween = null;
  }

  if (mode === 'walk' && !tween) {
    const speed = keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight') ? 4.8 : 3.0;
    forwardVec.set(-Math.sin(walkYaw), 0, -Math.cos(walkYaw)).normalize();
    rightVec.set(Math.cos(walkYaw), 0, -Math.sin(walkYaw)).normalize();
    const deltaMove = new THREE.Vector3();
    if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) deltaMove.add(forwardVec);
    if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) deltaMove.sub(forwardVec);
    if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) deltaMove.add(rightVec);
    if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) deltaMove.sub(rightVec);

    if (deltaMove.lengthSq() > 0) {
      guidedWalkPath = null;
      deltaMove.normalize().multiplyScalar(speed * dt);
      walkCam.position.copy(clampWalkPosition(walkCam.position.clone().add(deltaMove)));
    } else if (guidedWalkPath) {
      // Smooth guided first-person walk from entrance door -> corridor -> aisle -> seat!
      const targetPt = guidedWalkPath.points[guidedWalkPath.segIdx + 1];
      if (!targetPt) {
        guidedWalkPath = null;
      } else {
        const toPt = new THREE.Vector3().subVectors(targetPt, walkCam.position);
        toPt.y = 0;
        const dist = toPt.length();
        // Smoothly steer yaw toward current segment (or final desk on last leg)
        const lookAtPt = guidedWalkPath.segIdx >= guidedWalkPath.points.length - 2 ? guidedWalkPath.finalLook : targetPt;
        const lookDir = new THREE.Vector3().subVectors(lookAtPt, walkCam.position).normalize();
        let desiredYaw = Math.atan2(-lookDir.x, -lookDir.z);
        let diff = ((desiredYaw - walkYaw + Math.PI) % (2 * Math.PI)) - Math.PI;
        if (diff < -Math.PI) diff += 2 * Math.PI;
        walkYaw += diff * Math.min(1, dt * 6.5);
        walkPitch = THREE.MathUtils.lerp(walkPitch, guidedWalkPath.segIdx >= guidedWalkPath.points.length - 2 ? -0.22 : -0.06, dt * 5);
        applyWalkOrientation();

        if (dist < 0.25) {
          guidedWalkPath.segIdx++;
          if (guidedWalkPath.segIdx >= guidedWalkPath.points.length - 1) {
            guidedWalkPath = null;
          }
        } else {
          toPt.normalize().multiplyScalar(Math.min(dist, 5.2 * dt));
          walkCam.position.add(toPt);
        }
      }
    } else if (walkMoveTarget) {
      const toTarget = new THREE.Vector3().subVectors(walkMoveTarget, walkCam.position);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist < 0.08) walkMoveTarget = null;
      else {
        toTarget.normalize().multiplyScalar(Math.min(dist, 3.8 * dt));
        walkCam.position.copy(clampWalkPosition(walkCam.position.clone().add(toTarget)));
      }
    }
  } else if (mode === 'iso') {
    orbit.update();
  }

  // Living character animations + pulsing beacon
  for (const ch of animatedChars) {
    if (ch.isWalker) {
      ch.obj.position.y = ch.baseY + Math.abs(Math.sin(elapsed * 4.5 + ch.phase)) * 0.035;
      ch.obj.position.z = ch.baseZ + Math.sin(elapsed * 0.45 + ch.phase) * 1.4;
    } else if (ch.isRecliner) {
      ch.obj.rotation.y = ch.baseRotY + Math.sin(elapsed * 1.2) * 0.05;
    } else {
      ch.obj.position.y = ch.baseY + Math.sin(elapsed * 3.0 + ch.phase) * 0.008;
    }
  }

  if (beaconGroup.visible) {
    const s = 1 + Math.sin(elapsed * 5.0) * 0.14;
    beaconRing.scale.set(s, s, 1);
    beaconArrow.position.y = 2.02 + Math.sin(elapsed * 4.6) * 0.18;
    beaconArrow.rotation.y = elapsed * 1.35;
  }

  if (rowHighlight3d.visible) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
    rowPadMat.opacity = 0.12 + pulse * 0.12;
    borderMat.opacity = 0.70 + pulse * 0.28;
  }

  paintballGame.update(dt, elapsed);

  const w = window.innerWidth;
  const h = window.innerHeight;

  // Only re-project 70+ DOM labels when camera / viewport actually moved (zero layout reflow via translate3d!)
  const cam = activeCamera;
  const ce = cam.matrixWorldInverse.elements;
  const pe = cam.projectionMatrix.elements;
  const camKey = `${mode}|${w}x${h}|${showNameplates}|${ce[0].toFixed(4)},${ce[4].toFixed(4)},${ce[8].toFixed(4)},${ce[12].toFixed(3)},${ce[13].toFixed(3)},${ce[14].toFixed(3)},${pe[0].toFixed(4)}`;

  if (camKey !== lastCamKey) {
    lastCamKey = camKey;

    // Project Landmark Pins
    if (mode === 'iso') {
      for (const pin of pinEntries) {
        tmpProj.copy(pin.worldPos).project(orthoCam);
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        const onScreen = sx > 40 && sx < w - 40 && sy > 60 && sy < h - 70;
        pin.el.style.display = onScreen ? 'block' : 'none';
        if (onScreen) {
          pin.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%)`;
        }
      }
    }

    // Project 3D Seat Nameplates & Group Headers
    if (showNameplates) {
      for (const gEntry of group3dEntries) {
        tmpProj.copy(gEntry.worldPos).project(cam);
        const inFront = tmpProj.z >= -1 && tmpProj.z <= 1;
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        const visible = inFront && sx > 30 && sx < w - 30 && sy > 56 && sy < h - 66;
        gEntry.el.style.display = visible ? 'block' : 'none';
        if (visible) {
          gEntry.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
        }
      }
      for (const sEntry of seat3dEntries) {
        if (mode === 'walk') {
          const d = cam.position.distanceTo(sEntry.worldPos);
          if (d > 9.5) {
            sEntry.el.style.display = 'none';
            continue;
          }
        }
        tmpProj.copy(sEntry.worldPos).project(cam);
        const inFront = tmpProj.z >= -1 && tmpProj.z <= 1;
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        const visible = inFront && sx > 20 && sx < w - 20 && sy > 56 && sy < h - 66;
        sEntry.el.style.display = visible ? 'block' : 'none';
        if (visible) {
          sEntry.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
        }
      }
    }
  }

  // Update 2D Floorplan live camera marker
  if (showFloorplan) {
    if (mode === 'walk') {
      floorplan.updateMarker(walkCam.position.x, -walkCam.position.z, -Math.sin(walkYaw), Math.cos(walkYaw), true);
    } else {
      floorplan.updateMarker(orbit.target.x, -orbit.target.z, 0, 1, false);
    }
  }

  renderer.render(scene, activeCamera);
}

animate();
