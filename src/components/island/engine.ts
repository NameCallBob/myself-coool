import {
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  BoxGeometry,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';
import type { Archetype, IslandPlan, Lot } from '../../../content/island';

/**
 * The island renderer.
 *
 * Everything is generated from the plan — there are no model files. Each
 * voxel carries the instant it gets laid; `setTime` places every voxel for a
 * given date in one pass over a flat array, so scrubbing backwards un-builds
 * the island exactly as scrubbing forwards built it.
 *
 * Rendering is on demand: nothing draws unless the time, the theme, the
 * camera or the highlight changed. An idle island costs no CPU.
 */

const PITCH = 9;
const DAY = 86_400_000;

type Pair = readonly [number, number];

type Voxel = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  /** Instant this voxel is laid. */
  at: number;
  /** How long (sim ms) it takes to fall into place. */
  fall: number;
  /** Instant it is taken away again (cranes). */
  hide: number;
  lot: number;
  color: Pair;
  /** Windows light up at night when their building is still in use. */
  window?: boolean;
};

/* Light / dark pairs. Maquette white and kraft card by day, a dim city at night. */
const C = {
  ground: [0xebe6db, 0x39342e],
  road: [0xdcd5c7, 0x2b2723],
  cliff: [0xd0c8b8, 0x2a2521],
  sand: [0xe4dccb, 0x413a32],
  foliage: [0xc3ccb2, 0x46543f],
  trunk: [0xb8a68c, 0x3b3128],
  kraft: [0xe3d2b8, 0x4a4036],
  accent: [0xa31621, 0xe25d5d],
  glass: [0xc5ced3, 0x22272b],
  lit: [0xc5ced3, 0xffc46e],
  water: [0xd6dfe2, 0x10161b],
} as const satisfies Record<string, Pair>;

const BODY: Record<Archetype, Pair> = {
  campus: [0xf3efe7, 0x57514a],
  office: [0xf1eee8, 0x55504a],
  pavilion: [0xf4f0e6, 0x59524a],
  backend: [0xeeebe4, 0x524d47],
  fullstack: [0xf4f1ea, 0x58524b],
  frontend: [0xeaeff0, 0x4d5356],
  mobile: [0xf2ece6, 0x59514b],
  ai: [0xefebf1, 0x544f57],
};

/** Deterministic noise so the island is the same island on every visit. */
function hash(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export type IslandEngine = {
  setTime(at: number): void;
  setTheme(theme: 'light' | 'dark'): void;
  setHighlight(lot: number | null): void;
  resize(width: number, height: number): void;
  dispose(): void;
};

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  plan: IslandPlan;
  theme: 'light' | 'dark';
  reducedMotion: boolean;
  /** Pointer over a lot (or null), with client coordinates. */
  onHover(lot: number | null, x: number, y: number): void;
  onPick(lot: number): void;
};

