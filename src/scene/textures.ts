import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import type { PortfolioData } from '../portfolio';

export interface PhotoPbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface PhotoAssetPack {
  textures: THREE.Texture[];
  envStudioLab: THREE.Texture | null;
  envWarmTemple: THREE.Texture | null;
  concreteFormed: PhotoPbrSet | null;
  concreteFloor: PhotoPbrSet | null;
  sandstoneAshlar: PhotoPbrSet | null;
  carbonWeave: PhotoPbrSet | null;
  antiqueBrass: PhotoPbrSet | null;
  walnutWood: PhotoPbrSet | null;
  oakWorkbench: PhotoPbrSet | null;
  workshopBrick: PhotoPbrSet | null;
  galvanizedSteel: PhotoPbrSet | null;
  dispose: () => void;
}

export const { clonePbrSet, applyPbrSet, loadPhotoAssets } = (() => {
/**
 * Photographic asset loader for true Radiance (.hdr) equirectangular reflections
 * and seamless Nano Banana PBR material sets (albedo + OpenGL normal + roughness).
 */



const PBR_NAMES = [
  ['concreteFormed', 'concrete_formed'],
  ['concreteFloor', 'concrete_floor'],
  ['sandstoneAshlar', 'sandstone_ashlar'],
  ['carbonWeave', 'carbon_weave'],
  ['antiqueBrass', 'antique_brass'],
  ['walnutWood', 'walnut_wood'],
  ['oakWorkbench', 'oak_workbench'],
  ['workshopBrick', 'workshop_brick'],
  ['galvanizedSteel', 'galvanized_steel'],
] as const;

type PbrKey = (typeof PBR_NAMES)[number][0];

function configureTex(tex: THREE.Texture, maxAniso: number, isColor: boolean): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Clones a PBR set with independent repeat values so materials don't clobber each other. */
function clonePbrSet(
  src: PhotoPbrSet,
  rx: number,
  ry: number,
  registry: THREE.Texture[],
): PhotoPbrSet {
  const mk = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    registry.push(c);
    return c;
  };
  return {
    map: mk(src.map),
    normalMap: mk(src.normalMap),
    roughnessMap: mk(src.roughnessMap),
  };
}

/** Applies a photographic PBR set to a MeshStandardMaterial or MeshPhysicalMaterial cleanly. */
function applyPbrSet(
  mat: THREE.MeshStandardMaterial,
  src: PhotoPbrSet,
  rx: number,
  ry: number,
  normalStrength: number,
  registry: THREE.Texture[],
  opts?: { keepColor?: boolean; clearBump?: boolean; roughness?: number },
): void {
  const set = clonePbrSet(src, rx, ry, registry);
  mat.map = set.map;
  mat.normalMap = set.normalMap;
  mat.normalScale.set(normalStrength, normalStrength);
  mat.roughnessMap = set.roughnessMap;
  if (opts?.clearBump !== false) {
    mat.bumpMap = null;
    mat.bumpScale = 0;
  }
  if (!opts?.keepColor) {
    mat.color.setHex(0xffffff);
  }
  if (opts?.roughness !== undefined) {
    mat.roughness = opts.roughness;
  }
  mat.needsUpdate = true;
}

/** Loads all photographic PBR textures and HDR environment maps asynchronously. */
function loadPhotoAssets(
  renderer: THREE.WebGLRenderer,
  onReady: (pack: PhotoAssetPack) => void,
): { cancel: () => void } {
  let cancelled = false;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const textures: THREE.Texture[] = [];
  const envTargets: THREE.WebGLRenderTarget[] = [];

  const pack: PhotoAssetPack = {
    textures,
    envStudioLab: null,
    envWarmTemple: null,
    concreteFormed: null,
    concreteFloor: null,
    sandstoneAshlar: null,
    carbonWeave: null,
    antiqueBrass: null,
    walnutWood: null,
    oakWorkbench: null,
    workshopBrick: null,
    galvanizedSteel: null,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      envTargets.forEach((rt) => rt.dispose());
      pmrem.dispose();
    },
  };

  const loadTex = (url: string, isColor: boolean): Promise<THREE.Texture | null> =>
    new Promise((resolve) => {
      texLoader.load(
        url,
        (t) => {
          if (cancelled) {
            t.dispose();
            resolve(null);
            return;
          }
          configureTex(t, maxAniso, isColor);
          textures.push(t);
          resolve(t);
        },
        undefined,
        () => resolve(null),
      );
    });

  const loadHdr = (url: string): Promise<THREE.Texture | null> =>
    new Promise((resolve) => {
      rgbeLoader.load(
        url,
        (hdr) => {
          if (cancelled) {
            hdr.dispose();
            resolve(null);
            return;
          }
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const rt = pmrem.fromEquirectangular(hdr);
          hdr.dispose();
          envTargets.push(rt);
          resolve(rt.texture);
        },
        undefined,
        () => resolve(null),
      );
    });

  const pbrTasks = PBR_NAMES.map(async ([key, file]: readonly [PbrKey, string]) => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      loadTex(`/textures/${file}_albedo.jpg`, true),
      loadTex(`/textures/${file}_normal.jpg`, false),
      loadTex(`/textures/${file}_rough.jpg`, false),
    ]);
    if (map && normalMap && roughnessMap && !cancelled) {
      pack[key] = { map, normalMap, roughnessMap };
    }
  });

  const envTask = loadHdr('/textures/env_studio_lab.hdr').then((studio) => {
    if (!cancelled) {
      pack.envStudioLab = studio;
    }
  });

  // Load the warm HDRI lazily so Act 1 paints and gets its studio IBL immediately.
  loadHdr('/textures/env_warm_temple.hdr').then((warm) => {
    if (!cancelled) {
      pack.envWarmTemple = warm;
    }
  });

  Promise.all([...pbrTasks, envTask]).then(() => {
    if (!cancelled) {
      onReady(pack);
    }
  });

  return {
    cancel: () => {
      cancelled = true;
    },
  };
}
return { clonePbrSet, applyPbrSet, loadPhotoAssets };
})();

export interface PbrMaterialPack {
  textures: THREE.Texture[];
  matObsidian: THREE.MeshPhysicalMaterial;
  matDarkSlate: THREE.MeshPhysicalMaterial;
  matBreadboard: THREE.MeshPhysicalMaterial;
  matTitanium: THREE.MeshPhysicalMaterial;
  matSteelDark: THREE.MeshPhysicalMaterial;
  matCarbon: THREE.MeshPhysicalMaterial;
  matBrass: THREE.MeshPhysicalMaterial;
  matKnurledBrass: THREE.MeshPhysicalMaterial;
  matCopper: THREE.MeshPhysicalMaterial;
  matSandstone: THREE.MeshStandardMaterial;
  matSandstoneDark: THREE.MeshStandardMaterial;
  matCeramic: THREE.MeshPhysicalMaterial;
  matParchmentRoll: THREE.MeshPhysicalMaterial;
  matCrimsonSeal: THREE.MeshPhysicalMaterial;
  matBioGlass: THREE.MeshPhysicalMaterial;
  matVialGlass: THREE.MeshPhysicalMaterial;
  matCrystalGlass: THREE.MeshPhysicalMaterial;
  matOpticalLens: THREE.MeshPhysicalMaterial;
  matSpinnerCone: THREE.MeshPhysicalMaterial;
  matPcbBoard: THREE.MeshPhysicalMaterial;
  matGaugeDial: THREE.MeshStandardMaterial;
  matLiquidCyan: THREE.MeshPhysicalMaterial;
  matLiquidTeal: THREE.MeshPhysicalMaterial;
  matLiquidAmber: THREE.MeshPhysicalMaterial;
  matLiquidCobalt: THREE.MeshPhysicalMaterial;
  matVernierScale: THREE.MeshPhysicalMaterial;
  matContactShadow: THREE.MeshBasicMaterial;
}

