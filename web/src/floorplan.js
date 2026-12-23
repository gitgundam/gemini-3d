/**
 * Interactive 2D Architectural Floorplan (SVG) synchronized with the 3D Office.
 * Matches exact Blender world coordinates:
 *   X in [-3.2, 10.3] (West -> East)
 *   Y in [0.0, 23.2]  (South -> North, North is UP in 2D SVG)
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

// World-to-SVG projection (1m = 18px, padding = 18px)
const SCALE = 17;
const PAD = 18;
const MIN_X = -3.2;
const MAX_X = 10.3;
const MIN_Y = 0.0;
const MAX_Y = 25.8;

const VIEW_W = Math.round((MAX_X - MIN_X) * SCALE + PAD * 2); // 279
const VIEW_H = Math.round((MAX_Y - MIN_Y) * SCALE + PAD * 2); // 454

const wx = (bx) => PAD + (bx - MIN_X) * SCALE;
const wy = (by) => PAD + (MAX_Y - by) * SCALE;
const ws = (m) => m * SCALE;

function svgEl(tag, attrs = {}, parent = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(el);
  return el;
}

function rectWorld(parent, x0, y0, x1, y1, attrs = {}) {
  return svgEl(
    'rect',
    {
      x: wx(Math.min(x0, x1)),
      y: wy(Math.max(y0, y1)),
      width: ws(Math.abs(x1 - x0)),
      height: ws(Math.abs(y1 - y0)),
      ...attrs,
    },
    parent
  );
}

function lineWorld(parent, x0, y0, x1, y1, attrs = {}) {
  return svgEl(
    'line',
    {
      x1: wx(x0),
      y1: wy(y0),
      x2: wx(x1),
      y2: wy(y1),
      ...attrs,
    },
    parent
  );
}

function textWorld(parent, bx, by, label, attrs = {}) {
  const t = svgEl(
    'text',
    {
      x: wx(bx),
      y: wy(by),
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      ...attrs,
    },
    parent
  );
  t.textContent = label;
  return t;
}

export function createFloorplan({ container, onTeleport, onJumpSpot }) {
  const svg = svgEl('svg', {
    viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
    class: 'fp-svg',
    role: 'img',
    'aria-label': '办公室 2D 平面图',
  });

  // Subtle architectural grid background
  const defs = svgEl('defs', {}, svg);
  const pat = svgEl('pattern', { id: 'fp-grid', width: SCALE, height: SCALE, patternUnits: 'userSpaceOnUse' }, defs);
  svgEl('path', { d: `M ${SCALE} 0 L 0 0 0 ${SCALE}`, fill: 'none', stroke: '#e2e6ed', 'stroke-width': 0.7 }, pat);

  // 1) Floor footprints
  const floorGroup = svgEl('g', { class: 'fp-floors' }, svg);
  // Main open office + South Bay
  rectWorld(floorGroup, 0.0, 5.4, 10.2, 25.6, { fill: '#f6f7fa', stroke: '#252832', 'stroke-width': 1.8 });
  rectWorld(floorGroup, 2.2, 0.0, 10.2, 5.5, { fill: '#f6f7fa', stroke: '#252832', 'stroke-width': 1.8 });
  // Seamless floor join
  rectWorld(floorGroup, 2.25, 5.2, 10.15, 5.7, { fill: '#f6f7fa' });
  // Lobby peek (West entrance)
  rectWorld(floorGroup, -1.8, 5.2, 0.0, 7.1, { fill: '#eef1f6', stroke: '#252832', 'stroke-width': 1.6 });
  // North pantry alcove
  rectWorld(floorGroup, -0.9, 20.0, 0.0, 22.2, { fill: '#efe9e1', stroke: '#252832', 'stroke-width': 1.5 });
  // Wuhan Conference Room
  rectWorld(floorGroup, -3.1, 22.2, 0.0, 25.6, { fill: '#f0f4f8', stroke: '#252832', 'stroke-width': 1.8 });
  // NE Glass Private Office
  rectWorld(floorGroup, 6.4, 22.6, 8.2, 25.6, { fill: '#edf4f7', stroke: '#4d7a8a', 'stroke-width': 1.4, 'stroke-dasharray': '4 2' });
  // Grid overlay clipped to main office
  rectWorld(floorGroup, 0.05, 5.45, 10.15, 25.55, { fill: 'url(#fp-grid)', 'pointer-events': 'none' });
  rectWorld(floorGroup, 2.25, 0.05, 10.15, 5.45, { fill: 'url(#fp-grid)', 'pointer-events': 'none' });

  // 2) Exterior Curtain Wall Windows (Blue architectural double-line)
  const winGroup = svgEl('g', { class: 'fp-windows' }, svg);
  // East full-length windows
  lineWorld(winGroup, 10.2, 0.0, 10.2, 25.6, { stroke: '#3b82c4', 'stroke-width': 3.5 });
  // South windows
  lineWorld(winGroup, 2.2, 0.0, 10.2, 0.0, { stroke: '#3b82c4', 'stroke-width': 3.5 });
  // North windows
  lineWorld(winGroup, -3.1, 25.6, 10.2, 25.6, { stroke: '#3b82c4', 'stroke-width': 3.5 });

  // 3) Doors & Glass Partitions
  const doorGroup = svgEl('g', {}, svg);
  // "夯爆了" Dark Brown Door (on West wall of South Bay, X=2.2, Y=0.25..1.35)
  rectWorld(doorGroup, 2.08, 0.28, 2.34, 1.32, { fill: '#5b362e', stroke: '#d94b3d', 'stroke-width': 1.4 });
  // Entrance Glass Double Door (X=0.0, Y=5.4..7.0)
  lineWorld(doorGroup, 0.0, 5.45, 0.0, 6.95, { stroke: '#2d9d6f', 'stroke-width': 3.2 });
  // West Mid Glass Door (X=0.0, Y=16.8..18.4)
  lineWorld(doorGroup, 0.0, 16.85, 0.0, 18.35, { stroke: '#4d7a8a', 'stroke-width': 2.6 });
  // Wuhan Conference Room Glass Wall (X=0.0, Y=22.25..25.55)
  lineWorld(doorGroup, 0.0, 22.25, 0.0, 25.55, { stroke: '#d64a48', 'stroke-width': 2.6, 'stroke-dasharray': '5 2' });

  // 4) West Wall Highlights (HONOR, Wood Panel, Infographic)
  const wallMarks = svgEl('g', {}, svg);
  rectWorld(wallMarks, -0.15, 7.1, 0.12, 10.5, { fill: '#2d66be', rx: 1 });
  rectWorld(wallMarks, -0.15, 10.6, 0.12, 13.8, { fill: '#9f8872', rx: 1 });
  rectWorld(wallMarks, -0.15, 13.9, 0.12, 16.7, { fill: '#4fa86c', rx: 1 });

  // 5) Pantry & South Bay Furniture
  const furnGroup = svgEl('g', {}, svg);
  // Cream Fridge + 2 Water Dispensers + Taupe Counter
  rectWorld(furnGroup, 2.25, 1.62, 2.85, 2.20, { fill: '#ebe2cb', stroke: '#252832', 'stroke-width': 1 });
  rectWorld(furnGroup, 2.25, 2.28, 2.70, 2.64, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 0.9 });
  rectWorld(furnGroup, 2.25, 2.68, 2.70, 3.04, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 0.9 });
  rectWorld(furnGroup, 2.25, 3.12, 2.90, 5.32, { fill: '#b8a490', stroke: '#252832', 'stroke-width': 1 });
  // Alcove counter
  rectWorld(furnGroup, -0.85, 20.1, -0.15, 22.1, { fill: '#b8a490', stroke: '#252832', 'stroke-width': 0.9 });

  // 4 Sill monitors & Reclining colleague
  for (let i = 0; i < 4; i++) {
    rectWorld(furnGroup, 2.50 + i * 0.44, 0.08, 2.86 + i * 0.44, 0.34, { fill: '#3a3e48' });
  }
  svgEl('circle', { cx: wx(4.85), cy: wy(1.15), r: 6, fill: '#3566a8', stroke: '#252832', 'stroke-width': 1.2 }, furnGroup);

  // SE N-S Desk Island (3x2 = 6 seats)
  rectWorld(furnGroup, 7.02, 2.15, 8.58, 5.45, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.2, rx: 1 });
  lineWorld(furnGroup, 7.80, 2.18, 7.80, 5.42, { stroke: '#6fa9a4', 'stroke-width': 1.8 });
  for (const dy of [2.65, 3.75, 4.85]) {
    svgEl('circle', { cx: wx(6.62), cy: wy(dy), r: 3.4, fill: '#555b68' }, furnGroup);
    svgEl('circle', { cx: wx(8.98), cy: wy(dy), r: 3.4, fill: '#555b68' }, furnGroup);
  }
  // Tall plant
  svgEl('circle', { cx: wx(9.55), cy: wy(5.75), r: 5.5, fill: '#4e9b47', stroke: '#252832', 'stroke-width': 1 }, furnGroup);

  // 6) Main 6 Rows × 5 Desks/Side (= 60 Seats!) + White Plant Cabinets
  const rowYs = [7.6, 10.2, 12.8, 15.4, 18.0, 20.6];
  const deskXs = [3.50, 4.80, 6.10, 7.40, 8.70];

  rowYs.forEach((ry, rIdx) => {
    // White low cabinet + 3 green pothos dots
    rectWorld(furnGroup, 2.32, ry - 0.78, 2.80, ry + 0.78, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.1 });
    for (const po of [-0.46, 0, 0.46]) {
      svgEl('circle', { cx: wx(2.56), cy: wy(ry + po), r: 3.2, fill: '#4fa346' }, furnGroup);
    }

    // Double-sided desk bank (X: 2.85 -> 9.35, 5 slots!)
    rectWorld(furnGroup, 2.85, ry - 0.69, 9.35, ry + 0.69, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.2, rx: 1 });
    lineWorld(furnGroup, 2.88, ry, 9.32, ry, { stroke: '#6fa9a4', 'stroke-width': 1.8 });

    // Vertical desk divider lines (5 slots per side!)
    for (let s = 1; s < 5; s++) {
      const sx = 2.85 + s * 1.30;
      lineWorld(furnGroup, sx, ry - 0.68, sx, ry + 0.68, { stroke: '#d6dce6', 'stroke-width': 0.9 });
    }

    // 5 seats South side + 5 seats North side
    deskXs.forEach((dx, sIdx) => {
      const isUser = rIdx === 1 && sIdx === 4;
      if (isUser) {
        // Highlight USER'S DESK!
        rectWorld(furnGroup, dx - 0.63, ry - 0.68, dx + 0.63, ry - 0.02, {
          fill: '#ffe1dc',
          stroke: '#d94b3d',
          'stroke-width': 1.5,
        });
        svgEl('circle', { cx: wx(dx), cy: wy(ry - 0.92), r: 4.2, fill: '#d94b3d', stroke: '#252832', 'stroke-width': 1 }, furnGroup);
      } else {
        svgEl('circle', { cx: wx(dx), cy: wy(ry - 0.90), r: 3.1, fill: '#646b78' }, furnGroup);
      }
      svgEl('circle', { cx: wx(dx), cy: wy(ry + 0.90), r: 3.1, fill: '#646b78' }, furnGroup);
    });
  });

  // 7) North End: 聘也科技 TWO Vertical (N-S) 3x2 Desk Banks, Wuhan Table, NE Glass Office, Corner TV
  for (const bx of [1.80, 4.70]) {
    rectWorld(furnGroup, bx - 0.66, 22.25, bx + 0.66, 25.25, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.15, rx: 1 });
    lineWorld(furnGroup, bx, 22.28, bx, 25.22, { stroke: '#6fa9a4', 'stroke-width': 1.8 });
    // Horizontal slot dividers (3 seats per side!)
    for (const sy of [23.25, 24.25]) {
      lineWorld(furnGroup, bx - 0.65, sy, bx + 0.65, sy, { stroke: '#d6dce6', 'stroke-width': 0.9 });
    }
    for (const dy of [22.75, 23.75, 24.75]) {
      svgEl('circle', { cx: wx(bx - 0.92), cy: wy(dy), r: 3.0, fill: '#646b78' }, furnGroup);
      svgEl('circle', { cx: wx(bx + 0.92), cy: wy(dy), r: 3.0, fill: '#646b78' }, furnGroup);
    }
  }
  // Wuhan table
  rectWorld(furnGroup, -2.22, 22.92, -1.08, 25.08, { fill: '#686e7a', stroke: '#252832', 'stroke-width': 1, rx: 3 });
  // NE Office desk
  rectWorld(furnGroup, 6.70, 23.88, 7.90, 24.52, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1 });
  // Corner TV
  rectWorld(furnGroup, 8.50, 24.75, 9.98, 25.00, { fill: '#252832', rx: 1 });

  // 8) Clickable Room / Zone Labels
  const labelGroup = svgEl('g', { class: 'fp-labels' }, svg);
  const zones = [
    { spot: 'hangbaole', x: 3.6, y: 1.0, text: '🚩夯爆了门', color: '#c43b2e' },
    { spot: 'pantry', x: 3.7, y: 4.1, text: '☕茶水间', color: '#7a5a3a' },
    { spot: 'honor', x: 1.15, y: 8.8, text: '🏆HONOR', color: '#2458a8' },
    { spot: 'corridor', x: 1.15, y: 15.2, text: '🪴绿萝长廊', color: '#2e7d32' },
    { spot: 'mydesk', x: 8.65, y: 8.85, text: '★我的工位', color: '#d94b3d' },
    { spot: 'wuhan', x: -1.55, y: 24.0, text: '武汉会议室', color: '#b53b39' },
    { spot: 'tvcorner', x: 9.2, y: 23.8, text: '📺TV区', color: '#252832' },
  ];

  for (const z of zones) {
    const g = svgEl('g', { class: 'fp-zone-chip', 'data-spot': z.spot }, labelGroup);
    const w = z.text.length * 7.5 + 10;
    svgEl(
      'rect',
      {
        x: wx(z.x) - w / 2,
        y: wy(z.y) - 8,
        width: w,
        height: 16,
        rx: 3,
        fill: 'rgba(255,255,255,0.92)',
        stroke: z.color,
        'stroke-width': 1.1,
      },
      g
    );
    textWorld(g, z.x, z.y, z.text, {
      fill: z.color,
      'font-size': '8.5',
      'font-weight': '800',
    });
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onJumpSpot) onJumpSpot(z.spot);
    });
  }

  // Compass badge (top-left corner of SVG)
  const comp = svgEl('g', { 'pointer-events': 'none' }, svg);
  svgEl('circle', { cx: 24, cy: 24, r: 11, fill: '#fff', stroke: '#252832', 'stroke-width': 1.2 }, comp);
  svgEl('polygon', { points: '24,15 27,23 24,21 21,23', fill: '#d94b3d' }, comp);
  const nt = svgEl('text', { x: 24, y: 31, 'text-anchor': 'middle', 'font-size': '7.5', 'font-weight': '900', fill: '#252832' }, comp);
  nt.textContent = 'N';

  // 9) Live Camera Marker + View Direction Cone
  const markerGroup = svgEl('g', { class: 'fp-marker', 'pointer-events': 'none' }, svg);
  const cone = svgEl(
    'path',
    { d: 'M 0 0 L -14 -28 A 31 31 0 0 1 14 -28 Z', fill: 'rgba(45, 102, 190, 0.25)', stroke: 'rgba(45, 102, 190, 0.65)', 'stroke-width': 1 },
    markerGroup
  );
  svgEl('circle', { cx: 0, cy: 0, r: 5.2, fill: '#2d66be', stroke: '#ffffff', 'stroke-width': 2 }, markerGroup);

  // Click anywhere on floorplan -> teleport to exact (bx, by)!
  svg.addEventListener('click', (e) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const bx = MIN_X + (sx - PAD) / SCALE;
    const by = MAX_Y - (sy - PAD) / SCALE;
    if (bx >= -3.1 && bx <= 10.2 && by >= 0.0 && by <= 25.6 && onTeleport) {
      onTeleport(bx, by);
    }
  });

  container.innerHTML = '';
  container.appendChild(svg);

  /**
   * Update live camera position & heading on the 2D floorplan.
   * @param {number} bx - Blender X
   * @param {number} by - Blender Y
   * @param {number} dirX - Looking direction X in Blender coords
   * @param {number} dirY - Looking direction Y in Blender coords
   * @param {boolean} showCone - Show directional FOV cone
   */
  function updateMarker(bx, by, dirX, dirY, showCone = true) {
    const cx = wx(Math.max(MIN_X, Math.min(MAX_X, bx)));
    const cy = wy(Math.max(MIN_Y, Math.min(MAX_Y, by)));
    // Angle where 0 deg = North (+Y in Blender, -Y in SVG)
    const angleDeg = (Math.atan2(dirX, dirY) * 180) / Math.PI;
    markerGroup.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`);
    cone.style.display = showCone ? 'block' : 'none';
  }

  return { updateMarker };
}
