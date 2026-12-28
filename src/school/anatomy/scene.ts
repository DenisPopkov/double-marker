import * as T from 'three';
import { group, studio, norm, map, frameCamera, corners, type Point } from '../models/world';
import { instrument } from './model';
import { catalog, pieces, type Part, type Perspective } from './instrument';
export const spots: Record<Part, Point> = {
  body: [-0.98, -0.342, 0],
  neck: [-0.11, 5.02, -0.076],
  plate: [0, 1.936, -0.495],
  rod: [0, 4.114, 0.018],
  board: [0, 3.344, 0.119],
  frets: [0.133, 2.294, 0.128],
  guard: [-0.5, 0.866, 0.038],
  buttons: [-0.953, 3.401, -0.214],
  strings: [0.056, 2.586, 0.17],
  tuners: [-0.248, 7.306, 0.05],
  nut: [0, 6.49, 0.151],
  bridge: [-0.32, -0.17, 0.06],
  saddles: [0.104, -0.036, 0.16],
  single: [-0.116, 1.419, 0.147],
  humbucker: [-0.082, 0.378, 0.161],
  selector: [0.786, 0.883, 0.216],
  volume: [0.73, 0.37, 0.23],
  tone: [0.935, -0.078, 0.23],
  wires: [0.495, 0.93, -0.134],
  jack: [0.58, -0.706, 0.096],
};
const rad = (n: number) => (n * Math.PI) / 180;
export type Callbacks = {
  choose: (p: Part) => void;
  turn: (yaw: number, tilt: number) => void;
  mark: (x: number, y: number, hidden: boolean) => void;
};
export function mountModel(canvas: HTMLCanvasElement, pick: Callbacks) {
  const world = studio(canvas, '#131721', render);
  const { scene, camera } = world;
  const bg = map(768, 768, (c, w, h) => {
    const f = c.createRadialGradient(w * 0.36, h * 0.48, 30, w * 0.4, h * 0.48, w * 0.69);
    f.addColorStop(0, '#323947');
    f.addColorStop(1, '#13171f');
    c.fillStyle = f;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 32)
      for (let j = 0; j < h; j += 32) {
        c.fillStyle = '#c4cae421';
        c.fillRect(i, j, 1.25, 1.25);
      }
  });
  scene.background = bg;
  const hand = group(scene),
    pose = group(hand),
    tilt = group(pose),
    root = group(tilt);
  const backlight = new T.DirectionalLight(0xa2d7ff, 1.12);
  backlight.position.set(3.22, -3.66, 2.63);
  scene.add(backlight);
  world.sun.position.set(-2.3, 6, 6.4);
  world.sun.shadow.normalBias = 0.003;
  world.sun.shadow.bias = -0.00007;
  world.renderer.toneMappingExposure = 0.94;
  scene.environmentIntensity = 0.91;
  camera.fov = 19;
  camera.updateProjectionMatrix();
  const blocks = instrument(root);
  root.updateMatrixWorld(true);
  const bounds = Object.fromEntries(
    pieces.map((k) => [k, corners(new T.Box3().setFromObject(blocks[k]))]),
  ) as Record<Part, T.Vector3[]>;
  let state: Perspective | undefined;
  let ready: Part[] = [];
  function render() {
    if (!state) return;
    const { part, distance, left, view, yaw } = state;
    const near = view !== 'whole',
      single = view === 'alone';
    const wide = camera.aspect >= 1.04;
    ready = [];
    const angle = wide ? -69 : 9;
    const lengthwise = ['board', 'frets', 'neck', 'strings', 'rod', 'tuners', 'buttons'].includes(part);
    pose.rotation.z = rad(!near || lengthwise ? angle : wide ? -20 : 7);
    hand.scale.x = left ? -1 : 1;
    tilt.rotation.set(rad(state.tilt), rad(yaw), 0, 'XYZ');
    root.position.y = -3.38;
    for (const k of pieces) {
      const node = blocks[k];
      node.visible = single ? k === part : !state.hidden.includes(k);
      if (node.visible) ready.push(k);
      node.position.set(...catalog[k].offset).multiplyScalar(single ? 0 : distance / 100);
    }
    hand.updateMatrixWorld(true);
    const points = (near ? [part] : ready).flatMap((k) =>
      bounds[k].map((p) => p.clone().applyMatrix4(blocks[k].matrixWorld)),
    );
    const box = new T.Box3().setFromPoints(points);
    const target = box.getCenter(new T.Vector3());
    if (near && !single) {
      const minimum =
        part === 'nut' || part === 'tone' || part === 'volume' || part === 'selector' || part === 'jack'
          ? 0.705
          : 1.24;
      points.push(
        target.clone().add(new T.Vector3(minimum, minimum * 0.64, 0)),
        target.clone().sub(new T.Vector3(minimum, minimum * 0.64, 0)),
      );
    }
    frameCamera(camera, points, target, new T.Vector3(0, 0, 1), near ? (single ? 1.29 : 1.26) : 1.06);
    const anchor = new T.Vector3(...spots[part]).applyMatrix4(blocks[part].matrixWorld).project(camera);
    pick.mark(
      50 * (1 + anchor.x),
      50 * (1 - anchor.y),
      single || Math.abs(anchor.y) > 0.97 || Math.abs(anchor.x) > 0.97,
    );
    world.paint();
  }
  const target = (x: number, y: number) => {
    const hits = world.pick(
      x,
      y,
      ready.map((k) => blocks[k]),
    );
    let o: T.Object3D | null = hits[0]?.object;
    while (o && !o.userData.part) o = o.parent;
    return o?.userData.part as Part | undefined;
  };
  let start: { id: number; x: number; y: number; a: number; b: number; changed: boolean } | undefined;
  const down = (e: PointerEvent) => {
    if (!state || e.button !== 0 || start) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY, a: state.yaw, b: state.tilt, changed: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!start) {
      if (e.pointerType === 'mouse') canvas.style.cursor = target(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    if (start.id !== e.pointerId || !state) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!start.changed && Math.hypot(dx, dy) < 5) return;
    start.changed = true;
    canvas.style.cursor = 'grabbing';
    const yaw =
      T.MathUtils.euclideanModulo(start.a + Math.round(dx * 0.63) * (state.left ? -1 : 1) + 180, 360) - 180;
    pick.turn(yaw, norm(start.b + Math.round(dy * 0.37), -55, 55));
  };
  const end = (e: PointerEvent) => {
    if (start?.id !== e.pointerId) return;
    if (!start.changed && e.type === 'pointerup') {
      const p = target(e.clientX, e.clientY);
      if (p) pick.choose(p);
    }
    start = undefined;
    canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(k, end);
  return {
    update(p: Perspective) {
      state = p;
      render();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
        canvas.removeEventListener(k, end);
      bg.dispose();
      world.dispose();
    },
  };
}
