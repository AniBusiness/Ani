import * as THREE from 'three';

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
 * Builds a dark studio cyclorama with crisp softbox strips for PMREMGenerator
 * so metallic bevels, curved shrouds, gears, and glass reflect high-contrast studio highlights.
 */
export function createStudioEnvironment(): {
  scene: THREE.Scene;
  dispose: () => void;
} {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x04070d);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    geometries.push(geo);
    materials.push(mat);
  };

  // Overhead cool aerospace softbox diffuser
  addPanel(16, 4.2, 0xdceeff, 2.35, [0, 12, 2], [0, 0, 0]);
  // High right-front warm key softbox strip (highlights brass, copper, sandstone bevels)
  addPanel(5.5, 11, 0xfff0d6, 3.1, [11, 6, 8], [0, 0, 0]);
  // Left sharp electric-cyan rim kicker strip
  addPanel(3.4, 14, 0x7dd3fc, 2.9, [-12, 3, -5], [0, 0, 0]);
  // Right back amber kicker for dual-temperature separation on steel/titanium
  addPanel(3.2, 11, 0xfbbf24, 1.85, [11, 2, -9], [0, 0, 0]);
  // Subtle lower front camera-fill card so dark underside bevels stay legible
  addPanel(14, 3.2, 0x94a3b8, 0.72, [0, -7, 11], [0, 0, 0]);

  return {
    scene: envScene,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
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
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const band = (fbm2d(0.5, y * 0.42, seed, 3) - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const fine = (hash2d(Math.floor(x * 0.25), y, seed + 9) - 0.5) * 0.7;
      const micro = (fbm2d(x * 0.04, y * 0.65, seed + 31, 2) - 0.5) * 1.1;
      const delta = (band * 0.55 + fine * 0.25 + micro * 0.35) * contrast;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb[0] * (1 + delta * 0.45))));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb[1] * (1 + delta * 0.45))));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb[2] * (1 + delta * 0.45))));
      cImg.data[idx + 3] = 255;

      const rVal = Math.min(255, Math.max(155, Math.round(212 - delta * 95)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const bVal = Math.min(255, Math.max(0, Math.round(128 + delta * 180)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: createTiledTexture(colorCanvas, renderer, repeat, repeat, true),
    roughnessMap: createTiledTexture(roughCanvas, renderer, repeat, repeat, false),
    bumpMap: createTiledTexture(bumpCanvas, renderer, repeat, repeat, false),
  };
}

function createCarbonWeaveMaps(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const tile = 16; // 16px per 2x2 twill repeat -> sharp woven micro-relief
  const cCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  cCan.width = rCan.width = bCan.width = size;
  cCan.height = rCan.height = bCan.height = size;

  const cCtx = cCan.getContext('2d')!;
  const rCtx = rCan.getContext('2d')!;
  const bCtx = bCan.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = (x % tile) / tile;
      const cy = (y % tile) / tile;
      const diag = Math.floor((x / 4 + y / 4) % 4);
      const isWarp = diag < 2;
      const fiberWave = isWarp
        ? Math.sin(cy * Math.PI * 2) * 0.5 + 0.5
        : Math.sin(cx * Math.PI * 2) * 0.5 + 0.5;
      const strandHighlight = isWarp ? 1.0 : 0.62;
      const luma = 12 + strandHighlight * (18 + fiberWave * 16);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.round(luma * 0.92);
      cImg.data[idx + 1] = Math.round(luma * 1.02);
      cImg.data[idx + 2] = Math.round(luma * 1.18);
      cImg.data[idx + 3] = 255;

      const rVal = isWarp ? 156 + Math.round(fiberWave * 42) : 206 + Math.round(fiberWave * 36);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const bVal = Math.round(92 + strandHighlight * 70 + fiberWave * 55);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: createTiledTexture(cCan, renderer, 4, 4, true),
    roughnessMap: createTiledTexture(rCan, renderer, 4, 4, false),
    bumpMap: createTiledTexture(bCan, renderer, 4, 4, false),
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
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  cCan.width = rCan.width = bCan.width = size;
  cCan.height = rCan.height = bCan.height = size;

  const cCtx = cCan.getContext('2d')!;
  const rCtx = rCan.getContext('2d')!;
  const bCtx = bCan.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Stratified mineral bedding + pitted quartzite grit
      const nLow = fbm2d(x * 0.025, y * 0.08, seed, 4);
      const strata = Math.sin(y * 0.14 + nLow * 6.2) * 0.5 + 0.5;
      const grit = hash2d(x, y, seed + 53) * 0.35 + fbm2d(x * 0.18, y * 0.18, seed + 91, 2) * 0.65;
      const pore = grit < 0.34 ? (0.34 - grit) * 1.4 : 0;

      const mix = Math.min(1, Math.max(0, nLow * 0.55 + strata * 0.45 - pore * 0.35));
      const rCol = baseRgb[0] * (1 - mix) + veinRgb[0] * mix + (grit - 0.5) * 18;
      const gCol = baseRgb[1] * (1 - mix) + veinRgb[1] * mix + (grit - 0.5) * 14;
      const bCol = baseRgb[2] * (1 - mix) + veinRgb[2] * mix + (grit - 0.5) * 10;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(rCol * (1 - pore * 0.4))));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(gCol * (1 - pore * 0.4))));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(bCol * (1 - pore * 0.4))));
      cImg.data[idx + 3] = 255;

      const rVal = Math.min(255, Math.max(165, Math.round(196 + grit * 45 + pore * 40)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const bVal = Math.min(255, Math.max(0, Math.round(128 + (grit - 0.5) * 120 - pore * 140 + strata * 30)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: createTiledTexture(cCan, renderer, repeat, repeat, true),
    roughnessMap: createTiledTexture(rCan, renderer, repeat, repeat, false),
    bumpMap: createTiledTexture(bCan, renderer, repeat, repeat, false),
  };
}

function createKnurledBumpTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d1 = Math.sin(((x + y) / size) * Math.PI * 16);
      const d2 = Math.sin(((x - y) / size) * Math.PI * 16);
      const val = Math.round(128 + d1 * d2 * 110);
      const idx = (y * size + x) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createTiledTexture(can, renderer, 3, 2, false);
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
  const size = 512;
  const can = document.createElement('canvas');
  can.width = can.height = size;
  const ctx = can.getContext('2d')!;

  ctx.fillStyle = '#0a0f18';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed anodized streaks
  ctx.fillStyle = 'rgba(148, 163, 184, 0.035)';
  for (let y = 0; y < size; y += 3) {
    ctx.fillRect(0, y, size, 1);
  }

  // Precision M6 countersunk hole matrix every 32px
  for (let y = 16; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, 3.1, 0, Math.PI * 2);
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
  matVernierScale: THREE.MeshPhysicalMaterial;
  matContactShadow: THREE.MeshBasicMaterial;
}

export function createPbrMaterialPack(renderer: THREE.WebGLRenderer): PbrMaterialPack {
  const textures: THREE.Texture[] = [];
  const reg = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const titaniumMaps = createBrushedMetalMaps(renderer, [164, 178, 196], 0.16, 11, 2);
  const darkSteelMaps = createBrushedMetalMaps(renderer, [52, 64, 82], 0.18, 29, 2);
  const brassMaps = createBrushedMetalMaps(renderer, [224, 174, 72], 0.18, 47, 2);
  const copperMaps = createBrushedMetalMaps(renderer, [212, 118, 68], 0.2, 71, 2);
  const slateMaps = createBrushedMetalMaps(renderer, [26, 35, 50], 0.22, 83, 3);
  const carbonMaps = createCarbonWeaveMaps(renderer);
  const sandstoneMaps = createSandstoneMaps(renderer, [154, 108, 68], [186, 140, 92], 101, 2);
  const sandstoneDarkMaps = createSandstoneMaps(renderer, [72, 48, 30], [108, 76, 48], 131, 2);
  const knurledBump = createKnurledBumpTexture(renderer);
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
    reg(pack.bumpMap);
  });
  reg(knurledBump);
  reg(vernierMap);
  reg(breadboardMap);
  reg(contactShadowTex);

  const matObsidian = new THREE.MeshPhysicalMaterial({
    color: 0x0b101a,
    roughness: 0.36,
    metalness: 0.68,
    roughnessMap: slateMaps.roughnessMap,
    bumpMap: slateMaps.bumpMap,
    bumpScale: 0.004,
    clearcoat: 0.25,
    clearcoatRoughness: 0.38,
    envMapIntensity: 1.05,
  });

  const matDarkSlate = new THREE.MeshPhysicalMaterial({
    map: slateMaps.map,
    roughness: 0.48,
    metalness: 0.56,
    roughnessMap: slateMaps.roughnessMap,
    bumpMap: slateMaps.bumpMap,
    bumpScale: 0.008,
    envMapIntensity: 0.95,
  });

  const matBreadboard = new THREE.MeshPhysicalMaterial({
    map: breadboardMap,
    roughness: 0.42,
    metalness: 0.72,
    roughnessMap: darkSteelMaps.roughnessMap,
    bumpMap: breadboardMap,
    bumpScale: 0.008,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.0,
  });

  const matTitanium = new THREE.MeshPhysicalMaterial({
    map: titaniumMaps.map,
    roughness: 0.26,
    metalness: 0.9,
    roughnessMap: titaniumMaps.roughnessMap,
    bumpMap: titaniumMaps.bumpMap,
    bumpScale: 0.006,
    clearcoat: 0.22,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.25,
  });

  const matSteelDark = new THREE.MeshPhysicalMaterial({
    map: darkSteelMaps.map,
    roughness: 0.32,
    metalness: 0.88,
    roughnessMap: darkSteelMaps.roughnessMap,
    bumpMap: darkSteelMaps.bumpMap,
    bumpScale: 0.006,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.15,
  });

  const matCarbon = new THREE.MeshPhysicalMaterial({
    map: carbonMaps.map,
    roughness: 0.32,
    metalness: 0.38,
    roughnessMap: carbonMaps.roughnessMap,
    bumpMap: carbonMaps.bumpMap,
    bumpScale: 0.014,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.25,
  });

  const matBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.24,
    metalness: 0.92,
    roughnessMap: brassMaps.roughnessMap,
    bumpMap: brassMaps.bumpMap,
    bumpScale: 0.005,
    clearcoat: 0.24,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.28,
  });

  const matKnurledBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.34,
    metalness: 0.9,
    roughnessMap: brassMaps.roughnessMap,
    bumpMap: knurledBump,
    bumpScale: 0.022,
    envMapIntensity: 1.22,
  });

  const matCopper = new THREE.MeshPhysicalMaterial({
    map: copperMaps.map,
    roughness: 0.24,
    metalness: 0.92,
    roughnessMap: copperMaps.roughnessMap,
    bumpMap: copperMaps.bumpMap,
    bumpScale: 0.006,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.28,
  });

  const matSandstone = new THREE.MeshStandardMaterial({
    map: sandstoneMaps.map,
    roughness: 0.86,
    metalness: 0.04,
    roughnessMap: sandstoneMaps.roughnessMap,
    bumpMap: sandstoneMaps.bumpMap,
    bumpScale: 0.028,
    envMapIntensity: 0.65,
  });

  const matSandstoneDark = new THREE.MeshStandardMaterial({
    map: sandstoneDarkMaps.map,
    roughness: 0.84,
    metalness: 0.06,
    roughnessMap: sandstoneDarkMaps.roughnessMap,
    bumpMap: sandstoneDarkMaps.bumpMap,
    bumpScale: 0.032,
    envMapIntensity: 0.65,
  });

  const matCeramic = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf5,
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    ior: 1.54,
    envMapIntensity: 1.3,
  });

  const matParchmentRoll = new THREE.MeshPhysicalMaterial({
    map: sandstoneDarkMaps.map,
    color: 0xb6895b,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: sandstoneMaps.bumpMap,
    bumpScale: 0.012,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xfde68a),
  });

  const matCrimsonSeal = new THREE.MeshPhysicalMaterial({
    color: 0x991b1b,
    emissive: 0x3b0707,
    emissiveIntensity: 0.28,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    bumpMap: sandstoneMaps.bumpMap,
    bumpScale: 0.006,
  });

  const matBioGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcbeafe,
    roughness: 0.04,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
    ior: 1.52,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false,
    envMapIntensity: 1.85,
  });

  const matVialGlass = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.05,
    metalness: 0.06,
    transparent: true,
    opacity: 0.38,
    ior: 1.5,
    reflectivity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.75,
  });

  const matCrystalGlass = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.3,
    ior: 1.72,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.95,
  });

  const matVernierScale = new THREE.MeshPhysicalMaterial({
    map: vernierMap,
    roughness: 0.28,
    metalness: 0.82,
    bumpMap: titaniumMaps.bumpMap,
    bumpScale: 0.003,
    envMapIntensity: 1.1,
  });

  const matContactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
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
    matVernierScale,
    matContactShadow,
  };
}