export function createIsland(options: EngineOptions): IslandEngine {
  const { canvas, plan } = options;
  const solids: Voxel[] = [];
  const glows: Voxel[] = [];

  /* ── Terrain ─────────────────────────────── */

  const half = ((plan.grid - 1) / 2) * PITCH + 5;
  const radius = half + 4;
  const edge = Math.ceil(radius + 3);
  const inside = (x: number, z: number) => {
    const wobble = (hash(Math.round(x / 3), Math.round(z / 3)) - 0.5) * 5;
    return Math.hypot(x, z * 1.08) < radius + wobble;
  };
  const onPlot = (x: number, z: number) => {
    const gx = Math.round(x / PITCH);
    const gz = Math.round(z / PITCH);
    return (
      Math.abs(x - gx * PITCH) <= 3.5 &&
      Math.abs(z - gz * PITCH) <= 3.5 &&
      plan.lots.some((lot) => lot.gx === gx && lot.gz === gz)
    );
  };
  const onRoad = (x: number, z: number) =>
    Math.abs(x) <= half && Math.abs(z) <= half && (Math.abs(x % PITCH) >= 4 || Math.abs(z % PITCH) >= 4);

  const ground = (x: number, y: number, z: number, h: number, color: Pair) =>
    solids.push({ x, y, z, sx: 1, sy: h, sz: 1, at: -Infinity, fall: 0, hide: Infinity, lot: -1, color });

  for (let x = -edge; x <= edge; x += 1) {
    for (let z = -edge; z <= edge; z += 1) {
      if (!inside(x, z)) continue;
      const coast = !inside(x + 1, z) || !inside(x - 1, z) || !inside(x, z + 1) || !inside(x, z - 1);
      const shade = (hash(x, z) - 0.5) * 0.04;
      const tint = (pair: Pair): Pair => [shift(pair[0], shade), shift(pair[1], shade)];
      if (coast) {
        ground(x, -1.25, z, 2.5, tint(C.sand));
        ground(x, -3.25, z, 1.5, tint(C.cliff));
        continue;
      }
      const road = !onPlot(x, z) && onRoad(x, z);
      ground(x, -0.5, z, 1, tint(road ? C.road : C.ground));
      // Trees only off the plots and roads, thinning towards the middle.
      if (!road && !onPlot(x, z) && hash(z, x) > 0.93 - Math.hypot(x, z) / (radius * 9)) {
        tree(x, z);
      }
    }
  }

  function tree(x: number, z: number) {
    const tall = 1 + Math.round(hash(x * 3, z) * 1.5);
    for (let y = 0; y < tall; y += 1) {
      solids.push({ x, y: y + 0.5, z, sx: 0.4, sy: 1, sz: 0.4, at: -Infinity, fall: 0, hide: Infinity, lot: -1, color: C.trunk });
    }
    solids.push({
      x,
      y: tall + 0.7,
      z,
      sx: 1.4,
      sy: 1.4,
      sz: 1.4,
      at: -Infinity,
      fall: 0,
      hide: Infinity,
      lot: -1,
      color: C.foliage,
    });
  }

  /* ── Buildings ───────────────────────────── */

  plan.lots.forEach((lot, index) => building(lot, index));

  function building(lot: Lot, index: number) {
    const cx = lot.gx * PITCH;
    const cz = lot.gz * PITCH;
    const body = BODY[lot.archetype];
    const parts: Omit<Voxel, 'at' | 'fall' | 'hide' | 'lot'>[] = [];
    const glowParts: Omit<Voxel, 'at' | 'fall' | 'hide' | 'lot'>[] = [];

    /** One floor of a rectangular shell, windows on the facades. */
    const shell = (x0: number, z0: number, w: number, d: number, y: number, color: Pair, glass = 0.5) => {
      for (let i = 0; i < w; i += 1) {
        for (let k = 0; k < d; k += 1) {
          const perimeter = i === 0 || k === 0 || i === w - 1 || k === d - 1;
          if (!perimeter) continue;
          const corner = (i === 0 || i === w - 1) && (k === 0 || k === d - 1);
          const along = i === 0 || i === w - 1 ? k : i;
          const window = !corner && y > 0 && along % 2 === 1 && hash(cx + i + y, cz + k) < glass + 0.45;
          const voxel = { x: cx + x0 + i, y: y + 0.5, z: cz + z0 + k, sx: 1, sy: 1, sz: 1, color };
          if (window) glowParts.push({ ...voxel, sx: 0.92, sy: 0.8, sz: 0.92, color: C.lit, window: true });
          else parts.push(voxel);
        }
      }
    };
    const slab = (x0: number, z0: number, w: number, d: number, y: number, color: Pair, h = 1) => {
      for (let i = 0; i < w; i += 1) {
        for (let k = 0; k < d; k += 1) {
          parts.push({ x: cx + x0 + i, y: y + h / 2, z: cz + z0 + k, sx: 1, sy: h, sz: 1, color });
        }
      }
    };
    const tower = (x0: number, z0: number, w: number, d: number, from: number, to: number, color: Pair, glass = 0.5) => {
      for (let y = from; y < to - 1; y += 1) shell(x0, z0, w, d, y, color, glass);
      slab(x0, z0, w, d, to - 1, color);
    };

    const f = lot.floors;
    switch (lot.archetype) {
      case 'campus':
        tower(-3, -3, 7, 4, 0, 3, body);
        slab(-2, -2, 5, 2, 3, body, 0.6);
        tower(1, 1, 2, 2, 0, 7, body, 0);
        glowParts.push({ x: cx + 1.5, y: 5.5, z: cz + 2.05, sx: 0.9, sy: 0.9, sz: 0.1, color: C.lit, window: true });
        break;
      case 'office':
        tower(-2, -2, 5, 5, 0, f, body);
        parts.push({ x: cx + 1.5, y: f + 1.5, z: cz + 1.5, sx: 0.15, sy: 3, sz: 0.15, color: body });
        parts.push({ x: cx + 1.5, y: f + 2.5, z: cz + 2.2, sx: 0.08, sy: 0.8, sz: 1.3, color: C.accent });
        break;
      case 'pavilion':
        for (const [i, k] of [
          [-3, -3],
          [2, -3],
          [-3, 2],
          [2, 2],
        ]) {
          for (let y = 0; y < 3; y += 1) parts.push({ x: cx + i + 0.5, y: y + 0.5, z: cz + k + 0.5, sx: 0.6, sy: 1, sz: 0.6, color: body });
        }
        slab(-3, -3, 6, 6, 3, body, 0.5);
        slab(-2, -2, 4, 4, 3.5, C.kraft, 0.5);
        break;
      case 'backend':
        tower(-3, -2, 6, 5, 0, f, body, 0.35);
        slab(-2, -1, 1, 1, f, C.kraft);
        slab(1, 0, 1, 1, f, C.kraft);
        break;
      case 'frontend':
        tower(-1, -2, 3, 4, 0, f + 1, body, 0.9);
        break;
      case 'mobile':
        tower(-1, -1, 3, 3, 0, f, body);
        parts.push({ x: cx + 0.5, y: f + 1.5, z: cz + 0.5, sx: 0.12, sy: 3, sz: 0.12, color: body });
        glowParts.push({ x: cx + 0.5, y: f + 3.1, z: cz + 0.5, sx: 0.3, sy: 0.3, sz: 0.3, color: C.accent });
        break;
      case 'ai': {
        const base = Math.max(2, f - 2);
        tower(-2, -2, 5, 5, 0, base, body);
        slab(-1, -1, 3, 3, base, body);
        slab(0, 0, 1, 1, base + 1, body);
        break;
      }
      default: {
        const lower = Math.max(2, Math.ceil(f * 0.6));
        tower(-2, -2, 5, 5, 0, lower, body);
        if (f > lower) tower(-1, -1, 3, 3, lower, f, body);
      }
    }

    // Lay bottom-up, a little shuffled within each course.
    const top = Math.max(...parts.map((part) => part.y), ...glowParts.map((part) => part.y));
    const all = [...parts.map((part) => ({ part, glow: false })), ...glowParts.map((part) => ({ part, glow: true }))];
    all.sort((a, b) => a.part.y - b.part.y || hash(a.part.x, a.part.z) - hash(b.part.x, b.part.z));
    const span = lot.builtBy - lot.start;
    const fall = Math.max(4 * DAY, (span / all.length) * 10);
    all.forEach(({ part, glow }, rank) => {
      const voxel = { ...part, at: lot.start + (span * rank) / all.length, fall, hide: Infinity, lot: index };
      (glow ? glows : solids).push(voxel);
    });

    // Reworks: kraft-card floors on the roof, raised during the rework.
    let roof = Math.ceil(top + 0.5);
    for (const rework of lot.reworks) {
      const course: Omit<Voxel, 'at' | 'fall' | 'hide' | 'lot'>[] = [];
      for (let y = roof; y < roof + rework.floors; y += 1) {
        for (let i = -1; i <= 1; i += 1) {
          for (let k = -1; k <= 1; k += 1) course.push({ x: cx + i, y: y + 0.5, z: cz + k, sx: 1, sy: 1, sz: 1, color: C.kraft });
        }
      }
      const window = rework.builtBy - rework.start;
      course.forEach((part, rank) =>
        solids.push({ ...part, at: rework.start + (window * rank) / course.length, fall: Math.max(4 * DAY, window / 4), hide: Infinity, lot: index })
      );
      roof += rework.floors;
    }

    // A crane stands beside a project under construction, and leaves with it.
    // Jobs, school and programmes are not built, so they get none.
    if (lot.kind !== 'project') return;
    const craneFrom = lot.start;
    const craneTo = lot.builtBy >= plan.to - DAY ? Infinity : lot.builtBy;
    const mast = Math.min(14, lot.floors + 4);
    for (let y = 0; y < mast; y += 1) {
      solids.push({ x: cx + 3.2, y: y + 0.5, z: cz + 3.2, sx: 0.35, sy: 1, sz: 0.35, at: craneFrom, fall: 0, hide: craneTo, lot: index, color: C.accent });
    }
    solids.push({ x: cx + 1.2, y: mast + 0.2, z: cz + 3.2, sx: 5, sy: 0.3, sz: 0.3, at: craneFrom, fall: 0, hide: craneTo, lot: index, color: C.accent });
    glows.push({ x: cx + 3.2, y: mast + 0.7, z: cz + 3.2, sx: 0.35, sy: 0.35, sz: 0.35, at: craneFrom, fall: 0, hide: craneTo, lot: index, color: C.accent });
  }

  /* ── Three ───────────────────────────────── */

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 1, 1000);

  const hemi = new HemisphereLight(0xffffff, 0xd8d0c0, 1.6);
  scene.add(hemi);
  const sun = new DirectionalLight(0xfff3df, 2.2);
  sun.position.set(-radius * 1.1, radius * 1.8, radius * 0.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -radius * 1.3;
  sun.shadow.camera.right = radius * 1.3;
  sun.shadow.camera.top = radius * 1.3;
  sun.shadow.camera.bottom = -radius * 1.3;
  sun.shadow.camera.far = radius * 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const cube = new BoxGeometry(1, 1, 1);
  const solidMesh = new InstancedMesh(cube, new MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), solids.length);
  solidMesh.castShadow = true;
  solidMesh.receiveShadow = true;
  const glowMaterial = new MeshBasicMaterial({ toneMapped: false });
  const glowMesh = new InstancedMesh(cube, glowMaterial, Math.max(1, glows.length));
  for (const mesh of [solidMesh, glowMesh]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  // Water: a soft pool that fades into the page instead of ending at an edge.
  const fade = document.createElement('canvas');
  fade.width = fade.height = 128;
  const context = fade.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0.3, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(0.85, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  const waterMaterial = new MeshBasicMaterial({ alphaMap: new CanvasTexture(fade), transparent: true, depthWrite: false });
  const water = new Mesh(new CircleGeometry(radius * 1.9, 64), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.6;
  scene.add(water);

  /* ── State ───────────────────────────────── */

  let time = plan.to;
  let mix = options.theme === 'dark' ? 1 : 0;
  let mixTarget = mix;
  let highlight: number | null = null;
  let azimuth = 0.72;
  let spin = 0;
  const elevation = 0.62;
  let dirtyMatrices = true;
  let dirtyColors = true;
  let raf = 0;
  let disposed = false;

  const linear = new Map<number, Color>();
  const col = (hex: number) => {
    let value = linear.get(hex);
    if (!value) {
      value = new Color(hex);
      linear.set(hex, value);
    }
    return value;
  };
  const accentLight = col(C.accent[0]);
  const accentDark = col(C.accent[1]);

  function lotLit(lot: number) {
    const entry = plan.lots[lot];
    if (!entry) return false;
    const working = time >= entry.start && time < entry.builtBy;
    const inUse = time >= entry.builtBy && (entry.live || entry.maintained || entry.ongoing);
    return working || inUse;
  }

  function writeMatrices(mesh: InstancedMesh, list: Voxel[]) {
    const array = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < list.length; i += 1) {
      const v = list[i];
      let scale = 0;
      let drop = 0;
      if (time >= v.at && time < v.hide) {
        const t = v.fall > 0 ? Math.min(1, (time - v.at) / v.fall) : 1;
        scale = options.reducedMotion ? 1 : 0.35 + 0.65 * t;
        drop = options.reducedMotion ? 0 : (1 - t) * (1 - t) * 7;
      }
      const o = i * 16;
      array[o] = v.sx * scale;
      array[o + 1] = 0;
      array[o + 2] = 0;
      array[o + 3] = 0;
      array[o + 4] = 0;
      array[o + 5] = v.sy * scale;
      array[o + 6] = 0;
      array[o + 7] = 0;
      array[o + 8] = 0;
      array[o + 9] = 0;
      array[o + 10] = v.sz * scale;
      array[o + 11] = 0;
      array[o + 12] = v.x;
      array[o + 13] = v.y + drop;
      array[o + 14] = v.z;
      array[o + 15] = 1;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  const scratch = new Color();
  function writeColors(mesh: InstancedMesh, list: Voxel[]) {
    const array = mesh.instanceColor!.array as Float32Array;
    const accent = scratch.clone().copy(accentLight).lerp(accentDark, mix);
    for (let i = 0; i < list.length; i += 1) {
      const v = list[i];
      const pair = v.window && !lotLit(v.lot) ? C.glass : v.color;
      scratch.copy(col(pair[0])).lerp(col(pair[1]), mix);
      if (highlight !== null && v.lot === highlight && !v.window) scratch.lerp(accent, 0.28);
      array[i * 3] = scratch.r;
      array[i * 3 + 1] = scratch.g;
      array[i * 3 + 2] = scratch.b;
    }
    mesh.instanceColor!.needsUpdate = true;
  }

  function applyTheme() {
    hemi.color.set(0xffffff).lerp(col(0x6d7c9c), mix);
    hemi.groundColor.set(0xd8d0c0).lerp(col(0x16120f), mix);
    hemi.intensity = 1.6 + (1.0 - 1.6) * mix;
    sun.color.set(0xfff3df).lerp(col(0x9fb2d6), mix);
    sun.intensity = 2.2 + (1.1 - 2.2) * mix;
    waterMaterial.color.copy(col(C.water[0])).lerp(col(C.water[1]), mix);
  }

  function place() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    camera.aspect = width / height;
    const vertical = (camera.fov * Math.PI) / 360;
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const fit = radius * 1.02;
    // Landscape screens share the stage with the name and the clock, so the
    // island is framed smaller and pushed down and right, into the space the
    // type leaves free. Portrait (phones) gives it the full width.
    const wide = camera.aspect > 1.2;
    const distance = Math.max((fit / Math.sin(vertical)) * (wide ? 1.02 : 0.72), fit / Math.sin(horizontal));
    if (wide) camera.setViewOffset(width, height, -width * 0.07, -height * 0.02, width, height);
    else camera.clearViewOffset();
    camera.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * distance,
      Math.sin(elevation) * distance + 2,
      Math.cos(azimuth) * Math.cos(elevation) * distance
    );
    camera.lookAt(0, 1.5, 0);
    camera.updateProjectionMatrix();
  }

  function frame() {
    raf = 0;
    if (disposed) return;
    let again = false;
    if (Math.abs(mixTarget - mix) > 0.001) {
      mix += (mixTarget - mix) * 0.14;
      dirtyColors = true;
      again = true;
    } else if (mix !== mixTarget) {
      mix = mixTarget;
      dirtyColors = true;
    }
    if (Math.abs(spin) > 0.00005) {
      azimuth += spin;
      spin *= dragging ? 0 : 0.92;
      again = true;
    }
    if (dirtyMatrices) {
      writeMatrices(solidMesh, solids);
      writeMatrices(glowMesh, glows);
      dirtyMatrices = false;
    }
    if (dirtyColors) {
      writeColors(solidMesh, solids);
      writeColors(glowMesh, glows);
      applyTheme();
      dirtyColors = false;
    }
    place();
    renderer.render(scene, camera);
    if (again) invalidate();
  }

  function invalidate() {
    if (!raf && !disposed) raf = requestAnimationFrame(frame);
  }

  /* ── Pointer: drag to turn, hover to inspect ── */

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let dragging = false;
  let moved = 0;
  let lastX = 0;
  let hovered: number | null = null;

  function pick(clientX: number, clientY: number): number | null {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = [...raycaster.intersectObject(solidMesh), ...raycaster.intersectObject(glowMesh)].sort(
      (a, b) => a.distance - b.distance
    );
    for (const hit of hits) {
      if (hit.instanceId === undefined) continue;
      const voxel = hit.object === solidMesh ? solids[hit.instanceId] : glows[hit.instanceId];
      if (voxel && voxel.lot >= 0) return voxel.lot;
      if (voxel) return null;
    }
    return null;
  }

  const onDown = (event: PointerEvent) => {
    dragging = true;
    moved = 0;
    lastX = event.clientX;
  };
  const onMove = (event: PointerEvent) => {
    if (dragging) {
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      moved += Math.abs(dx);
      if (moved > 4) {
        azimuth -= dx * 0.006;
        spin = options.reducedMotion ? 0 : -dx * 0.006;
        invalidate();
      }
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const lot = pick(event.clientX, event.clientY);
    if (lot !== hovered) {
      hovered = lot;
      canvas.style.cursor = lot !== null && plan.lots[lot]?.href ? 'pointer' : lot !== null ? 'help' : 'grab';
    }
    options.onHover(lot, event.clientX, event.clientY);
  };
  const onUp = (event: PointerEvent) => {
    const wasDrag = moved > 4;
    dragging = false;
    if (!wasDrag) {
      const lot = pick(event.clientX, event.clientY);
      if (lot !== null) options.onPick(lot);
    }
    invalidate();
  };
  const onLeave = () => {
    dragging = false;
    hovered = null;
    options.onHover(null, 0, 0);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.style.cursor = 'grab';

  applyTheme();
  invalidate();

  return {
    setTime(at) {
      if (at === time) return;
      time = at;
      dirtyMatrices = true;
      dirtyColors = true;
      invalidate();
    },
    setTheme(theme) {
      mixTarget = theme === 'dark' ? 1 : 0;
      if (options.reducedMotion) mix = mixTarget;
      dirtyColors = true;
      invalidate();
    },
    setHighlight(lot) {
      if (lot === highlight) return;
      highlight = lot;
      dirtyColors = true;
      invalidate();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      cube.dispose();
      solidMesh.material.dispose();
      glowMaterial.dispose();
      waterMaterial.alphaMap?.dispose();
      waterMaterial.dispose();
      water.geometry.dispose();
      renderer.dispose();
    },
  };
}

/** Nudges a hex colour's lightness by a small fraction, for terrain texture. */
function shift(hex: number, amount: number): number {
  const color = new Color(hex);
  color.offsetHSL(0, 0, amount);
  return color.getHex();
}