export const { createStudioEnvironment, applyVertexAmbientOcclusion, createPbrMaterialPack, applyPhotoPbrToPack } = (() => {
function hash2d(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2d(xi, yi, seed);
  const b = hash2d(xi + 1, yi, seed);
  const c = hash2d(xi, yi + 1, seed);
  const d = hash2d(xi + 1, yi + 1, seed);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm2d(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2d(x * freq, y * freq, seed + i * 17);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

function createTiledTexture(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft-edged rectangular light card used inside the reflection environment.
 * Real photographic softboxes fall off at the edges, which is what makes metal and
 * glass reflections read as photographed rather than rendered.
 */
function createSoftboxTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = Math.abs(x / (w - 1) - 0.5) * 2;
      const v = Math.abs(y / (h - 1) - 0.5) * 2;
      const e = Math.max(u, v);
      const a = 1 - Math.min(1, Math.max(0, (e - 0.62) / 0.36));
      const smooth = a * a * (3 - 2 * a);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(smooth * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a photographic studio environment for PMREMGenerator: a graded dome,
 * large diffuse key/fill cards with soft edges, thin hard strip lights for crisp
 * edge highlights, a warm kicker and a dim floor bounce.
 */
function createStudioEnvironment(): {
  scene: THREE.Scene;
  dispose: () => void;
} {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b1019);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // Graded dome: lighter overhead, dark horizon, cool bounce underneath
  const domeGeo = new THREE.SphereGeometry(40, 48, 32);
  const domePos = domeGeo.attributes.position;
  const domeColors = new Float32Array(domePos.count * 3);
  const top = new THREE.Color(0x24334d);
  const mid = new THREE.Color(0x0f1623);
  const bot = new THREE.Color(0x1a222f);
  const tmp = new THREE.Color();
  for (let i = 0; i < domePos.count; i++) {
    const t = domePos.getY(i) / 40;
    if (t >= 0) tmp.copy(mid).lerp(top, Math.pow(t, 0.7));
    else tmp.copy(mid).lerp(bot, Math.pow(-t, 0.8));
    domeColors[i * 3] = tmp.r;
    domeColors[i * 3 + 1] = tmp.g;
    domeColors[i * 3 + 2] = tmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(domeColors, 3));
  const domeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  geometries.push(domeGeo);
  materials.push(domeMat);

  const softTex = createSoftboxTexture();
  textures.push(softTex);

  const addCard = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    soft: boolean,
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      map: soft ? softTex : null,
      transparent: soft,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    geometries.push(geo);
    materials.push(mat);
  };

  // Large soft key card overhead-front, big cool fill left, warm kicker right
  addCard(26, 15, 0xf6f8fc, 1.05, [2, 15, 8], true);
  addCard(16, 20, 0xd5e3f7, 0.62, [-16, 6, 7], true);
  addCard(14, 18, 0xffe7c8, 0.9, [15, 5, 9], true);
  addCard(24, 10, 0xc9d9ee, 0.5, [-3, 8, -16], true);
  // Crisp strip lights: sharp specular lines along bevels and cylinders
  addCard(1.4, 20, 0xffffff, 1.5, [9, 6, 14], false);
  addCard(1.2, 18, 0xe8f1ff, 1.2, [-10, 5, 13], false);
  addCard(22, 1.0, 0xffffff, 1.1, [0, 11, 12], false);
  // Dim floor bounce
  addCard(30, 18, 0x516078, 0.3, [0, -12, 4], true);

  return {
    scene: envScene,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function heightFieldToNormalTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  renderer: THREE.WebGLRenderer,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createTiledTexture(can, renderer, repeatX, repeatY, false);
}

/**
 * Bakes smooth height-based ambient occlusion into vertex colors so pedestals, collars,
 * columns, and turbine intakes show grounded crevice shading under any renderer.
 */
function applyVertexAmbientOcclusion(
  geo: THREE.BufferGeometry,
  minY: number,
  maxY: number,
  floorDarkness = 0.56,
): void {
  const pos = geo.attributes.position;
  if (!pos) return;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - minY) / span));
    const ao = floorDarkness + (1 - floorDarkness) * Math.pow(t, 0.55);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createBrushedMetalMaps(
  renderer: THREE.WebGLRenderer,
  baseRgb: [number, number, number],
  contrast: number,
  seed: number,
  repeat = 2,
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 64;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = size;
  colorCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const deltas = new Float32Array(size * size);
  const smudge = new Float32Array(size * size);
  const scratchMask = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const band = (fbm2d(0.5, y * 0.21, seed, 3) - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const fine = (hash2d(Math.floor(x * 0.5), y, seed + 9) - 0.5) * 0.7;
      const micro = (fbm2d(x * 0.02, y * 0.33, seed + 31, 3) - 0.5) * 1.1;
      const delta = (band * 0.55 + fine * 0.25 + micro * 0.35) * contrast;
      const i = y * size + x;
      deltas[i] = delta;
      heights[i] = 0.5 + delta * 1.4;
      // Low-frequency fingerprint / oxidation blotches that break up perfect uniformity
      smudge[i] = fbm2d(x * 0.012, y * 0.012, seed + 211, 4) - 0.5;
    }
  }

  // Hairline scratches: mostly along the brushing direction, a few cross-grain
  const scratchCount = 70;
  for (let k = 0; k < scratchCount; k++) {
    const r1 = hash2d(k, 1, seed + 301);
    const r2 = hash2d(k, 2, seed + 302);
    const r3 = hash2d(k, 3, seed + 303);
    const r4 = hash2d(k, 4, seed + 304);
    const cross = r4 > 0.86;
    const len = 30 + r3 * (cross ? 70 : 220);
    const ang = cross ? (r3 - 0.5) * 1.6 + Math.PI / 2 : (r3 - 0.5) * 0.12;
    const x0 = r1 * size;
    const y0 = r2 * size;
    const strength = 0.35 + r4 * 0.65;
    for (let t = 0; t < len; t++) {
      const px = Math.round(x0 + Math.cos(ang) * t);
      const py = Math.round(y0 + Math.sin(ang) * t);
      const wx = ((px % size) + size) % size;
      const wy = ((py % size) + size) % size;
      const fade = Math.sin((t / len) * Math.PI);
      scratchMask[wy * size + wx] = Math.max(scratchMask[wy * size + wx], strength * fade);
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const delta = deltas[i];
      const sm = smudge[i];
      const sc = scratchMask[i];
      heights[i] -= sc * 0.18;

      const idx = i * 4;
      const tone = 1 + delta * 0.5 + sm * 0.1 + sc * 0.2;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb[0] * tone)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb[1] * tone)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb[2] * tone)));
      cImg.data[idx + 3] = 255;

      // Scratches scatter light (rougher); smudges raise roughness locally
      const rVal = Math.min(
        255,
        Math.max(110, Math.round(190 - delta * 135 + sm * 70 + sc * 55)),
      );
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: createTiledTexture(colorCanvas, renderer, repeat, repeat, true),
    roughnessMap: createTiledTexture(roughCanvas, renderer, repeat, repeat, false),
    normalMap: heightFieldToNormalTexture(heights, size, 1.5, renderer, repeat, repeat),
  };
}

function createCarbonWeaveMaps(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 64;
  const tile = 16;
  const cCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = rCan.width = size;
  cCan.height = rCan.height = size;

  const cCtx = cCan.getContext('2d')!;
  const rCtx = rCan.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = (x % tile) / tile;
      const cy = (y % tile) / tile;
      const diag = Math.floor((x / 4 + y / 4) % 4);
      const isWarp = diag < 2;
      const fiberWave = isWarp
        ? Math.sin(cy * Math.PI * 2) * 0.5 + 0.5
        : Math.sin(cx * Math.PI * 2) * 0.5 + 0.5;
      const strandHighlight = isWarp ? 1.0 : 0.74;
      const luma = 16 + strandHighlight * (8 + fiberWave * 6);
      heights[y * size + x] = strandHighlight * 0.4 + fiberWave * 0.35;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.round(luma * 0.94);
      cImg.data[idx + 1] = Math.round(luma * 1.01);
      cImg.data[idx + 2] = Math.round(luma * 1.1);
      cImg.data[idx + 3] = 255;

      const rVal = isWarp ? 148 + Math.round(fiberWave * 36) : 192 + Math.round(fiberWave * 32);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: createTiledTexture(cCan, renderer, 2, 2, true),
    roughnessMap: createTiledTexture(rCan, renderer, 2, 2, false),
    normalMap: heightFieldToNormalTexture(heights, size, 0.72, renderer, 2, 2),
  };
}

function createSandstoneMaps(
  renderer: THREE.WebGLRenderer,
  baseRgb: [number, number, number],
  veinRgb: [number, number, number],
  seed: number,
  repeat = 2,
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 64;
  const cCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = rCan.width = size;
  cCan.height = rCan.height = size;

  const cCtx = cCan.getContext('2d')!;
  const rCtx = rCan.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nLow = fbm2d(x * 0.018, y * 0.022, seed, 4);
      const strata = Math.sin(y * 0.055 + nLow * 5.2) * 0.5 + 0.5;
      const grit = hash2d(x, y, seed + 53) * 0.22 + fbm2d(x * 0.07, y * 0.07, seed + 91, 2) * 0.55;
      const pore = grit < 0.28 ? (0.28 - grit) * 0.95 : 0;
      const quartzSpeck = hash2d(x * 1.7, y * 1.7, seed + 7) > 0.985 ? 1 : 0;

      heights[y * size + x] = 0.5 + (grit - 0.38) * 0.28 - pore * 0.32 + strata * 0.02;

      const mix = Math.min(1, Math.max(0, nLow * 1.1 - 0.12 + strata * 0.1 - pore * 0.2));
      const rCol = baseRgb[0] * (1 - mix) + veinRgb[0] * mix + (grit - 0.4) * 12;
      const gCol = baseRgb[1] * (1 - mix) + veinRgb[1] * mix + (grit - 0.4) * 10;
      const bCol = baseRgb[2] * (1 - mix) + veinRgb[2] * mix + (grit - 0.4) * 8;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(rCol * (1 - pore * 0.22))));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(gCol * (1 - pore * 0.22))));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(bCol * (1 - pore * 0.22))));
      cImg.data[idx + 3] = 255;

      const rVal = quartzSpeck
        ? 140
        : Math.min(255, Math.max(190, Math.round(212 + grit * 28 + pore * 24)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: createTiledTexture(cCan, renderer, repeat, repeat, true),
    roughnessMap: createTiledTexture(rCan, renderer, repeat, repeat, false),
    normalMap: heightFieldToNormalTexture(heights, size, 0.92, renderer, repeat, repeat),
  };
}

function createKnurledNormalTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d1 = Math.sin(((x + y) / size) * Math.PI * 16);
      const d2 = Math.sin(((x - y) / size) * Math.PI * 16);
      heights[y * size + x] = 0.5 + d1 * d2 * 0.5;
    }
  }
  return heightFieldToNormalTexture(heights, size, 2.6, renderer, 3, 2);
}

function createSpinnerSpiralTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(size * 0.4, size * 0.25, size * 0.7, size * 0.65, size, size);
  ctx.stroke();

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.bezierCurveTo(size * 0.4, size * 0.4, size * 0.7, size * 0.75, size - 18, size);
  ctx.stroke();

  return createTiledTexture(can, renderer, 1, 1, true);
}

function createCircuitBoardTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const ctx = can.getContext('2d')!;

  ctx.fillStyle = '#061a18';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 1.5;
  for (let x = 14; x < w; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x + 6, 42);
    ctx.lineTo(x + 6, 122);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9a441';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(23 + i * 56, 34, 36, 46);
    ctx.fillStyle = '#0b1018';
    ctx.fillRect(27 + i * 56, 38, 28, 38);
    ctx.fillStyle = '#d9a441';
  }

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createPressureDialTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;

  ctx.fillStyle = '#0f1622';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI * 1.25 + (i / 16) * Math.PI * 1.5;
    const r0 = i % 4 === 0 ? 78 : 88;
    ctx.lineWidth = i % 4 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(-0.6) * 86, 128 + Math.sin(-0.6) * 86);
  ctx.stroke();

  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(128, 128, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVernierRulerTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const ctx = can.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#465367');
  grad.addColorStop(0.5, '#64748b');
  grad.addColorStop(1, '#3b4759');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine satin stainless brushing streaks
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < h; y += 2) {
    ctx.fillRect(0, y, w, 1);
  }

  // Laser-etched millimeter & centimeter ticks along beam edge
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  for (let mm = 0; mm <= 80; mm++) {
    const x = 32 + mm * 12;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const len = isCm ? 56 : isHalf ? 40 : 24;
    ctx.lineWidth = isCm ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, len);
    ctx.stroke();
    if (isCm) {
      ctx.fillText(`${mm / 10}`, x - 6, 84);
    }
  }
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('0.02mm  MITUTOYO-GRADE SS', w - 310, 108);

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createOpticalBreadboardTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;

  ctx.fillStyle = '#0a0f18';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.035)';
  for (let y = 0; y < size; y += 3) {
    ctx.fillRect(0, y, size, 1);
  }

  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#030508';
      ctx.fill();
    }
  }

  return createTiledTexture(can, renderer, 5, 3, true);
}

function createContactShadowTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(2, 4, 8, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 4, 8, 0.34)');
  grad.addColorStop(1, 'rgba(2, 4, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(can);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}


function createPbrMaterialPack(renderer: THREE.WebGLRenderer): PbrMaterialPack {
  const textures: THREE.Texture[] = [];
  const reg = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const titaniumMaps = createBrushedMetalMaps(renderer, [164, 178, 196], 0.16, 11, 2);
  const darkSteelMaps = createBrushedMetalMaps(renderer, [104, 112, 124], 0.18, 29, 2);
  const brassMaps = createBrushedMetalMaps(renderer, [224, 174, 72], 0.18, 47, 2);
  const copperMaps = createBrushedMetalMaps(renderer, [212, 118, 68], 0.2, 71, 2);
  const slateMaps = createSandstoneMaps(renderer, [62, 66, 74], [94, 98, 108], 83, 3);
  const carbonMaps = createCarbonWeaveMaps(renderer);
  const sandstoneMaps = createSandstoneMaps(renderer, [154, 108, 68], [186, 140, 92], 101, 2);
  const sandstoneDarkMaps = createSandstoneMaps(renderer, [72, 48, 30], [108, 76, 48], 131, 2);
  const knurledNormal = createKnurledNormalTexture(renderer);
  const spinnerMap = createSpinnerSpiralTexture(renderer);
  const pcbMap = createCircuitBoardTexture(renderer);
  const dialMap = createPressureDialTexture(renderer);
  const vernierMap = createVernierRulerTexture(renderer);
  const breadboardMap = createOpticalBreadboardTexture(renderer);
  const contactShadowTex = createContactShadowTexture(renderer);

  [
    titaniumMaps,
    darkSteelMaps,
    brassMaps,
    copperMaps,
    slateMaps,
    carbonMaps,
    sandstoneMaps,
    sandstoneDarkMaps,
  ].forEach((pack) => {
    reg(pack.map);
    reg(pack.roughnessMap);
    reg(pack.normalMap);
  });
  reg(knurledNormal);
  reg(spinnerMap);
  reg(pcbMap);
  reg(dialMap);
  reg(vernierMap);
  reg(breadboardMap);
  reg(contactShadowTex);

  // Polished black basalt / obsidian: glossy with real reflections instead of a flat black block
  const matObsidian = new THREE.MeshPhysicalMaterial({
    color: 0x1d222a,
    roughness: 0.16,
    metalness: 0.18,
    normalMap: slateMaps.normalMap,
    normalScale: new THREE.Vector2(0.08, 0.08),
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.15,
  });

  // Honed slate / graphite stone
  const matDarkSlate = new THREE.MeshPhysicalMaterial({
    map: slateMaps.map,
    roughness: 0.62,
    metalness: 0.05,
    roughnessMap: slateMaps.roughnessMap,
    normalMap: slateMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.35,
  });

  const matBreadboard = new THREE.MeshPhysicalMaterial({
    map: breadboardMap,
    roughness: 0.36,
    metalness: 0.68,
    roughnessMap: darkSteelMaps.roughnessMap,
    bumpMap: breadboardMap,
    bumpScale: 0.008,
    clearcoat: 0.18,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.18,
  });

  const matTitanium = new THREE.MeshPhysicalMaterial({
    map: titaniumMaps.map,
    roughness: 0.24,
    metalness: 0.94,
    roughnessMap: titaniumMaps.roughnessMap,
    normalMap: titaniumMaps.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    clearcoat: 0.1,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.55,
  });

  const matSteelDark = new THREE.MeshPhysicalMaterial({
    map: darkSteelMaps.map,
    roughness: 0.3,
    metalness: 0.9,
    roughnessMap: darkSteelMaps.roughnessMap,
    normalMap: darkSteelMaps.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.08,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.65,
  });

  const matCarbon = new THREE.MeshPhysicalMaterial({
    map: carbonMaps.map,
    roughness: 0.4,
    metalness: 0.28,
    roughnessMap: carbonMaps.roughnessMap,
    normalMap: carbonMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.45,
  });

  const matBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.24,
    metalness: 0.96,
    roughnessMap: brassMaps.roughnessMap,
    normalMap: brassMaps.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.14,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.55,
  });

  const matKnurledBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.32,
    metalness: 0.94,
    roughnessMap: brassMaps.roughnessMap,
    normalMap: knurledNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    envMapIntensity: 1.4,
  });

  const matCopper = new THREE.MeshPhysicalMaterial({
    map: copperMaps.map,
    roughness: 0.24,
    metalness: 0.95,
    roughnessMap: copperMaps.roughnessMap,
    normalMap: copperMaps.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.14,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.55,
  });

  const matSandstone = new THREE.MeshStandardMaterial({
    map: sandstoneMaps.map,
    roughness: 0.92,
    metalness: 0.02,
    roughnessMap: sandstoneMaps.roughnessMap,
    normalMap: sandstoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.46, 0.46),
    envMapIntensity: 0.48,
  });

  const matSandstoneDark = new THREE.MeshStandardMaterial({
    map: sandstoneDarkMaps.map,
    roughness: 0.9,
    metalness: 0.03,
    roughnessMap: sandstoneDarkMaps.roughnessMap,
    normalMap: sandstoneDarkMaps.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    envMapIntensity: 0.48,
  });

  const matCeramic = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf5,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.54,
    envMapIntensity: 1.38,
  });

  const matParchmentRoll = new THREE.MeshPhysicalMaterial({
    map: sandstoneDarkMaps.map,
    color: 0xb6895b,
    roughness: 0.88,
    metalness: 0.02,
    normalMap: sandstoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    sheen: 0.5,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xfde68a),
  });

  const matCrimsonSeal = new THREE.MeshPhysicalMaterial({
    color: 0x991b1b,
    emissive: 0x3b0707,
    emissiveIntensity: 0.28,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    normalMap: sandstoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });

  const matBioGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcbeafe,
    roughness: 0.04,
    metalness: 0.08,
    transparent: true,
    opacity: 0.25,
    ior: 1.52,
    reflectivity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false,
    envMapIntensity: 1.9,
  });

  const matVialGlass = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.04,
    metalness: 0.06,
    transparent: true,
    opacity: 0.36,
    ior: 1.5,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
  });

  const matCrystalGlass = new THREE.MeshPhysicalMaterial({
    color: 0xbfe6ff,
    roughness: 0.03,
    metalness: 0,
    transmission: 1,
    thickness: 0.35,
    ior: 1.72,
    attenuationColor: new THREE.Color(0x4fb8f0),
    attenuationDistance: 0.6,
    specularIntensity: 1,
    iridescence: 0.55,
    iridescenceIOR: 1.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.0,
  });

  const matOpticalLens = new THREE.MeshPhysicalMaterial({
    color: 0x0d213d,
    roughness: 0.04,
    metalness: 0.15,
    ior: 1.65,
    reflectivity: 1.0,
    iridescence: 0.85,
    iridescenceIOR: 1.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.1,
  });

  const matSpinnerCone = new THREE.MeshPhysicalMaterial({
    map: spinnerMap,
    roughness: 0.26,
    metalness: 0.52,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.28,
  });

  const matPcbBoard = new THREE.MeshPhysicalMaterial({
    map: pcbMap,
    roughness: 0.36,
    metalness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.2,
  });

  const matGaugeDial = new THREE.MeshStandardMaterial({
    map: dialMap,
    roughness: 0.22,
    metalness: 0.3,
  });

  const makeLiquidMat = (colorHex: number, emissiveHex: number) =>
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.82,
      ior: 1.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    });

  const matLiquidCyan = makeLiquidMat(0x0284c7, 0x0369a1);
  const matLiquidTeal = makeLiquidMat(0x0d9488, 0x0f766e);
  const matLiquidAmber = makeLiquidMat(0xd97706, 0x92400e);
  const matLiquidCobalt = makeLiquidMat(0x2563eb, 0x1e40af);

  const matVernierScale = new THREE.MeshPhysicalMaterial({
    map: vernierMap,
    roughness: 0.26,
    metalness: 0.84,
    normalMap: titaniumMaps.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.18,
  });

  const matContactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.84,
  });

  return {
    textures,
    matObsidian,
    matDarkSlate,
    matBreadboard,
    matTitanium,
    matSteelDark,
    matCarbon,
    matBrass,
    matKnurledBrass,
    matCopper,
    matSandstone,
    matSandstoneDark,
    matCeramic,
    matParchmentRoll,
    matCrimsonSeal,
    matBioGlass,
    matVialGlass,
    matCrystalGlass,
    matOpticalLens,
    matSpinnerCone,
    matPcbBoard,
    matGaugeDial,
    matLiquidCyan,
    matLiquidTeal,
    matLiquidAmber,
    matLiquidCobalt,
    matVernierScale,
    matContactShadow,
  };
}

/**
 * Upgrades the material pack in place with real Nano Banana photographic PBR sets
 * (carbon weave, Hampi sandstone, antique hammered brass, honed dark concrete stone).
 */
