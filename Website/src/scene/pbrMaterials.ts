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
  envScene.background = new THREE.Color(0x141b26);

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

  // Broad diffused studio dome softboxes (natural photographic roll-off, no sharp neon stripes)
  addPanel(28, 16, 0xf4f7fb, 1.35, [0, 14, 4], [0, 0, 0]);
  addPanel(18, 16, 0xfff2e0, 1.45, [13, 7, 10], [0, 0, 0]);
  addPanel(20, 16, 0xd8e5f5, 0.95, [-14, 5, 6], [0, 0, 0]);
  addPanel(22, 12, 0xcbdcf0, 0.9, [-3, 8, -14], [0, 0, 0]);
  addPanel(26, 16, 0x475569, 0.58, [0, -10, 6], [0, 0, 0]);

  return {
    scene: envScene,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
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
export function applyVertexAmbientOcclusion(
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
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = size;
  colorCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const band = (fbm2d(0.5, y * 0.42, seed, 3) - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const fine = (hash2d(Math.floor(x * 0.25), y, seed + 9) - 0.5) * 0.7;
      const micro = (fbm2d(x * 0.04, y * 0.65, seed + 31, 2) - 0.5) * 1.1;
      const delta = (band * 0.55 + fine * 0.25 + micro * 0.35) * contrast;
      heights[y * size + x] = 0.5 + delta * 1.4;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb[0] * (1 + delta * 0.5))));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb[1] * (1 + delta * 0.5))));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb[2] * (1 + delta * 0.5))));
      cImg.data[idx + 3] = 255;

      const rVal = Math.min(255, Math.max(128, Math.round(198 - delta * 135)));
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
    normalMap: heightFieldToNormalTexture(heights, size, 1.35, renderer, repeat, repeat),
  };
}

function createCarbonWeaveMaps(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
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
  const size = 256;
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
      const nLow = fbm2d(x * 0.024, y * 0.065, seed, 4);
      const strata = Math.sin(y * 0.11 + nLow * 5.2) * 0.5 + 0.5;
      const grit = hash2d(x, y, seed + 53) * 0.22 + fbm2d(x * 0.14, y * 0.14, seed + 91, 2) * 0.55;
      const pore = grit < 0.28 ? (0.28 - grit) * 0.95 : 0;
      const quartzSpeck = hash2d(x * 1.7, y * 1.7, seed + 7) > 0.985 ? 1 : 0;

      heights[y * size + x] = 0.5 + (grit - 0.38) * 0.28 - pore * 0.32 + strata * 0.09;

      const mix = Math.min(1, Math.max(0, nLow * 0.55 + strata * 0.45 - pore * 0.2));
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
  const w = 512;
  const h = 256;
  const can = document.createElement('canvas');
  can.width = w;
  can.height = h;
  const ctx = can.getContext('2d')!;

  ctx.fillStyle = '#061a18';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 2;
  for (let x = 28; x < w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 12, 84);
    ctx.lineTo(x + 12, 244);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9a441';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(46 + i * 112, 68, 72, 92);
    ctx.fillStyle = '#0b1018';
    ctx.fillRect(54 + i * 112, 76, 56, 76);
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

/**
 * Custom GLSL Volumetric Oil Flame Shader for realistic brass Diya lamps
 * (transparent additive soft fire silhouette transitioning blue base -> white core -> amber tip).
 */
export function createVolumetricFlameMaterial(
  uTimeUniform: { value: number },
  phase = 0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uTimeUniform,
      uPhase: { value: phase },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uPhase;
      void main() {
        vUv = uv;
        vec3 p = position;
        float tip = clamp(uv.y, 0.0, 1.0);
        float sway = sin(uTime * 6.5 + uPhase + tip * 5.0) * 0.018 * tip * tip;
        p.x += sway;
        p.z += cos(uTime * 5.2 + uPhase * 1.3 + tip * 4.0) * 0.012 * tip * tip;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uPhase;
      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float y = vUv.y;
        float width = sin(pow(clamp(y, 0.001, 1.0), 0.58) * 3.14159);
        float dx = uv.x / max(0.08, width * 0.72);
        float flameMask = exp(-(dx * dx) * 3.6) * smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.22, y);
        float flicker = 0.9 + 0.1 * sin(uTime * 9.0 + uPhase + y * 7.0);
        vec3 blueBase = vec3(0.18, 0.55, 1.25) * smoothstep(0.32, 0.0, y);
        vec3 hotCore = vec3(1.6, 1.35, 0.85) * exp(-(dx * dx) * 6.5) * smoothstep(0.85, 0.12, y);
        vec3 outerOrange = vec3(1.25, 0.48, 0.08) * smoothstep(0.08, 0.85, y);
        vec3 col = (blueBase + hotCore + outerOrange) * flameMask * flicker;
        gl_FragColor = vec4(col, clamp(flameMask * 1.15, 0.0, 1.0));
      }
    `,
  });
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

  const matObsidian = new THREE.MeshPhysicalMaterial({
    color: 0x0e141f,
    roughness: 0.44,
    metalness: 0.46,
    roughnessMap: slateMaps.roughnessMap,
    normalMap: slateMaps.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 0.14,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.65,
  });

  const matDarkSlate = new THREE.MeshPhysicalMaterial({
    map: slateMaps.map,
    roughness: 0.52,
    metalness: 0.38,
    roughnessMap: slateMaps.roughnessMap,
    normalMap: slateMaps.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 0.62,
  });

  const matBreadboard = new THREE.MeshPhysicalMaterial({
    map: breadboardMap,
    roughness: 0.42,
    metalness: 0.58,
    roughnessMap: darkSteelMaps.roughnessMap,
    bumpMap: breadboardMap,
    bumpScale: 0.006,
    clearcoat: 0.12,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.72,
  });

  const matTitanium = new THREE.MeshPhysicalMaterial({
    map: titaniumMaps.map,
    roughness: 0.28,
    metalness: 0.88,
    roughnessMap: titaniumMaps.roughnessMap,
    normalMap: titaniumMaps.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    clearcoat: 0.08,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.96,
  });

  const matSteelDark = new THREE.MeshPhysicalMaterial({
    map: darkSteelMaps.map,
    roughness: 0.34,
    metalness: 0.84,
    roughnessMap: darkSteelMaps.roughnessMap,
    normalMap: darkSteelMaps.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    clearcoat: 0.06,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.88,
  });

  const matCarbon = new THREE.MeshPhysicalMaterial({
    map: carbonMaps.map,
    roughness: 0.36,
    metalness: 0.3,
    roughnessMap: carbonMaps.roughnessMap,
    normalMap: carbonMaps.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.38,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.78,
  });

  const matBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.26,
    metalness: 0.9,
    roughnessMap: brassMaps.roughnessMap,
    normalMap: brassMaps.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    clearcoat: 0.12,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.98,
  });

  const matKnurledBrass = new THREE.MeshPhysicalMaterial({
    map: brassMaps.map,
    roughness: 0.36,
    metalness: 0.88,
    roughnessMap: brassMaps.roughnessMap,
    normalMap: knurledNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    envMapIntensity: 0.92,
  });

  const matCopper = new THREE.MeshPhysicalMaterial({
    map: copperMaps.map,
    roughness: 0.26,
    metalness: 0.9,
    roughnessMap: copperMaps.roughnessMap,
    normalMap: copperMaps.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    clearcoat: 0.12,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.98,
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
    color: 0x7dd3fc,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.34,
    ior: 1.72,
    reflectivity: 1.0,
    iridescence: 0.55,
    iridescenceIOR: 1.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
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
