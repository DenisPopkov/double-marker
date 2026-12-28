import * as T from 'three';
import {
  box,
  disc,
  group,
  map,
  mesh,
  noise,
  ring,
  surface,
  tube,
  type Point,
  type Paint,
} from '../models/world';
import {
  body,
  head,
  guard,
  strings,
  boardHalf,
  fretY,
  startOfBoard,
  crown,
  scale,
  dotFrets,
  fretCount,
  pickupCenters,
  pots,
  cableX,
  hardware,
  pieces,
  type Outline,
  type Part,
} from './instrument';

type Holder = T.Object3D;
function outline(points: Outline) {
  const shape = new T.Shape();
  shape.moveTo(...(points[0] as [number, number]));
  for (const p of points.slice(1)) {
    if (p.length === 2) shape.lineTo(...p);
    else shape.bezierCurveTo(...p);
  }
  shape.closePath();
  return shape;
}
function slot(x: number, y: number, w: number, h: number, r: number) {
  const p = new T.Path();
  const l = x - w / 2,
    b = y - h / 2,
    a = x + w / 2,
    t = y + h / 2;
  p.moveTo(l + r, b);
  p.lineTo(a - r, b);
  p.quadraticCurveTo(a, b, a, b + r);
  p.lineTo(a, t - r);
  p.quadraticCurveTo(a, t, a - r, t);
  p.lineTo(l + r, t);
  p.quadraticCurveTo(l, t, l, t - r);
  p.lineTo(l, b + r);
  p.quadraticCurveTo(l, b, l + r, b);
  p.closePath();
  return p;
}
function cut(g: Holder, s: T.Shape, z: number, depth: number, p: Paint, b = 0.003) {
  const geo = new T.ExtrudeGeometry(s, {
    depth: depth - 2 * b,
    steps: 1,
    curveSegments: 22,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: b > 0.016 ? 6 : 2,
    bevelEnabled: b > 0,
  });
  return mesh(g, geo, p, [0, 0, z + b]);
}
function timber(base: string, seed: number, contrast = 0.26, red = false) {
  const tex = map(512, 1024, (ctx, w, h) => {
    const rand = noise(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const x = w * rand(),
        rough = rand() * 1.3 + 0.12;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 8) {
        const at =
          x + Math.sin(0.011 * y + x * 0.033) * 4 + Math.sin(0.021 * y + 0.052 * x) * 1.4 + rand() * 0.55;
        ctx.lineTo(at, y);
      }
      ctx.lineWidth = rough;
      ctx.strokeStyle =
        rand() > 0.43
          ? 'rgba(255,205,128,' + rand() * contrast + ')'
          : 'rgba(36,10,7,' + rand() * contrast + ')';
      ctx.stroke();
    }
    if (red) {
      for (let y = -20; y < h + 30; y += 9 + rand() * 15) {
        const fill = ctx.createLinearGradient(0, y - 12, 0, y + 13);
        fill.addColorStop(0, '#48080000');
        fill.addColorStop(0.5, '#570a0933');
        fill.addColorStop(1, '#fb793200');
        ctx.fillStyle = fill;
        ctx.fillRect(0, y - 12, w, 26);
      }
      ctx.save();
      ctx.translate(w * 0.49, h * 0.44);
      ctx.scale(1, 1.67);
      const glow = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.58);
      glow.addColorStop(0, '#ff891673');
      glow.addColorStop(0.55, '#ce150936');
      glow.addColorStop(0.83, '#520304bb');
      glow.addColorStop(1, '#260408ee');
      ctx.fillStyle = glow;
      ctx.fillRect(-w, -h, 2 * w, 2 * h);
      ctx.restore();
    }
  });
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.repeat.set(red ? 1 / 3.56 : 1.37, red ? 1 / 4.88 : 0.42);
  tex.offset.set(0.5, red ? 0.277 : 0.21);
  return tex;
}
function backProfile() {
  const pts: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const n = 46,
    steps = 38;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      y = startOfBoard - 0.01 + (scale + 0.07 - startOfBoard) * t;
    const heel = 1 - Math.min(1, Math.max(0, (y - 2.32) / 0.49));
    const width = boardHalf(y);
    const deep = 0.193 - 0.032 * t + 0.016 * heel;
    for (let j = 0; j <= n; j++) {
      const a = -Math.PI / 2 + (j * Math.PI) / n;
      const x = Math.sin(a) * width;
      const z = 0.044 - deep * Math.cos(a) ** (0.82 - heel * 0.65);
      pts.push(x, y, z);
      uv.push(x, y);
      if (j > 0 && i > 0) {
        const d = i * (n + 1) + j,
          v = d - n - 1;
        index.push(v - 1, d - 1, d, v - 1, d, v);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
function boardShape() {
  const pts: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const n = 22;
  for (const y of [startOfBoard, scale]) {
    for (let j = 0; j <= n; j++) {
      const x = ((j / n) * 2 - 1) * boardHalf(y);
      pts.push(x, y, 0.116 + crown(x));
      uv.push(x, y);
    }
    pts.push(boardHalf(y), y, 0.042, -boardHalf(y), y, 0.042);
    uv.push(0.1, y, 0, y);
    if (y > startOfBoard) {
      for (let i = 0; i < n + 3; i++) {
        const j = (i + 1) % (n + 3);
        indices.push(i, j, j + n + 3, i, j + n + 3, i + n + 3);
        if (i < n + 1) indices.push(n + 2, i, i + 1, 2 * n + 5, i + n + 4, i + n + 3);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
export function instrument(parent: Holder) {
  const units = Object.fromEntries(
    pieces.map((p) => {
      const g = group(parent);
      g.userData.part = p;
      return [p, g];
    }),
  ) as Record<Part, T.Group>;
  const metal = surface('#d8dde1', 0.205, 0.89);
  const brushed = surface('#a7afb6', 0.37, 0.79);
  const brass = surface('#e4b36e', 0.31, 0.76);
  const ebony = surface('#18191e', 0.29, 0.12);
  const chalk = surface('#fff5d2', 0.31, 0.01);
  const graphite = surface('#101015', 0.84);
  const pearl = surface('#fffce2', 0.29, 0.16);
  const maple = surface('#fff7e5', 0.45, 0, { map: timber('#db994f', 89, 0.22), side: T.DoubleSide });
  const rose = surface('#dccab0', 0.61, 0, { map: timber('#462119', 413, 0.225), side: T.DoubleSide });
  const lacquer = new T.MeshPhysicalMaterial({
    color: '#f35c44',
    map: timber('#e25b31', 871, 0.086, true),
    clearcoat: 0.86,
    clearcoatRoughness: 0.17,
    roughness: 0.35,
    metalness: 0.08,
  });
  const blackBack = surface('#491016', 0.28, 0.12);
  function screw(g: Holder, x: number, y: number, z: number, r = 0.022, dir = 1) {
    disc(g, r, 0.008, [x, y, z], brushed, 'z', r * 0.93, 16);
    const turn = box(g, [r * 1.51, r * 0.236, 0.002], [x, y, z + 0.004 * dir], graphite, 0, false);
    turn.rotation.z = Math.sin(x * 58 + y * 22) * 2.64;
  }
  const art = outline(body);
  pickupCenters.forEach((y, i) => art.holes.push(slot(0, y, 0.918, i === 0 ? 0.49 : 0.334, 0.077)));
  art.holes.push(slot(0.815, 0.44, 0.557, 1.405, 0.238));
  art.holes.push(slot(0.631, -0.704, 0.366, 0.282, 0.1));
  cut(units.body, art, -0.34, 0.34, lacquer, 0.029);
  cut(units.body, outline(body), -0.443, 0.133, blackBack, 0.038);
  // Routed recesses and copper foil under the guard.
  for (const [i, y] of pickupCenters.entries()) {
    box(units.body, [0.86, i === 0 ? 0.441 : 0.31, 0.03], [0, y, -0.285], graphite, 0.014);
  }
  box(units.body, [0.453, 1.31, 0.024], [0.818, 0.422, -0.29], surface('#894425', 0.4, 0.51), 0.011);
  for (const [x, y] of [
    [-0.946, 3.303],
    [-0.026, -1.274],
  ]) {
    const k = y > 0 ? 1 : -1;
    disc(units.buttons, 0.078, 0.038, [x, y, -0.216], ebony);
    disc(units.buttons, 0.042, 0.096, [x, y + 0.046 * k, -0.216], metal);
    disc(units.buttons, 0.09, 0.036, [x, y + 0.101 * k, -0.216], metal);
    disc(units.buttons, 0.03, 0.041, [x, y + 0.107 * k, -0.216], graphite);
  }
  // Heel joint, mounting plate and slot for the truss rod.
  mesh(units.neck, backProfile(), maple, [0, 0, 0]);
  box(units.neck, [0.528, 0.601, 0.163], [0, 1.977, -0.033], maple, 0.023);
  box(units.plate, [0.498, 0.625, 0.033], [0, 2.005, -0.467], metal, 0.016);
  for (const x of [-0.18, 0.18])
    for (const y of [1.778, 2.231]) {
      screw(units.plate, x, y, -0.489, 0.036, -1);
      disc(units.plate, 0.018, 0.398, [x, y, -0.258], brushed, 'z', 0.016);
    }
  cut(units.neck, outline(head), -0.174, 0.176, maple, 0.009);
  box(units.neck, [0.375, 0.245, 0.178], [0, 6.48, -0.057], maple, 0.056);
  disc(units.rod, 0.029, 4.66, [0, 4.21, -0.013], brushed);
  box(units.rod, [0.07, 4.59, 0.027], [0, 4.171, 0.022], brass, 0.004);
  disc(units.rod, 0.046, 0.12, [0, 6.515, -0.013], metal);
  disc(units.rod, 0.029, 0.124, [0, 6.52, -0.013], graphite, 'y', 0.028, 6);
  mesh(units.board, boardShape(), rose, [0, 0, 0]);
  for (const n of dotFrets) {
    const y = (fretY(n - 1) + fretY(n)) / 2;
    for (const x of n === 12 ? [-0.114, 0.114] : [0]) {
      disc(units.board, 0.033, 0.004, [x, y, 0.116 + crown(x)], pearl, 'z', 0.033, 24);
      disc(units.board, 0.009, 0.009, [-boardHalf(y), y + x * 0.334, 0.073], chalk, 'x', 0.009, 12);
    }
  }
  for (let n = 1; n <= fretCount; n++) {
    const y = fretY(n);
    const pts: Point[] = Array.from({ length: 7 }, (_, i) => {
      const x = (i / 3 - 1) * (boardHalf(y) - 0.008);
      return [x, y, 0.115 + crown(x)];
    });
    tube(units.frets, pts, 0.0118, metal, 9);
  }
  box(units.nut, [0.424, 0.041, 0.106], [0, scale + 0.02, 0.097], chalk, 0.004);
  for (const [i, s] of strings.entries()) {
    const x = s.keyX,
      y = s.keyY,
      d = Math.sign(x);
    const m = units.tuners;
    disc(m, 0.075, 0.023, [x, y, 0.015], metal, 'z');
    disc(m, 0.058, 0.041, [x, y, 0.033], brushed, 'z', 0.06, 6);
    disc(m, 0.037, 0.124, [x, y, 0.065], metal, 'z');
    disc(m, 0.043, 0.019, [x, y, 0.124], metal, 'z');
    disc(m, 0.035, 0.053, [x, y, 0.079], brass, 'z');
    disc(m, 0.095, 0.091, [x, y, -0.218], brushed, 'z');
    box(m, [0.162, 0.204, 0.078], [x, y, -0.209], metal, 0.022);
    disc(m, 0.031, 0.25, [x + d * 0.138, y, -0.216], brushed, 'x');
    box(m, [0.085, 0.191, 0.131], [x + d * 0.281, y, -0.216], metal, 0.039);
    disc(m, 0.029, 0.064, [x + d * 0.302, y, -0.216], brushed, 'x');
    disc(units.bridge, 0.05, 0.041, [s.bridge, -0.192, -0.444], metal, 'z');
    disc(units.bridge, 0.028, 0.043, [s.bridge, -0.192, -0.447], graphite, 'z');
    const z = 0.167 + crown(s.bridge),
      fy = -s.comp;
    const saddle = units.saddles;
    box(saddle, [0.096, 0.185, 0.068], [s.bridge, fy - 0.047, z - 0.049], metal, 0.009);
    disc(saddle, 0.023, 0.092, [s.bridge, fy, z - 0.025], brushed, 'x');
    disc(saddle, 0.014, 0.213, [s.bridge, -0.219, 0.062], metal);
    for (const dx of [-0.03, 0.03]) {
      disc(saddle, 0.009, 0.088, [s.bridge + dx, fy - 0.049, z - 0.078], graphite, 'z', 0.009, 6);
    }
    screw(units.bridge, s.bridge, -0.276, 0.099, 0.019);
    const gauge = Math.max(0.0025, s.gauge * 0.000127);
    const ny = 0.145 + crown(s.nut);
    const route: Point[] = [
      [s.bridge, -0.192, -0.454],
      [s.bridge, -0.192, 0.058],
      [s.bridge, fy, z],
      [s.nut, scale, ny],
      [s.nut, scale + 0.032, ny],
      [x - d * 0.038, y, 0.094],
    ];
    const steel = i < 3 ? brushed : metal;
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1],
        b = route[j];
      const v = new T.Vector3(...b).sub(new T.Vector3(...a));
      const center = a.map((t, k) => (t + b[k]) / 2) as Point;
      const wire = disc(units.strings, gauge, v.length() + 0.0005, center, steel, 'y', gauge, 8);
      wire.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    }
    for (let j = 0; j < 2; j++)
      ring(units.strings, 0.038, gauge, [x, y, 0.086 + j * (2 * gauge + 0.001)], steel);
  }
  box(units.bridge, [0.777, 0.432, 0.039], [0, -0.102, 0.026], brushed, 0.013);
  box(units.bridge, [0.724, 0.055, 0.094], [0, -0.278, 0.065], metal, 0.008);
  for (const x of [-0.35, 0.35]) for (const y of [0.058, -0.249]) screw(units.bridge, x, y, 0.051, 0.021);
  const sheet = outline(guard);
  pickupCenters.forEach((y, i) => sheet.holes.push(slot(0, y, 0.727, i === 0 ? 0.397 : 0.207, 0.046)));
  cut(units.guard, sheet, 0.003, 0.018, ebony, 0.003);
  cut(units.guard, sheet, 0.022, 0.013, surface('#efe9cb', 0.36), 0.005);
  for (const [x, y] of hardware) screw(units.guard, x, y, 0.039);
  const wind = surface('#a74a1f', 0.4, 0.64);
  for (const [i, y] of pickupCenters.entries()) {
    const g = i === 0 ? units.humbucker : units.single;
    box(g, [0.867, 0.142, 0.026], [0, y, -0.127], brushed, 0.008);
    for (const dx of [-0.4, 0.4]) screw(g, dx, y, 0.042, 0.022);
    for (const offset of i > 0 ? [0] : [-0.089, 0.089]) {
      const yy = y + offset;
      box(g, [0.664, 0.148, 0.15], [0, yy, -0.04], wind, 0.017);
      box(g, [0.699, 0.181, 0.086], [0, yy, 0.064], i > 0 ? pearl : ebony, 0.027);
      for (let j = 0; j < 6; j++) {
        const x = cableX(j, yy);
        disc(g, 0.024, 0.13, [x, yy, 0.047], metal, 'z', 0.024, 22);
        if (offset < 0) screw(g, x, yy, 0.114, 0.027);
      }
    }
  }
  const selector = group(units.selector, [0.766, 0.828, 0.046]);
  selector.rotation.z = -0.61;
  box(selector, [0.053, 0.52, 0.012], [0, 0, 0], graphite, 0.006);
  box(selector, [0.135, 0.546, 0.222], [0, 0, -0.146], brushed, 0.009);
  box(selector, [0.029, 0.046, 0.179], [0, 0.05, 0.078], metal, 0.005);
  box(selector, [0.091, 0.116, 0.142], [0, 0.05, 0.186], chalk, 0.03);
  for (const y of [-0.29, 0.29]) screw(selector, 0, y, 0);
  pots.forEach(([x, y], i) => {
    const g = i ? units.tone : units.volume;
    disc(g, 0.118, 0.157, [x, y, -0.128], brass, 'z');
    disc(g, 0.033, 0.183, [x, y, 0.042], metal, 'z');
    disc(g, 0.131, 0.036, [x, y, 0.083], chalk, 'z');
    disc(g, 0.098, 0.128, [x, y, 0.157], chalk, 'z', 0.087);
    ring(g, 0.075, 0.006, [x, y, 0.222], brass);
    for (let n = 0; n < 11; n++) {
      const a = (n * Math.PI) / 6 + 0.52;
      disc(
        g,
        n === 10 ? 0.011 : 0.006,
        0.004,
        [x + 0.114 * Math.cos(a), y + 0.114 * Math.sin(a), 0.104],
        graphite,
        'z',
        n === 10 ? 0.011 : 0.006,
        9,
      );
    }
    box(g, [0.01, 0.041, 0.01], [x, y + 0.045, 0.223], graphite, 0.003);
  });
  box(units.tone, [0.083, 0.136, 0.053], [0.786, -0.034, -0.17], surface('#df640c', 0.49), 0.016);
  const insert = group(units.jack, [0.601, -0.726, 0.012]);
  insert.rotation.z = -0.998;
  const socket = disc(insert, 0.158, 0.043, [0, 0, 0.016], metal, 'z');
  socket.scale.z = 1.93;
  for (const y of [-0.241, 0.241]) screw(insert, 0, y, 0.041);
  disc(insert, 0.123, 0.006, [0, 0, 0.04], ebony, 'z').scale.z = 1.59;
  const barrel = group(insert);
  barrel.rotation.x = -0.64;
  disc(barrel, 0.09, 0.269, [0, 0, -0.071], metal, 'z');
  disc(barrel, 0.084, 0.062, [0, 0, 0.064], brushed, 'z', 0.086, 6);
  disc(barrel, 0.055, 0.032, [0, 0, 0.107], ebony, 'z');
  ring(barrel, 0.052, 0.012, [0, 0, 0.125], metal);
  ring(barrel, 0.039, 0.006, [0, 0, 0.125], brass);
  for (const [i, y] of pickupCenters.entries()) {
    tube(
      units.wires,
      [
        [0.16, y, -0.127],
        [0.42, y, -0.185],
        [0.53, y - 0.012, -0.191],
        [0.72 + i * 0.042, 0.75, -0.19],
      ],
      0.012,
      i === 0 ? '#b42917' : i === 1 ? '#c59031' : '#222325',
      22,
    );
  }
  for (const k of [0, 1]) {
    tube(
      units.wires,
      [
        [0.81, 0.828, -0.13],
        [0.692 + k * 0.047, 0.621, -0.22],
        [0.71, 0.37, -0.163],
        [0.922, -0.076, -0.151],
        [0.98 + k * 0.027, -0.46, -0.238],
        [0.61, -0.73, -0.153],
      ],
      0.014,
      k ? '#dd9b3b' : '#21272e',
      30,
    );
  }
  return units;
}