function applyPhotoPbrToPack(
  pbr: PbrMaterialPack,
  assets: PhotoAssetPack,
  registry: THREE.Texture[],
): void {
  if (assets.carbonWeave) {
    applyPbrSet(pbr.matCarbon, assets.carbonWeave, 2.2, 2.2, 0.95, registry, {
      roughness: 0.95,
    });
    pbr.matCarbon.clearcoat = 0.72;
    pbr.matCarbon.clearcoatRoughness = 0.12;
    pbr.matCarbon.metalness = 0.22;
    pbr.matCarbon.envMapIntensity = 1.55;
    pbr.matCarbon.needsUpdate = true;
  }

  if (assets.sandstoneAshlar) {
    applyPbrSet(pbr.matSandstone, assets.sandstoneAshlar, 1.4, 1.4, 1.15, registry, {
      roughness: 1.0,
    });
    pbr.matSandstone.color.setHex(0xe2c7a4);
    pbr.matSandstone.envMapIntensity = 0.72;
    pbr.matSandstone.needsUpdate = true;

    applyPbrSet(pbr.matSandstoneDark, assets.sandstoneAshlar, 1.5, 1.5, 1.3, registry, {
      roughness: 1.0,
    });
    pbr.matSandstoneDark.color.setHex(0x8c6848);
    pbr.matSandstoneDark.envMapIntensity = 0.65;
    pbr.matSandstoneDark.needsUpdate = true;

    applyPbrSet(pbr.matParchmentRoll, assets.sandstoneAshlar, 1.0, 1.0, 0.55, registry, {
      keepColor: true,
      roughness: 0.92,
    });
  }

  if (assets.antiqueBrass) {
    applyPbrSet(pbr.matBrass, assets.antiqueBrass, 1.5, 1.5, 0.75, registry, {
      roughness: 0.92,
    });
    pbr.matBrass.color.setHex(0xffdfa0);
    pbr.matBrass.metalness = 0.96;
    pbr.matBrass.envMapIntensity = 1.65;
    pbr.matBrass.needsUpdate = true;

    // Preserve the knurled normal map on matKnurledBrass while upgrading its albedo/roughness
    pbr.matKnurledBrass.map = pbr.matBrass.map;
    pbr.matKnurledBrass.roughnessMap = pbr.matBrass.roughnessMap;
    pbr.matKnurledBrass.color.setHex(0xf5d494);
    pbr.matKnurledBrass.metalness = 0.95;
    pbr.matKnurledBrass.envMapIntensity = 1.5;
    pbr.matKnurledBrass.needsUpdate = true;
  }

  if (assets.concreteFloor) {
    applyPbrSet(pbr.matDarkSlate, assets.concreteFloor, 1.8, 1.8, 0.85, registry, {
      roughness: 0.95,
    });
    pbr.matDarkSlate.color.setHex(0x525861);
    pbr.matDarkSlate.clearcoat = 0.22;
    pbr.matDarkSlate.clearcoatRoughness = 0.36;
    pbr.matDarkSlate.envMapIntensity = 1.4;
    pbr.matDarkSlate.needsUpdate = true;

    pbr.matObsidian.normalMap = pbr.matDarkSlate.normalMap;
    pbr.matObsidian.normalScale.set(0.14, 0.14);
    pbr.matObsidian.roughness = 0.14;
    pbr.matObsidian.clearcoat = 1.0;
    pbr.matObsidian.clearcoatRoughness = 0.04;
    pbr.matObsidian.envMapIntensity = 2.3;
    pbr.matObsidian.needsUpdate = true;
  }
}
return { createStudioEnvironment, applyVertexAmbientOcclusion, createPbrMaterialPack, applyPhotoPbrToPack };
})();

export const { createTitaniumMonolithTexture, createDroneShroudTexture, createBioChamberTexture, createRoyalCharterScrollTexture, createRoyalObeliskTexture, createCraftConsoleTexture, createAcademicColumnFaceTexture, createContactPrismTexture, createEngravedPlateTexture } = (() => {
function configureTexture(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createRetinaCanvas(
  logicalW: number,
  logicalH: number,
  scale = 2,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  // Large 1024px panels already match screen resolution at 1x-1.15x; smaller plaques use 1.5x.
  const s = logicalW >= 800 ? 1.15 : Math.min(scale, 1.5);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * s);
  canvas.height = Math.round(logicalH * s);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(s, s);
  return { canvas, ctx };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  let count = 0;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      count += 1;
      if (count >= maxLines) {
        ctx.fillText(
          `${line.slice(0, Math.max(0, line.length - 1))}…`,
          x,
          currY,
        );
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - size, cy);
  ctx.lineTo(cx + size, cy);
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx, cy + size);
  ctx.stroke();
}

function fitDelimitedTags(
  ctx: CanvasRenderingContext2D,
  raw: string,
  maxWidth: number,
  separator = ' · ',
): string {
  const parts = raw
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);
  let fitted = '';
  for (const part of parts) {
    const candidate = fitted ? `${fitted}${separator}${part}` : part;
    if (ctx.measureText(candidate).width <= maxWidth) {
      fitted = candidate;
    } else {
      break;
    }
  }
  return fitted || raw;
}

/**
 * ACT 1: Laser-Etched Precision Aerospace Titanium Monolith Spec Plate
 */
function createTitaniumMonolithTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b111c');
    grad.addColorStop(0.5, '#090e17');
    grad.addColorStop(1, '#060910');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(238, 242, 247, 0.015)';
    for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1);

    ctx.strokeStyle = 'rgba(238, 242, 247, 0.16)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(20, 18, w - 40, h - 36);
    drawCrosshair(ctx, 20, 18, 8, '#5ab9fc');
    drawCrosshair(ctx, w - 20, 18, 8, '#5ab9fc');
    drawCrosshair(ctx, 20, h - 18, 8, '#5ab9fc');
    drawCrosshair(ctx, w - 20, h - 18, 8, '#5ab9fc');

    ctx.fillStyle = '#5ab9fc';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`SPEC SHEET · ${data.profile.location.toUpperCase()}`, 38, 52);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 44px "Space Grotesk", system-ui, sans-serif';
    wrapText(ctx, data.profile.fullName.toUpperCase(), 38, 108, w - 76, 48, 2);

    ctx.fillStyle = '#98a3b3';
    ctx.font = '500 20px "IBM Plex Sans", system-ui, sans-serif';
    const headlineY = wrapText(ctx, data.profile.roleHeadline, 38, 152, w - 76, 28, 2);

    ctx.fillStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.fillRect(38, headlineY + 8, w - 76, 1.2);
    ctx.fillStyle = '#5ab9fc';
    ctx.fillRect(38, headlineY + 7, 130, 2.5);

    const metrics = [
      { k: 'IIT MADRAS · AI', v: '8.2 CGPA', s: 'B.Sc Data Science & AI', c: '#5ab9fc' },
      { k: 'UCEK · MECH', v: '7.2 CGPA', s: 'B.Tech Mechanical Eng', c: '#2dd4bf' },
      { k: 'INNO-V8 FUND', v: 'PHASE 1', s: 'EMI Drone Team Lead', c: '#e5a93c' },
      { k: 'BOARD & CS50', v: '96% / 95%', s: 'Class XII/X · Harvard Py', c: '#eef2f7' },
    ];
    const gridTop = headlineY + 28;
    const cellW = (w - 92) / 2;
    const cellH = 116;
    metrics.forEach((m, i) => {
      const cx = 38 + (i % 2) * (cellW + 16);
      const cy = gridTop + Math.floor(i / 2) * (cellH + 14);
      ctx.fillStyle = 'rgba(14, 21, 34, 0.9)';
      ctx.fillRect(cx, cy, cellW, cellH);
      ctx.strokeStyle = 'rgba(238, 242, 247, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, cy, cellW, cellH);

      ctx.fillStyle = m.c;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(m.k, cx + 16, cy + 28);

      ctx.fillStyle = '#eef2f7';
      ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(m.v, cx + 16, cy + 70);

      ctx.fillStyle = '#98a3b3';
      ctx.font = '500 15px "IBM Plex Sans", system-ui, sans-serif';
      ctx.fillText(m.s, cx + 16, cy + 98);
    });

    const thesisTop = gridTop + cellH * 2 + 44;
    ctx.fillStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.fillRect(38, thesisTop - 16, w - 76, 1.2);

    ctx.fillStyle = '#eef2f7';
    ctx.font = 'italic 400 26px "Instrument Serif", Georgia, serif';
    const nextY = wrapText(ctx, data.profile.heroHeadline, 38, thesisTop + 14, w - 76, 32, 2);

    ctx.fillStyle = '#c4cdd9';
    ctx.font = '400 20px "IBM Plex Sans", system-ui, sans-serif';
    wrapText(ctx, data.profile.heroLead, 38, nextY + 10, w - 76, 29, 5);

    ctx.fillStyle = 'rgba(90, 185, 252, 0.1)';
    ctx.fillRect(38, h - 80, w - 76, 44);
    ctx.strokeStyle = 'rgba(90, 185, 252, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(38, h - 80, w - 76, 44);
    ctx.fillStyle = '#5ab9fc';
    ctx.font = '600 14.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCROLL DOWN TO EXPLORE 6 WORLDS  ↓', w / 2, h - 52);
    ctx.textAlign = 'left';

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 680;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  // Anodized dark aerospace titanium gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0b111c');
  grad.addColorStop(0.5, '#090e17');
  grad.addColorStop(1, '#060910');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-metal micro grain
  ctx.fillStyle = 'rgba(238, 242, 247, 0.014)';
  for (let y = 0; y < h; y += 5) {
    ctx.fillRect(0, y, w, 1);
  }

  // Fine perimeter architectural datum border + corner calibration ticks
  ctx.strokeStyle = 'rgba(238, 242, 247, 0.16)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(36, 26, w - 72, h - 52);

  drawCrosshair(ctx, 36, 26, 8, '#5ab9fc');
  drawCrosshair(ctx, w - 36, 26, 8, '#5ab9fc');
  drawCrosshair(ctx, 36, h - 26, 8, '#5ab9fc');
  drawCrosshair(ctx, w - 36, h - 26, 8, '#5ab9fc');

  // Vernier calibration ticks along outer margin
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.34)';
  ctx.lineWidth = 1.5;
  for (let ty = 60; ty <= h - 60; ty += 28) {
    const tickLen = ty % 112 === 0 ? 14 : 7;
    ctx.beginPath();
    ctx.moveTo(14, ty);
    ctx.lineTo(14 + tickLen, ty);
    ctx.moveTo(w - 14, ty);
    ctx.lineTo(w - 14 - tickLen, ty);
    ctx.stroke();
  }

  // Top Header Strip (Plain crisp location & portfolio classification)
  ctx.fillStyle = '#5ab9fc';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `SPEC SHEET · ${data.profile.location.toUpperCase()}`,
    64,
    66,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#98a3b3';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText('DUAL-DEGREE SYSTEMS & RESEARCH ARCHIVE', w - 64, 66);
  ctx.textAlign = 'left';

  // Primary Identity Display
  ctx.fillStyle = '#eef2f7';
  ctx.font = '700 64px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(data.profile.fullName.toUpperCase(), 64, 146);

  // Subtle micro wireframe schematic on right header corner (drone + helix + gear glyph)
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(w - 110, 134, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(229, 169, 60, 0.48)';
  ctx.beginPath();
  ctx.arc(w - 110, 134, 21, 0.25, Math.PI * 1.65);
  ctx.stroke();
  drawCrosshair(ctx, w - 110, 134, 42, 'rgba(238, 242, 247, 0.14)');

  // Role Headline
  ctx.fillStyle = '#98a3b3';
  ctx.font = '500 22px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(data.profile.roleHeadline, 64, 186);

  // Architectural hairline divider
  ctx.fillStyle = 'rgba(238, 242, 247, 0.14)';
  ctx.fillRect(64, 212, w - 128, 1.2);
  ctx.fillStyle = '#5ab9fc';
  ctx.fillRect(64, 211, 160, 2.5);

  // Architectural Specification Table (Clean 4-column hairline ledger — zero generic rounded boxes!)
  const metrics = [
    {
      k: 'IIT MADRAS · AI',
      v: '8.2 CGPA',
      s: 'B.Sc Data Science & AI',
      c: '#5ab9fc',
    },
    {
      k: 'UCEK-JNTUK · MECH',
      v: '7.2 CGPA',
      s: 'B.Tech Mechanical Eng',
      c: '#2dd4bf',
    },
    {
      k: 'INNO-V8 FUND',
      v: 'PHASE 1',
      s: 'EMI Drone Team Lead',
      c: '#e5a93c',
    },
    {
      k: 'BOARD & CS50',
      v: '96% / 95%',
      s: 'Class XII / X · Harvard Py',
      c: '#eef2f7',
    },
  ];

  const colW = (w - 128) / 4;
  metrics.forEach((m, i) => {
    const mx = 64 + i * colW;
    const my = 246;

    if (i > 0) {
      ctx.fillStyle = 'rgba(238, 242, 247, 0.11)';
      ctx.fillRect(mx - 12, my, 1, 108);
    }

    ctx.fillStyle = m.c;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(m.k, mx, my + 16);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 34px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(m.v, mx, my + 62);

    ctx.fillStyle = '#98a3b3';
    ctx.font = '500 15px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(m.s, mx, my + 92);
  });

  // Lower divider
  ctx.fillStyle = 'rgba(238, 242, 247, 0.14)';
  ctx.fillRect(64, 378, w - 128, 1.2);

  // Editorial Serif + Sans Thesis Block
  ctx.fillStyle = '#eef2f7';
  ctx.font = 'italic 400 30px "Instrument Serif", Georgia, serif';
  wrapText(ctx, data.profile.heroHeadline, 64, 430, w - 128, 36, 1);

  ctx.fillStyle = '#c4cdd9';
  ctx.font = '400 20px "IBM Plex Sans", system-ui, sans-serif';
  wrapText(ctx, data.profile.heroLead, 64, 476, w - 128, 30, 3);

  // Precision Datum Footer Strip (pure-scroll hint + real systems index)
  ctx.fillStyle = 'rgba(238, 242, 247, 0.04)';
  ctx.fillRect(64, 590, w - 128, 44);
  ctx.strokeStyle = 'rgba(238, 242, 247, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 590, w - 128, 44);

  ctx.fillStyle = '#5ab9fc';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('SCROLL TO EXPLORE 6 WORLDS  ↓', 82, 617);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#98a3b3';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(
    'EMI DRONE · HELIXTRACE DNA · EMPIRES · ACADEMICS · UPLINK',
    w - 82,
    617,
  );
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * ACT 2: Substation Engineering Blueprint & Flight Telemetry Shroud
 */
function createDroneShroudTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  const drone = data.projects[0];
  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#07141d');
    grad.addColorStop(1, '#040a10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(45, 212, 191, 0.05)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < w; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 18);
      ctx.lineTo(gx, h - 18);
      ctx.stroke();
    }
    for (let gy = 40; gy < h; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(18, gy);
      ctx.lineTo(w - 18, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#e5a93c';
    for (let sx = 0; sx < w; sx += 56) ctx.fillRect(sx, 0, 22, 6);

    ctx.fillStyle = '#2dd4bf';
    ctx.font = '600 13.5px "JetBrains Mono", monospace';
    ctx.fillText('INNO-V8 PHASE 1 · SPARKS FELLOW', 34, 42);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('Autonomous High-Voltage Line', 34, 88);
    ctx.fillText('Perching & EMI Power Harvester', 34, 126);

    // Compact CAD wire-clamp schematic band
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(34, 146, w - 68, 72);
    ctx.strokeStyle = '#d97742';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(56, 182);
    ctx.lineTo(290, 182);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90, 185, 252, 0.58)';
    ctx.lineWidth = 1.3;
    [130, 172, 214].forEach((cx) => {
      ctx.beginPath();
      ctx.ellipse(cx, 182, 8, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#2dd4bf';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText('CAD: EMI COIL CLAMP', 316, 178);
    ctx.fillStyle = '#98a3b3';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText('ROS 2 + PX4 + GAZEBO', 316, 200);

    // Highlight Banner
    ctx.fillStyle = 'rgba(45, 212, 191, 0.12)';
    ctx.fillRect(34, 232, w - 68, 44);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.42)';
    ctx.strokeRect(34, 232, w - 68, 44);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(drone.headlineMetric, 46, 259);

    ctx.fillStyle = '#dce4ee';
    ctx.font = '400 19px "IBM Plex Sans", system-ui, sans-serif';
    let y = wrapText(ctx, drone.summary, 34, 304, w - 68, 26, 3);

    ctx.fillStyle = '#98a3b3';
    ctx.font = '500 17.5px "IBM Plex Sans", system-ui, sans-serif';
    y = wrapText(ctx, `Architecture: ${drone.architecture}`, 34, y + 6, w - 68, 24, 4);

    let by = Math.max(y + 14, 492);
    drone.outcomes.slice(0, 3).forEach((item, idx) => {
      ctx.fillStyle = '#2dd4bf';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(`0${idx + 1}`, 34, by);
      ctx.fillStyle = '#eef2f7';
      ctx.font = '500 17.5px "IBM Plex Sans", system-ui, sans-serif';
      by = wrapText(ctx, item, 70, by, w - 104, 24, 2) + 10;
    });

    ctx.fillStyle = 'rgba(238, 242, 247, 0.05)';
    ctx.fillRect(34, h - 104, w - 68, 82);
    ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.strokeRect(34, h - 104, w - 68, 82);
    ctx.fillStyle = '#e5a93c';
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    ctx.fillText('TOOLCHAIN', 48, h - 80);

    const pBtnW = 172;
    const pBtnX = w - 34 - pBtnW - 10;
    ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
    ctx.fillRect(pBtnX, h - 98, pBtnW, 26);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pBtnX, h - 98, pBtnW, 26);
    ctx.fillStyle = '#2dd4bf';
    ctx.font = '700 11.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PROJECT DRIVE ↗', pBtnX + pBtnW / 2, h - 81);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#eef2f7';
    ctx.font = '500 13.5px "JetBrains Mono", monospace';
    wrapText(ctx, drone.technologies, 48, h - 54, w - 96, 20, 2);

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 640;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#07141d');
  grad.addColorStop(1, '#040a10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural blueprint grid
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 48; gx < w; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 24);
    ctx.lineTo(gx, h - 24);
    ctx.stroke();
  }
  for (let gy = 48; gy < h; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(24, gy);
    ctx.lineTo(w - 24, gy);
    ctx.stroke();
  }

  // Industrial top calibration strip
  ctx.fillStyle = '#2dd4bf';
  ctx.fillRect(0, 0, w, 6);
  ctx.fillStyle = '#e5a93c';
  for (let sx = 0; sx < w; sx += 72) {
    ctx.fillRect(sx, 0, 28, 6);
  }

  ctx.fillStyle = '#2dd4bf';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('FUNDED HARDWARE PROTOTYPE  ·  EMI WIRE PERCHING', 48, 52);

  ctx.fillStyle = '#e5a93c';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('INNO-V8 PHASE 1 (APR 2025)  ·  SPARKS FELLOW', w - 48, 52);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#eef2f7';
  ctx.font = '700 35px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('Autonomous High-Voltage Line', 48, 106);
  ctx.fillText('Perching & EMI Power Harvester', 48, 148);

  // Vector Blueprint Schematic of Wire-Perching Gripper + EMI Flux (Top Right)
  const sx = 786;
  const sy = 104;
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.52)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sx, sy - 42, 190, 102);
  // Power line wire
  ctx.strokeStyle = '#d97742';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx + 14, sy + 10);
  ctx.lineTo(sx + 176, sy + 10);
  ctx.stroke();
  // Flux ellipses
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.55)';
  ctx.lineWidth = 1.2;
  [0.35, 0.5, 0.65].forEach((pos) => {
    ctx.beginPath();
    ctx.ellipse(sx + 190 * pos, sy + 10, 8, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.fillStyle = '#2dd4bf';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('CAD: EMI COIL CLAMP', sx + 12, sy + 48);

  // Clean Metric Bar
  ctx.fillStyle = 'rgba(45, 212, 191, 0.11)';
  ctx.fillRect(48, 182, w - 96, 46);
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(48, 182, w - 96, 46);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(drone.headlineMetric, 66, 211);

  // Description & Architecture
  ctx.fillStyle = '#dce4ee';
  ctx.font = '400 20px "IBM Plex Sans", system-ui, sans-serif';
  let y = wrapText(ctx, drone.summary, 48, 266, w - 96, 29, 3);

  ctx.fillStyle = '#98a3b3';
  ctx.font = '500 18px "IBM Plex Sans", system-ui, sans-serif';
  y = wrapText(
    ctx,
    `Architecture: ${drone.architecture}`,
    48,
    y + 10,
    w - 96,
    27,
    2,
  );

  // Key Outcomes (clean hairline markers)
  let by = Math.max(y + 20, 404);
  drone.outcomes.slice(0, 3).forEach((item, idx) => {
    ctx.fillStyle = '#2dd4bf';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`0${idx + 1}`, 48, by);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '500 18px "IBM Plex Sans", system-ui, sans-serif';
    by = wrapText(ctx, item, 88, by, w - 136, 25, 2) + 8;
  });

  // Stack Strip + Interactive Drive Link Badge
  ctx.fillStyle = 'rgba(238, 242, 247, 0.05)';
  ctx.fillRect(48, h - 68, w - 96, 42);
  ctx.strokeStyle = 'rgba(238, 242, 247, 0.12)';
  ctx.strokeRect(48, h - 68, w - 96, 42);
  ctx.fillStyle = '#e5a93c';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('TOOLCHAIN', 66, h - 42);
  ctx.fillStyle = '#eef2f7';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  wrapText(ctx, drone.technologies, 160, h - 42, w - 415, 18, 1);

  const btnW = 196;
  const btnX = w - 48 - btnW - 6;
  ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
  ctx.fillRect(btnX, h - 62, btnW, 30);
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(btnX, h - 62, btnW, 30);

  ctx.fillStyle = '#2dd4bf';
  ctx.font = '700 12.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PROJECT DRIVE ↗', btnX + btnW / 2, h - 42);
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * ACT 3: HelixTrace Bio-Sequencer Chamber Texture — Zero Violet, Zero Left-Bar Boxes
 */
function createBioChamberTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  const pillars = [
    {
      tag: '01 · ML PIPELINES',
      title: 'Python, NumPy & Sequence Pattern Discovery',
      body: 'Built k-mer encoders, unsupervised clustering, and local LLM workflows to detect genomic motifs.',
      c: '#38bdf8',
    },
    {
      tag: '02 · HEREDITARY ARCHIVE',
      title: 'Nature’s Densest Biological Code',
      body: 'Analyzed open genomic datasets for subtle sequence signatures preserved across generations.',
      c: '#e5a93c',
    },
    {
      tag: '03 · INDEPENDENT R&D',
      title: 'Founder Iteration Beyond Textbooks',
      body: 'Self-taught bioinformatics through late-night experiments, noisy data, and deep scientific curiosity.',
      c: '#2dd4bf',
    },
  ];

  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#07131e');
    grad.addColorStop(0.5, '#081825');
    grad.addColorStop(1, '#040b12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const bases = ['A', 'T', 'G', 'C', 'C', 'G', 'T', 'A', 'G', 'A'];
    const baseCols: Record<string, string> = {
      A: '#38bdf8',
      T: '#e5a93c',
      G: '#2dd4bf',
      C: '#e2e8f0',
    };
    ctx.beginPath();
    for (let x = 0; x <= 210; x += 4) {
      const wy = 46 + Math.sin(x * 0.09) * 10 + Math.cos(x * 0.2) * 5;
      if (x === 0) ctx.moveTo(316 + x, wy);
      else ctx.lineTo(316 + x, wy);
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    bases.forEach((b, i) => {
      const bx = 320 + i * 21;
      ctx.fillStyle = baseCols[b];
      ctx.fillRect(bx, 24, 14, 4);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(b, bx + 2, 41);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 13.5px "JetBrains Mono", monospace';
    ctx.fillText('BIO-SEQUENCER · DNA & ML', 36, 42);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 34px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('HelixTrace: Machine Learning', 36, 94);
    ctx.fillText('Meets the Human Genome', 36, 134);

    const pub = data.publications[0];
    ctx.fillStyle = '#dce4ee';
    ctx.font = '400 19.5px "IBM Plex Sans", system-ui, sans-serif';
    let y = wrapText(ctx, pub.abstract, 36, 178, w - 72, 28, 6);

    y = Math.max(y + 18, 352);
    pillars.forEach((p, idx) => {
      const py = y + idx * 144;
      ctx.fillStyle = 'rgba(14, 24, 38, 0.9)';
      ctx.fillRect(36, py, w - 72, 128);
      ctx.strokeStyle = 'rgba(238, 242, 247, 0.16)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(36, py, w - 72, 128);

      ctx.fillStyle = p.c;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(p.tag, 52, py + 28);

      ctx.fillStyle = '#eef2f7';
      ctx.font = '700 19.5px "Space Grotesk", system-ui, sans-serif';
      wrapText(ctx, p.title, 52, py + 56, w - 104, 24, 1);

      ctx.fillStyle = '#b4c0cf';
      ctx.font = '400 17px "IBM Plex Sans", system-ui, sans-serif';
      wrapText(ctx, p.body, 52, py + 84, w - 104, 23, 2);
    });

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 680;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#07131e');
  grad.addColorStop(0.5, '#081825');
  grad.addColorStop(1, '#040b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Volumetric lab scale marks along left edge
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  for (let i = 0; i < 8; i++) {
    const ty = 80 + i * 74;
    ctx.beginPath();
    ctx.moveTo(12, ty);
    ctx.lineTo(28, ty);
    ctx.stroke();
    ctx.fillText(`${(8 - i) * 10}uL`, 12, ty - 6);
  }

  // Base-pair chromatogram trace (top right) — cyan, amber, teal, slate (NO violet!)
  const bases = ['A', 'T', 'G', 'C', 'C', 'G', 'T', 'A', 'G', 'A'];
  const colors: Record<string, string> = {
    A: '#38bdf8',
    T: '#e5a93c',
    G: '#2dd4bf',
    C: '#e2e8f0',
  };
  ctx.beginPath();
  for (let x = 0; x <= 290; x += 4) {
    const wy =
      52 + Math.sin(x * 0.08) * 12 + Math.cos(x * 0.19) * 6;
    if (x === 0) ctx.moveTo(676 + x, wy);
    else ctx.lineTo(676 + x, wy);
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  bases.forEach((b, i) => {
    const bx = 682 + i * 29;
    ctx.fillStyle = colors[b];
    ctx.fillRect(bx, 28, 18, 4);
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(b, bx + 4, 46);
  });

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('BIO-SEQUENCER CHAMBER  ·  DNA & ML VENTURE', 64, 54);

  ctx.fillStyle = '#eef2f7';
  ctx.font = '700 44px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('HelixTrace: Machine Learning', 64, 114);
  ctx.fillText('Meets the Human Genome', 64, 162);

  const pub = data.publications[0];
  ctx.fillStyle = '#dce4ee';
  ctx.font = '400 21px "IBM Plex Sans", system-ui, sans-serif';
  let y = wrapText(ctx, pub.abstract, 64, 214, 900, 31, 4);

  y = Math.max(y + 18, 356);
  pillars.forEach((p, idx) => {
    const py = y + idx * 96;
    ctx.fillStyle = 'rgba(14, 24, 38, 0.85)';
    ctx.fillRect(64, py, 900, 82);
    ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(64, py, 900, 82);

    ctx.fillStyle = p.c;
    ctx.font = '600 13.5px "JetBrains Mono", monospace';
    ctx.fillText(p.tag, 84, py + 28);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(p.title, 312, py + 29);

    ctx.fillStyle = '#b4c0cf';
    ctx.font = '400 17px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(p.body, 84, py + 60);
  });

  return configureTexture(canvas, renderer);
}

/**
 * ACT 4: Engraved Copper-Plate Tamrapatra & Classical Sanskrit Scroll
 */
function createRoyalCharterScrollTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  const bands = [
    {
      tag: 'SOVEREIGN EMPIRES',
      title: 'Maurya · Satavahana · Chola · Kakatiya · Vijayanagara',
      desc: 'Studying dynastic chronicles, maritime expansion, Deccan statecraft, and fort engineering.',
    },
    {
      tag: 'CLASSICAL SANSKRIT',
      title: 'Literature, Epigraphy & Copper-Plate Charters',
      desc: 'Reading classical Sanskrit grammar, historical treatises, stone inscriptions, and royal grants.',
    },
    {
      tag: 'ROYAL LINEAGE',
      title: 'Ancestral Heritage Guiding Long-Horizon Leadership',
      desc: 'Belonging to a royal Indian lineage cultivated lifelong devotion to Indian civilization and craft.',
    },
  ];

  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1d130a');
    grad.addColorStop(0.5, '#25180d');
    grad.addColorStop(1, '#140c06');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.44)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.fillStyle = '#e5a93c';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText('TAMRAPATRA · INDIAN EMPIRES', 38, 54);

    ctx.fillStyle = '#fcd34d';
    ctx.font = '600 19px "Noto Sans Devanagari", "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('इतिहास · संस्कृतम्', w - 38, 55);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#fef3c7';
    ctx.font = '400 35px "Instrument Serif", Georgia, serif';
    ctx.fillText('Imperial Lineages of India &', 38, 102);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'italic 400 35px "Instrument Serif", Georgia, serif';
    ctx.fillText('Classical Sanskrit Chronicles', 38, 140);

    const pub = data.publications[1];
    ctx.fillStyle = '#efe0c8';
    ctx.font = '400 19.5px "IBM Plex Sans", system-ui, sans-serif';
    let y = wrapText(ctx, pub.abstract, 38, 182, w - 76, 28, 6);

    y = Math.max(y + 18, 356);
    bands.forEach((b, idx) => {
      const by = y + idx * 144;
      ctx.fillStyle = 'rgba(12, 8, 5, 0.78)';
      ctx.fillRect(38, by, w - 76, 128);
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.4)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(38, by, w - 76, 128);

      ctx.fillStyle = '#e5a93c';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(b.tag, 54, by + 28);

      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 15.5px "Space Grotesk", system-ui, sans-serif';
      wrapText(ctx, b.title, 54, by + 56, w - 108, 22, 1);

      ctx.fillStyle = '#dfd0b8';
      ctx.font = '400 16.5px "IBM Plex Sans", system-ui, sans-serif';
      wrapText(ctx, b.desc, 54, by + 84, w - 108, 22, 2);
    });

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 680;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  // Warm burnished copper-bronze manuscript gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1d130a');
  grad.addColorStop(0.5, '#25180d');
  grad.addColorStop(1, '#140c06');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric solar mandala watermark on right upper quadrant
  ctx.save();
  ctx.translate(w - 150, 148);
  ctx.strokeStyle = 'rgba(229, 169, 60, 0.12)';
  ctx.lineWidth = 1;
  for (let r = 24; r <= 88; r += 22) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a) * 88, Math.sin(a) * 88);
    ctx.stroke();
  }
  ctx.restore();

  // Double antique-gold imperial border
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(24, 22, w - 48, h - 44);
  ctx.strokeStyle = 'rgba(229, 169, 60, 0.44)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(36, 34, w - 72, h - 68);

  // Diamond lotus border ornaments
  ctx.fillStyle = '#e5a93c';
  for (let dx = 92; dx <= w - 92; dx += 60) {
    [28, h - 28].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(dx, dy - 5);
      ctx.lineTo(dx + 5, dy);
      ctx.lineTo(dx, dy + 5);
      ctx.lineTo(dx - 5, dy);
      ctx.closePath();
      ctx.fill();
    });
  }

  ctx.fillStyle = '#e5a93c';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(
    'TAMRAPATRA CHARTER  ·  INDIAN EMPIRES & CLASSICAL SANSKRIT',
    62,
    72,
  );

  ctx.fillStyle = '#fcd34d';
  ctx.font = '600 22px "Noto Sans Devanagari", "IBM Plex Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('इतिहास  ·  संस्कृतम्', w - 62, 74);
  ctx.textAlign = 'left';

  // Editorial Serif Headline
  ctx.fillStyle = '#fef3c7';
  ctx.font = '400 46px "Instrument Serif", Georgia, serif';
  ctx.fillText('Imperial Lineages of India &', 62, 134);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'italic 400 46px "Instrument Serif", Georgia, serif';
  ctx.fillText('Classical Sanskrit Chronicles', 62, 182);

  const pub = data.publications[1];
  ctx.fillStyle = '#efe0c8';
  ctx.font = '400 20px "IBM Plex Sans", system-ui, sans-serif';
  let y = wrapText(ctx, pub.abstract, 62, 230, 900, 30, 4);

  y = Math.max(y + 18, 366);
  bands.forEach((b, idx) => {
    const by = y + idx * 92;
    ctx.fillStyle = 'rgba(12, 8, 5, 0.72)';
    ctx.fillRect(62, by, 900, 80);
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(62, by, 900, 80);

    ctx.fillStyle = '#e5a93c';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(b.tag, 82, by + 27);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 19px "Space Grotesk", system-ui, sans-serif';
    wrapText(ctx, b.title, 268, by + 28, 678, 22, 1);

    ctx.fillStyle = '#dfd0b8';
    ctx.font = '400 16px "IBM Plex Sans", system-ui, sans-serif';
    wrapText(ctx, b.desc, 82, by + 58, 860, 20, 1);
  });

  return configureTexture(canvas, renderer);
}

