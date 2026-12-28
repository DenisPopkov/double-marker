import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type Point = [number, number, number];
export type Paint = T.Material | string | number;
export const norm = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export function noise(seed = 713) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function surface(
  color: T.ColorRepresentation,
  roughness = 0.58,
  metalness = 0,
  extra: T.MeshStandardMaterialParameters = {},
) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}
export function tint(color: T.ColorRepresentation) {
  return new T.MeshBasicMaterial({ color });
}
export function group(parent: T.Object3D, at: Point = [0, 0, 0]) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(...at);
  return g;
}
export function mesh(parent: T.Object3D, geo: T.BufferGeometry, paint: Paint, at: Point, cast = true) {
  const item = new T.Mesh(geo, typeof paint === 'object' ? paint : surface(paint));
  item.position.set(...at);
  item.castShadow = cast;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}
export function box(parent: T.Object3D, size: Point, at: Point, paint: Paint, r = 0, cast = true) {
  const g = r > 0 ? new RoundedBoxGeometry(...size, r > 0.06 ? 3 : 1, r) : new T.BoxGeometry(...size);
  return mesh(parent, g, paint, at, cast);
}
export function disc(
  parent: T.Object3D,
  r: number,
  h: number,
  at: Point,
  paint: Paint,
  axis: 'x' | 'y' | 'z' = 'y',
  rt = r,
  edges = 32,
) {
  const m = mesh(parent, new T.CylinderGeometry(rt, r, h, edges), paint, at);
  if (axis === 'x') m.rotation.z = -Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}
export function ring(
  parent: T.Object3D,
  r: number,
  t: number,
  at: Point,
  paint: Paint,
  axis: 'x' | 'y' | 'z' = 'z',
) {
  const m = mesh(parent, new T.TorusGeometry(r, t, 8, 40), paint, at);
  if (axis === 'x') m.rotation.y = Math.PI / 2;
  if (axis === 'y') m.rotation.x = Math.PI / 2;
  return m;
}
export function tube(
  parent: T.Object3D,
  points: Point[],
  radius: number,
  paint: Paint,
  segments = 40,
  closed = false,
  floor?: number,
) {
  const route = new T.CatmullRomCurve3(
    points.map((a) => new T.Vector3(...a)),
    closed,
    'centripetal',
  );
  if (floor !== undefined) {
    const sample = route.getPoint.bind(route);
    route.getPoint = (t: number, out?: T.Vector3) => {
      const point = sample(t, out);
      point.y = Math.max(floor, point.y);
      return point;
    };
  }
  return mesh(parent, new T.TubeGeometry(route, segments, radius, 10, closed), paint, [0, 0, 0]);
}
export function map(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function panel(parent: T.Object3D, at: Point, w: number, h: number, material: T.Material, top = false) {
  const m = mesh(parent, new T.PlaneGeometry(w, h), material, at, false);
  if (top) m.rotation.x = -Math.PI / 2;
  return m;
}
export function decal(
  parent: T.Object3D,
  at: Point,
  w: number,
  h: number,
  texture: T.Texture,
  top = false,
  illuminated = false,
) {
  const opt = {
    transparent: true,
    map: texture,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  };
  return panel(
    parent,
    at,
    w,
    h,
    illuminated ? new T.MeshBasicMaterial(opt) : surface('#ffffff', 0.7, 0, opt),
    top,
  );
}
export function contact(parent: T.Object3D, at: Point, w: number, h: number, a = 0.75) {
  const tex = map(192, 192, (c) => {
    const g = c.createRadialGradient(96, 96, 2, 96, 96, 96);
    g.addColorStop(0, '#000');
    g.addColorStop(0.5, '#000b');
    g.addColorStop(0.74, '#0004');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 192);
  });
  return panel(
    parent,
    at,
    w,
    h,
    new T.MeshBasicMaterial({ map: tex, opacity: a, transparent: true, depthWrite: false }),
    true,
  );
}
export function disposeTree(root: T.Object3D) {
  const geo = new Set<T.BufferGeometry>(),
    arts = new Set<T.Material>(),
    textures = new Set<T.Texture>();
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Sprite) {
      if (!(o instanceof T.Sprite)) geo.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) arts.add(m);
    }
  });
  for (const m of arts) {
    for (const v of Object.values(m)) if (v instanceof T.Texture) textures.add(v);
    m.dispose();
  }
  for (const g of geo) g.dispose();
  for (const tex of textures) tex.dispose();
  root.clear();
}
function lightbox() {
  const env = map(512, 256, (c, w, h) => {
    const glow = c.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#fffaf2');
    glow.addColorStop(0.42, '#696567');
    glow.addColorStop(0.5, '#3d3942');
    glow.addColorStop(1, '#29252c');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.fillRect(54, 44, 112, 80);
    c.fillRect(264, 52, 20, 100);
    c.fillRect(299, 52, 20, 100);
    c.fillStyle = '#ffe4bf';
    c.fillRect(384, 34, 60, 87);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  return env;
}
// An on-demand renderer. When controls are idle, it schedules no frames.
export function studio(
  canvas: HTMLCanvasElement,
  color: string,
  change: (aspect: number) => void,
  shadows = true,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  });
  const scene = new T.Scene();
  scene.background = new T.Color(color);
  const env = lightbox();
  scene.environment = env;
  scene.environmentIntensity = 0.77;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const camera = new T.PerspectiveCamera(30, 1, 0.045, 120);
  const ray = new T.Raycaster();
  scene.add(new T.HemisphereLight(0xfff3e4, 0x352436, 0.87));
  const sun = new T.DirectionalLight(0xffebce, 2.56);
  sun.position.set(-4.8, 7.8, 5);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.1, far: 27 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.009;
  sun.shadow.bias = -0.00022;
  sun.shadow.radius = 2.4;
  scene.add(sun);
  const side = new T.DirectionalLight(0x92baff, 2.2);
  side.position.set(5, 3, -4.5);
  scene.add(side);
  let frame = 0,
    closed = false;
  function paint() {
    if (closed || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!closed) renderer.render(scene, camera);
    });
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || closed) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, 2048 / w, 1650 / h));
    renderer.setSize(w, h, false);
    camera.updateProjectionMatrix();
    change(w / h);
    paint();
  }
  function pick(x: number, y: number, items: T.Object3D[]) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2),
      camera,
    );
    return ray.intersectObjects(items, true);
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  function dispose() {
    closed = true;
    watcher.disconnect();
    cancelAnimationFrame(frame);
    disposeTree(scene);
    env.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  }
  return { scene, camera, sun, side, renderer, paint, pick, resize, dispose };
}
export function frameCamera(
  camera: T.PerspectiveCamera,
  points: T.Vector3[],
  aim: T.Vector3,
  direction: T.Vector3,
  padding = 1.09,
) {
  const up = new T.Vector3(0, 1, 0);
  const z = direction.clone().normalize(),
    x = up.cross(z).normalize(),
    y = z.clone().cross(x).normalize();
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  const dist = Math.max(
    0.1,
    ...points.map((v) => {
      const delta = v.clone().sub(aim);
      return (
        delta.dot(z) +
        Math.max(Math.abs(delta.dot(x)) / (tan * camera.aspect), Math.abs(delta.dot(y)) / tan) * padding
      );
    }),
  );
  camera.position.copy(aim).addScaledVector(z, dist);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
}
export function corners(bounds: T.Box3) {
  const { max: a, min: b } = bounds;
  return Array.from(
    { length: 8 },
    (_, i) => new T.Vector3(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z),
  );
}
