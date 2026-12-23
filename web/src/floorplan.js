/**
 * Interactive 2D Architectural Floorplan & Color-Coded Team Seating Map (SVG).
 * Synchronized 1:1 with the 3D Office (Y up to 28.7m, 6 spacious rows A..F).
 */
import { ALL_SEATS, GROUPS_META, ROW_YS } from './seatingData.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// World-to-SVG projection (1m = 18px)
const SCALE = 18;
const PAD = 18;
const MIN_X = -3.2;
const MAX_X = 10.3;
const MIN_Y = 0.0;
const MAX_Y = 28.9;

const VIEW_W = Math.round((MAX_X - MIN_X) * SCALE + PAD * 2);
const VIEW_H = Math.round((MAX_Y - MIN_Y) * SCALE + PAD * 2);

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
    { x1: wx(x0), y1: wy(y0), x2: wx(x1), y2: wy(y1), ...attrs },
    parent
  );
}

function textWorld(parent, bx, by, label, attrs = {}) {
  const t = svgEl(
    'text',
    { x: wx(bx), y: wy(by), 'text-anchor': 'middle', 'dominant-baseline': 'central', ...attrs },
    parent
  );
  t.textContent = label;
  return t;
}

export function createFloorplan({ container, onTeleport, onJumpSpot, onSelectSeat }) {
  const svg = svgEl('svg', {
    viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
    class: 'fp-svg',
    role: 'img',
    'aria-label': '诺亚方舟产研团队 2D 座位平面图',
  });

  const defs = svgEl('defs', {}, svg);
  const pat = svgEl('pattern', { id: 'fp-grid', width: SCALE, height: SCALE, patternUnits: 'userSpaceOnUse' }, defs);
  svgEl('path', { d: `M ${SCALE} 0 L 0 0 0 ${SCALE}`, fill: 'none', stroke: '#e6eaf1', 'stroke-width': 0.7 }, pat);

  // 1) Floor Footprints
  const floorGroup = svgEl('g', {}, svg);
  rectWorld(floorGroup, 0.0, 5.4, 10.2, 28.7, { fill: '#f6f8fb', stroke: '#252832', 'stroke-width': 1.8 });
  rectWorld(floorGroup, 2.2, 0.0, 10.2, 5.5, { fill: '#f6f8fb', stroke: '#252832', 'stroke-width': 1.8 });
  rectWorld(floorGroup, 2.25, 5.2, 10.15, 5.7, { fill: '#f6f8fb' });
  rectWorld(floorGroup, -1.8, 5.2, 0.0, 7.1, { fill: '#eef1f6', stroke: '#252832', 'stroke-width': 1.5 });
  rectWorld(floorGroup, -0.9, 23.1, 0.0, 25.3, { fill: '#efe9e1', stroke: '#252832', 'stroke-width': 1.4 });
  rectWorld(floorGroup, -3.1, 25.3, 0.0, 28.7, { fill: '#f0f4f8', stroke: '#252832', 'stroke-width': 1.8 });
  rectWorld(floorGroup, 6.4, 25.7, 8.2, 28.7, { fill: '#edf4f7', stroke: '#4d7a8a', 'stroke-width': 1.4, 'stroke-dasharray': '4 2' });
  rectWorld(floorGroup, 0.05, 5.45, 10.15, 28.65, { fill: 'url(#fp-grid)', 'pointer-events': 'none' });
  rectWorld(floorGroup, 2.25, 0.05, 10.15, 5.45, { fill: 'url(#fp-grid)', 'pointer-events': 'none' });

  // 2) Exterior Curtain Walls
  const winGroup = svgEl('g', {}, svg);
  lineWorld(winGroup, 10.2, 0.0, 10.2, 28.7, { stroke: '#3b82c4', 'stroke-width': 3.5 });
  lineWorld(winGroup, 2.2, 0.0, 10.2, 0.0, { stroke: '#3b82c4', 'stroke-width': 3.5 });
  lineWorld(winGroup, -3.1, 28.7, 10.2, 28.7, { stroke: '#3b82c4', 'stroke-width': 3.5 });

  // 3) Doors & West Wall Marks
  const doorGroup = svgEl('g', {}, svg);
  rectWorld(doorGroup, 2.08, 0.28, 2.34, 1.32, { fill: '#5b362e', stroke: '#d94b3d', 'stroke-width': 1.4 });
  // Two Main West Entrances: South Door (茶水间/HONOR旁) & Mid Door (D/E组旁双开玻璃门)
  lineWorld(doorGroup, 0.0, 5.45, 0.0, 6.95, { stroke: '#16a34a', 'stroke-width': 3.8 });
  lineWorld(doorGroup, 0.0, 18.25, 0.0, 19.75, { stroke: '#16a34a', 'stroke-width': 3.8 });
  lineWorld(doorGroup, 0.0, 25.35, 0.0, 28.65, { stroke: '#d64a48', 'stroke-width': 2.6, 'stroke-dasharray': '5 2' });
  rectWorld(doorGroup, -0.15, 7.1, 0.12, 10.5, { fill: '#2d66be', rx: 1 });
  rectWorld(doorGroup, -0.15, 10.6, 0.12, 14.6, { fill: '#9f8872', rx: 1 });
  rectWorld(doorGroup, -0.15, 14.7, 0.12, 18.1, { fill: '#4fa86c', rx: 1 });

  // 4) Pantry, South Bay & North Zone Furniture
  const furnGroup = svgEl('g', {}, svg);
  rectWorld(furnGroup, 2.25, 1.62, 2.85, 2.20, { fill: '#ebe2cb', stroke: '#252832', 'stroke-width': 1 });
  rectWorld(furnGroup, 2.25, 2.28, 2.70, 2.64, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 0.9 });
  rectWorld(furnGroup, 2.25, 2.68, 2.70, 3.04, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 0.9 });
  rectWorld(furnGroup, 2.25, 3.12, 2.90, 5.32, { fill: '#b8a490', stroke: '#252832', 'stroke-width': 1 });
  rectWorld(furnGroup, -0.85, 23.2, -0.15, 25.2, { fill: '#b8a490', stroke: '#252832', 'stroke-width': 0.9 });

  for (let i = 0; i < 4; i++) {
    rectWorld(furnGroup, 2.50 + i * 0.44, 0.08, 2.86 + i * 0.44, 0.34, { fill: '#3a3e48' });
  }
  svgEl('circle', { cx: wx(4.85), cy: wy(1.15), r: 5.5, fill: '#3566a8', stroke: '#252832', 'stroke-width': 1.2 }, furnGroup);

  // SE N-S Desk Island (运维区)
  rectWorld(furnGroup, 7.02, 2.15, 8.58, 5.45, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.1, rx: 1 });
  lineWorld(furnGroup, 7.80, 2.18, 7.80, 5.42, { stroke: '#6fa9a4', 'stroke-width': 1.6 });
  for (const dy of [2.65, 3.75, 4.85]) {
    svgEl('circle', { cx: wx(6.62), cy: wy(dy), r: 3.0, fill: '#7c8492' }, furnGroup);
    svgEl('circle', { cx: wx(8.98), cy: wy(dy), r: 3.0, fill: '#7c8492' }, furnGroup);
  }
  textWorld(furnGroup, 7.8, 3.8, '运维区', { fill: '#5b6370', 'font-size': '7.5', 'font-weight': '800' });
  svgEl('circle', { cx: wx(9.55), cy: wy(5.75), r: 5.2, fill: '#4e9b47', stroke: '#252832', 'stroke-width': 1 }, furnGroup);

  // North End: TWO Vertical (N-S) 3x2 Desk Banks, Wuhan Table, NE Office, Corner TV
  for (const bx of [1.80, 4.70]) {
    rectWorld(furnGroup, bx - 0.66, 25.35, bx + 0.66, 28.35, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.1, rx: 1 });
    lineWorld(furnGroup, bx, 25.38, bx, 28.32, { stroke: '#6fa9a4', 'stroke-width': 1.6 });
    for (const sy of [26.35, 27.35]) {
      lineWorld(furnGroup, bx - 0.65, sy, bx + 0.65, sy, { stroke: '#d6dce6', 'stroke-width': 0.9 });
    }
    for (const dy of [25.85, 26.85, 27.85]) {
      svgEl('circle', { cx: wx(bx - 0.92), cy: wy(dy), r: 2.8, fill: '#646b78' }, furnGroup);
      svgEl('circle', { cx: wx(bx + 0.92), cy: wy(dy), r: 2.8, fill: '#646b78' }, furnGroup);
    }
  }
  rectWorld(furnGroup, -2.22, 26.02, -1.08, 28.18, { fill: '#686e7a', stroke: '#252832', 'stroke-width': 1, rx: 3 });
  rectWorld(furnGroup, 6.70, 26.98, 7.90, 27.62, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1 });
  rectWorld(furnGroup, 8.50, 27.85, 9.98, 28.10, { fill: '#252832', rx: 1 });

  // 5) Main 6 Rows (A..F): Row Highlight Halos + Plant Cabinets + Group Headers + 60 Interactive Seats!
  const rowHighlightGroup = svgEl('g', { 'pointer-events': 'none' }, svg);
  const rowHighlightNodes = new Map();
  const groupBadgeNodes = new Map();
  const seatsGroup = svgEl('g', { class: 'fp-seats' }, svg);
  const seatNodes = new Map();

  for (const grp of GROUPS_META) {
    const ry = ROW_YS[grp.rowIdx];
    // Glowing row highlight halo (hidden unless this group is active!)
    const halo = rectWorld(rowHighlightGroup, 0.20, ry - 1.18, 9.65, ry + 1.18, {
      fill: 'rgba(225, 29, 72, 0.12)',
      stroke: '#e11d48',
      'stroke-width': 2.4,
      rx: 5,
      opacity: 0,
    });
    rowHighlightNodes.set(grp.code, halo);

    // White low cabinet + 3 green pothos dots
    rectWorld(seatsGroup, 2.32, ry - 0.78, 2.80, ry + 0.78, { fill: '#ffffff', stroke: '#252832', 'stroke-width': 1.1 });
    for (const po of [-0.46, 0, 0.46]) {
      svgEl('circle', { cx: wx(2.56), cy: wy(ry + po), r: 3.0, fill: '#4fa346' }, seatsGroup);
    }
    // Group Badge on corridor side (e.g., "A 瞿栋组")
    const badgeG = svgEl('g', { 'pointer-events': 'none' }, seatsGroup);
    const badgeRect = rectWorld(badgeG, 0.35, ry - 0.50, 2.15, ry + 0.50, {
      fill: '#252832',
      rx: 3,
    });
    textWorld(badgeG, 1.25, ry, `${grp.code} ${grp.name}`, {
      fill: '#ffffff',
      'font-size': '7.6',
      'font-weight': '800',
    });
    groupBadgeNodes.set(grp.code, badgeRect);

    // Desk frame & teal center divider
    rectWorld(seatsGroup, 2.85, ry - 0.78, 9.35, ry + 0.78, {
      fill: '#ffffff',
      stroke: '#252832',
      'stroke-width': 1.2,
      rx: 2,
    });
    lineWorld(seatsGroup, 2.88, ry, 9.32, ry, { stroke: '#6fa9a4', 'stroke-width': 1.6 });
  }

  for (const seat of ALL_SEATS) {
    const g = svgEl('g', { class: 'fp-seat-cell', 'data-seat': seat.id, 'data-group': seat.groupCode }, seatsGroup);
    const y0 = seat.side === 'S' ? seat.rowY - 0.76 : seat.rowY + 0.03;
    const y1 = seat.side === 'S' ? seat.rowY - 0.03 : seat.rowY + 0.76;
    const rectAttrs = {
      fill: seat.roleMeta.bg,
      stroke: seat.isOwner ? '#d94b3d' : seat.roleMeta.border,
      'stroke-width': seat.isOwner ? 1.8 : 0.9,
      rx: 1.5,
    };
    if (seat.roleMeta.dashed) {
      rectAttrs['stroke-dasharray'] = '2.5 1.5';
    }
    const rEl = rectWorld(g, seat.bx - 0.61, y0, seat.bx + 0.61, y1, rectAttrs);
    const midY = (y0 + y1) * 0.5;
    textWorld(g, seat.bx, midY + 0.14, seat.name, {
      fill: seat.roleMeta.text,
      'font-size': '6.3',
      'font-weight': '800',
    });
    textWorld(g, seat.bx, midY - 0.21, seat.id, {
      fill: seat.roleMeta.text,
      opacity: '0.78',
      'font-size': '4.8',
      'font-weight': '700',
    });

    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onSelectSeat) onSelectSeat(seat);
    });
    seatNodes.set(seat.id, { g, rEl, seat });
  }

  // 6) Clickable Landmark Badges
  const labelGroup = svgEl('g', {}, svg);
  const zones = [
    { spot: 'hangbaole', x: 3.6, y: 1.0, text: '🚩夯爆了门', color: '#c43b2e' },
    { spot: 'pantry', x: 3.7, y: 4.1, text: '☕茶水间', color: '#7a5a3a' },
    { spot: 'doorSouth', x: -0.88, y: 6.2, text: '🚪南门', color: '#15803d' },
    { spot: 'doorMid', x: -1.15, y: 19.0, text: '🚪中门', color: '#15803d' },
    { spot: 'wuhan', x: -1.55, y: 27.1, text: '武汉会议室', color: '#b53b39' },
    { spot: 'tvcorner', x: 9.2, y: 26.9, text: '📺TV区', color: '#252832' },
  ];
  for (const z of zones) {
    const g = svgEl('g', { class: 'fp-zone-chip', 'data-spot': z.spot }, labelGroup);
    const w = z.text.length * 7.2 + 10;
    svgEl(
      'rect',
      {
        x: wx(z.x) - w / 2,
        y: wy(z.y) - 7.5,
        width: w,
        height: 15,
        rx: 3,
        fill: 'rgba(255,255,255,0.94)',
        stroke: z.color,
        'stroke-width': 1.1,
      },
      g
    );
    textWorld(g, z.x, z.y, z.text, { fill: z.color, 'font-size': '8', 'font-weight': '800' });
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onJumpSpot) onJumpSpot(z.spot);
    });
  }

  // Compass badge
  const comp = svgEl('g', { 'pointer-events': 'none' }, svg);
  svgEl('circle', { cx: 24, cy: 24, r: 10.5, fill: '#fff', stroke: '#252832', 'stroke-width': 1.2 }, comp);
  svgEl('polygon', { points: '24,15 27,23 24,21 21,23', fill: '#d94b3d' }, comp);
  const nt = svgEl('text', { x: 24, y: 31, 'text-anchor': 'middle', 'font-size': '7', 'font-weight': '900', fill: '#252832' }, comp);
  nt.textContent = 'N';

  // 7) Dual-Door Guided Route Overlays (Both South Door & Mid Door -> Seat!) & Live Camera Marker
  const routeSecondaryEl = svgEl(
    'polyline',
    {
      points: '',
      fill: 'none',
      stroke: '#0284c7',
      'stroke-width': 2.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '5 4',
      class: 'fp-route-line',
      opacity: 0,
      'pointer-events': 'none',
    },
    svg
  );
  const routePrimaryEl = svgEl(
    'polyline',
    {
      points: '',
      fill: 'none',
      stroke: '#16a34a',
      'stroke-width': 3.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '6 4',
      class: 'fp-route-line',
      opacity: 0,
      'pointer-events': 'none',
    },
    svg
  );
  const routeSecDot = svgEl(
    'circle',
    { cx: wx(0.25), cy: wy(19.0), r: 4.0, fill: '#0284c7', stroke: '#fff', 'stroke-width': 1.4, opacity: 0, 'pointer-events': 'none' },
    svg
  );
  const routePriDot = svgEl(
    'circle',
    { cx: wx(0.25), cy: wy(6.2), r: 4.6, fill: '#16a34a', stroke: '#fff', 'stroke-width': 1.6, opacity: 0, 'pointer-events': 'none' },
    svg
  );

  const markerGroup = svgEl('g', { class: 'fp-marker', 'pointer-events': 'none' }, svg);
  const cone = svgEl(
    'path',
    { d: 'M 0 0 L -13 -26 A 29 29 0 0 1 13 -26 Z', fill: 'rgba(45, 102, 190, 0.25)', stroke: 'rgba(45, 102, 190, 0.65)', 'stroke-width': 1 },
    markerGroup
  );
  svgEl('circle', { cx: 0, cy: 0, r: 4.8, fill: '#2d66be', stroke: '#ffffff', 'stroke-width': 1.8 }, markerGroup);

  // Click empty floor -> teleport
  svg.addEventListener('click', (e) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const bx = MIN_X + (sx - PAD) / SCALE;
    const by = MAX_Y - (sy - PAD) / SCALE;
    if (bx >= -3.1 && bx <= 10.2 && by >= 0.0 && by <= 28.7 && onTeleport) {
      onTeleport(bx, by);
    }
  });

  container.innerHTML = '';
  container.appendChild(svg);

  function updateMarker(bx, by, dirX, dirY, showCone = true) {
    const cx = wx(Math.max(MIN_X, Math.min(MAX_X, bx)));
    const cy = wy(Math.max(MIN_Y, Math.min(MAX_Y, by)));
    const angleDeg = (Math.atan2(dirX, dirY) * 180) / Math.PI;
    markerGroup.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`);
    cone.style.display = showCone ? 'block' : 'none';
  }

  function setSelection(selectedSeatId, activeGroupCode) {
    for (const [code, halo] of rowHighlightNodes.entries()) {
      const isAct = code === activeGroupCode;
      halo.setAttribute('opacity', isAct ? '1' : '0');
      const bRect = groupBadgeNodes.get(code);
      if (bRect) bRect.setAttribute('fill', isAct ? '#e11d48' : '#252832');
    }
    for (const [id, { g, rEl, seat }] of seatNodes.entries()) {
      const isSelected = id === selectedSeatId;
      const inGroup = !activeGroupCode || seat.groupCode === activeGroupCode;
      g.style.opacity = inGroup || isSelected ? '1' : '0.24';
      rEl.setAttribute('stroke', isSelected ? '#e11d48' : seat.isOwner ? '#d94b3d' : seat.roleMeta.border);
      rEl.setAttribute('stroke-width', isSelected ? '2.6' : seat.isOwner ? '1.6' : '0.9');
    }
  }

  function setRoutePaths(routes) {
    if (!routes || routes.length === 0) {
      routePrimaryEl.setAttribute('opacity', '0');
      routeSecondaryEl.setAttribute('opacity', '0');
      routePriDot.setAttribute('opacity', '0');
      routeSecDot.setAttribute('opacity', '0');
      return;
    }
    const pri = routes.find((r) => r.primary) || routes[0];
    const sec = routes.find((r) => !r.primary);

    if (pri && pri.waypoints && pri.waypoints.length >= 2) {
      const pts = pri.waypoints.map(([bx, by]) => `${wx(bx).toFixed(1)},${wy(by).toFixed(1)}`).join(' ');
      routePrimaryEl.setAttribute('points', pts);
      routePriDot.setAttribute('cx', wx(pri.waypoints[0][0]).toFixed(1));
      routePriDot.setAttribute('cy', wy(pri.waypoints[0][1]).toFixed(1));
      routePrimaryEl.setAttribute('opacity', '1');
      routePriDot.setAttribute('opacity', '1');
    } else {
      routePrimaryEl.setAttribute('opacity', '0');
      routePriDot.setAttribute('opacity', '0');
    }

    if (sec && sec.waypoints && sec.waypoints.length >= 2) {
      const pts = sec.waypoints.map(([bx, by]) => `${wx(bx).toFixed(1)},${wy(by).toFixed(1)}`).join(' ');
      routeSecondaryEl.setAttribute('points', pts);
      routeSecDot.setAttribute('cx', wx(sec.waypoints[0][0]).toFixed(1));
      routeSecDot.setAttribute('cy', wy(sec.waypoints[0][1]).toFixed(1));
      routeSecondaryEl.setAttribute('opacity', '0.88');
      routeSecDot.setAttribute('opacity', '1');
    } else {
      routeSecondaryEl.setAttribute('opacity', '0');
      routeSecDot.setAttribute('opacity', '0');
    }
  }

  return { updateMarker, setSelection, setRoutePaths };
}