/**
 * ACT 4: Carved Sandstone & Gold Inscription Face for the 3D Temple Chronicle Obelisk
 */
function createRoyalObeliskTexture(
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2a1d12');
  grad.addColorStop(1, '#140e09');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5a93c';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('IMPERIAL CHRONICLE', 256, 84);

  ctx.fillStyle = '#d97706';
  ctx.fillRect(96, 108, 320, 2.5);

  const eras = [
    ['322 BCE', 'MAURYA EMPIRE', 'Pataliputra & Statecraft'],
    ['100 BCE', 'SATAVAHANA', 'Deccan & Andhra Trade'],
    ['850 CE', 'IMPERIAL CHOLAS', 'Maritime & Temple Craft'],
    ['1163 CE', 'KAKATIYA DYNASTY', 'Warangal Fort & Irrigation'],
    ['1336 CE', 'VIJAYANAGARA', 'Hampi Imperial Splendour'],
    ['TIMELESS', 'CLASSICAL SANSKRIT', 'Epigraphy & Literature'],
  ];

  eras.forEach(([yr, title, sub], i) => {
    const ey = 186 + i * 134;
    ctx.fillStyle = '#e5a93c';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(yr, 256, ey);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 27px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(title, 256, ey + 36);

    ctx.fillStyle = '#d6c1a3';
    ctx.font = '500 18px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(sub, 256, ey + 66);

    if (i < eras.length - 1) {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
      ctx.fillRect(186, ey + 90, 140, 2);
    }
  });

  ctx.textAlign = 'left';
  return configureTexture(canvas, renderer);
}

/**
 * ACT 5: Optical Metrology & Polymath Console — ALL 6 SKILLS + Zero Violet!
 */
function createCraftConsoleTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  const edu = [
    { k: 'IIT MADRAS', v: '8.2 CGPA', s: 'B.Sc Data Science & AI', c: '#5ab9fc' },
    { k: 'UCEK-JNTUK', v: '7.2 CGPA', s: 'B.Tech Mechanical Eng', c: '#2dd4bf' },
    { k: 'CLASS XII / X', v: '96% / 95%', s: 'AP Board Distinction', c: '#e5a93c' },
    { k: 'HARVARD UNIV.', v: 'CS50 PY', s: 'Python Certification', c: '#eef2f7' },
  ];

  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0a101b');
    grad.addColorStop(1, '#060910');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(90, 185, 252, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.fillStyle = '#5ab9fc';
    ctx.font = '600 13.5px "JetBrains Mono", monospace';
    ctx.fillText('DUAL-DEGREE ACADEMICS & 6-DOMAIN MATRIX', 32, 46);

    const colW = (w - 76) / 2;
    edu.forEach((c, i) => {
      const cx = 32 + (i % 2) * (colW + 12);
      const cy = 62 + Math.floor(i / 2) * 86;
      ctx.fillStyle = 'rgba(18, 25, 39, 0.9)';
      ctx.fillRect(cx, cy, colW, 76);
      ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(cx, cy, colW, 76);

      ctx.fillStyle = c.c;
      ctx.font = '600 11.5px "JetBrains Mono", monospace';
      ctx.fillText(c.k, cx + 12, cy + 21);

      ctx.fillStyle = '#eef2f7';
      ctx.font = '700 24px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(c.v, cx + 12, cy + 50);

      ctx.fillStyle = '#98a3b3';
      ctx.font = '500 13px "IBM Plex Sans", system-ui, sans-serif';
      ctx.fillText(c.s, cx + 12, cy + 68);
    });

    const skills = data.skills.slice(0, 6);
    skills.forEach((sk, idx) => {
      const sy = 242 + idx * 88;
      const cw = w - 64;
      ctx.fillStyle = 'rgba(13, 19, 31, 0.92)';
      ctx.fillRect(32, sy, cw, 78);
      ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(32, sy, cw, 78);

      const barW = 76;
      const bx = 32 + cw - 14 - barW;
      ctx.fillStyle = 'rgba(238, 242, 247, 0.12)';
      ctx.fillRect(bx, sy + 13, barW, 5);
      ctx.fillStyle = idx % 2 === 0 ? '#5ab9fc' : '#2dd4bf';
      ctx.fillRect(bx, sy + 13, (sk.depthScore / 100) * barW, 5);

      ctx.fillStyle = '#98a3b3';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(sk.domain.toUpperCase(), 46, sy + 19);

      ctx.fillStyle = '#eef2f7';
      ctx.font = '700 17px "Space Grotesk", system-ui, sans-serif';
      wrapText(ctx, sk.name, 46, sy + 42, cw - 28, 20, 1);

      ctx.fillStyle = '#5ab9fc';
      ctx.font = '500 12.5px "JetBrains Mono", monospace';
      ctx.fillText(fitDelimitedTags(ctx, sk.stack, cw - 28), 46, sy + 64);
    });

    ctx.fillStyle = 'rgba(229, 169, 60, 0.14)';
    ctx.fillRect(32, h - 58, w - 64, 34);
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.38)';
    ctx.strokeRect(32, h - 58, w - 64, 34);
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('INNO-V8 DRONE · SPARKS · CS50 · TORQUE 2K25', w / 2, h - 36);
    ctx.textAlign = 'left';

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 680;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0a101b');
  grad.addColorStop(1, '#060910');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(90, 185, 252, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#5ab9fc';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('DUAL-DEGREE ACADEMICS & 6-DOMAIN ENGINEERING MATRIX', 50, 58);

  edu.forEach((c, i) => {
    const cx = 50 + i * 234;
    ctx.fillStyle = 'rgba(18, 25, 39, 0.85)';
    ctx.fillRect(cx, 78, 220, 94);
    ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx, 78, 220, 94);

    ctx.fillStyle = c.c;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(c.k, cx + 14, 102);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(c.v, cx + 14, 137);

    ctx.fillStyle = '#98a3b3';
    ctx.font = '500 14px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(c.s, cx + 14, 160);
  });

  // ALL 6 Core Polymath Skills in a 2x3 Metrology Grid (zero truncation)
  const skills = data.skills.slice(0, 6);
  const cardW = 452;
  const cardH = 132;
  skills.forEach((sk, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = 50 + col * 472;
    const sy = 186 + row * 142;

    ctx.fillStyle = 'rgba(13, 19, 31, 0.9)';
    ctx.fillRect(sx, sy, cardW, cardH);
    ctx.strokeStyle = 'rgba(238, 242, 247, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx, sy, cardW, cardH);

    // Top-right depth gauge bar
    const barW = 84;
    const bx = sx + cardW - 16 - barW;
    ctx.fillStyle = 'rgba(238, 242, 247, 0.12)';
    ctx.fillRect(bx, sy + 16, barW, 5);
    ctx.fillStyle = idx % 2 === 0 ? '#5ab9fc' : '#2dd4bf';
    ctx.fillRect(bx, sy + 16, (sk.depthScore / 100) * barW, 5);

    ctx.fillStyle = '#98a3b3';
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText(sk.domain.toUpperCase(), sx + 16, sy + 22);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 15.5px "Space Grotesk", system-ui, sans-serif';
    wrapText(ctx, sk.name, sx + 16, sy + 46, cardW - 32, 19, 1);

    ctx.fillStyle = '#5ab9fc';
    ctx.font = '500 10.8px "JetBrains Mono", monospace';
    ctx.fillText(fitDelimitedTags(ctx, sk.stack, cardW - 32), sx + 16, sy + 70);

    ctx.fillStyle = '#b4c0cf';
    ctx.font = '400 13px "IBM Plex Sans", system-ui, sans-serif';
    wrapText(ctx, sk.proof, sx + 16, sy + 94, cardW - 32, 17, 2);
  });

  // Honors Footer
  ctx.fillStyle = 'rgba(229, 169, 60, 0.13)';
  ctx.fillRect(50, h - 50, w - 100, 32);
  ctx.strokeStyle = 'rgba(229, 169, 60, 0.35)';
  ctx.strokeRect(50, h - 50, w - 100, 32);
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 13.5px "JetBrains Mono", monospace';
  ctx.fillText(
    'INNO-V8 FUNDED DRONE  ·  SPARKS FELLOW  ·  HARVARD CS50  ·  TORQUE 2K25 & CLUB APEX',
    68,
    h - 29,
  );

  return configureTexture(canvas, renderer);
}

/**
 * ACT 5: Direct-Etched Face for Each 3D Academic Monument Column (512x1024)
 */
function createAcademicColumnFaceTexture(
  renderer: THREE.WebGLRenderer,
  label: string,
  scoreText: string,
  accentHex: string,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  ctx.fillStyle = '#0e1420';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(label.toUpperCase(), 128, 108);

  ctx.fillStyle = '#eef2f7';
  ctx.font = '700 62px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(scoreText, 128, 236);

  // Etched calibration markings down the column
  ctx.fillStyle = 'rgba(238, 242, 247, 0.2)';
  for (let y = 310; y <= 460; y += 26) {
    ctx.fillRect(68, y, 120, 3);
  }
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * ACT 6: High-Tech Holographic Orbital Comm-Terminal HUD Face
 */
function createContactPrismTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
  isPortrait = false,
): THREE.CanvasTexture {
  const rows: [string, string, string][] = [
    ['01 · DIRECT EMAIL', data.profile.email, '#5ab9fc'],
    ['02 · PHONE', '+91-9347022157', '#2dd4bf'],
    ['03 · LINKEDIN', data.profile.linkedin, '#e5a93c'],
    ['04 · GITHUB', data.profile.github, '#5ab9fc'],
  ];

  if (isPortrait) {
    const w = 560;
    const h = 840;
    const { canvas, ctx } = createRetinaCanvas(w, h, 3);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#04101e');
    grad.addColorStop(0.5, '#030a14');
    grad.addColorStop(1, '#061425');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(90, 185, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    const brackets: [number, number, number, number][] = [
      [12, 12, 1, 1],
      [w - 12, 12, -1, 1],
      [12, h - 12, 1, -1],
      [w - 12, h - 12, -1, -1],
    ];
    ctx.strokeStyle = '#5ab9fc';
    ctx.lineWidth = 3.5;
    brackets.forEach(([bx, by, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(bx, by + dy * 28);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + dx * 28, by);
      ctx.stroke();
    });

    ctx.fillStyle = 'rgba(90, 185, 252, 0.1)';
    ctx.fillRect(32, 30, w - 64, 34);
    ctx.strokeStyle = 'rgba(90, 185, 252, 0.32)';
    ctx.strokeRect(32, 30, w - 64, 34);
    ctx.fillStyle = '#5ab9fc';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText('DIRECT UPLINK · OPEN TO WORK', 46, 52);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 42px "Space Grotesk", system-ui, sans-serif';
    wrapText(ctx, data.profile.fullName.toUpperCase(), 34, 108, w - 68, 46, 2);

    ctx.fillStyle = '#8ccdf9';
    ctx.font = '500 19.5px "IBM Plex Sans", system-ui, sans-serif';
    const nextY = wrapText(ctx, data.profile.roleHeadline, 34, 152, w - 68, 27, 2);

    ctx.fillStyle = 'rgba(90, 185, 252, 0.24)';
    ctx.fillRect(34, nextY + 8, w - 68, 1.5);
    ctx.fillStyle = '#5ab9fc';
    ctx.fillRect(34, nextY + 7.5, 140, 2.5);

    const startY = nextY + 30;
    rows.forEach(([k, v, accent], i) => {
      const ry = startY + i * 114;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)';
      ctx.fillRect(34, ry, w - 68, 98);
      ctx.strokeStyle = 'rgba(90, 185, 252, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(34, ry, w - 68, 98);

      ctx.fillStyle = accent;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(k, 50, ry + 32);

      ctx.fillStyle = '#eef2f7';
      ctx.font = '600 22px "IBM Plex Sans", system-ui, sans-serif';
      ctx.fillText(v, 50, ry + 68);
    });

    ctx.fillStyle = 'rgba(90, 185, 252, 0.18)';
    ctx.fillRect(34, h - 98, w - 68, 60);
    ctx.strokeStyle = '#5ab9fc';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(34, h - 98, w - 68, 60);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '600 15.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TAP HOLO-TERMINAL FOR CONTACT & CV', w / 2, h - 62);
    ctx.textAlign = 'left';

    return configureTexture(canvas, renderer);
  }

  const w = 1024;
  const h = 590;
  const { canvas, ctx } = createRetinaCanvas(w, h, 2);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#04101e');
  grad.addColorStop(0.5, '#030a14');
  grad.addColorStop(1, '#061425');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle holographic telemetry grid
  ctx.fillStyle = 'rgba(90, 185, 252, 0.025)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 64; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 24);
    ctx.lineTo(gx, h - 24);
    ctx.stroke();
  }

  // Outer HUD perimeter + laser-cyan targeting brackets
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  const brackets: [number, number, number, number][] = [
    [16, 16, 1, 1],
    [w - 16, 16, -1, 1],
    [16, h - 16, 1, -1],
    [w - 16, h - 16, -1, -1],
  ];
  ctx.strokeStyle = '#5ab9fc';
  ctx.lineWidth = 4;
  brackets.forEach(([bx, by, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(bx, by + dy * 32);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + dx * 32, by);
    ctx.stroke();
  });

  // Top Status Strip (no side bar strip)
  ctx.fillStyle = 'rgba(90, 185, 252, 0.1)';
  ctx.fillRect(46, 38, w - 92, 34);
  ctx.strokeStyle = 'rgba(90, 185, 252, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 38, w - 92, 34);

  ctx.fillStyle = '#5ab9fc';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('DIRECT UPLINK  ·  OPEN FOR ROBOTICS, AI & BIOTECH', 62, 60);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#98a3b3';
  ctx.fillText(data.profile.location.toUpperCase(), w - 62, 60);
  ctx.textAlign = 'left';

  // Identity Callout
  ctx.fillStyle = '#eef2f7';
  ctx.font = '700 54px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(data.profile.fullName.toUpperCase(), 58, 144);

  ctx.fillStyle = '#8ccdf9';
  ctx.font = '500 21px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(data.profile.roleHeadline, 58, 182);

  // Signal divider
  ctx.fillStyle = 'rgba(90, 185, 252, 0.22)';
  ctx.fillRect(58, 204, w - 116, 1.5);
  ctx.fillStyle = '#5ab9fc';
  ctx.fillRect(58, 203.5, 180, 2.5);

  // 2x2 Telemetry Channel Grid (full border, zero left-bar box slop)
  rows.forEach(([k, v, accent], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = 58 + col * 460;
    const ry = 232 + row * 98;
    ctx.fillStyle = 'rgba(8, 20, 34, 0.9)';
    ctx.fillRect(rx, ry, 444, 82);
    ctx.strokeStyle = 'rgba(90, 185, 252, 0.32)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(rx, ry, 444, 82);

    ctx.fillStyle = accent;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(k, rx + 20, ry + 30);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '600 20px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(v, rx + 20, ry + 61);
  });

  // Action Terminal Callout Bar
  ctx.fillStyle = 'rgba(90, 185, 252, 0.18)';
  ctx.fillRect(58, 452, w - 116, 68);
  ctx.strokeStyle = '#5ab9fc';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(58, 452, w - 116, 68);

  ctx.fillStyle = '#eef2f7';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    'CLICK HOLO-TERMINAL OR RESUME DRIVE TO OPEN CORRESPONDENCE & PDF',
    w / 2,
    492,
  );
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * Reusable engraved obsidian & metal plate texture with auto-fit retina typography
 */
function createEngravedPlateTexture(
  renderer: THREE.WebGLRenderer,
  topLabel: string,
  mainText: string,
  accentHex: string,
  w = 512,
  h = 160,
): THREE.CanvasTexture {
  const { canvas, ctx } = createRetinaCanvas(w, h, 3);

  ctx.fillStyle = '#0b1019';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const maxW = w - 40;
  ctx.textAlign = 'center';

  let topSize = w <= 384 ? 17 : 19;
  ctx.font = `600 ${topSize}px "JetBrains Mono", monospace`;
  while (ctx.measureText(topLabel.toUpperCase()).width > maxW && topSize > 11) {
    topSize -= 1;
    ctx.font = `600 ${topSize}px "JetBrains Mono", monospace`;
  }
  ctx.fillStyle = accentHex;
  ctx.fillText(topLabel.toUpperCase(), w / 2, h * 0.36);

  let mainSize = w <= 384 ? 25 : 32;
  ctx.font = `700 ${mainSize}px "Space Grotesk", system-ui, sans-serif`;
  while (ctx.measureText(mainText).width > maxW && mainSize > 14) {
    mainSize -= 1;
    ctx.font = `700 ${mainSize}px "Space Grotesk", system-ui, sans-serif`;
  }
  ctx.fillStyle = '#eef2f7';
  ctx.fillText(mainText, w / 2, h * 0.76);
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}
return { createTitaniumMonolithTexture, createDroneShroudTexture, createBioChamberTexture, createRoyalCharterScrollTexture, createRoyalObeliskTexture, createCraftConsoleTexture, createAcademicColumnFaceTexture, createContactPrismTexture, createEngravedPlateTexture };
})();
