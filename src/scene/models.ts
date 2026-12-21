import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyPbrSet, type PbrMaterialPack, type PhotoAssetPack } from './textures';

// --- realCommon.ts ---
export interface Mats {
  enamel: THREE.MeshPhysicalMaterial;
  black: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  alu: THREE.MeshPhysicalMaterial;
  darkAlu: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  lens: THREE.MeshPhysicalMaterial;
}

export const { V3, bev, put, turned, cyl, rod, instances, mtx, capScrews, knurl, mergeStatic, sharedMats } = (() => {
const V3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

function bev(w: number, h: number, d: number, r = 0.008): THREE.BufferGeometry {
  const m = Math.min(Math.abs(w), Math.abs(h), Math.abs(d));
  return new RoundedBoxGeometry(w, h, d, 1, Math.max(0.001, Math.min(r, m * 0.42)));
}

/** Mesh with position, added to a parent in one call. */
function put(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** Lathe-turned part from [radius, height] pairs. Fast normals for simple/small parts. */
function turned(profile: Array<[number, number]>, segments = 32): THREE.BufferGeometry {
  const seg = Math.min(segments, 32);
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
  if (seg > 20 && profile.length > 8) return toCreasedNormals(g, Math.PI / 5.5);
  g.computeVertexNormals();
  return g;
}

function cyl(rTop: number, rBot: number, h: number, seg = 24): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rTop, rBot, h, Math.min(seg, 28));
}

/** Cylinder spanning two points. */
function rod(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  mat: THREE.Material,
  seg = 20,
): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = put(parent, cyl(r, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  return m;
}

function instances(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  im.computeBoundingSphere();
  parent.add(im);
  return im;
}

function mtx(
  pos: THREE.Vector3,
  rot: THREE.Euler | THREE.Quaternion = new THREE.Quaternion(),
  scale = V3(1, 1, 1),
): THREE.Matrix4 {
  const q = rot instanceof THREE.Euler ? new THREE.Quaternion().setFromEuler(rot) : rot;
  return new THREE.Matrix4().compose(pos, q, scale);
}

/** Socket-head cap screw: washer, knurled head and recessed hex socket. Axis +Y. */
function capScrews(
  parent: THREE.Object3D,
  m: Mats,
  positions: THREE.Vector3[],
  r = 0.022,
  rot: THREE.Euler = new THREE.Euler(),
): void {
  const head = turned(
    [[0, 0], [r * 1.35, 0], [r * 1.35, r * 0.18], [r, r * 0.2], [r, r * 0.85], [r * 0.86, r], [r * 0.5, r], [r * 0.48, r * 0.55], [0, r * 0.55]],
    24,
  );
  const socket = cyl(r * 0.48, r * 0.48, r * 0.06, 6);
  socket.translate(0, r * 0.58, 0);
  instances(parent, head, m.chrome, positions.map((p) => mtx(p, rot)));
  instances(parent, socket, m.black, positions.map((p) => mtx(p, rot)));
}

/** Straight-knurled grip ring (many fine axial ridges). Axis +Y. */
function knurl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  r: number,
  h: number,
  pos: THREE.Vector3,
  rot: THREE.Euler = new THREE.Euler(),
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.copy(rot);
  put(g, turned([[0, -h / 2], [r * 0.9, -h / 2], [r * 0.96, -h * 0.4], [r * 0.96, h * 0.4], [r * 0.9, h / 2], [0, h / 2]], 48), mat);
  const n = Math.max(24, Math.round(r * 420));
  const tooth = new THREE.BoxGeometry(((Math.PI * 2 * r) / n) * 0.55, h * 0.74, r * 0.09);
  instances(
    g,
    tooth,
    mat,
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return mtx(V3(Math.sin(a) * r * 0.97, 0, Math.cos(a) * r * 0.97), new THREE.Euler(0, a, 0));
    }),
  );
  parent.add(g);
  return g;
}

/**
 * Bakes every static single-material mesh under `group` into one mesh per material,
 * so highly detailed models cost only a handful of draw calls.
 */
function mergeStatic(group: THREE.Group, keep: THREE.Object3D[] = []): THREE.Group {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const tmpMat = new THREE.Matrix4();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const gone: THREE.Mesh[] = [];
  const skip = new Set<THREE.Object3D>();
  keep.forEach((k) => k.traverse((o) => skip.add(o)));
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || skip.has(mesh)) return;
    if (Array.isArray(mesh.material) || mesh.children.length || mesh.userData.interactiveAction) return;
    let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name);
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    tmpMat.multiplyMatrices(inv, mesh.matrixWorld);
    g.applyMatrix4(tmpMat);
    const list = buckets.get(mesh.material) ?? [];
    list.push(g);
    buckets.set(mesh.material, list);
    gone.push(mesh);
  });
  gone.forEach((m) => m.removeFromParent());
  buckets.forEach((list, mat) => {
    const anyColor = list.some((g) => Boolean(g.attributes.color));
    if (anyColor) {
      list.forEach((g) => {
        if (!g.attributes.color) {
          const arr = new Float32Array(g.attributes.position.count * 3);
          arr.fill(1);
          g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        }
      });
    }
    const merged = mergeGeometries(list, false);
    if (merged) group.add(new THREE.Mesh(merged, mat));
    list.forEach((g) => g.dispose());
  });
  return group;
}


const cache = new WeakMap<PbrMaterialPack, Mats>();

function sharedMats(pbr: PbrMaterialPack): Mats {
  let m = cache.get(pbr);
  if (m) return m;
  const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  m = {
    enamel: P({ color: 0xcbc9c2, roughness: 0.34, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.9 }),
    black: P({ color: 0x131518, roughness: 0.42, metalness: 0.08, clearcoat: 0.28, clearcoatRoughness: 0.32 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x121315, roughness: 0.9, metalness: 0 }),
    chrome: P({ color: 0xe6eaf0, roughness: 0.14, metalness: 1, envMapIntensity: 1.35 }),
    alu: P({ color: 0xc0c6ce, roughness: 0.36, metalness: 1, roughnessMap: pbr.matTitanium.roughnessMap, envMapIntensity: 1.35 }),
    darkAlu: P({ color: 0x3b414a, roughness: 0.38, metalness: 0.92, envMapIntensity: 1.3 }),
    glass: P({ color: 0xeef6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.5, envMapIntensity: 1.5, depthWrite: false }),
    lens: P({ color: 0x0a1426, roughness: 0.03, metalness: 0.2, clearcoat: 1, iridescence: 0.85, iridescenceIOR: 1.4, envMapIntensity: 2.2 }),
  };
  cache.set(pbr, m);
  return m;
}
return { V3, bev, put, turned, cyl, rod, instances, mtx, capScrews, knurl, mergeStatic, sharedMats };
})();

// --- realModels.ts ---
export interface BladeSpec {
  rootR: number;
  tipR: number;
  rootChord: number;
  tipChord: number;
  /** Stagger angle from the engine axis, degrees (hub is much more closed than the tip) */
  rootStagger: number;
  tipStagger: number;
  /** Thickness / chord */
  rootThickness: number;
  tipThickness: number;
  /** Maximum camber / chord */
  camber: number;
  /** Axial rearward sweep of the leading edge at the tip */
  sweep: number;
}

export interface GyroscopeParts {
  group: THREE.Group;
  outer: THREE.Group;
  inner: THREE.Group;
  rotor: THREE.Group;
  /** Radius of the outer ring: top/bottom pivots sit at +/- this on Y */
  outerRadius: number;
}

export interface LidarParts {
  root: THREE.Group;
  /** Spinning optical head (rotate about Y) */
  head: THREE.Group;
}

export const { createLoftedBladeGeometry, buildTurbofan, buildVernierCaliper, buildGimbalGyroscope, buildLidarSensor, buildVaultDoorLeaf, createConcreteWallMaps, createTreadPlateMaterial } = (() => {
/* =========================================================================
 * Shared helpers
 * ========================================================================= */

function bevel(w: number, h: number, d: number, radius = 0.006): THREE.BufferGeometry {
  const m = Math.min(Math.abs(w), Math.abs(h), Math.abs(d));
  return new RoundedBoxGeometry(w, h, d, 1, Math.max(0.001, Math.min(radius, m * 0.42)));
}

function doubleSided<T extends THREE.Material>(m: T): T {
  const c = m.clone() as T;
  c.side = THREE.DoubleSide;
  return c;
}

/* =========================================================================
 * Airfoil-lofted compressor / fan blade
 *
 * Real fan blades are not extruded outlines: every spanwise station is a
 * cambered NACA-style airfoil section with its own chord, thickness, stagger
 * (twist) angle and axial sweep. This lofts those sections into one closed mesh.
 * Local frame: +Y = radial (span), Z = engine axis (intake toward +Z), X = tangential.
 * ========================================================================= */


function createLoftedBladeGeometry(
  spec: BladeSpec,
  spanSegments = 12,
  chordSegments = 20,
): THREE.BufferGeometry {
  const ringSize = chordSegments * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nacaThickness = (x: number): number =>
    5 *
    (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);

  for (let i = 0; i <= spanSegments; i++) {
    const s = i / spanSegments;
    const r = spec.rootR + (spec.tipR - spec.rootR) * s;
    const chord =
      (spec.rootChord + (spec.tipChord - spec.rootChord) * s) * (1 + 0.1 * Math.sin(Math.PI * s));
    const tc = spec.rootThickness + (spec.tipThickness - spec.rootThickness) * Math.pow(s, 0.8);
    const stagger =
      THREE.MathUtils.degToRad(
        spec.rootStagger + (spec.tipStagger - spec.rootStagger) * Math.pow(s, 0.85),
      );
    const sweepZ = -spec.sweep * s * s;
    const sinT = Math.sin(stagger);
    const cosT = Math.cos(stagger);

    for (let j = 0; j < ringSize; j++) {
      // j: 0..chordSegments = upper surface LE->TE, then lower surface TE->LE
      let x: number;
      let upper: boolean;
      if (j <= chordSegments) {
        x = (1 - Math.cos((Math.PI * j) / chordSegments)) / 2;
        upper = true;
      } else {
        const k = ringSize - j; // chordSegments-1 .. 1
        x = (1 - Math.cos((Math.PI * k) / chordSegments)) / 2;
        upper = false;
      }
      const yc = spec.camber * 4 * x * (1 - x);
      const yt = nacaThickness(x) * tc * 2;
      const y = upper ? yc + yt : yc - yt;

      const a = (x - 0.4) * chord;
      const n = y * chord;
      const px = a * sinT + n * cosT;
      const pz = -a * cosT + n * sinT + sweepZ;
      positions.push(px, r, pz);
      uvs.push(j / ringSize, s);
    }
  }

  for (let i = 0; i < spanSegments; i++) {
    for (let j = 0; j < ringSize; j++) {
      const j2 = (j + 1) % ringSize;
      const a = i * ringSize + j;
      const b = i * ringSize + j2;
      const c = (i + 1) * ringSize + j;
      const d = (i + 1) * ringSize + j2;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Tip cap
  const capCenterIdx = positions.length / 3;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  const tipBase = spanSegments * ringSize;
  for (let j = 0; j < ringSize; j++) {
    cx += positions[(tipBase + j) * 3];
    cy += positions[(tipBase + j) * 3 + 1];
    cz += positions[(tipBase + j) * 3 + 2];
  }
  positions.push(cx / ringSize, cy / ringSize, cz / ringSize);
  uvs.push(0.5, 1);
  for (let j = 0; j < ringSize; j++) {
    const j2 = (j + 1) % ringSize;
    indices.push(tipBase + j, tipBase + j2, capCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Make sure faces point outward: compare a mid-span, mid-chord upper-surface normal
  // against the direction from the section centroid.
  const probe = Math.floor(spanSegments / 2) * ringSize + Math.floor(chordSegments / 2);
  const centroidIdx = Math.floor(spanSegments / 2) * ringSize + chordSegments + Math.floor(chordSegments / 2);
  const nrm = geo.getAttribute('normal');
  const pos = geo.getAttribute('position');
  const out = new THREE.Vector3(
    pos.getX(probe) - pos.getX(centroidIdx),
    pos.getY(probe) - pos.getY(centroidIdx),
    pos.getZ(probe) - pos.getZ(centroidIdx),
  );
  const n = new THREE.Vector3(nrm.getX(probe), nrm.getY(probe), nrm.getZ(probe));
  if (n.dot(out) < 0) {
    const idx = geo.getIndex()!;
    const arr = idx.array as Uint32Array | Uint16Array;
    for (let t = 0; t < arr.length; t += 3) {
      const tmp = arr[t + 1];
      arr[t + 1] = arr[t + 2];
      arr[t + 2] = tmp;
    }
    idx.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/* =========================================================================
 * High-bypass turbofan on an engine-transport cradle
 *
 * Engine axis = Z (intake toward +Z), centred on the group origin.
 * Returns the static group plus the rotor group (spin about Z).
 * ========================================================================= */

function smoothProfile(points: Array<[number, number]>, divisions = 160): THREE.Vector2[] {
  const curve = new THREE.SplineCurve(points.map(([r, z]) => new THREE.Vector2(r, z)));
  return curve.getPoints(divisions);
}

function buildTurbofan(
  mat: PbrMaterialPack,
  bladeCount = 18,
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();

  // Painted light-grey composite nacelle (clear-coated) like a real airliner engine
  const cowlMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfe2e7,
    metalness: 0.12,
    roughness: 0.4,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    side: THREE.DoubleSide,
    envMapIntensity: 1.5,
  });
  const brightTitanium = new THREE.MeshPhysicalMaterial({
    color: 0xd4d8de,
    metalness: 0.92,
    roughness: 0.34,
    roughnessMap: mat.matTitanium.roughnessMap,
    normalScale: new THREE.Vector2(0.1, 0.1),
    normalMap: mat.matTitanium.normalMap,
    envMapIntensity: 2.6,
  });
  const linerMat = doubleSided(mat.matCarbon);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xa9aeb6,
    metalness: 0.9,
    roughness: 0.42,
    side: THREE.DoubleSide,
    envMapIntensity: 2.2,
  });

  // Lathe revolves around Y (profile.y = axial). Rotate +90deg about X so axial -> +Z.
  const lathe = (pts: THREE.Vector2[], material: THREE.Material, segments = 160): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, segments), material);
    m.rotation.x = Math.PI / 2;
    return m;
  };

  // Outer nacelle: aft end -> max diameter -> inlet highlight (lip)
  const outerPts = smoothProfile([
    [0.686, -0.46],
    [0.712, -0.32],
    [0.736, -0.08],
    [0.745, 0.16],
    [0.733, 0.32],
    [0.708, 0.43],
    [0.676, 0.485],
    [0.648, 0.494],
    [0.628, 0.474],
  ]);
  group.add(lathe(outerPts, cowlMat));

  // Inner acoustic liner (perforated honeycomb panel, dark)
  const innerPts = smoothProfile([
    [0.628, 0.474],
    [0.62, 0.4],
    [0.614, 0.22],
    [0.612, 0.0],
    [0.613, -0.22],
    [0.62, -0.46],
  ]);
  group.add(lathe(innerPts, linerMat));

  // Flange joints + thrust-reverser split lines
  const seamMat = mat.matSteelDark;
  const radiusAtZ = (z: number): number => {
    let best = outerPts[0];
    for (const p of outerPts) if (Math.abs(p.y - z) < Math.abs(best.y - z)) best = p;
    return best.x;
  };
  [0.36, 0.1, -0.12, -0.3].forEach((z) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusAtZ(z) + 0.001, 0.0055, 12, 200), seamMat);
    ring.position.z = z;
    group.add(ring);
  });
  // Longitudinal split line on the reverser cowl
  const splitMat = mat.matSteelDark;
  [0, Math.PI].forEach((ang) => {
    const strip = new THREE.Mesh(bevel(0.006, 0.006, 0.34, 0.002), splitMat);
    strip.position.set(Math.cos(ang) * 0.72, Math.sin(ang) * 0.72, -0.31);
    strip.rotation.z = ang;
    group.add(strip);
  });

  // Front flange with bolt circle
  const flange = new THREE.Mesh(
    new THREE.TorusGeometry(0.71, 0.013, 12, 200),
    brightTitanium,
  );
  flange.position.z = 0.36;
  group.add(flange);
  const boltGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltCount = 48;
  const bolts = new THREE.InstancedMesh(boltGeo, mat.matBrass, boltCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.71, Math.sin(a) * 0.71, 0.374);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    bolts.setMatrixAt(i, dummy.matrix);
  }
  group.add(bolts);

  // Outlet guide vanes (static, cambered, between fan and bypass duct)
  const ogvSpec: BladeSpec = {
    rootR: 0.245,
    tipR: 0.612,
    rootChord: 0.085,
    tipChord: 0.095,
    rootStagger: 14,
    tipStagger: 20,
    rootThickness: 0.1,
    tipThickness: 0.08,
    camber: 0.04,
    sweep: 0.01,
  };
  const ogvGeo = createLoftedBladeGeometry(ogvSpec, 8, 24);
  const ogvCount = 34;
  const ogvs = new THREE.InstancedMesh(ogvGeo, mat.matSteelDark, ogvCount);
  for (let i = 0; i < ogvCount; i++) {
    dummy.position.set(0, 0, -0.14);
    dummy.rotation.set(0, 0, (i / ogvCount) * Math.PI * 2);
    dummy.updateMatrix();
    ogvs.setMatrixAt(i, dummy.matrix);
  }
  group.add(ogvs);

  // Core cowl and exhaust plug
  const corePts = smoothProfile(
    [
      [0.205, 0.0],
      [0.236, -0.1],
      [0.258, -0.24],
      [0.252, -0.38],
      [0.205, -0.5],
      [0.14, -0.6],
      [0.075, -0.71],
      [0.0, -0.82],
    ],
    120,
  );
  group.add(lathe(corePts, coreMat, 128));
  const nozzleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.255, 0.01, 12, 120),
    mat.matCopper,
  );
  nozzleRing.position.z = -0.37;
  group.add(nozzleRing);

  // Engine-cradle saddles (annular segment + base plate), front and rear
  const saddleShape = new THREE.Shape();
  const rIn = 0.752;
  const rOut = 0.84;
  const a0 = Math.PI * 1.1;
  const a1 = Math.PI * 1.9;
  saddleShape.absarc(0, 0, rOut, a0, a1, false);
  saddleShape.absarc(0, 0, rIn, a1, a0, true);
  const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 48,
  });
  saddleGeo.translate(0, 0, -0.05);
  [0.22, -0.2].forEach((z) => {
    const saddle = new THREE.Mesh(saddleGeo, mat.matDarkSlate);
    saddle.position.z = z;
    group.add(saddle);
    const pad = new THREE.Mesh(
      new THREE.TorusGeometry(0.753, 0.006, 8, 120, a1 - a0),
      mat.matCopper,
    );
    pad.rotation.z = a0;
    pad.position.z = z + 0.052;
    group.add(pad);
  });

  /* ------------------------------ Rotor ------------------------------ */
  const rotor = new THREE.Group();
  rotor.position.z = 0.12;

  // Titanium fan disc / hub drum
  const hubDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.215, 0.14, 96, 1, false),
    brightTitanium,
  );
  hubDrum.rotation.x = Math.PI / 2;
  hubDrum.position.z = -0.01;
  rotor.add(hubDrum);

  // Ogive spinner (painted spiral for visual bird-strike / rotation cue)
  const spinnerPts: THREE.Vector2[] = [];
  const spinnerR = 0.205;
  const spinnerLen = 0.36;
  for (let i = 0; i <= 48; i++) {
    const t = i / 48; // 0 = tip, 1 = base
    const r = spinnerR * Math.pow(1 - Math.pow(1 - t, 1.9), 0.62);
    spinnerPts.push(new THREE.Vector2(r, 0.06 + (1 - t) * spinnerLen));
  }
  spinnerPts.reverse();
  const spinner = new THREE.Mesh(new THREE.LatheGeometry(spinnerPts, 128), doubleSided(mat.matSpinnerCone));
  spinner.rotation.x = Math.PI / 2;
  rotor.add(spinner);

  // Wide-chord swept fan blades (carbon-composite with titanium leading edge look)
  const bladeSpec: BladeSpec = {
    rootR: 0.2,
    tipR: 0.608,
    rootChord: 0.185,
    tipChord: 0.15,
    rootStagger: 62,
    tipStagger: 30,
    rootThickness: 0.17,
    tipThickness: 0.055,
    camber: 0.06,
    sweep: 0.08,
  };
  const bladeGeo = createLoftedBladeGeometry(bladeSpec, 26, 44);
  const bladeMat = brightTitanium;
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  for (let i = 0; i < bladeCount; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, (i / bladeCount) * Math.PI * 2);
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
  }
  rotor.add(blades);

  group.add(rotor);
  return { group, rotor };
}

/* =========================================================================
 * 150 mm vernier caliper (stainless, 0.05 mm vernier, mm + inch scales)
 *
 * World scale: 0.01 units = 1 mm. Local frame: X along beam, Y up (jaw side), Z toward viewer.
 * ========================================================================= */

const SCALE_ZERO_X = -0.855; // x of the fixed measuring face = main-scale 0 mm
const SCALE_LEN_MM = 178;

function createCaliperMainScaleTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const W = 4096;
  const H = 192;
  const can = document.createElement('canvas');
  can.width = W / 2;
  can.height = H / 2;
  const ctx = can.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  // Satin stainless face
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#d2d6db');
  grad.addColorStop(0.5, '#c4c9cf');
  grad.addColorStop(1, '#b9bec5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Fine brushing
  for (let y = 0; y < H; y++) {
    ctx.fillStyle = `rgba(${y % 3 === 0 ? '255,255,255' : '0,0,0'},${0.018 + (y % 7) * 0.004})`;
    ctx.fillRect(0, y, W, 1);
  }

  const pxPerMm = W / SCALE_LEN_MM;
  ctx.strokeStyle = '#15181c';
  ctx.fillStyle = '#15181c';
  ctx.textAlign = 'center';

  // Metric scale: ticks rise from the baseline at canvas y=104
  const base = 104;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, base);
  ctx.lineTo(W, base);
  ctx.stroke();
  for (let mm = 0; mm <= SCALE_LEN_MM; mm++) {
    const x = mm * pxPerMm;
    const len = mm % 10 === 0 ? 44 : mm % 5 === 0 ? 32 : 20;
    ctx.lineWidth = mm % 10 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - len);
    ctx.stroke();
    if (mm % 10 === 0 && mm > 0) {
      ctx.font = '600 30px "Inter", Arial, sans-serif';
      ctx.fillText(String(mm / 10), x, base - 54);
    }
  }
  ctx.font = '600 22px "Inter", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('mm', 14, base - 56);

  // Inch scale: ticks fall from the top edge of lower band, baseline at y=126
  const base2 = 126;
  ctx.textAlign = 'center';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, base2);
  ctx.lineTo(W, base2);
  ctx.stroke();
  const pxPerInch = pxPerMm * 25.4;
  for (let s = 0; s <= 7 * 16; s++) {
    const x = (s / 16) * pxPerInch;
    const len = s % 16 === 0 ? 40 : s % 8 === 0 ? 30 : s % 4 === 0 ? 22 : s % 2 === 0 ? 16 : 11;
    ctx.lineWidth = s % 16 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, base2);
    ctx.lineTo(x, base2 + len);
    ctx.stroke();
    if (s % 16 === 0 && s > 0) {
      ctx.font = '600 26px "Inter", Arial, sans-serif';
      ctx.fillText(String(s / 16), x, base2 + 70);
    }
  }
  ctx.textAlign = 'left';
  ctx.font = '600 20px "Inter", Arial, sans-serif';
  ctx.fillText('inch', 14, base2 + 52);

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createCaliperVernierTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const W = 1024;
  const H = 128;
  const can = document.createElement('canvas');
  can.width = W;
  can.height = H;
  const ctx = can.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#cfd3d8');
  grad.addColorStop(1, '#b6bbc2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Plane spans local x from -0.01 to 0.21 (0.22 wide). 20 divisions, 0.95 mm apart (0.0095 u)
  const pxPerUnit = W / 0.22;
  const x0 = 0.01 * pxPerUnit;
  ctx.strokeStyle = '#14171b';
  ctx.fillStyle = '#14171b';
  ctx.textAlign = 'center';
  for (let k = 0; k <= 20; k++) {
    const x = x0 + k * 0.0095 * pxPerUnit;
    const long = k % 5 === 0;
    ctx.lineWidth = long ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x, H - (long ? 70 : 44));
    ctx.stroke();
    if (k % 10 === 0) {
      ctx.font = '600 28px "Inter", Arial, sans-serif';
      ctx.fillText(String(k / 2), x, H - 78);
    }
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function extrudeProfile(
  pts: Array<[number, number]>,
  depth: number,
  bevelSize = 0.0035,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function buildVernierCaliper(
  mat: PbrMaterialPack,
  renderer: THREE.WebGLRenderer,
  openingMm = 37.45,
): THREE.Group {
  const root = new THREE.Group();

  // Bright satin stainless (reuses the brushed grain maps, but with a true stainless albedo)
  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xe9ecf0,
    metalness: 0.88,
    roughness: 0.46,
    roughnessMap: mat.matTitanium.roughnessMap,
    normalMap: mat.matTitanium.normalMap,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 3.2,
  });
  const knurledSteel = mat.matKnurledBrass.clone();
  knurledSteel.map = null;
  knurledSteel.color = new THREE.Color(0xcdd2d8);

  const scaleTex = createCaliperMainScaleTexture(renderer);
  const scaleMat = new THREE.MeshPhysicalMaterial({
    map: scaleTex,
    metalness: 0.75,
    roughness: 0.34,
    clearcoat: 0.15,
    envMapIntensity: 1.2,
  });
  const vernierTex = createCaliperVernierTexture(renderer);
  const vernierMat = new THREE.MeshPhysicalMaterial({
    map: vernierTex,
    metalness: 0.75,
    roughness: 0.34,
    envMapIntensity: 1.2,
  });

  // Beam with integral fixed jaws (outside jaws down, inside jaws up)
  const beamProfile: Array<[number, number]> = [
    [-0.93, -0.4],
    [-0.912, -0.436],
    [-0.872, -0.44],
    [-0.855, -0.4],
    [-0.855, -0.085],
    [0.93, -0.085],
    [0.93, 0.085],
    [-0.885, 0.085],
    [-0.885, 0.255],
    [-0.9, 0.305],
    [-0.93, 0.305],
  ];
  const beam = new THREE.Mesh(extrudeProfile(beamProfile, 0.035), steel);
  root.add(beam);

  // Engraved main scale on the beam face
  const scalePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(SCALE_LEN_MM * 0.01, 0.17),
    scaleMat,
  );
  scalePlane.position.set(SCALE_ZERO_X + (SCALE_LEN_MM * 0.01) / 2, 0, 0.0226);
  root.add(scalePlane);
  // Square off the beam's right end with a small chamfer cap
  const endCap = new THREE.Mesh(bevel(0.012, 0.17, 0.037, 0.004), steel);
  endCap.position.set(0.93, 0, 0);
  root.add(endCap);

  /* ------------------------------ Slider ------------------------------ */
  const slider = new THREE.Group();
  slider.position.set(SCALE_ZERO_X + openingMm * 0.01, 0, 0);
  root.add(slider);

  // Body wraps the beam (front plate + back plate + thicker block)
  const sliderBody = new THREE.Mesh(bevel(0.5, 0.118, 0.085, 0.007), steel);
  sliderBody.position.set(0.25, -0.059, 0);
  slider.add(sliderBody);
  const vernierPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.036), vernierMat);
  vernierPlane.position.set(0.1, -0.0195, 0.0431);
  slider.add(vernierPlane);

  // Lower moving jaw (measuring face at local x = 0 mirrors the fixed jaw)
  const lowerJaw = new THREE.Mesh(
    extrudeProfile(
      [
        [0.0, -0.115],
        [0.0, -0.4],
        [0.017, -0.436],
        [0.058, -0.44],
        [0.085, -0.4],
        [0.085, -0.115],
      ],
      0.035,
    ),
    steel,
  );
  slider.add(lowerJaw);

  // Upper (inside) moving jaw
  const upperJaw = new THREE.Mesh(
    extrudeProfile(
      [
        [-0.025, -0.01],
        [-0.025, 0.2],
        [-0.01, 0.255],
        [0.025, 0.255],
        [0.025, -0.01],
      ],
      0.026,
    ),
    steel,
  );
  upperJaw.position.z = -0.006;
  slider.add(upperJaw);

  // Thumb roller (knurled) on a pivot
  const roller = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.032, 72),
    knurledSteel,
  );
  roller.rotation.x = Math.PI / 2;
  roller.position.set(0.17, -0.1, 0.057);
  slider.add(roller);
  const rollerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.036, 32), steel);
  rollerHub.rotation.x = Math.PI / 2;
  rollerHub.position.set(0.17, -0.1, 0.06);
  slider.add(rollerHub);

  // Locking screw (knurled head with slot) on top of the slider
  const lockBlock = new THREE.Mesh(bevel(0.1, 0.05, 0.07, 0.006), steel);
  lockBlock.position.set(0.37, 0.025, 0);
  slider.add(lockBlock);
  const lockHead = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 48), knurledSteel);
  lockHead.position.set(0.37, 0.065, 0);
  slider.add(lockHead);
  const lockSlot = new THREE.Mesh(bevel(0.05, 0.004, 0.008, 0.001), mat.matSteelDark);
  lockSlot.position.set(0.37, 0.081, 0);
  lockSlot.rotation.y = 0.5;
  slider.add(lockSlot);

  // Depth rod riding in a groove on the back of the beam
  const rodLen = 0.93 + 0.855 + openingMm * 0.01 - 0.03;
  const rod = new THREE.Mesh(bevel(rodLen, 0.02, 0.009, 0.0025), steel);
  rod.position.set(0.03 + rodLen / 2, 0.01, -0.0235);
  slider.add(rod);

  // Fine detail: engraved maker mark on the slider cover
  const markCanvas = document.createElement('canvas');
  markCanvas.width = 512;
  markCanvas.height = 64;
  const mctx = markCanvas.getContext('2d')!;
  mctx.fillStyle = '#23272d';
  mctx.fillRect(0, 0, 512, 64);
  mctx.fillStyle = '#aeb4bc';
  mctx.font = '600 28px "Inter", Arial, sans-serif';
  mctx.textAlign = 'left';
  mctx.fillText('STAINLESS  0-150mm', 12, 42);
  const markTex = new THREE.CanvasTexture(markCanvas);
  markTex.colorSpace = THREE.SRGBColorSpace;
  markTex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const markPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.25, 0.03),
    new THREE.MeshStandardMaterial({ map: markTex, metalness: 0.6, roughness: 0.5 }),
  );
  markPlane.position.set(0.3, -0.078, 0.0431);
  slider.add(markPlane);

  return root;
}

/* =========================================================================
 * Gimbal gyroscope (outer ring on a vertical pivot, inner ring tilting about X,
 * spoked brass flywheel on a steel axle) + Velodyne-style spinning LiDAR sensor.
 * ========================================================================= */

function bandRingGeometry(rOut: number, rIn: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.006, depth * 0.2),
    bevelSize: Math.min(0.006, (rOut - rIn) * 0.2),
    bevelSegments: 2,
    curveSegments: 72,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function createDegreeScaleTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const S = 1024;
  const can = document.createElement('canvas');
  can.width = can.height = S;
  const ctx = can.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const outer = S / 2 - 4;
  ctx.strokeStyle = '#2a1d08';
  ctx.fillStyle = '#2a1d08';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 2) {
    const a = (d * Math.PI) / 180;
    const major = d % 30 === 0;
    const mid = d % 10 === 0;
    const len = major ? 54 : mid ? 38 : 22;
    ctx.lineWidth = major ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * outer, cx + Math.sin(a) * outer);
    ctx.lineTo(cx + Math.cos(a) * (outer - len), cx + Math.sin(a) * (outer - len));
    ctx.stroke();
    if (major) {
      ctx.save();
      ctx.translate(cx + Math.cos(a) * (outer - 92), cx + Math.sin(a) * (outer - 92));
      ctx.rotate(a + Math.PI / 2);
      ctx.font = '700 38px "Inter", Arial, sans-serif';
      ctx.fillText(String(d), 0, 0);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}


function buildGimbalGyroscope(
  mat: PbrMaterialPack,
  renderer: THREE.WebGLRenderer,
): GyroscopeParts {
  const group = new THREE.Group();
  const R_o = 0.46;
  const R_i = 0.35;

  const polishedBrass = new THREE.MeshPhysicalMaterial({
    color: 0xe0b45a,
    metalness: 1,
    roughness: 0.26,
    clearcoat: 0.3,
    envMapIntensity: 2.4,
  });
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xeceef2,
    metalness: 0.9,
    roughness: 0.34,
    envMapIntensity: 3.4,
  });
  const darkSteel = new THREE.MeshPhysicalMaterial({
    color: 0x6c7279,
    metalness: 0.95,
    roughness: 0.38,
    envMapIntensity: 2.0,
  });

  /* ---- Outer ring (rotates about the vertical Y axis) ---- */
  const outer = new THREE.Group();
  const outerBand = new THREE.Mesh(bandRingGeometry(R_o, R_o - 0.05, 0.055), polishedBrass);
  outer.add(outerBand);
  // Engraved degree scale on both faces
  const degTex = createDegreeScaleTexture(renderer);
  const degMat = new THREE.MeshBasicMaterial({
    map: degTex,
    transparent: true,
    alphaTest: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const degGeo = new THREE.RingGeometry(R_o - 0.05, R_o, 160, 1);
  // Remap UVs so the canvas (a full circle) lines up with the annulus
  const dp = degGeo.attributes.position;
  const duv = degGeo.attributes.uv;
  for (let i = 0; i < dp.count; i++) {
    duv.setXY(i, (dp.getX(i) / R_o) * 0.5 + 0.5, (dp.getY(i) / R_o) * 0.5 + 0.5);
  }
  const degFront = new THREE.Mesh(degGeo, degMat);
  degFront.position.z = 0.0345;
  const degBack = degFront.clone();
  degBack.rotation.y = Math.PI;
  degBack.position.z = -0.0345;
  outer.add(degFront, degBack);

  // Vertical pivot bearings (top and bottom of outer ring)
  [1, -1].forEach((sy) => {
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 48), polishedBrass);
    boss.position.set(0, sy * (R_o - 0.025), 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 32), chrome);
    cone.position.set(0, sy * (R_o + 0.02), 0);
    if (sy < 0) cone.rotation.z = Math.PI;
    outer.add(boss, cone);
  });
  // Horizontal pivot pins from outer ring in to the inner ring
  [1, -1].forEach((sx) => {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, R_o - R_i + 0.04, 32),
      darkSteel,
    );
    pin.rotation.z = Math.PI / 2;
    pin.position.set(sx * ((R_o + R_i) / 2), 0, 0);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), polishedBrass);
    nut.rotation.z = Math.PI / 2;
    nut.position.set(sx * (R_o + 0.012), 0, 0);
    outer.add(pin, nut);
  });

  /* ---- Inner ring (tilts about the X axis inside the outer ring) ---- */
  const inner = new THREE.Group();
  const innerBand = new THREE.Mesh(bandRingGeometry(R_i, R_i - 0.04, 0.045), chrome);
  inner.add(innerBand);
  [1, -1].forEach((sx) => {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 40), chrome);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(sx * (R_i - 0.02), 0, 0);
    inner.add(collar);
  });
  // Axle bearings at the top and bottom of the inner ring
  [1, -1].forEach((sy) => {
    const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 40), polishedBrass);
    bearing.position.set(0, sy * (R_i - 0.025), 0);
    inner.add(bearing);
  });
  outer.add(inner);

  /* ---- Rotor (spins about the Y axle) ---- */
  const rotor = new THREE.Group();
  const discShape = new THREE.Shape();
  discShape.absarc(0, 0, 0.27, 0, Math.PI * 2, false);
  const hubHole = new THREE.Path();
  hubHole.absarc(0, 0, 0.045, 0, Math.PI * 2, true);
  discShape.holes.push(hubHole);
  const holeCount = 6;
  for (let i = 0; i < holeCount; i++) {
    const a = (i / holeCount) * Math.PI * 2;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.058, 0, Math.PI * 2, true);
    discShape.holes.push(h);
  }
  const discGeo = new THREE.ExtrudeGeometry(discShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 96,
  });
  discGeo.translate(0, 0, -0.015);
  discGeo.rotateX(Math.PI / 2);
  rotor.add(new THREE.Mesh(discGeo, polishedBrass));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.026, 24, 160), polishedBrass);
  rim.rotation.x = Math.PI / 2;
  rotor.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 64), chrome);
  rotor.add(hub);
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, (R_i - 0.025) * 2, 24),
    darkSteel,
  );
  rotor.add(axle);
  // Tick mark on the rim so the spin is visible
  const mark = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.03, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.4 }),
  );
  mark.position.set(0.262, 0.0, 0);
  rotor.add(mark);
  inner.add(rotor);

  group.add(outer);
  return { group, outer, inner, rotor, outerRadius: R_o };
}


function buildLidarSensor(mat: PbrMaterialPack): LidarParts {
  const root = new THREE.Group();
  const R = 0.19;

  const anodized = new THREE.MeshPhysicalMaterial({
    color: 0xc9ced6,
    metalness: 0.9,
    roughness: 0.42,
    envMapIntensity: 2.4,
  });
  const blackAnodized = new THREE.MeshPhysicalMaterial({
    color: 0x14171c,
    metalness: 0.6,
    roughness: 0.45,
    envMapIntensity: 1.6,
  });
  const smoked = new THREE.MeshPhysicalMaterial({
    color: 0x07090d,
    metalness: 0,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 3,
    side: THREE.DoubleSide,
  });

  // Fixed base: flange + finned housing + connector
  const basePts: THREE.Vector2[] = [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.205, 0.0), new THREE.Vector2(0.205, 0.016), new THREE.Vector2(0.192, 0.022)];
  for (let i = 0; i < 6; i++) {
    const y = 0.03 + i * 0.012;
    basePts.push(new THREE.Vector2(0.19, y), new THREE.Vector2(0.178, y + 0.004), new THREE.Vector2(0.178, y + 0.008), new THREE.Vector2(0.19, y + 0.009));
  }
  basePts.push(new THREE.Vector2(0.19, 0.105), new THREE.Vector2(0.0, 0.105));
  const baseGeo = new THREE.LatheGeometry(basePts, 128);
  const base = new THREE.Mesh(baseGeo, anodized);
  root.add(base);
  // Flange bolts
  const boltGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = new THREE.Mesh(boltGeo, mat.matSteelDark);
    b.position.set(Math.cos(a) * 0.196, 0.022, Math.sin(a) * 0.196);
    b.scale.set(1, 1, 1);
    root.add(b);
  }
  // Cable gland
  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 32), blackAnodized);
  gland.rotation.z = Math.PI / 2;
  gland.position.set(-0.215, 0.06, 0);
  root.add(gland);

  // Spinning head
  const head = new THREE.Group();
  head.position.y = 0.105;
  root.add(head);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.19, 0.03, 128), blackAnodized);
  collar.position.y = 0.015;
  head.add(collar);

  // Smoked optical window band with the emitter / receiver lens barrels inside it
  const window = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.095, 128, 1, true),
    smoked,
  );
  window.position.y = 0.0775;
  head.add(window);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.095, 64), blackAnodized);
  core.position.y = 0.0775;
  head.add(core);

  const lensRingMat = new THREE.MeshPhysicalMaterial({ color: 0x20252c, metalness: 0.8, roughness: 0.3 });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1626,
    metalness: 0,
    roughness: 0.03,
    clearcoat: 1,
    iridescence: 0.7,
    iridescenceIOR: 1.6,
    envMapIntensity: 3,
  });
  [-0.07, 0.07].forEach((lx, i) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.05, 0.07, 48), lensRingMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(lx, 0.0775, 0.14);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.01, 48), lensGlassMat);
    glass.rotation.x = Math.PI / 2;
    glass.position.set(lx, 0.0775, 0.178);
    // Second, smaller aperture pair stacked above to mimic the multi-channel laser array
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 24), lensGlassMat);
    dot.rotation.x = Math.PI / 2;
    dot.position.set(lx + (i === 0 ? -0.0 : 0.0), 0.0775 + 0.062 * 0.0, 0.18);
    head.add(barrel, glass);
  });
  // Row of 16 laser apertures between the two barrels
  for (let k = 0; k < 16; k++) {
    const slot = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 12), lensGlassMat);
    slot.rotation.x = Math.PI / 2;
    slot.position.set(0, 0.0775 - 0.039 + (k / 15) * 0.078, 0.1835);
    head.add(slot);
  }

  // Top cap with chamfer, centre badge and four screws
  const capPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.19, 0.024),
    new THREE.Vector2(0.178, 0.036),
    new THREE.Vector2(0.0, 0.036),
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(capPts, 128), anodized);
  cap.position.y = 0.125;
  head.add(cap);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.004, 64), blackAnodized);
  badge.position.y = 0.163;
  head.add(badge);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 6), mat.matSteelDark);
    screw.position.set(Math.cos(a) * 0.13, 0.163, Math.sin(a) * 0.13);
    head.add(screw);
  }

  return { root, head };
}

/* =========================================================================
 * Heavy vault / blast-door leaf
 *
 * Local frame: X across the leaf, Y up, +Z = front face. Origin = leaf centre.
 * side -1 = left leaf (seam on +X, carries the handwheel and the locking bolt bars),
 * side +1 = right leaf (seam on -X, carries the keeper strip).
 * ========================================================================= */

let treadNormalCache: THREE.CanvasTexture | null = null;

/** Diamond tread-plate normal map: alternating 45-degree lozenge lugs. */
function createTreadPlateNormal(): THREE.CanvasTexture {
  if (treadNormalCache) return treadNormalCache;
  const N = 64;
  const heights = new Float32Array(N * N);
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const sx = Math.floor((x / N) * 2);
      const sy = Math.floor((y / N) * 2);
      const lx = ((x / N) * 2 - sx) - 0.5;
      const ly = ((y / N) * 2 - sy) - 0.5;
      const th = (sx + sy) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
      const a = lx * Math.cos(th) + ly * Math.sin(th);
      const b = -lx * Math.sin(th) + ly * Math.cos(th);
      const dx = Math.max(Math.abs(a) - 0.27, 0);
      const d = Math.sqrt(dx * dx + b * b);
      heights[y * N + x] = 1 - smooth(0.05, 0.1, d);
    }
  }
  const can = document.createElement('canvas');
  can.width = can.height = N;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const strength = 3.2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const h = (xx: number, yy: number) => heights[((yy + N) % N) * N + ((xx + N) % N)];
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * N + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(can);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  treadNormalCache = tex;
  return tex;
}

function buildVaultDoorLeaf(
  mat: PbrMaterialPack,
  opts: { side: -1 | 1; width: number; height: number; compact: boolean },
): THREE.Group {
  const { side, width: W, height: H, compact } = opts;
  const g = new THREE.Group();

  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x343b44,
    metalness: 0.6,
    roughness: 0.52,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    envMapIntensity: 1.5,
  });
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0xc3c9d0,
    metalness: 0.88,
    roughness: 0.42,
    roughnessMap: mat.matTitanium.roughnessMap,
    normalMap: mat.matTitanium.normalMap,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 2.6,
  });
  const innerW = W - 0.26;
  const innerH = H - 0.26;
  const treadNormal = createTreadPlateNormal().clone();
  treadNormal.repeat.set(innerW / 0.07, innerH / 0.07);
  treadNormal.needsUpdate = true;
  const treadMat = new THREE.MeshPhysicalMaterial({
    color: 0x414a54,
    metalness: 0.85,
    roughness: 0.42,
    normalMap: treadNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    envMapIntensity: 1.9,
  });

  // Core slab
  g.add(new THREE.Mesh(bevel(W, H, 0.07, 0.014), paint));

  // Raised perimeter frame (satin steel)
  const fz = 0.046;
  [1, -1].forEach((sy) => {
    const bar = new THREE.Mesh(bevel(W - 0.04, 0.1, 0.022, 0.006), satin);
    bar.position.set(0, sy * (H / 2 - 0.07), fz);
    g.add(bar);
  });
  [1, -1].forEach((sx) => {
    const bar = new THREE.Mesh(bevel(0.1, H - 0.04, 0.022, 0.006), satin);
    bar.position.set(sx * (W / 2 - 0.07), 0, fz);
    g.add(bar);
  });

  // Recessed diamond-tread field
  const field = new THREE.Mesh(bevel(innerW, innerH, 0.01, 0.002), treadMat);
  field.position.z = 0.038;
  g.add(field);

  // Welded stiffener ribs
  [-H * 0.22, H * 0.22].forEach((ry) => {
    const rib = new THREE.Mesh(bevel(innerW + 0.04, 0.09, 0.03, 0.008), paint);
    rib.position.set(0, ry, 0.052);
    const edge = new THREE.Mesh(bevel(innerW + 0.04, 0.012, 0.034, 0.004), satin);
    edge.position.set(0, ry + 0.05, 0.052);
    const edge2 = edge.clone();
    edge2.position.y = ry - 0.05;
    g.add(rib, edge, edge2);
  });

  // Domed rivets along the frame
  const rivetGeo = new THREE.SphereGeometry(0.0155, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  rivetGeo.rotateX(Math.PI / 2);
  const rivetPos: Array<[number, number]> = [];
  for (let y = -H / 2 + 0.16; y <= H / 2 - 0.15; y += 0.14) {
    rivetPos.push([-(W / 2 - 0.07), y], [W / 2 - 0.07, y]);
  }
  for (let x = -W / 2 + 0.26; x <= W / 2 - 0.25; x += 0.14) {
    rivetPos.push([x, H / 2 - 0.07], [x, -(H / 2 - 0.07)]);
  }
  const rivets = new THREE.InstancedMesh(rivetGeo, mat.matTitanium, rivetPos.length);
  const m4 = new THREE.Matrix4();
  rivetPos.forEach(([x, y], i) => {
    m4.makeTranslation(x, y, fz + 0.011);
    rivets.setMatrixAt(i, m4);
  });
  g.add(rivets);

  // Seam edge hardware
  const seamSign = -side; // +1 means seam on +X (left leaf)
  if (side === -1) {
    // Four sliding locking bolts with guide brackets (visible when the doors part)
    [-H * 0.3, -H * 0.1, H * 0.1, H * 0.3].forEach((by) => {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 40), satin);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(W / 2 + 0.035, by, 0);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.026, 0.018, 40), satin);
      tip.rotation.z = -Math.PI / 2;
      tip.position.set(W / 2 + 0.12, by, 0);
      const bracket = new THREE.Mesh(bevel(0.14, 0.07, 0.034, 0.008), paint);
      bracket.position.set(W / 2 - 0.1, by, 0.05);
      g.add(bolt, tip, bracket);
    });
  } else {
    const keeper = new THREE.Mesh(bevel(0.07, H - 0.06, 0.026, 0.007), satin);
    keeper.position.set(-W / 2 + 0.02, 0, 0.044);
    g.add(keeper);
    // Receiver sockets for the locking bolts
    [-H * 0.3, -H * 0.1, H * 0.1, H * 0.3].forEach((by) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 12, 40), satin);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-W / 2 - 0.0, by, 0);
      g.add(ring);
    });
  }
  void seamSign;

  // Roller hangers on the top track
  [-W * 0.28, W * 0.28].forEach((hx) => {
    const plate = new THREE.Mesh(bevel(0.16, 0.07, 0.05, 0.01), paint);
    plate.position.set(hx, H / 2 + 0.01, 0);
    g.add(plate);
    [-0.045, 0.045].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 40), satin);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(hx + wx, H / 2 + 0.05, 0);
      g.add(wheel);
    });
  });

  // D-pull handle on knurled-grip standoffs (right leaf only; the left leaf carries the handwheel)
  if (side === 1) {
  const handleX = -side * (W * 0.5 - 0.34);
  const esc = new THREE.Mesh(bevel(0.14, compact ? 0.92 : 0.78, 0.028, 0.01), satin);
  esc.position.set(handleX, 0, 0.062);
  g.add(esc);
  const gripSpan = compact ? 0.62 : 0.54;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, gripSpan, 56), mat.matKnurledBrass);
  grip.position.set(handleX, 0, 0.125);
  g.add(grip);
  [-gripSpan * 0.44, gripSpan * 0.44].forEach((hy) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.075, 40), satin);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(handleX, hy, 0.092);
    g.add(arm);
  });
  }

  // Spoked handwheel with combination dial (left leaf, beside the seam)
  if (side === -1) {
    const wheel = new THREE.Group();
    wheel.position.set(W / 2 - 0.4, 0, 0.056);
    const R = 0.27;
    const brassPolished = new THREE.MeshPhysicalMaterial({
      color: 0xd9ad55,
      metalness: 1,
      roughness: 0.28,
      envMapIntensity: 2.4,
    });
    const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.03, 96), satin);
    backPlate.rotation.x = Math.PI / 2;
    wheel.add(backPlate);
    const ringBolts = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 6),
      mat.matBrass,
      10,
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const o = new THREE.Object3D();
      o.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.021);
      o.rotation.x = Math.PI / 2;
      o.updateMatrix();
      ringBolts.setMatrixAt(i, o.matrix);
    }
    wheel.add(ringBolts);
    const spin = new THREE.Group();
    spin.position.z = 0.1;
    spin.rotation.z = 0.2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 28, 160), brassPolished);
    spin.add(rim);
    const spokeCount = 6;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spokeLen = R + 0.07;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, spokeLen, 28), brassPolished);
      spoke.position.set(Math.cos(a) * spokeLen * 0.5, Math.sin(a) * spokeLen * 0.5, 0);
      spoke.rotation.z = a - Math.PI / 2;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 28, 20), brassPolished);
      knob.position.set(Math.cos(a) * (R + 0.075), Math.sin(a) * (R + 0.075), 0);
      spin.add(spoke, knob);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 64), brassPolished);
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    wheel.add(spin);
    // Hub shaft down to the plate
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 40), satin);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.055;
    wheel.add(shaft);
    // Combination dial
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 64), mat.matKnurledBrass);
    dial.rotation.x = Math.PI / 2;
    dial.position.z = 0.15;
    wheel.add(dial);
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.046, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.3, roughness: 0.4 }),
    );
    dialFace.position.z = 0.1655;
    wheel.add(dialFace);
    const index = new THREE.Mesh(
      bevel(0.006, 0.026, 0.004, 0.001),
      new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.4 }),
    );
    index.position.set(0, 0.07, 0.17);
    wheel.add(index);
    g.add(wheel);
  }

  return g;
}

/* =========================================================================
 * Board-formed architectural concrete (shaft wall)
 *
 * One tile = 4.2 m wide x 3.2 m tall: eight 40 cm form-board courses with wood-grain
 * imprint, board-to-board tone shifts, a vertical panel seam, tie-rod cones, bug holes
 * and subtle water staining. Returns colour, roughness and normal maps.
 * ========================================================================= */

function hashN(x: number, y: number, s: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
function valueNoise(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hashN(xi, yi, s);
  const b = hashN(xi + 1, yi, s);
  const c = hashN(xi, yi + 1, s);
  const d = hashN(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbmN(x: number, y: number, s: number, oct: number): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    sum += valueNoise(x * f, y * f, s + i * 13) * amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum;
}

function createConcreteWallMaps(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  // Lightweight initial placeholder; overwritten asynchronously by concrete_formed PBR JPGs.
  const N = 64;
  const heights = new Float32Array(N * N);
  const colorCan = document.createElement('canvas');
  const roughCan = document.createElement('canvas');
  colorCan.width = colorCan.height = roughCan.width = roughCan.height = N;
  const cctx = colorCan.getContext('2d')!;
  const rctx = roughCan.getContext('2d')!;
  const cimg = cctx.createImageData(N, N);
  const rimg = rctx.createImageData(N, N);

  const boards = 8;
  const boardH = N / boards;
  const boardTone: number[] = [];
  const boardOffset: number[] = [];
  for (let b = 0; b < boards; b++) {
    boardTone.push((hashN(b, 3, 7) - 0.5) * 0.12);
    boardOffset.push(hashN(b, 9, 5) * 50);
  }

  // Tie-hole positions (tile-space)
  const ties: Array<[number, number]> = [
    [N * 0.25, boardH * 2],
    [N * 0.75, boardH * 2],
    [N * 0.25, boardH * 6],
    [N * 0.75, boardH * 6],
  ];

  for (let y = 0; y < N; y++) {
    const board = Math.floor(y / boardH);
    const by = y - board * boardH;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      // Board edge groove (form-line) + slight raised fin
      let h = 0.5;
      const edge = Math.min(by, boardH - by);
      if (edge < 3) h -= (1 - edge / 3) * 0.22;
      // Wood-grain imprint: stretched noise along x
      const grain =
        fbmN((x + boardOffset[board]) * 0.012, y * 0.22, 21 + board, 4) - 0.5;
      const grainFine = fbmN((x + boardOffset[board]) * 0.05, y * 0.9, 33 + board, 2) - 0.5;
      h += grain * 0.1 + grainFine * 0.05;
      // Vertical panel seam at tile edge
      const seamD = Math.min(x, N - x);
      if (seamD < 2) h -= (1 - seamD / 2) * 0.18;
      // Bug holes (air voids)
      const bug = valueNoise(x * 0.35, y * 0.35, 77);
      if (bug > 0.9) h -= (bug - 0.9) * 3.2;
      // Large-scale mottling
      const mott = fbmN(x * 0.004, y * 0.004, 5, 5) - 0.5;
      // Water streaking (vertical)
      const streak = fbmN(x * 0.03, y * 0.0035, 91, 4) - 0.5;

      // Tie cones
      let tie = 0;
      for (const [tx, ty] of ties) {
        const d = Math.hypot(x - tx, y - ty);
        if (d < 15) tie = Math.max(tie, 1 - d / 15);
      }
      h -= tie * 0.4;

      heights[i] = h;
      const tone =
        0.6 + boardTone[board] + mott * 0.2 + streak * 0.1 + grain * 0.08 - tie * 0.22 - (bug > 0.9 ? 0.18 : 0) - (edge < 3 ? 0.07 : 0);
      const base = Math.min(1, Math.max(0, tone));
      const idx = i * 4;
      cimg.data[idx] = Math.round(base * 176);
      cimg.data[idx + 1] = Math.round(base * 174);
      cimg.data[idx + 2] = Math.round(base * 168);
      cimg.data[idx + 3] = 255;
      const rough = Math.min(1, Math.max(0.55, 0.82 + mott * 0.18 + grainFine * 0.15 + tie * 0.1));
      rimg.data[idx] = rimg.data[idx + 1] = rimg.data[idx + 2] = Math.round(rough * 255);
      rimg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const nCan = document.createElement('canvas');
  nCan.width = nCan.height = N;
  const nctx = nCan.getContext('2d')!;
  const nimg = nctx.createImageData(N, N);
  const strength = 4.0;
  const hv = (xx: number, yy: number) => heights[((yy + N) % N) * N + ((xx + N) % N)];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (hv(x + 1, y) - hv(x - 1, y)) * strength;
      const dy = (hv(x, y + 1) - hv(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * N + x) * 4;
      nimg.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nimg.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      nimg.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);

  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const mk = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(colorCan, true), roughnessMap: mk(roughCan, false), normalMap: mk(nCan, false) };
}

/** Diamond tread-plate steel floor material, tiled to the given world size. */
function createTreadPlateMaterial(width: number, depth: number): THREE.MeshPhysicalMaterial {
  const n = createTreadPlateNormal().clone();
  n.repeat.set(width / 0.14, depth / 0.14);
  n.anisotropy = 8;
  n.minFilter = THREE.LinearMipmapLinearFilter;
  n.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    color: 0x69727c,
    metalness: 0.82,
    roughness: 0.56,
    normalMap: n,
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 1.1,
  });
}
return { createLoftedBladeGeometry, buildTurbofan, buildVernierCaliper, buildGimbalGyroscope, buildLidarSensor, buildVaultDoorLeaf, createConcreteWallMaps, createTreadPlateMaterial };
})();

// --- realAtelier.ts ---
export const { buildFormedConcrete, buildPaintedSteel, buildPlinth, buildTestDeck, buildCabinet, buildExitSign, buildDoorPortal, buildInstrumentStand, plateFrame, pipeFittings, buildLinearLight } = (() => {
/** Scene 1 hardware: formed concrete, painted-steel plinths, tread-plate test deck, cabinets, signage. */

const h2 = (x: number, y: number, s: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function vn(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return h2(xi, yi, s) * (1 - u) * (1 - v) + h2(xi + 1, yi, s) * u * (1 - v) + h2(xi, yi + 1, s) * (1 - u) * v + h2(xi + 1, yi + 1, s) * u * v;
}
const fbm = (x: number, y: number, s: number, o = 5) => {
  let a = 0.5, f = 1, t = 0;
  for (let i = 0; i < o; i++) { t += a * vn(x * f, y * f, s + i * 17); a *= 0.5; f *= 2.03; }
  return t;
};

/**
 * Cast-in-place concrete, one Tego-style form panel per tile: 2.4 m x 1.2 m,
 * chamfered panel edges, a 600 mm grid of tie-rod holes (some plugged with grey
 * caps), blowholes, mottled cement tone and vertical rain staining.
 * mat.userData.panel = panel size in metres so walls can set matching repeats.
 */
function buildFormedConcrete(renderer: THREE.WebGLRenderer, tint = 0xffffff, slab = false): THREE.MeshStandardMaterial {
  // Lightweight initial placeholder; overwritten asynchronously by concrete PBR JPGs.
  const W = 64, H = 32, ppm = W / 2.4;
  const col = new Uint8ClampedArray(W * H * 4), rough = new Uint8ClampedArray(W * H * 4), hgt = new Float32Array(W * H);
  const ties: [number, number, boolean][] = [];
  if (!slab) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ties.push([(0.3 + i * 0.6) * ppm, (0.3 + j * 0.6) * ppm, h2(i, j, 3) > 0.55]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      // wrap noise by sampling on a torus so tiles repeat seamlessly
      const a = (x / W) * Math.PI * 2, b = (y / H) * Math.PI * 2;
      const nx = Math.cos(a) * 2.2, ny = Math.sin(a) * 2.2, nz = Math.cos(b) * 2.2, nw = Math.sin(b) * 2.2;
      const mott = fbm(nx + nz * 0.7 + 9, ny + nw * 0.7 + 4, 5, 5);
      const cloud = fbm(nx * 2.5 + 3, nw * 2.5 + nz, 11, 4);
      const grit = h2(x, y, 7);
      const streak = fbm(nx * 4, nw * 0.4 + ny * 0.2, 31, 3);
      let h = 0.5 + (mott - 0.5) * 0.08 + (grit - 0.5) * 0.05;
      let tone = 0.64 + (mott - 0.5) * 0.3 + (cloud - 0.5) * 0.12 + (grit - 0.5) * 0.045 - Math.max(0, streak - 0.55) * 0.35;
      const e = Math.min(x, W - 1 - x, y, H - 1 - y);
      if (!slab && e < 4) { h -= (1 - e / 4) * 0.3; tone -= (1 - e / 4) * 0.06; }
      for (const [tx, ty, plug] of ties) {
        const d = Math.hypot(x - tx, y - ty);
        if (d < 15) {
          const k = 1 - d / 15;
          if (plug) { h += d < 9 ? 0.1 : -0.1; tone += d < 9 ? -0.05 : -0.28; } else { h -= k * 0.7; tone -= 0.12 + k * 0.48; }
          tone -= (1 - d / 15) * 0.05;
        } else if (d < 26) tone -= (1 - (d - 15) / 11) * 0.07; // rust/lime halo
      }
      const pit = vn(x * 0.5, y * 0.5, 91);
      if (pit > 0.82) { const k = (pit - 0.82) * 5; h -= k * 0.6; tone -= k * 0.35; }
      hgt[i] = h;
      const t = Math.max(0.06, Math.min(1, tone)), o = i * 4;
      col[o] = t * 186; col[o + 1] = t * 183; col[o + 2] = t * 176; col[o + 3] = 255;
      const r = Math.max(0.5, Math.min(1, 0.84 + (mott - 0.5) * 0.2 - (pit > 0.82 ? 0.1 : 0)));
      rough[o] = rough[o + 1] = rough[o + 2] = r * 255; rough[o + 3] = 255;
    }
  }
  const mk = (data: Uint8ClampedArray, srgb: boolean) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), W, H), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const nrm = new Uint8ClampedArray(W * H * 4);
  const g = (x: number, y: number) => hgt[((y + H) % H) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (g(x + 1, y) - g(x - 1, y)) * 5, dy = (g(x, y + 1) - g(x, y - 1)) * 5, inv = 1 / Math.hypot(dx, dy, 1), o = (y * W + x) * 4;
    nrm[o] = (-dx * inv * 0.5 + 0.5) * 255; nrm[o + 1] = (dy * inv * 0.5 + 0.5) * 255; nrm[o + 2] = (inv * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
  }
  const m = new THREE.MeshStandardMaterial({ color: tint, map: mk(col, true), roughnessMap: mk(rough, false), normalMap: mk(nrm, false), roughness: 1, metalness: 0 });
  m.normalScale.set(0.9, 0.9);
  m.userData.panel = [2.4, 1.2];
  return m;
}

/** Painted cast-iron / machined steel finish with fine orange-peel texture. */
function buildPaintedSteel(renderer: THREE.WebGLRenderer, color = 0x2a3036): THREE.MeshPhysicalMaterial {
  const N = 64, d = new Uint8ClampedArray(N * N * 4), hh = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = (x / N) * 6.2832, b = (y / N) * 6.2832;
    hh[y * N + x] = fbm(Math.cos(a) * 9 + Math.cos(b) * 9, Math.sin(a) * 9 + Math.sin(b) * 9, 3, 2) + h2(x, y, 2) * 0.12;
  }
  const at = (x: number, y: number) => hh[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6, dy = (at(x, y + 1) - at(x, y - 1)) * 1.6, inv = 1 / Math.hypot(dx, dy, 1), o = (y * N + x) * 4;
    d[o] = (-dx * inv * 0.5 + 0.5) * 255; d[o + 1] = (dy * inv * 0.5 + 0.5) * 255; d[o + 2] = (inv * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(d), N, N), 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.46, metalness: 0.25, normalMap: t, normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 1.2 });
}

/**
 * Machined exhibit plinth: recessed toe-kick, painted body with a chamfered top edge,
 * a stainless cap plate with cap screws and levelling feet. Front is +Z.
 */
function buildPlinth(pbr: PbrMaterialPack, paint: THREE.Material, w: number, h: number, d: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const toe = Math.min(0.06, h * 0.2);
  put(g, bev(w - 0.1, toe, d - 0.1, 0.006), m.black, 0, toe / 2, 0);
  put(g, bev(w, h - toe - 0.03, d, 0.018), paint, 0, toe + (h - toe - 0.03) / 2, 0);
  put(g, bev(w + 0.02, 0.03, d + 0.02, 0.012), m.alu, 0, h - 0.015, 0);
  const sx = w / 2 - 0.07, sz = d / 2 - 0.07;
  capScrews(g, m, [V3(-sx, h, -sz), V3(sx, h, -sz), V3(-sx, h, sz), V3(sx, h, sz)], 0.02, new THREE.Euler(0, 0, 0));
  return mergeStatic(g);
}

/** Exhibit deck: 8 mm tread plate on welded channel frame with angle trim and anchor plates. */
function buildTestDeck(pbr: PbrMaterialPack, w: number, d: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const tread = createTreadPlateMaterial(w, d);
  put(g, bev(w, 0.012, d, 0.003), tread, 0, -0.006, 0);
  put(g, bev(w - 0.04, 0.2, d - 0.04, 0.008), m.darkAlu, 0, -0.112, 0);
  // rolled angle edge trim all round, with a safety-yellow nosing strip at the front
  const trim = pbr.matSteelDark;
  put(g, bev(w + 0.06, 0.07, 0.05, 0.01), trim, 0, -0.04, d / 2 + 0.02);
  put(g, bev(w + 0.06, 0.07, 0.05, 0.01), trim, 0, -0.04, -d / 2 - 0.02);
  [-1, 1].forEach((s) => put(g, bev(0.05, 0.07, d + 0.06, 0.01), trim, s * (w / 2 + 0.02), -0.04, 0));
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd9a90a, roughness: 0.55 });
  put(g, bev(w - 0.1, 0.002, 0.1, 0.0005), yellow, 0, 0.0015, d / 2 - 0.12);
  // worn safety-yellow border painted 15 cm in from the edge
  // hand-painted line: uneven edge, worn through to bare steel where the trucks run
  const paint = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
    const x = c.getContext('2d')!;
    x.fillStyle = '#d2a50d'; x.fillRect(0, 0, 1024, 64);
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 700; i++) {
      const a = r();
      x.fillStyle = a < 0.55 ? 'rgba(50,48,44,' + (0.35 + r() * 0.6) + ')' : a < 0.8 ? 'rgba(150,115,10,0.5)' : 'rgba(235,200,60,0.35)';
      const w = 1 + r() * (a < 0.55 ? 14 : 30), h = 1 + r() * 6;
      x.fillRect(r() * 1024, r() * 64, w, h);
    }
    for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(40,38,35,0.9)'; x.fillRect(r() * 1024, r() < 0.5 ? 0 : 58, 2 + r() * 30, 2 + r() * 6); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    return t;
  })();
  const bord = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paint, roughness: 0.72 });
  const bw = 0.07, inset = 0.16;
  put(g, bev(w - inset * 2, 0.002, bw, 0.0005), bord, 0, 0.0016, d / 2 - inset);
  put(g, bev(w - inset * 2, 0.002, bw, 0.0005), bord, 0, 0.0016, -d / 2 + inset);
  [-1, 1].forEach((s) => put(g, bev(bw, 0.002, d - inset * 2, 0.0005), bord, s * (w / 2 - inset), 0.0016, 0));
  // countersunk fixing screws along the plate edge
  const fix: THREE.Matrix4[] = [];
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.5) fix.push(mtx(V3(x, 0.001, d / 2 - 0.035)), mtx(V3(x, 0.001, -d / 2 + 0.035)));
  instances(g, cyl(0.014, 0.014, 0.003, 12), m.chrome, fix);
  // channel frame under the front lip: web, flanges, welds
  put(g, bev(w - 0.1, 0.12, 0.008, 0.002), m.alu, 0, -0.14, d / 2 - 0.02);
  return mergeStatic(g);
}

/** Wall-mounted electrical cabinet with louvres, handle, hinges, warning label. */
function buildCabinet(pbr: PbrMaterialPack, paint: THREE.Material, w = 1.0, h = 2.3, d = 0.45): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, bev(w, h, d, 0.02), paint, 0, h / 2, 0);
  const f = d / 2;
  put(g, bev(w - 0.06, h - 0.1, 0.014, 0.008), paint, 0, h / 2, f + 0.005);
  put(g, bev(0.012, h - 0.1, 0.016, 0.003), m.black, 0, h / 2, f + 0.006);
  for (let i = 0; i < 10; i++) put(g, bev(0.34, 0.012, 0.02, 0.003), m.black, -w * 0.26, h * 0.78 + i * 0.026, f + 0.012).rotation.x = 0.5;
  [0.28, h - 0.28].forEach((y) => put(g, cyl(0.014, 0.014, 0.1), m.chrome, -w / 2 + 0.02, y, f + 0.01));
  put(g, bev(0.04, 0.2, 0.03, 0.01), m.chrome, w * 0.18, h * 0.55, f + 0.03);
  put(g, cyl(0.03, 0.03, 0.02, 20), m.chrome, w * 0.18, h * 0.55 + 0.17, f + 0.02).rotation.x = Math.PI / 2;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.17), (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 110;
    const x = c.getContext('2d')!;
    x.fillStyle = '#f5c400'; x.fillRect(0, 0, 128, 110);
    x.fillStyle = '#111'; x.beginPath(); x.moveTo(64, 14); x.lineTo(118, 100); x.lineTo(10, 100); x.closePath(); x.fill();
    x.fillStyle = '#f5c400'; x.beginPath(); x.moveTo(64, 30); x.lineTo(104, 94); x.lineTo(24, 94); x.closePath(); x.fill();
    x.fillStyle = '#111'; x.fillRect(60, 46, 8, 28); x.fillRect(60, 80, 8, 8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 });
  })());
  sign.position.set(0, h * 0.32, f + 0.014);
  g.add(sign);
  return g;
}

/** Illuminated emergency exit sign. */
function buildExitSign(): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d8a3c'; x.fillRect(0, 0, 512, 160);
  x.fillStyle = '#fff'; x.font = '700 92px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('EXIT', 170, 86);
  x.beginPath(); x.moveTo(330, 80); x.lineTo(400, 30); x.lineTo(400, 60); x.lineTo(470, 60); x.lineTo(470, 100); x.lineTo(400, 100); x.lineTo(400, 130); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  face.position.z = 0.04;
  g.add(face);
  const body = new THREE.Mesh(bev(0.54, 0.2, 0.07, 0.012), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 }));
  g.add(body);
  return g;
}

/* ======================================================================
 * Sliding blast-door installation (everything around the two leaves)
 * Local frame: group origin on the deck, door plane at z = 0.31, wall body z = 0.
 * ====================================================================== */
function buildDoorPortal(pbr: PbrMaterialPack, paint: THREE.Material, panelW: number, panelH: number, cy: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd9a90a, roughness: 0.5 });
  const rubber = m.rubber;
  const weld = new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.75, metalness: 0.6 });

  // wall body: fabricated steel plate cabinet that the face panel is set into
  put(g, bev(panelW + 0.18, panelH + 0.12, 0.46, 0.012), paint, 0, cy, 0);

  // box-section jambs (RHS 240 x 620) on welded base plates with gussets and anchor bolts
  const jx = panelW / 2 + 0.23;
  const jh = panelH + 0.5;
  [-1, 1].forEach((s) => {
    const x = s * jx;
    put(g, bev(0.24, jh, 0.62, 0.02), paint, x, cy + 0.05, -0.04);
    // roll-formed stiffening grooves
    [-0.07, 0.07].forEach((dx) => put(g, bev(0.012, jh - 0.4, 0.004, 0.002), m.black, x + dx, cy + 0.05, 0.272));
    // base plate
    put(g, bev(0.5, 0.03, 0.8, 0.006), paint, x, 0.015, -0.04);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
      const bx = x + a * 0.2, bz = -0.04 + b * 0.32;
      put(g, cyl(0.011, 0.011, 0.07, 14), m.chrome, bx, 0.065, bz);
      put(g, cyl(0.026, 0.026, 0.02, 6), m.chrome, bx, 0.04, bz);
      put(g, cyl(0.026, 0.026, 0.02, 6), m.chrome, bx, 0.064, bz);
      put(g, cyl(0.032, 0.032, 0.004, 20), m.alu, bx, 0.032, bz);
    });
    // triangular gussets front and back
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(0.22, 0); sh.lineTo(0, 0.4); sh.closePath();
    const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
    [-1, 1].forEach((fz) => [-1, 1].forEach((fx) => {
      const gm = put(g, gg, paint, x + fx * 0.12, 0.03, -0.04 + fz * 0.31);
      gm.rotation.y = fz > 0 ? 0 : Math.PI;
      gm.scale.x = fx;
      gm.rotation.y += Math.PI / 2;
      gm.position.set(x + fx * 0.126, 0.03, -0.04 + fz * 0.34 - (fz > 0 ? 0 : 0));
    }));
    // vertical weld bead where jamb meets wall body
    put(g, cyl(0.006, 0.006, jh - 0.2, 8), weld, x - s * 0.1, cy + 0.05, 0.272);
    // door-stop bumper
    put(g, bev(0.1, 0.2, 0.1, 0.02), rubber, x - s * 0.04, cy, 0.38);
    // limit switch
    put(g, bev(0.1, 0.13, 0.07, 0.012), yellow, x, cy + panelH * 0.3, 0.355);
    put(g, cyl(0.014, 0.014, 0.05, 14), m.chrome, x, cy + panelH * 0.3 + 0.09, 0.355);
  });

  // top track: closed box channel with bottom slot, end plates, hanger brackets
  const trackW = panelW + 1.54;
  const ty = cy + panelH / 2 + 0.22;
  put(g, bev(trackW, 0.012, 0.17, 0.003), paint, 0, ty + 0.085, 0.31);
  [-1, 1].forEach((s) => {
    put(g, bev(trackW, 0.17, 0.012, 0.003), paint, 0, ty, 0.31 + s * 0.079);
    put(g, bev(trackW, 0.012, 0.045, 0.003), paint, 0, ty - 0.085, 0.31 + s * 0.0545);
  });
  [-1, 1].forEach((s) => {
    put(g, bev(0.012, 0.19, 0.19, 0.004), paint, s * (trackW / 2), ty, 0.31);
    put(g, bev(0.1, 0.12, 0.12, 0.02), rubber, s * (trackW / 2 - 0.12), ty - 0.02, 0.31).visible = true;
    // wall brackets back to the jambs
    put(g, bev(0.3, 0.05, 0.3, 0.008), paint, s * (jx + 0.12), ty - 0.03, 0.17);
  });
  // fixing screws along the side plates
  const sx: THREE.Matrix4[] = [];
  for (let x = -trackW / 2 + 0.2; x < trackW / 2; x += 0.3) sx.push(mtx(V3(x, ty + 0.03, 0.31 + 0.086), new THREE.Euler(Math.PI / 2, 0, 0)));
  instances(g, cyl(0.011, 0.011, 0.006, 6), m.chrome, sx);

  // gearmotor on the header: finned motor, gearbox, terminal box, conduit
  const mx = panelW / 2 - 0.4, my = ty + 0.085 + 0.14;
  const mg = new THREE.Group();
  mg.position.set(mx, my, 0.31);
  put(mg, bev(0.5, 0.025, 0.3, 0.006), paint, 0, -0.135, 0);
  const motorPaint = new THREE.MeshPhysicalMaterial({ color: 0x1f5a8a, roughness: 0.38, metalness: 0.4, clearcoat: 0.5 });
  put(mg, cyl(0.1, 0.1, 0.34, 40), motorPaint, -0.1, 0, 0).rotation.z = Math.PI / 2;
  for (let i = 0; i < 12; i++) put(mg, cyl(0.108, 0.108, 0.012, 40), motorPaint, -0.24 + i * 0.026, 0, 0).rotation.z = Math.PI / 2;
  put(mg, turned([[0, 0], [0.1, 0], [0.105, 0.02], [0.105, 0.06], [0.07, 0.09], [0, 0.09]], 32), m.black, -0.275, 0, 0).rotation.z = Math.PI / 2;
  put(mg, bev(0.2, 0.22, 0.2, 0.02), motorPaint, 0.13, 0, 0);
  put(mg, cyl(0.045, 0.045, 0.05, 24), m.chrome, 0.26, 0, 0).rotation.z = Math.PI / 2;
  put(mg, bev(0.1, 0.07, 0.09, 0.01), m.darkAlu, -0.1, 0.12, 0);
  put(mg, cyl(0.016, 0.016, 0.2, 14), m.black, -0.1, 0.2, 0);
  capScrews(mg, m, [V3(-0.15, 0.158, 0.03), V3(-0.05, 0.158, 0.03), V3(-0.15, 0.158, -0.03), V3(-0.05, 0.158, -0.03)], 0.01);
  g.add(mg);
  // drive chain from gearbox sprocket along the track
  put(g, cyl(0.075, 0.075, 0.02, 32), m.darkAlu, mx + 0.26, my, 0.36).rotation.x = Math.PI / 2;
  const chain: THREE.Matrix4[] = [];
  for (let x = mx + 0.26; x > mx - 2.2; x -= 0.03) chain.push(mtx(V3(x, my - 0.075, 0.36), undefined, V3(1, 1, 1)));
  instances(g, bev(0.022, 0.012, 0.016, 0.003), m.darkAlu, chain);

  // dust cover over the header with a grille
  put(g, bev(trackW - 0.1, 0.05, 0.26, 0.012), paint, 0, ty + 0.12, 0.31).scale.set(1, 0.5, 1);

  // floor guide rail with guide rollers and wiper strip
  const gy = 0.0;
  put(g, bev(trackW - 0.3, 0.035, 0.1, 0.006), m.alu, 0, gy + 0.0175, 0.31);
  put(g, bev(trackW - 0.3, 0.004, 0.02, 0.001), m.black, 0, gy + 0.037, 0.31);
  for (let x = -trackW / 2 + 0.5; x < trackW / 2 - 0.4; x += 0.55) {
    put(g, bev(0.04, 0.012, 0.1, 0.003), m.chrome, x, gy + 0.04, 0.31);
  }
  [-1, 1].forEach((s) => [-1, 1].forEach((d) => put(g, cyl(0.018, 0.018, 0.06, 16), m.chrome, s * (panelW * 0.25 + 0.45 * d), 0.05, 0.31 + 0.052)));
  // yellow-black hazard kerb at the foot of the doors
  const hz = document.createElement('canvas'); hz.width = 256; hz.height = 32;
  const hx = hz.getContext('2d')!;
  hx.fillStyle = '#e6b800'; hx.fillRect(0, 0, 256, 32);
  hx.fillStyle = '#141414';
  for (let i = -2; i < 12; i++) { hx.beginPath(); hx.moveTo(i * 32, 32); hx.lineTo(i * 32 + 16, 32); hx.lineTo(i * 32 + 32, 0); hx.lineTo(i * 32 + 16, 0); hx.fill(); }
  const ht = new THREE.CanvasTexture(hz); ht.colorSpace = THREE.SRGBColorSpace; ht.wrapS = THREE.RepeatWrapping; ht.repeat.set(trackW * 2.5, 1);
  put(g, new THREE.PlaneGeometry(trackW - 0.3, 0.1), new THREE.MeshStandardMaterial({ map: ht, roughness: 0.5 }), 0, 0.001, 0.62).rotation.x = -Math.PI / 2;

  // decorative brass collar replaced by a stainless trim
  put(g, bev(panelW + 0.3, 0.04, 0.5, 0.01), m.alu, 0, 0.0, 0.0).position.y = 0.0;
  return mergeStatic(g);
}

/** Gyroscope stand: stepped cast base with levelling feet, turned posts with clamp collars, machined bridge. */
function buildInstrumentStand(pbr: PbrMaterialPack, paint: THREE.Material, topY: number, bridgeY: number, postX: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, turned([[0, 0], [0.56, 0], [0.57, 0.012], [0.57, 0.04], [0.5, 0.07], [0.4, 0.1], [0.36, 0.11], [0.12, 0.13], [0.085, 0.16], [0.085, 0.2], [0, 0.2]], 96), paint, 0, topY, 0);
  put(g, new THREE.TorusGeometry(0.455, 0.008, 8, 96), pbr.matBrass, 0, topY + 0.1, 0).rotation.x = Math.PI / 2;
  // degree ring and inspection screws
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    put(g, cyl(0.016, 0.016, 0.012, 6), m.chrome, Math.cos(a) * 0.5, topY + 0.075, Math.sin(a) * 0.5);
  }
  [-1, 1].forEach((s) => {
    const h = bridgeY - 0.04 - topY;
    put(g, turned([[0, 0], [0.085, 0], [0.085, 0.045], [0.06, 0.055], [0.036, 0.07], [0.036, h - 0.05], [0.05, h - 0.04], [0.05, h], [0, h]], 48), pbr.matBrass, s * postX, topY, 0);
    knurl(g, pbr.matBrass, 0.05, 0.03, V3(s * postX, topY + h * 0.5, 0));
    capScrews(g, m, [0, 1, 2].map((i) => V3(s * postX + Math.cos((i / 3) * 6.283) * 0.065, topY + 0.046, Math.sin((i / 3) * 6.283) * 0.065)), 0.011);
  });
  put(g, bev(1.4, 0.07, 0.16, 0.014), pbr.matTitanium, 0, bridgeY, 0);
  put(g, bev(1.0, 0.012, 0.1, 0.004), m.black, 0, bridgeY + 0.035, 0);
  [-1, 1].forEach((s) => {
    put(g, bev(0.2, 0.02, 0.2, 0.005), m.alu, s * postX, bridgeY - 0.045, 0);
    capScrews(g, m, [V3(s * postX - 0.07, bridgeY + 0.036, 0.05), V3(s * postX + 0.07, bridgeY + 0.036, 0.05), V3(s * postX - 0.07, bridgeY + 0.036, -0.05), V3(s * postX + 0.07, bridgeY + 0.036, -0.05)], 0.012);
  });
  return mergeStatic(g);
}

/** Framed engraved plate: stainless bezel, four screws. Plane sits at z = 0 facing +Z. */
function plateFrame(pbr: PbrMaterialPack, w: number, h: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  [-1, 1].forEach((s) => {
    put(g, bev(w + 0.05, 0.026, 0.02, 0.006), m.alu, 0, s * (h / 2 + 0.008), -0.006);
    put(g, bev(0.026, h + 0.05, 0.02, 0.006), m.alu, s * (w / 2 + 0.008), 0, -0.006);
  });
  capScrews(g, m, [V3(-w / 2 - 0.008, -h / 2 - 0.008, 0.006), V3(w / 2 + 0.008, -h / 2 - 0.008, 0.006), V3(-w / 2 - 0.008, h / 2 + 0.008, 0.006), V3(w / 2 + 0.008, h / 2 + 0.008, 0.006)], 0.007, new THREE.Euler(Math.PI / 2, 0, 0));
  return mergeStatic(g);
}

/** Pipe fittings along a horizontal run: flanges with bolts, ID bands, flow arrows, a gate valve. */
function pipeFittings(parent: THREE.Object3D, pbr: PbrMaterialPack, y: number, z: number, r: number, len: number, band: number, valveX: number | null): void {
  const m = sharedMats(pbr);
  const fl = new THREE.MeshStandardMaterial({ color: 0x70767c, roughness: 0.45, metalness: 0.85 });
  const bm = new THREE.MeshStandardMaterial({ color: band, roughness: 0.5 });
  for (let x = -len / 2 + 1.5; x < len / 2; x += 3) {
    [-0.03, 0.03].forEach((o) => put(parent, cyl(r * 1.9, r * 1.9, 0.018, 36), fl, x + o, y, z).rotation.z = Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      put(parent, cyl(0.009, 0.009, 0.1, 6), m.chrome, x, y + Math.cos(a) * r * 1.5, z + Math.sin(a) * r * 1.5).rotation.z = Math.PI / 2;
    }
    put(parent, cyl(r * 1.03, r * 1.03, 0.22, 32), bm, x + 0.8, y, z).rotation.z = Math.PI / 2;
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const x2 = c.getContext('2d')!;
    x2.fillStyle = '#f4f4f0'; x2.fillRect(0, 0, 128, 32);
    x2.fillStyle = '#222'; x2.beginPath(); x2.moveTo(10, 12); x2.lineTo(88, 12); x2.lineTo(88, 4); x2.lineTo(120, 16); x2.lineTo(88, 28); x2.lineTo(88, 20); x2.lineTo(10, 20); x2.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    ar.position.set(x + 1.2, y, z + r * 1.02 + 0.001);
    parent.add(ar);
  }
  if (valveX !== null) {
    const v = new THREE.Group();
    v.position.set(valveX, y, z);
    put(v, turned([[0, -0.14], [r * 1.6, -0.14], [r * 2.2, -0.1], [r * 2.2, 0.1], [r * 1.6, 0.14], [0, 0.14]], 40), fl).rotation.z = Math.PI / 2;
    put(v, cyl(r * 1.5, r * 2.2, 0.16, 36), fl, 0, 0.1, 0);
    put(v, cyl(0.018, 0.018, 0.2, 14), m.chrome, 0, 0.26, 0);
    put(v, new THREE.TorusGeometry(0.09, 0.011, 10, 40), new THREE.MeshStandardMaterial({ color: 0xb01c14, roughness: 0.4, metalness: 0.3 }), 0, 0.36, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const sp = put(v, cyl(0.006, 0.006, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xb01c14, roughness: 0.4, metalness: 0.3 }), 0, 0.36, 0);
      sp.rotation.set(Math.PI / 2, 0, (i * Math.PI) / 4 + Math.PI / 2);
    }
    put(v, cyl(0.02, 0.02, 0.02, 12), m.black, 0, 0.375, 0);
    parent.add(v);
  }
}

/** Luminaire: extruded housing, diffuser with end caps, two visible T5 tubes, wire hangers. */
function buildLinearLight(pbr: PbrMaterialPack, len: number, hexColor: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, bev(len, 0.07, 0.22, 0.015), m.darkAlu, 0, 0.035, 0);
  put(g, bev(len - 0.04, 0.02, 0.2, 0.01), m.alu, 0, 0.0, 0);
  const diff = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: hexColor, emissiveIntensity: 1.8, roughness: 0.6, toneMapped: false });
  put(g, bev(len - 0.1, 0.012, 0.17, 0.003), diff, 0, -0.012, 0);
  for (let x = -len / 2 + 0.3; x < len / 2; x += 0.3) put(g, bev(0.008, 0.016, 0.172, 0.002), m.darkAlu, x, -0.012, 0);
  [-1, 1].forEach((s) => {
    put(g, bev(0.04, 0.09, 0.23, 0.01), m.black, s * (len / 2), 0.02, 0);
    put(g, cyl(0.014, 0.014, 0.05, 12), m.chrome, s * (len / 2 - 0.18), 0.095, 0);
  });
  return mergeStatic(g);
}
return { buildFormedConcrete, buildPaintedSteel, buildPlinth, buildTestDeck, buildCabinet, buildExitSign, buildDoorPortal, buildInstrumentStand, plateFrame, pipeFittings, buildLinearLight };
})();

// --- realBio.ts ---
export interface VialRackParts {
  group: THREE.Group;
  bubbles: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[];
}

export const { buildBDna, buildMicroscope, buildVialRack, buildInstrumentPlinth, buildLatticeStand } = (() => {
/** DNA lab instruments modelled on their real-world counterparts. */

/* -------------------------------------------------------------------------
 * B-form DNA as a ball-and-stick molecular model.
 * Right-handed, 10.5 base pairs per turn, pitch 1.7 x diameter, unequal
 * major/minor grooves, A-T pairs with 2 and G-C pairs with 3 hydrogen bonds.
 * ---------------------------------------------------------------------- */
function buildBDna(height: number, radius: number): THREE.Group {
  const group = new THREE.Group();
  const pitch = radius * 2 * 1.7;
  const turns = height / pitch;
  const count = Math.round(turns * 10.5);
  const GROOVE = 2.2; // angular offset between strands -> minor vs major groove

  const std = (color: number, rough = 0.28) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
  // CPK element colours used by real molecular model kits
  const C = std(0x3a3d42);
  const N = std(0x2450c8);
  const O = std(0xc81e1e);
  const P = std(0xe8860f);
  const H = std(0xe9e9e9);
  const stick = std(0xb9bec6, 0.35);

  const atoms = new Map<THREE.Material, THREE.Matrix4[]>([[C, []], [N, []], [O, []], [P, []], [H, []]]);
  const bonds: THREE.Matrix4[] = [];
  const u = radius; // unit
  const atom = (m: THREE.Material, p: THREE.Vector3, r: number) => atoms.get(m)!.push(mtx(p, undefined, V3(r, r, r)));
  const bond = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022) => {
    const d = b.clone().sub(a);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
    bonds.push(mtx(a.clone().add(b).multiplyScalar(0.5), q, V3(r * u, len, r * u)));
  };
  // right-handed: angle advances from +X toward -Z while rising along +Y
  const helix = (angle: number, r: number, y: number) => V3(Math.cos(angle) * r, y, -Math.sin(angle) * r);
  const step = height / count;
  const dA = (Math.PI * 2 * turns) / count;

  const sugarC1: THREE.Vector3[][] = [[], []];
  [0, GROOVE].forEach((off, s) => {
    let prevO3: THREE.Vector3 | null = null;
    for (let i = 0; i < count; i++) {
      const a = i * dA + off;
      const y = (i + 0.5) * step;
      const dir = s === 0 ? 1 : -1; // the two strands run antiparallel
      // phosphate tetrahedron
      const p = helix(a - dA * 0.45 * dir, u, y - step * 0.42 * dir);
      atom(P, p, 0.085 * u);
      [helix(a - dA * 0.45 * dir, u * 1.16, y - step * 0.3 * dir), helix(a - dA * 0.6 * dir, u * 1.02, y - step * 0.75 * dir)].forEach((o) => {
        atom(O, o, 0.055 * u);
        bond(p, o);
      });
      // deoxyribose five-membered ring
      const centre = helix(a, u * 0.82, y);
      const radial = centre.clone().setY(0).normalize();
      const tang = V3(-radial.z, 0, radial.x);
      const ring = [0, 1, 2, 3, 4].map((k) => {
        const t = (k / 5) * Math.PI * 2;
        return centre.clone().addScaledVector(radial, Math.cos(t) * u * 0.13).addScaledVector(tang, Math.sin(t) * u * 0.13).add(V3(0, Math.sin(t * 2) * u * 0.035, 0));
      });
      ring.forEach((v, k) => {
        atom(k === 0 ? O : C, v, 0.052 * u);
        bond(v, ring[(k + 1) % 5]);
      });
      bond(p, ring[1]);
      if (prevO3) bond(prevO3, p);
      prevO3 = ring[dir > 0 ? 3 : 2];
      sugarC1[s].push(ring[2]);
    }
  });

  // base pairs: flat aromatic rings spanning the chord between the two sugars
  const order = [0, 2, 1, 3, 3, 0, 2, 2, 1, 0, 3, 1];
  for (let i = 0; i < count; i++) {
    const kind = order[i % order.length]; // 0 A-T, 1 T-A, 2 G-C, 3 C-G
    const s1 = sugarC1[0][i];
    const s2 = sugarC1[1][i];
    const along = s2.clone().sub(s1);
    const len = along.length();
    along.normalize();
    const side = V3(0, 1, 0).cross(along).normalize();
    const purineFirst = kind === 0 || kind === 2;
    const hb = kind < 2 ? 2 : 3;
    const build = (origin: THREE.Vector3, dir: number, purine: boolean): THREE.Vector3 => {
      const e = len * 0.085;
      const at = (x: number, z: number) => origin.clone().addScaledVector(along, x * e * dir).addScaledVector(side, z * e);
      const ring = (cx: number, n: number, r: number, rot: number) =>
        Array.from({ length: n }, (_, k) => at(cx + Math.cos((k / n) * Math.PI * 2 + rot) * r, Math.sin((k / n) * Math.PI * 2 + rot) * r));
      const rings = purine ? [ring(1.75, 5, 0.85, Math.PI), ring(3.3, 6, 1, Math.PI)] : [ring(2.1, 6, 1, Math.PI)];
      rings.forEach((r, ri) =>
        r.forEach((v, k) => {
          const nitrogen = purine ? (ri === 0 ? k === 0 || k === 2 : k === 2 || k === 5) : k === 0 || k === 2;
          atom(nitrogen ? N : C, v, 0.05 * u);
          bond(v, r[(k + 1) % r.length]);
        }),
      );
      bond(origin, rings[0][0]);
      if (purine) bond(rings[0][2], rings[1][0]);
      return at(purine ? 4.3 : 3.1, 0);
    };
    const tipA = build(s1, 1, purineFirst);
    const tipB = build(s2, -1, !purineFirst);
    for (let h = 0; h < hb; h++) {
      const z = (h - (hb - 1) / 2) * u * 0.11;
      const a = tipA.clone().addScaledVector(side, z);
      const b = tipB.clone().addScaledVector(side, z);
      atom(h % 2 ? O : N, a, 0.042 * u);
      atom(h % 2 ? N : O, b, 0.042 * u);
      for (let d = 1; d < 4; d++) atom(H, a.clone().lerp(b, d / 4), 0.017 * u);
    }
  }

  const ball = new THREE.SphereGeometry(1, 12, 8);
  atoms.forEach((list, mat) => instances(group, ball, mat, list));
  instances(group, new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), stick, bonds);
  return group;
}

/* -------------------------------------------------------------------------
 * Upright binocular compound microscope (laboratory type).
 * Faces +Z, stands on y = 0, about 1.65 units tall.
 * ---------------------------------------------------------------------- */
function buildMicroscope(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();

  // cast base with rounded footprint, field lens and lamp dimmer
  const foot = new THREE.Shape();
  foot.moveTo(-0.26, -0.46);
  foot.lineTo(0.26, -0.46);
  foot.quadraticCurveTo(0.34, -0.46, 0.34, -0.36);
  foot.lineTo(0.3, 0.2);
  foot.quadraticCurveTo(0.26, 0.42, 0, 0.42);
  foot.quadraticCurveTo(-0.26, 0.42, -0.3, 0.2);
  foot.lineTo(-0.34, -0.36);
  foot.quadraticCurveTo(-0.34, -0.46, -0.26, -0.46);
  const baseGeo = new THREE.ExtrudeGeometry(foot, { depth: 0.085, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 4, curveSegments: 24 });
  baseGeo.rotateX(Math.PI / 2);
  // Extrusion runs along -Y after rotateX(+PI/2); place top surface cleanly at y=0.145, bottom at y=0.016 (above rubber feet)
  baseGeo.computeBoundingBox();
  const bb = baseGeo.boundingBox!;
  baseGeo.translate(0, 0.024 - bb.min.y, 0);
  baseGeo.computeVertexNormals();
  put(g, baseGeo, m.enamel);
  [[-0.24, -0.36], [0.24, -0.36], [-0.2, 0.26], [0.2, 0.26]].forEach(([x, z]) => put(g, cyl(0.038, 0.044, 0.026, 20), m.rubber, x, 0.013, z));
  put(g, turned([[0, 0], [0.135, 0], [0.135, 0.028], [0.112, 0.042], [0.098, 0.042], [0.098, 0.028], [0, 0.028]], 40), m.black, 0, 0.148, 0.08);
  put(g, new THREE.SphereGeometry(0.16, 32, 12, 0, Math.PI * 2, 0, 0.42), m.glass, 0, 0.035, 0.08);
  knurl(g, m.black, 0.055, 0.035, V3(0.34, 0.095, 0.02), new THREE.Euler(0, 0, Math.PI / 2));

  // swept C-arm
  const arm = new THREE.Shape();
  arm.moveTo(-0.44, 0.14);
  arm.lineTo(-0.2, 0.14);
  arm.bezierCurveTo(-0.14, 0.42, -0.2, 0.66, -0.2, 0.82);
  arm.bezierCurveTo(-0.2, 0.98, -0.08, 1.02, 0.1, 1.02);
  arm.lineTo(0.14, 1.17);
  arm.lineTo(-0.1, 1.19);
  arm.bezierCurveTo(-0.4, 1.19, -0.48, 1.0, -0.45, 0.74);
  arm.closePath();
  const armGeo = new THREE.ExtrudeGeometry(arm, { depth: 0.17, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 6, curveSegments: 48 });
  armGeo.translate(0, 0, -0.085);
  armGeo.rotateY(-Math.PI / 2); // shape x -> world z
  put(g, armGeo, m.enamel);

  // coaxial coarse + fine focus on both sides
  [-1, 1].forEach((s) => {
    const r = new THREE.Euler(0, 0, Math.PI / 2);
    put(g, cyl(0.125, 0.125, 0.025), m.alu, s * 0.13, 0.4, -0.3).rotation.copy(r);
    knurl(g, m.black, 0.108, 0.07, V3(s * 0.175, 0.4, -0.3), r);
    knurl(g, m.black, 0.06, 0.065, V3(s * 0.24, 0.4, -0.3), r);
    put(g, cyl(0.03, 0.03, 0.02), m.chrome, s * 0.28, 0.4, -0.3).rotation.copy(r);
  });

  // focus rack + mechanical stage with slide holder and coaxial X/Y drive
  put(g, bev(0.14, 0.42, 0.06, 0.012), m.darkAlu, 0, 0.55, -0.19);
  for (let i = 0; i < 18; i++) put(g, bev(0.05, 0.009, 0.012, 0.002), m.chrome, 0.045, 0.37 + i * 0.022, -0.158);
  put(g, bev(0.18, 0.05, 0.16, 0.01), m.darkAlu, 0, 0.55, -0.11);
  put(g, bev(0.66, 0.035, 0.5, 0.01), m.black, 0, 0.59, 0.1);
  put(g, bev(0.5, 0.012, 0.045, 0.004), m.alu, 0.02, 0.616, 0.02);
  put(g, bev(0.03, 0.012, 0.19, 0.004), m.alu, -0.2, 0.616, 0.1);
  rod(g, V3(0.22, 0.617, 0.03), V3(0.19, 0.617, 0.17), 0.009, m.chrome);
  put(g, bev(0.38, 0.008, 0.13, 0.002), m.glass, 0, 0.616, 0.11);
  put(g, bev(0.1, 0.003, 0.1, 0.001), new THREE.MeshPhysicalMaterial({ color: 0xe6e3da, roughness: 0.58 }), -0.13, 0.623, 0.11);
  put(g, bev(0.09, 0.003, 0.09, 0.001), m.glass, 0.01, 0.623, 0.11);
  put(g, cyl(0.022, 0.022, 0.0025), new THREE.MeshPhysicalMaterial({ color: 0x8d2a78, roughness: 0.32, clearcoat: 1 }), 0.01, 0.6215, 0.11);
  put(g, cyl(0.011, 0.011, 0.24), m.chrome, 0.27, 0.47, 0.18);
  knurl(g, m.black, 0.042, 0.06, V3(0.27, 0.4, 0.18));
  knurl(g, m.black, 0.03, 0.065, V3(0.27, 0.33, 0.18));
  const ruler = Array.from({ length: 31 }, (_, i) => mtx(V3(-0.17 + i * 0.012, 0.625, 0.02), undefined, V3(1, 1, i % 5 ? 0.6 : 1)));
  instances(g, new THREE.BoxGeometry(0.0022, 0.0015, 0.028), m.black, ruler);

  // Abbe condenser with iris lever
  put(g, turned([[0, 0], [0.06, 0], [0.06, 0.025], [0.1, 0.035], [0.1, 0.11], [0.078, 0.12], [0.062, 0.15], [0, 0.15]]), m.black, 0, 0.42, 0.1);
  put(g, new THREE.SphereGeometry(0.05, 32, 12, 0, Math.PI * 2, 0, 1.1), m.lens, 0, 0.545, 0.1);
  rod(g, V3(0.09, 0.47, 0.13), V3(0.19, 0.47, 0.19), 0.008, m.chrome);
  put(g, new THREE.SphereGeometry(0.016, 16, 10), m.black, 0.19, 0.47, 0.19);
  put(g, bev(0.14, 0.04, 0.2, 0.008), m.darkAlu, 0, 0.46, -0.05);

  // revolving nosepiece with four objectives (DIN magnification colour rings)
  const nose = new THREE.Group();
  nose.position.set(0, 0.99, 0.1);
  g.add(nose);
  put(nose, turned([[0, -0.05], [0.09, -0.05], [0.15, -0.005], [0.15, 0.01], [0, 0.01]]), m.darkAlu);
  knurl(nose, m.black, 0.155, 0.03, V3(0, 0.025, 0));
  put(nose, cyl(0.07, 0.07, 0.08), m.enamel, 0, 0.07, 0);
  const rings = [0xc62828, 0xf2c200, 0x39a9e0, 0xf4f4f4];
  const lengths = [0.15, 0.19, 0.235, 0.245];
  [0, 1, 2, 3].forEach((i) => {
    const a = (i * Math.PI) / 2;
    const o = new THREE.Group();
    // active objective (40x) points straight down the optical axis
    const active = i === 2;
    const tilt = active ? 0 : 0.5;
    const dir = V3(Math.sin(a + Math.PI) , 0, Math.cos(a + Math.PI));
    o.position.set(active ? 0 : Math.sin(a + Math.PI) * 0.07, -0.035, active ? 0 : Math.cos(a + Math.PI) * 0.07);
    o.quaternion.setFromAxisAngle(V3(-dir.z, 0, dir.x), tilt);
    const L = lengths[i] * 0.95;
    put(o, turned([[0, 0], [0.042, 0], [0.042, -0.025], [0.035, -0.03], [0.035, -L * 0.62], [0.028, -L * 0.72], [0.022, -L * 0.93], [0.012, -L], [0, -L]].reverse() as Array<[number, number]>, 40), m.chrome);
    put(o, cyl(0.0365, 0.0365, 0.014), new THREE.MeshPhysicalMaterial({ color: rings[i], roughness: 0.35, clearcoat: 1 }), 0, -L * 0.36, 0);
    put(o, cyl(0.0362, 0.0362, 0.006), m.black, 0, -L * 0.5, 0);
    put(o, cyl(0.008, 0.008, 0.004), m.lens, 0, -L - 0.001, 0);
    nose.add(o);
  });

  // trinocular-style head: collar, prism housing, two inclined eyepiece tubes
  put(g, turned([[0, 0], [0.11, 0], [0.11, 0.05], [0.095, 0.065], [0, 0.065]]), m.darkAlu, 0, 1.16, 0.08);
  put(g, bev(0.3, 0.14, 0.24, 0.05), m.enamel, 0, 1.29, 0.07);
  [-1, 1].forEach((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.075, 1.33, 0.12);
    eye.rotation.set(0.66, 0, -s * 0.05);
    put(eye, cyl(0.056, 0.064, 0.16), m.enamel, 0, 0.07, 0);
    knurl(eye, m.black, 0.06, 0.05, V3(0, 0.165, 0));
    put(eye, cyl(0.04, 0.04, 0.1), m.chrome, 0, 0.24, 0);
    put(eye, turned([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.06], [0, 0.06]]), m.black, 0, 0.28, 0);
    put(eye, turned([[0.036, 0], [0.05, 0], [0.064, 0.055], [0.06, 0.062], [0.042, 0.015], [0.036, 0.015]]), m.rubber, 0, 0.34, 0);
    put(eye, cyl(0.036, 0.036, 0.004), m.lens, 0, 0.344, 0);
    g.add(eye);
  });
  capScrews(g, m, [V3(-0.1, 0.165, -0.36), V3(0.1, 0.165, -0.36)], 0.016);
  return mergeStatic(g);
}

/* -------------------------------------------------------------------------
 * Serum vials in a machined rack: moulded glass, butyl stopper, crimped
 * aluminium seal with coloured flip-off cap and printed label.
 * ---------------------------------------------------------------------- */
function vialLabel(code: string, band: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4f2ec';
  x.fillRect(0, 0, 512, 192);
  x.fillStyle = band;
  x.fillRect(0, 0, 512, 30);
  x.fillStyle = '#14171c';
  x.font = '700 46px sans-serif';
  x.fillText(code, 24, 88);
  x.font = '500 24px sans-serif';
  x.fillText('gDNA · 2 mL · −20 °C', 24, 122);
  for (let i = 0, px = 24; px < 250; i++) {
    const w = 2 + ((i * 7) % 5);
    x.fillRect(px, 138, w, 38);
    px += w + 3;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}


function buildVialRack(pbr: PbrMaterialPack, liquids: THREE.Material[]): VialRackParts {
  const m = sharedMats(pbr);
  const group = new THREE.Group();
  const bubbles: VialRackParts['bubbles'] = [];
  const xs = liquids.map((_, i) => -0.36 + i * 0.24);

  const plate = (w: number, d: number, t: number, holes: boolean, mat: THREE.Material, y: number) => {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    const r = 0.04;
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    if (holes) {
      xs.forEach((x) => {
        const h = new THREE.Path();
        h.absarc(x, 0, 0.084, 0, Math.PI * 2, true);
        s.holes.push(h);
      });
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 40 });
    geo.rotateX(-Math.PI / 2);
    put(group, geo, mat, 0, y, 0);
  };
  plate(1.08, 0.3, 0.05, false, m.alu, 0.012);
  plate(1.08, 0.3, 0.03, true, m.alu, 0.34);
  [-0.515, 0.515].forEach((x) => [-0.11, 0.11].forEach((z) => put(group, cyl(0.016, 0.016, 0.29), m.chrome, x, 0.2, z)));
  capScrews(group, m, [V3(-0.515, 0.376, -0.11), V3(0.515, 0.376, -0.11), V3(-0.515, 0.376, 0.11), V3(0.515, 0.376, 0.11)], 0.016);

  const glassGeo = turned([[0, 0.016], [0.05, 0.004], [0.068, 0.016], [0.07, 0.04], [0.07, 0.52], [0.064, 0.555], [0.046, 0.59], [0.04, 0.61], [0.04, 0.65], [0.05, 0.66], [0.05, 0.69], [0.036, 0.69]], 72);
  const seal = turned([[0.052, 0], [0.056, 0.004], [0.056, 0.055], [0.05, 0.064], [0, 0.064]], 56);
  const codes = ['HT-A01', 'HT-A02', 'HT-B07', 'HT-C12'];
  const caps = [0x1f6fd1, 0x138a6e, 0xd07a12, 0x5b3fc4];
  const bubbleGeo = new THREE.SphereGeometry(0.009, 16, 12);
  liquids.forEach((lm, i) => {
    // opaque so the liquid stays visible through the transmissive glass
    const liquid = (lm as THREE.MeshPhysicalMaterial).clone();
    Object.assign(liquid, { transparent: false, opacity: 1, roughness: 0.04, emissiveIntensity: 0.3 });
    const x = xs[i];
    const h = 0.26 + (i % 2) * 0.11;
    put(group, glassGeo, m.glass, x, 0.07, 0);
    // liquid with concave meniscus
    put(group, turned([[0, 0], [0.05, 0], [0.061, 0.012], [0.062, h + 0.012], [0.05, h], [0, h - 0.004]], 48), liquid, x, 0.09, 0);
    const label = new THREE.MeshStandardMaterial({ map: vialLabel(codes[i % 4], '#' + caps[i % 4].toString(16).padStart(6, '0')), roughness: 0.55, metalness: 0 });
    put(group, new THREE.CylinderGeometry(0.0712, 0.0712, 0.17, 48, 1, true, -1.9, 3.8), label, x, 0.29, 0).rotation.y = -0.2;
    put(group, cyl(0.036, 0.036, 0.04), m.rubber, x, 0.75, 0);
    put(group, seal, m.alu, x, 0.72, 0);
    put(group, turned([[0, 0], [0.038, 0], [0.04, 0.008], [0.036, 0.02], [0, 0.022]]), new THREE.MeshPhysicalMaterial({ color: caps[i % 4], roughness: 0.32, clearcoat: 0.8 }), x, 0.784, 0);
    const bubble = put(group, bubbleGeo, m.glass, x + 0.02, 0.14, 0.02);
    bubbles.push({ mesh: bubble, baseY: 0.12, speed: 0.48 + i * 0.09, phase: i * 1.4 });
  });
  // bubbles travel at most 0.46 * scale; keep them inside the liquid
  return { group, bubbles };
}

/** Instrument plinth: turned housing with vent slots, panel seam, feet and cap screws. */
function buildInstrumentPlinth(pbr: PbrMaterialPack, body: THREE.Material, rTop: number, rBot: number, h: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const half = h / 2;
  put(g, turned([[0, -half], [rBot - 0.02, -half], [rBot, -half + 0.03], [rTop + 0.02, half - 0.09], [rTop, half - 0.075], [rTop, half - 0.02], [rTop - 0.025, half], [0, half]], 96), body);
  put(g, turned([[rTop - 0.01, 0], [rTop + 0.028, 0], [rTop + 0.028, 0.016], [rTop - 0.01, 0.016]], 96), m.alu, 0, half - 0.095, 0);
  const rMid = (rTop + rBot) / 2 + 0.008;
  const tilt = Math.atan2(rBot - rTop, h);
  for (let i = -16; i <= 16; i++) {
    const a = i * 0.045;
    const slot = put(g, bev(0.028, 0.16, 0.02, 0.008), m.black, Math.sin(a) * rMid, -0.08, Math.cos(a) * rMid);
    slot.rotation.set(-tilt, a, 0, 'YXZ');
  }
  capScrews(g, m, Array.from({ length: 16 }, (_, i) => V3(Math.cos((i / 16) * 6.283) * (rTop - 0.07), half, Math.sin((i / 16) * 6.283) * (rTop - 0.07))), 0.024);
  return mergeStatic(g);
}

/** Stand that physically supports the node lattice, as on a teaching model. */
function buildLatticeStand(pbr: PbrMaterialPack, nodes: THREE.Vector3[]): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const c = V3();
  nodes.forEach((n) => c.add(n));
  c.divideScalar(nodes.length);
  const low = nodes[0];
  put(g, turned([[0, 0], [0.24, 0], [0.25, 0.03], [0.2, 0.055], [0.05, 0.075], [0.03, 0.11], [0, 0.11]]), m.black, low.x, 0, low.z);
  rod(g, V3(low.x, 0.1, low.z), low, 0.016, m.chrome);
  return mergeStatic(g);
}
return { buildBDna, buildMicroscope, buildVialRack, buildInstrumentPlinth, buildLatticeStand };
})();

// --- realComms.ts ---
export const { buildParabolicDish, buildDishMount, buildStorageDrive, buildProjectorHead, buildActuatorArm } = (() => {
/** Communications hardware: parabolic antenna, storage enclosure, projector head, linear actuators. */

/**
 * Prime-focus parabolic antenna. Opens toward +Y, vertex at the origin.
 * y = r^2 / 4f with f = 0.40, and the feed horn sits exactly at the focus.
 */
function buildParabolicDish(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const R = 0.62;
  const f = 0.4;
  const y = (r: number) => (r * r) / (4 * f);
  const front: Array<[number, number]> = Array.from({ length: 25 }, (_, i) => [(R * i) / 24, y((R * i) / 24)]);
  const back: Array<[number, number]> = front.map(([r, h]) => [r, h - 0.022] as [number, number]).reverse();
  const white = m.enamel.clone();
  white.side = THREE.DoubleSide;
  put(g, turned([...front, ...back], 96), white);
  put(g, new THREE.TorusGeometry(R, 0.019, 12, 120), m.alu, 0, y(R) - 0.008, 0).rotation.x = Math.PI / 2;
  // panel seams and fasteners, as on a segmented reflector
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 10 }, (_, i) => {
      const r = 0.1 + ((R - 0.12) * i) / 9;
      return V3(Math.cos(a) * r, y(r) + 0.001, Math.sin(a) * r);
    }));
    put(g, new THREE.TubeGeometry(curve, 24, 0.0024, 6), m.darkAlu);
    [0.25, 0.45, 0.58].forEach((r) => put(g, new THREE.SphereGeometry(0.008, 10, 8), m.chrome, Math.cos(a + 0.05) * r, y(r) + 0.001, Math.sin(a + 0.05) * r));
    // back-up ribs
    const rib = new THREE.CatmullRomCurve3(Array.from({ length: 8 }, (_, i) => {
      const r = 0.08 + ((R - 0.1) * i) / 7;
      return V3(Math.cos(a) * r, y(r) - 0.04 - (1 - i / 7) * 0.03, Math.sin(a) * r);
    }));
    put(g, new THREE.TubeGeometry(rib, 20, 0.012, 8), m.darkAlu);
  }
  put(g, turned([[0, -0.11], [0.12, -0.11], [0.14, -0.09], [0.14, -0.02], [0, -0.02]]), m.darkAlu);
  // tripod to the feed at the focal point
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + Math.PI / 6;
    rod(g, V3(Math.cos(a) * 0.56, y(0.56), Math.sin(a) * 0.56), V3(Math.cos(a) * 0.05, f + 0.05, Math.sin(a) * 0.05), 0.01, m.alu);
    put(g, bev(0.04, 0.025, 0.04, 0.005), m.darkAlu, Math.cos(a) * 0.56, y(0.56), Math.sin(a) * 0.56);
  }
  // corrugated feed horn facing the reflector, LNB body behind it
  put(g, turned([[0.066, 0], [0.072, 0.006], [0.05, 0.02], [0.056, 0.024], [0.042, 0.036], [0.048, 0.04], [0.03, 0.06], [0.03, 0.085], [0.045, 0.09], [0.045, 0.15], [0.03, 0.165], [0, 0.165]]), m.alu, 0, f - 0.005, 0);
  put(g, cyl(0.05, 0.05, 0.004), m.black, 0, f - 0.004, 0);
  const cable = new THREE.CatmullRomCurve3([V3(0, f + 0.16, 0), V3(0.12, f + 0.17, 0.06), V3(0.4, 0.34, 0.22), V3(0.55, y(0.6), 0.27), V3(0.28, -0.1, 0.14), V3(0.06, -0.12, 0.04)]);
  put(g, new THREE.TubeGeometry(cable, 80, 0.008, 8), m.rubber);
  return mergeStatic(g);
}

/** Azimuth bearing, motor housing and elevation yoke under the dish. */
function buildDishMount(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, turned([[0, 0.34], [0.24, 0.34], [0.25, 0.37], [0.2, 0.4], [0.17, 0.41], [0, 0.41]]), m.darkAlu);
  capScrews(g, m, Array.from({ length: 8 }, (_, i) => V3(Math.cos((i / 8) * 6.283) * 0.215, 0.395, Math.sin((i / 8) * 6.283) * 0.215)), 0.015);
  put(g, turned([[0, 0.41], [0.11, 0.41], [0.095, 0.78], [0.13, 0.8], [0.13, 0.86], [0, 0.86]]), m.enamel);
  knurl(g, m.black, 0.145, 0.05, V3(0, 0.89, 0));
  put(g, bev(0.16, 0.2, 0.16, 0.03), m.enamel, 0, 0.62, -0.13);
  put(g, cyl(0.045, 0.045, 0.1), m.darkAlu, 0, 0.5, -0.15);
  put(g, bev(0.34, 0.05, 0.16, 0.015), m.alu, 0, 0.935, -0.02);
  [-1, 1].forEach((s) => {
    put(g, bev(0.035, 0.2, 0.11, 0.015), m.alu, s * 0.15, 1.04, -0.04);
    put(g, cyl(0.04, 0.04, 0.03), m.chrome, s * 0.182, 1.1, -0.04).rotation.z = Math.PI / 2;
    put(g, cyl(0.018, 0.018, 0.012, 6), m.black, s * 0.2, 1.1, -0.04).rotation.z = Math.PI / 2;
  });
  rod(g, V3(0.06, 0.94, 0.06), V3(0.05, 1.03, 0.0), 0.022, m.chrome);
  return mergeStatic(g);
}

/**
 * Rugged external SSD: extruded aluminium heatsink shell, windowed front with a
 * real PCB (controller, NAND, passives), USB-C port and braided cable.
 * Sits on top of the y = 0.34 plinth; front face at +Z.
 */
function buildStorageDrive(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, bev(1.18, 0.6, 0.46, 0.05), m.darkAlu, 0, 0.66, -0.06);
  for (let i = 0; i < 19; i++) put(g, bev(0.022, 0.085, 0.42, 0.007), m.darkAlu, -0.5 + i * 0.0555, 0.99, -0.06);
  // front window frame
  [[1.14, 0.11, 0, 0.9], [1.14, 0.11, 0, 0.42], [0.09, 0.4, -0.525, 0.66], [0.09, 0.4, 0.525, 0.66]].forEach(([w, h, x, y]) => put(g, bev(w, h, 0.09, 0.012), m.darkAlu, x, y, 0.2));
  const pcb = new THREE.MeshPhysicalMaterial({ color: 0x0b4a32, roughness: 0.42, metalness: 0.2, clearcoat: 0.8 });
  const gold = pbr.matBrass;
  put(g, bev(0.96, 0.37, 0.012, 0.002), pcb, 0, 0.66, 0.182);
  const chip = (x: number, y: number, w: number, h: number, pins: boolean) => {
    put(g, bev(w, h, 0.022, 0.004), m.black, x, y, 0.198);
    put(g, cyl(0.007, 0.007, 0.002), m.alu, x - w / 2 + 0.018, y + h / 2 - 0.018, 0.21).rotation.x = Math.PI / 2;
    if (!pins) return;
    for (let i = 0; i < Math.floor(w / 0.018); i++) {
      [-1, 1].forEach((s) => put(g, bev(0.007, 0.022, 0.006, 0.001), m.chrome, x - w / 2 + 0.012 + i * 0.018, y + s * (h / 2 + 0.009), 0.19));
    }
  };
  chip(-0.27, 0.68, 0.19, 0.16, true);
  chip(0.01, 0.68, 0.19, 0.16, true);
  chip(0.27, 0.69, 0.13, 0.13, true);
  for (let i = 0; i < 34; i++) {
    const x = -0.44 + (i % 17) * 0.055;
    const y = i < 17 ? 0.515 : 0.815;
    put(g, bev(0.024, 0.012, 0.01, 0.002), i % 3 ? m.alu : m.black, x, y, 0.193);
  }
  for (let i = 0; i < 9; i++) put(g, bev(0.06, 0.004, 0.002, 0.001), gold, 0.41, 0.6 + i * 0.016, 0.189);
  put(g, bev(0.98, 0.39, 0.008, 0.002), m.glass, 0, 0.66, 0.232);
  capScrews(g, m, [-0.53, 0.53].flatMap((x) => [V3(x, 0.43, 0.246), V3(x, 0.89, 0.246)]), 0.02, new THREE.Euler(Math.PI / 2, 0, 0));
  // USB-C receptacle, plug and cable
  put(g, bev(0.02, 0.07, 0.15, 0.03), m.black, 0.595, 0.62, -0.05);
  put(g, bev(0.08, 0.055, 0.13, 0.02), m.alu, 0.64, 0.62, -0.05);
  put(g, bev(0.12, 0.085, 0.17, 0.035), m.rubber, 0.73, 0.62, -0.05);
  const curve = new THREE.CatmullRomCurve3([V3(0.79, 0.62, -0.05), V3(0.92, 0.6, -0.05), V3(0.95, 0.3, -0.08), V3(0.82, 0.04, -0.2), V3(0.4, 0.03, -0.55)]);
  put(g, new THREE.TubeGeometry(curve, 80, 0.024, 12), m.rubber);
  return mergeStatic(g);
}

/** Projector head: turned collimator barrel, cooling fins, retaining ring and domed objective. */
function buildProjectorHead(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  put(g, turned([[0, 0.3], [1.1, 0.3], [1.14, 0.34], [1.06, 0.36], [0, 0.36]], 120), m.alu);
  for (let i = 0; i < 4; i++) put(g, turned([[0.6, 0], [0.98 - i * 0.015, 0], [0.99 - i * 0.015, 0.006], [0.98 - i * 0.015, 0.012], [0.6, 0.012]], 120), m.darkAlu, 0, 0.365 + i * 0.026, 0);
  put(g, turned([[0.6, 0.36], [0.9, 0.36], [0.9, 0.47], [0.84, 0.49], [0.6, 0.49]], 120), m.black);
  knurl(g, m.darkAlu, 0.8, 0.055, V3(0, 0.505, 0));
  put(g, new THREE.TorusGeometry(0.7, 0.04, 20, 120), m.alu, 0, 0.53, 0).rotation.x = Math.PI / 2;
  put(g, new THREE.TorusGeometry(0.58, 0.022, 16, 120), pbr.matCopper, 0, 0.535, 0).rotation.x = Math.PI / 2;
  put(g, new THREE.SphereGeometry(0.9, 96, 24, 0, Math.PI * 2, 0, 0.66), m.lens, 0, -0.18, 0);
  put(g, new THREE.TorusGeometry(0.555, 0.014, 12, 120), m.black, 0, 0.53, 0).rotation.x = Math.PI / 2;
  capScrews(g, m, Array.from({ length: 12 }, (_, i) => V3(Math.cos((i / 12) * 6.283) * 1.045, 0.358, Math.sin((i / 12) * 6.283) * 1.045)), 0.024);
  return mergeStatic(g);
}

/** One corner of the holo frame: servo gearbox, pneumatic ram, linkage and emitter window. */
function buildActuatorArm(pbr: PbrMaterialPack, sx: -1 | 1, sy: -1 | 1, led: THREE.Material): THREE.Group {
  const m = sharedMats(pbr);
  const arm = new THREE.Group();
  put(arm, bev(0.54, 0.11, 0.14, 0.02), m.darkAlu, sx * 0.18, 0, 0);
  put(arm, bev(0.5, 0.035, 0.02, 0.006), m.black, sx * 0.18, 0, 0.074);
  put(arm, bev(0.11, 0.46, 0.13, 0.02), pbr.matCarbon, sx * 0.38, -sy * 0.18, 0);
  put(arm, bev(0.17, 0.17, 0.2, 0.025), m.black, sx * 0.38, 0, -0.02);
  put(arm, cyl(0.07, 0.07, 0.025), m.alu, sx * 0.38, 0, 0.092).rotation.x = Math.PI / 2;
  capScrews(arm, m, [0, 1, 2, 3].map((i) => V3(sx * 0.38 + Math.cos((i * Math.PI) / 2) * 0.045, Math.sin((i * Math.PI) / 2) * 0.045, 0.105)), 0.012, new THREE.Euler(Math.PI / 2, 0, 0));
  const a = V3(-sx * 0.02, -sy * 0.085, 0.03);
  const b = V3(sx * 0.32, -sy * 0.34, 0.03);
  const mid = a.clone().lerp(b, 0.6);
  rod(arm, a, mid, 0.026, m.alu);
  rod(arm, mid, b, 0.013, m.chrome);
  [a, b].forEach((p) => put(arm, cyl(0.028, 0.028, 0.07), pbr.matBrass, p.x, p.y, p.z).rotation.x = Math.PI / 2);
  put(arm, bev(0.05, 0.24, 0.07, 0.012), m.alu, sx * 0.31, -sy * 0.22, 0.075);
  put(arm, bev(0.014, 0.19, 0.008, 0.002), led, sx * 0.31, -sy * 0.22, 0.113);
  const hose = new THREE.CatmullRomCurve3([V3(-sx * 0.08, 0, -0.05), V3(sx * 0.05, -sy * 0.2, -0.11), V3(sx * 0.3, -sy * 0.34, -0.06)]);
  put(arm, new THREE.TubeGeometry(hose, 30, 0.012, 8), m.rubber);
  return mergeStatic(arm);
}
return { buildParabolicDish, buildDishMount, buildStorageDrive, buildProjectorHead, buildActuatorArm };
})();

// --- realHeritage.ts ---
export const { lotusRing, beadRing, buildStambha, buildEntablature, buildToranaArch, buildKalasha, buildBastion, buildBellCapital, buildDharmaChakra, buildScrollRoller, layFlagstones } = (() => {
/** South Indian temple architecture, lamps and fortifications, built from their real parts. */

/** Lathed shaft with flutes or facets: radius is modulated around the axis. */
function fluted(y0: number, y1: number, r0: number, r1: number, flutes: number, depth: number, rows = 8): THREE.BufferGeometry {
  const seg = flutes * 12;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const R = r0 + (r1 - r0) * t;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const k = 1 - depth * (1 - Math.abs(Math.sin((a * flutes) / 2)));
      pos.push(Math.sin(a) * R * k, y0 + (y1 - y0) * t, Math.cos(a) * R * k);
      uv.push((i / seg) * 2, t * (y1 - y0));
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Ring of pointed lotus petals (padma). `up` flips between upright and pendant petals. */
function lotusRing(
  parent: THREE.Object3D,
  mat: THREE.Material,
  radius: number,
  y: number,
  h: number,
  count: number,
  flare: number,
  up = true,
): void {
  const s = new THREE.Shape();
  const w = (Math.PI * radius) / count;
  s.moveTo(-w, 0);
  s.bezierCurveTo(-w * 1.15, h * 0.55, -w * 0.3, h * 0.7, 0, h);
  s.bezierCurveTo(w * 0.3, h * 0.7, w * 1.15, h * 0.55, w, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h * 0.08, bevelEnabled: true, bevelSize: w * 0.12, bevelThickness: h * 0.07, bevelSegments: 1, curveSegments: 5 });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / h);
    p.setZ(i, p.getZ(i) + flare * t * t); // petal tips curl outward
    if (!up) p.setY(i, -p.getY(i));
  }
  if (!up) geo.scale(-1, 1, 1);
  geo.computeVertexNormals();
  instances(
    parent,
    geo,
    mat,
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return mtx(V3(Math.sin(a) * radius, y, Math.cos(a) * radius), new THREE.Euler(0, a, 0));
    }),
  );
}

function beadRing(parent: THREE.Object3D, mat: THREE.Material, radius: number, y: number, r: number): void {
  const n = Math.round((Math.PI * radius) / r);
  instances(
    parent,
    new THREE.SphereGeometry(r, 10, 8),
    mat,
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return mtx(V3(Math.sin(a) * radius, y, Math.cos(a) * radius));
    }),
  );
}

/* -------------------------------------------------------------------------
 * Vijayanagara / Kakatiya-style pillar (stambha), from the ground up:
 * moulded pitha, square block, octagonal and fluted shaft with beaded bands,
 * kalasha, kumbha (pot), phalaka (abacus) and pushpa-bodhika corbels.
 * ---------------------------------------------------------------------- */
function buildStambha(stone: THREE.Material, dark: THREE.Material, brass: THREE.Material, height: number): THREE.Group {
  const g = new THREE.Group();
  const block = (w: number, h: number, y: number, mat = stone, r = 0.012) => put(g, bev(w, h, w, r), mat, 0, y + h / 2, 0);
  block(0.64, 0.09, 0, dark);
  block(0.56, 0.05, 0.09, stone);
  put(g, turned([[0, 0], [0.34, 0], [0.37, 0.035], [0.34, 0.07], [0, 0.07]], 4), dark, 0, 0.14, 0).rotation.y = Math.PI / 4;
  block(0.5, 0.05, 0.21, dark);
  lotusRing(g, stone, 0.25, 0.26, 0.09, 16, 0.02);

  // square lower block with sunk panels
  const sqH = height * 0.2;
  block(0.4, sqH, 0.26, stone, 0.016);
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;
    face.position.y = 0.26 + sqH / 2;
    g.add(face);
    [-1, 1].forEach((s) => {
      put(face, bev(0.035, sqH * 0.78, 0.02, 0.006), stone, s * 0.14, 0, 0.202);
      put(face, bev(0.3, 0.03, 0.02, 0.006), stone, 0, s * sqH * 0.39, 0.202);
    });
    put(face, new THREE.SphereGeometry(0.07, 24, 12), dark, 0, 0, 0.19).scale.set(1, 1, 0.3);
    lotusRingFlat(face, brass, 0.072, 0.214);
  }

  let y = 0.26 + sqH;
  put(g, turned([[0, 0], [0.245, 0], [0.265, 0.025], [0.2, 0.06], [0, 0.06]], 32), dark, 0, y, 0);
  y += 0.06;
  const octH = height * 0.2;
  put(g, new THREE.CylinderGeometry(0.18, 0.19, octH, 8), stone, 0, y + octH / 2, 0);
  y += octH;
  const band = (yy: number, r: number) => {
    put(g, turned([[0, -0.035], [r, -0.035], [r + 0.03, -0.015], [r + 0.03, 0.015], [r, 0.035], [0, 0.035]]), stone, 0, yy, 0);
    beadRing(g, stone, r + 0.028, yy, 0.014);
  };
  band(y + 0.035, 0.19);
  y += 0.07;
  const fluH = height * 0.3;
  put(g, fluted(y, y + fluH, 0.175, 0.155, 16, 0.085), stone);
  band(y + fluH * 0.5, 0.168);
  y += fluH;
  band(y + 0.035, 0.162);
  y += 0.07;

  // neck, kumbha pot, then the spreading lotus and square abacus
  const rest = height - (y - 0.26);
  const k = Math.max(0.6, Math.min(1.2, rest / 0.62));
  put(
    g,
    turned([[0, 0], [0.15, 0], [0.125, 0.05], [0.14, 0.08], [0.21, 0.14], [0.225, 0.18], [0.2, 0.23], [0.12, 0.27], [0.135, 0.3], [0.165, 0.32], [0, 0.32]].map(([r, h]) => [r, h * k] as [number, number])),
    stone,
    0,
    y,
    0,
  );
  y += 0.32 * k;
  put(g, turned([[0, 0], [0.15, 0], [0.2, 0.05], [0.3, 0.1], [0.3, 0.125], [0, 0.125]]), stone, 0, y, 0);
  lotusRing(g, stone, 0.19, y + 0.005, 0.11, 20, 0.09);
  y += 0.125;
  block(0.62, 0.075, y, stone);
  y += 0.075;

  // corbel brackets carrying the beam, each ending in a hanging lotus bud
  const corbel = new THREE.Shape();
  corbel.moveTo(0, 0);
  corbel.lineTo(0.14, 0);
  corbel.bezierCurveTo(0.16, 0.06, 0.22, 0.04, 0.24, 0.09);
  corbel.bezierCurveTo(0.27, 0.13, 0.33, 0.09, 0.34, 0.15);
  corbel.lineTo(0.34, 0.18);
  corbel.lineTo(0, 0.18);
  const cg = new THREE.ExtrudeGeometry(corbel, { depth: 0.22, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 });
  cg.translate(0, 0, -0.11);
  [0, Math.PI].forEach((a) => {
    const c = put(g, cg, stone, 0, y, 0);
    c.rotation.y = a;
    put(g, turned([[0, -0.075], [0.028, -0.045], [0.018, -0.025], [0.03, 0], [0, 0]]), stone, Math.cos(a) * 0.3, y + 0.145, -Math.sin(a) * 0.3);
  });
  block(0.34, 0.18, y, stone);
  return mergeStatic(g);
}

function lotusRingFlat(parent: THREE.Object3D, mat: THREE.Material, r: number, z: number): void {
  const petal = new THREE.SphereGeometry(1, 12, 8);
  instances(
    parent,
    petal,
    mat,
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return mtx(V3(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, z), new THREE.Euler(0, 0, a), V3(r * 0.42, r * 0.17, 0.008));
    }),
  );
  put(parent, new THREE.SphereGeometry(r * 0.24, 16, 10), mat, 0, 0, z).scale.z = 0.5;
}

/** Entablature: architrave with bead moulding, dentils, lotus frieze and curved kapota eave. */
function buildEntablature(stone: THREE.Material, dark: THREE.Material, brass: THREE.Material, width: number): THREE.Group {
  const g = new THREE.Group();
  put(g, bev(width, 0.16, 0.4, 0.012), stone, 0, -0.04, 0);
  const row = (n: number, geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z: number) =>
    instances(g, geo, mat, Array.from({ length: n }, (_, i) => mtx(V3(-width / 2 + ((i + 0.5) * width) / n, y, z))));
  row(Math.round(width / 0.045), new THREE.SphereGeometry(0.017, 12, 8), brass, -0.095, 0.205);
  row(Math.round(width / 0.11), bev(0.06, 0.055, 0.07, 0.008), dark, 0.07, 0.205);
  const petal = new THREE.SphereGeometry(1, 14, 10);
  petal.scale(0.032, 0.055, 0.022);
  row(Math.round(width / 0.09), petal, stone, -0.03, 0.2);
  // cyma-curved eave swept along the beam
  const prof = new THREE.Shape();
  prof.moveTo(0, 0);
  prof.lineTo(0.28, -0.035);
  prof.bezierCurveTo(0.3, 0.04, 0.18, 0.1, 0.06, 0.11);
  prof.lineTo(0, 0.11);
  const eave = new THREE.ExtrudeGeometry(prof, { depth: width + 0.12, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 });
  eave.rotateY(-Math.PI / 2);
  eave.translate((width + 0.12) / 2, 0.1, 0.1);
  put(g, eave, stone);
  put(g, bev(width + 0.12, 0.11, 0.42, 0.008), stone, 0, 0.155, -0.02);
  // kudu arches along the eave
  const n = Math.round(width / 0.55);
  for (let i = 0; i < n; i++) {
    const x = -width / 2 + ((i + 0.5) * width) / n;
    put(g, new THREE.TorusGeometry(0.052, 0.014, 10, 28, Math.PI * 1.35), stone, x, 0.18, 0.31).rotation.z = -Math.PI * 0.175;
    put(g, new THREE.SphereGeometry(0.026, 14, 10), brass, x, 0.17, 0.31);
  }
  return mergeStatic(g);
}

/** Torana arch: moulded brass band edged with flame leaves (prabhavali). */
function buildToranaArch(brass: THREE.Material, radius: number, rise: number): THREE.Group {
  const g = new THREE.Group();
  const at = (a: number, k = 1) => V3(Math.cos(a) * radius * k, Math.sin(a) * rise * k, 0);
  [
    [1, 0.034],
    [0.93, 0.018],
  ].forEach(([k, r]) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => at((i / 32) * Math.PI, k)));
    put(g, new THREE.TubeGeometry(curve, 64, r, 10), brass);
  });
  const s = new THREE.Shape();
  s.moveTo(-0.028, 0);
  s.bezierCurveTo(-0.045, 0.05, 0.01, 0.055, 0.004, 0.115);
  s.bezierCurveTo(0.055, 0.065, 0.045, 0.03, 0.028, 0);
  const flame = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2 });
  flame.translate(0, 0.02, -0.006);
  instances(
    g,
    flame,
    brass,
    Array.from({ length: 35 }, (_, i) => {
      const a = ((i + 0.5) / 35) * Math.PI;
      const tangent = Math.atan2(Math.cos(a) * rise, -Math.sin(a) * radius);
      return mtx(at(a), new THREE.Euler(0, 0, tangent + Math.PI));
    }),
  );
  return g;
}

/** Temple kalasha finial: lotus seat, pot, coconut-like amalaka and tapering spire. */
function buildKalasha(brass: THREE.Material, height: number): THREE.Group {
  const g = new THREE.Group();
  put(g, turned([[0, 0], [0.16, 0], [0.17, 0.04], [0.09, 0.08], [0.07, 0.13], [0.11, 0.16], [0.19, 0.24], [0.2, 0.3], [0.16, 0.37], [0.07, 0.41], [0.06, 0.45], [0.13, 0.47], [0.13, 0.5], [0.05, 0.52], [0.085, 0.58], [0.09, 0.63], [0.05, 0.69], [0.025, 0.71], [0.045, 0.75], [0.02, 0.8], [0.012, 0.9], [0.0, 1.0]]), brass);
  lotusRing(g, brass, 0.165, 0.035, 0.09, 18, 0.035);
  beadRing(g, brass, 0.2, 0.27, 0.014);
  g.scale.setScalar(height);
  return g;
}

/* -------------------------------------------------------------------------
 * Deccan fort bastion in coursed ashlar, with battered base, arrow slits,
 * string courses, kangura merlons and a domed chhatri on top.
 * ---------------------------------------------------------------------- */
function buildBastion(
  stone: THREE.MeshStandardMaterial,
  dark: THREE.MeshStandardMaterial,
  brass: THREE.Material,
  merlon: THREE.BufferGeometry,
): THREE.Group {
  const g = new THREE.Group();
  const tints = [1, 0.88, 0.95, 0.8].map((k) => {
    const c = stone.clone();
    c.vertexColors = false;
    c.color.setScalar(k);
    return c;
  });
  const mortar = new THREE.MeshStandardMaterial({ color: 0x6b5844, roughness: 1 });
  const lists: THREE.Matrix4[][] = tints.map(() => []);
  const stoneGeo = bev(1, 1, 1, 0.09);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const course = (y: number, h: number, r: number) => {
    let a = rnd();
    const end = a + Math.PI * 2;
    while (a < end - 0.01) {
      let w = 0.19 + rnd() * 0.12;
      let da = w / r;
      if (end - (a + da) < 0.16 / r) da = end - a;
      w = da * r;
      const mid = a + da / 2;
      const depth = 0.12 + rnd() * 0.025;
      lists[Math.floor(rnd() * 4)].push(
        mtx(V3(Math.sin(mid) * (r - 0.05), y + h / 2, Math.cos(mid) * (r - 0.05)), new THREE.Euler(0, mid, 0), V3(w - 0.009, h - 0.009, depth)),
      );
      a += da;
    }
  };
  let y = 0;
  for (let i = 0; i < 3; i++, y += 0.125) course(y, 0.125, 0.86 - i * 0.045);
  for (let i = 0; i < 10; i++, y += 0.13) course(y, 0.13, 0.69 - i * 0.007);
  put(g, cyl(0.58, 0.74, y, 48), mortar, 0, y / 2, 0);
  lists.forEach((l, i) => instances(g, stoneGeo, tints[i], l));

  [0.38, 1.2, y].forEach((yy) => {
    const r = yy < 0.5 ? 0.755 : yy < 1.3 ? 0.67 : 0.655;
    put(g, turned([[r - 0.08, -0.035], [r, -0.035], [r + 0.045, -0.008], [r + 0.045, 0.018], [r, 0.035], [r - 0.08, 0.035]], 72), dark, 0, yy, 0);
  });
  // arrow slits in dressed surrounds
  [-0.9, 0, 0.9, 2.3, -2.3].forEach((a) => {
    const slit = new THREE.Group();
    slit.position.set(Math.sin(a) * 0.675, 0.86, Math.cos(a) * 0.675);
    slit.rotation.y = a;
    put(slit, bev(0.11, 0.27, 0.05, 0.008), dark);
    put(slit, bev(0.028, 0.19, 0.02, 0.004), new THREE.MeshBasicMaterial({ color: 0x070504 }), 0, 0, 0.022);
    g.add(slit);
  });
  put(g, cyl(0.62, 0.62, 0.06, 72), dark, 0, y + 0.03, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const mm = put(g, merlon, stone, Math.sin(a) * 0.6, y + 0.15, Math.cos(a) * 0.6);
    mm.rotation.y = a;
    mm.scale.setScalar(0.7);
  }

  // chhatri pavilion
  const base = y + 0.06;
  put(g, bev(0.66, 0.08, 0.66), stone, 0, base + 0.04, 0);
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const x = sx * 0.24;
      const z = sz * 0.24;
      put(g, bev(0.11, 0.1, 0.11), dark, x, base + 0.13, z);
      put(g, cyl(0.033, 0.042, 0.4, 8), stone, x, base + 0.38, z);
      put(g, turned([[0, 0], [0.035, 0], [0.07, 0.06], [0.07, 0.085], [0, 0.085]], 24), stone, x, base + 0.57, z);
    }),
  );
  put(g, bev(0.62, 0.07, 0.62), stone, 0, base + 0.69, 0);
  // deep sloping chajja eave
  put(g, new THREE.CylinderGeometry(0.44, 0.62, 0.07, 4), dark, 0, base + 0.75, 0).rotation.y = Math.PI / 4;
  put(g, cyl(0.3, 0.31, 0.1, 8), stone, 0, base + 0.83, 0);
  const dy = base + 0.88;
  put(g, turned([[0.3, 0], [0.345, 0.07], [0.35, 0.14], [0.315, 0.23], [0.23, 0.31], [0.12, 0.36], [0.06, 0.39], [0, 0.39]], 64), stone, 0, dy, 0);
  lotusRing(g, stone, 0.31, dy, 0.1, 24, 0.03);
  lotusRing(g, stone, 0.12, dy + 0.39, 0.075, 14, 0.06, false);
  const k = buildKalasha(brass, 0.34);
  k.position.y = dy + 0.37;
  g.add(k);
  return mergeStatic(g);
}

/* -------------------------------------------------------------------------
 * Ashokan lion-capital elements: fluted bell lotus, abacus with reliefs and
 * the 24-spoke Dharma Chakra of the Sarnath capital.
 * ---------------------------------------------------------------------- */
function buildBellCapital(stone: THREE.Material, brass: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  put(g, turned([[0, -0.08], [0.3, -0.08], [0.32, -0.05], [0.29, -0.02], [0, -0.02]]), stone);
  beadRing(g, stone, 0.318, -0.05, 0.016);
  put(g, turned([[0, -0.02], [0.31, -0.02], [0.34, 0.02], [0.33, 0.07], [0.27, 0.13], [0.2, 0.2], [0.18, 0.25], [0.22, 0.27], [0, 0.27]]), stone);
  lotusRing(g, stone, 0.245, 0.24, 0.24, 20, 0.09, false);
  put(g, cyl(0.21, 0.21, 0.03, 48), stone, 0, 0.29, 0);
  put(g, cyl(0.34, 0.34, 0.12, 64), stone, 0, 0.365, 0);
  [0.305, 0.425].forEach((y) => beadRing(g, stone, 0.342, y, 0.013));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const face = new THREE.Group();
    face.position.set(Math.sin(a) * 0.343, 0.365, Math.cos(a) * 0.343);
    face.rotation.y = a;
    g.add(face);
    put(face, new THREE.TorusGeometry(0.042, 0.006, 8, 32), brass);
    for (let s = 0; s < 12; s++) put(face, bev(0.082, 0.005, 0.005, 0.001), brass).rotation.z = (s / 12) * Math.PI;
  }
  return mergeStatic(g);
}

function buildDharmaChakra(metal: THREE.Material, r = 0.38): THREE.Group {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  put(spin, new THREE.TorusGeometry(r, 0.03, 12, 90), metal);
  put(spin, new THREE.TorusGeometry(r * 0.86, 0.014, 8, 90), metal);
  put(spin, cyl(r * 0.19, r * 0.19, 0.07, 48), metal).rotation.x = Math.PI / 2;
  put(spin, new THREE.TorusGeometry(r * 0.19, 0.012, 10, 48), metal, 0, 0, 0.035);
  put(spin, new THREE.SphereGeometry(r * 0.09, 24, 16), metal, 0, 0, 0.035).scale.z = 0.7;
  // 24 swelling spokes
  const spoke = turned([[0, 0], [0.008, 0], [0.017, r * 0.3], [0.006, r * 0.66], [0, r * 0.67]], 10);
  spoke.scale(1, 1, 0.6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    put(spin, spoke, metal, -Math.sin(a) * r * 0.18, Math.cos(a) * r * 0.18, 0).rotation.z = a;
    put(spin, new THREE.SphereGeometry(0.014, 10, 8), metal, -Math.sin(a + Math.PI / 24) * r * 0.9, Math.cos(a + Math.PI / 24) * r * 0.9, 0);
  }
  mergeStatic(spin);
  return g;
}

/** Turned teak scroll rod with brass caps, gripped like a real granth roller. */
function buildScrollRoller(brass: THREE.Material, parchment: THREE.Material, height: number): THREE.Group {
  const g = new THREE.Group();
  const half = height / 2;
  put(g, cyl(0.138, 0.138, height - 0.03, 56), parchment);
  put(g, new THREE.TorusGeometry(0.136, 0.006, 8, 56), parchment, 0, half - 0.012, 0).rotation.x = Math.PI / 2;
  put(g, new THREE.TorusGeometry(0.136, 0.006, 8, 56), parchment, 0, -half + 0.012, 0).rotation.x = Math.PI / 2;
  const teak = new THREE.MeshPhysicalMaterial({ color: 0x4a2511, roughness: 0.36, metalness: 0, clearcoat: 0.6 });
  const end = turned([[0, 0], [0.155, 0], [0.17, 0.018], [0.155, 0.038], [0.08, 0.055], [0.06, 0.08], [0.085, 0.11], [0.09, 0.14], [0.055, 0.17], [0.028, 0.18], [0.05, 0.215], [0.03, 0.25], [0, 0.27]], 56);
  [1, -1].forEach((s) => {
    const e = put(g, end, teak, 0, s * half, 0);
    if (s < 0) e.rotation.x = Math.PI;
    [0.016, 0.135].forEach((o, i) => put(g, new THREE.TorusGeometry(i ? 0.09 : 0.166, 0.01, 10, 56), brass, 0, s * (half + o), 0).rotation.x = Math.PI / 2);
    put(g, new THREE.SphereGeometry(0.028, 20, 14), brass, 0, s * (half + 0.27), 0);
  });
  return mergeStatic(g);
}

/** Individually laid flagstones with open joints over a dark bed. */
function layFlagstones(parent: THREE.Object3D, stone: THREE.MeshStandardMaterial, width: number, depth: number, y: number): void {
  const bed = new THREE.MeshStandardMaterial({ color: 0x3b2e22, roughness: 1 });
  put(parent, bev(width, 0.02, depth, 0.004), bed, 0, y - 0.014, 0);
  const tints = [1, 0.9, 0.82, 0.95].map((k) => {
    const c = stone.clone();
    c.color.multiplyScalar(k);
    return c;
  });
  const lists: THREE.Matrix4[][] = tints.map(() => []);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = 8;
  const d = depth / rows;
  for (let r = 0; r < rows; r++) {
    let x = -width / 2;
    while (x < width / 2 - 0.01) {
      let w = 0.6 + rnd() * 0.45;
      if (width / 2 - (x + w) < 0.45) w = width / 2 - x;
      lists[Math.floor(rnd() * 4)].push(mtx(V3(x + w / 2, y - 0.012 + rnd() * 0.003, -depth / 2 + d * (r + 0.5)), undefined, V3(w - 0.012, 0.03, d - 0.012)));
      x += w;
    }
  }
  const geo = new RoundedBoxGeometry(1, 1, 1, 1, 0.012);
  lists.forEach((l, i) => instances(parent, geo, tints[i], l));
}
return { lotusRing, beadRing, buildStambha, buildEntablature, buildToranaArch, buildKalasha, buildBastion, buildBellCapital, buildDharmaChakra, buildScrollRoller, layFlagstones };
})();

// --- realPower.ts ---
export interface TowerOptions {
  height: number;
  baseHalf: number;
  neckHalf: number;
  armY: number;
  armLen: number;
  armDir: 1 | -1;
}

export interface DroneParts {
  group: THREE.Group;
  props: THREE.Group[];
}

export interface TransformerParts {
  group: THREE.Group;
  /** Where to place the engraved nameplate (centre) and its size */
  plate: { position: THREE.Vector3; width: number; height: number };
}

export const { createGalvanizedMaterial, buildLatticeTower, buildInsulatorString, buildConductor, buildStockbridgeDamper, buildInspectionDrone, buildPowerTransformer, buildGantryLeg } = (() => {
/* =========================================================================
 * Helpers
 * ========================================================================= */

function rbox(w: number, h: number, d: number, radius = 0.006): THREE.BufferGeometry {
  const m = Math.min(Math.abs(w), Math.abs(h), Math.abs(d));
  return new RoundedBoxGeometry(w, h, d, 1, Math.max(0.001, Math.min(radius, m * 0.42)));
}

function createGalvanizedMaterial(mat: PbrMaterialPack): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xb9bfc6,
    metalness: 0.82,
    roughness: 0.52,
    roughnessMap: mat.matTitanium.roughnessMap,
    normalMap: mat.matTitanium.normalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    envMapIntensity: 2.3,
  });
}

function hexBoltGeo(r: number, h: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, h, 6);
}

/** Collects many thin prismatic members between two points into one InstancedMesh. */
class MemberBatch {
  private mats: THREE.Matrix4[] = [];
  constructor(private geo: THREE.BufferGeometry, private material: THREE.Material) {}

  add(p0: THREE.Vector3, p1: THREE.Vector3, outward?: THREE.Vector3): void {
    const dummy = new THREE.Object3D();
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-5) return;
    dummy.position.copy(p0).addScaledVector(dir, 0.5);
    dummy.up.set(Math.abs(dir.y / len) > 0.95 ? 1 : 0, Math.abs(dir.y / len) > 0.95 ? 0 : 1, 0);
    dummy.lookAt(p1);
    dummy.scale.set(1, 1, len);
    dummy.updateMatrix();
    if (outward) {
      const z = dir.clone().normalize();
      const o = outward.clone().addScaledVector(z, -outward.dot(z));
      if (o.lengthSq() > 1e-8) {
        o.normalize();
        const m = dummy.matrix;
        const xw = new THREE.Vector3().setFromMatrixColumn(m, 0).normalize();
        const yw = new THREE.Vector3().setFromMatrixColumn(m, 1).normalize();
        const a = Math.atan2(o.dot(yw), o.dot(xw));
        const roll = a + (3 * Math.PI) / 4;
        dummy.rotateZ(roll);
        dummy.updateMatrix();
      }
    }
    this.mats.push(dummy.matrix.clone());
  }

  build(): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(this.geo, this.material, Math.max(1, this.mats.length));
    this.mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.count = this.mats.length;
    im.instanceMatrix.needsUpdate = true;
    return im;
  }
}

function angleIronGeometry(size: number, thick: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(size, 0);
  s.lineTo(size, thick);
  s.lineTo(thick, thick);
  s.lineTo(thick, size);
  s.lineTo(0, size);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(-size * 0.3, -size * 0.3, -0.5);
  return g;
}

/* =========================================================================
 * Galvanized steel lattice transmission tower
 *
 * Angle-iron legs (L-section, corner outward), K/X-braced faces, perimeter struts,
 * a tapered truss crossarm and an earth-wire peak. Local origin = tower centre at ground.
 * ========================================================================= */


function buildLatticeTower(mat: PbrMaterialPack, o: TowerOptions): THREE.Group {
  const group = new THREE.Group();
  const galv = createGalvanizedMaterial(mat);
  const legs = new MemberBatch(angleIronGeometry(0.03, 0.006), galv);
  const diag = new MemberBatch(new THREE.BoxGeometry(0.016, 0.0045, 1), galv);
  const struts = new MemberBatch(angleIronGeometry(0.018, 0.004), galv);
  const bolts: THREE.Matrix4[] = [];

  const taperTop = o.height * 0.76;
  const halfAt = (y: number): number => {
    if (y >= taperTop) return o.neckHalf;
    const t = y / taperTop;
    return o.baseHalf + (o.neckHalf - o.baseHalf) * Math.pow(t, 0.9);
  };

  const levels: number[] = [];
  const lowPanels = 6;
  for (let i = 0; i <= lowPanels; i++) levels.push((i / lowPanels) * taperTop);
  const highPanels = 3;
  for (let i = 1; i <= highPanels; i++) levels.push(taperTop + (i / highPanels) * (o.height * 0.2 - 0.0));

  const corner = (sx: number, sz: number, y: number) => new THREE.Vector3(sx * halfAt(y), y, sz * halfAt(y));
  const signs: Array<[number, number]> = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];

  for (let k = 0; k < levels.length - 1; k++) {
    const y0 = levels[k];
    const y1 = levels[k + 1];
    // Legs
    signs.forEach(([sx, sz]) => {
      legs.add(corner(sx, sz, y0), corner(sx, sz, y1), new THREE.Vector3(sx, 0, sz));
    });
    // Face X-bracing
    for (let f = 0; f < 4; f++) {
      const [ax, az] = signs[f];
      const [bx, bz] = signs[(f + 1) % 4];
      diag.add(corner(ax, az, y0), corner(bx, bz, y1));
      diag.add(corner(bx, bz, y0), corner(ax, az, y1));
    }
  }
  // Perimeter struts + gusset bolts at every level
  levels.forEach((y) => {
    for (let f = 0; f < 4; f++) {
      const [ax, az] = signs[f];
      const [bx, bz] = signs[(f + 1) % 4];
      struts.add(corner(ax, az, y), corner(bx, bz, y), new THREE.Vector3((ax + bx) / 2, 0, (az + bz) / 2));
    }
    signs.forEach(([sx, sz]) => {
      const p = corner(sx, sz, y);
      const m = new THREE.Matrix4().makeTranslation(p.x + sx * 0.012, p.y, p.z + sz * 0.012);
      bolts.push(m);
    });
  });

  // Base plates and anchor stubs
  signs.forEach(([sx, sz]) => {
    const p = corner(sx, sz, 0);
    const plate = new THREE.Mesh(rbox(0.07, 0.012, 0.07, 0.003), galv);
    plate.position.set(p.x, 0.006, p.z);
    group.add(plate);
  });

  group.add(legs.build(), diag.build(), struts.build());

  const boltMesh = new THREE.InstancedMesh(hexBoltGeo(0.0065, 0.008), mat.matSteelDark, bolts.length);
  bolts.forEach((m, i) => boltMesh.setMatrixAt(i, m));
  group.add(boltMesh);

  // Crossarm: two parallel planar trusses with tapering depth
  const armBatchL = new MemberBatch(angleIronGeometry(0.02, 0.0045), galv);
  const armBatchD = new MemberBatch(new THREE.BoxGeometry(0.012, 0.0035, 1), galv);
  const stations = 6;
  [-0.05, 0.05].forEach((zOff) => {
    const topAt = (t: number) => o.armY + 0.07 - 0.04 * t;
    const botAt = (t: number) => o.armY - 0.07 + 0.045 * t;
    const x0 = o.neckHalf * o.armDir;
    const pt = (t: number, top: boolean) =>
      new THREE.Vector3(x0 + o.armDir * o.armLen * t, top ? topAt(t) : botAt(t), zOff);
    for (let i = 0; i < stations; i++) {
      const t0 = i / stations;
      const t1 = (i + 1) / stations;
      armBatchL.add(pt(t0, true), pt(t1, true), new THREE.Vector3(0, 1, 0));
      armBatchL.add(pt(t0, false), pt(t1, false), new THREE.Vector3(0, -1, 0));
      armBatchD.add(pt(t0, i % 2 === 0), pt(t1, i % 2 !== 0));
      armBatchD.add(pt(t0, true), pt(t0, false));
    }
    armBatchD.add(pt(1, true), pt(1, false));
  });
  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const x = o.neckHalf * o.armDir + o.armDir * o.armLen * t;
    armBatchD.add(new THREE.Vector3(x, o.armY + 0.07 - 0.04 * t, -0.05), new THREE.Vector3(x, o.armY + 0.07 - 0.04 * t, 0.05));
    armBatchD.add(new THREE.Vector3(x, o.armY - 0.07 + 0.045 * t, -0.05), new THREE.Vector3(x, o.armY - 0.07 + 0.045 * t, 0.05));
  }
  // Short counter-arm
  const cx = -o.armDir;
  [-0.05, 0.05].forEach((zOff) => {
    armBatchL.add(
      new THREE.Vector3(cx * o.neckHalf, o.armY + 0.07, zOff),
      new THREE.Vector3(cx * (o.neckHalf + 0.17), o.armY + 0.04, zOff),
      new THREE.Vector3(0, 1, 0),
    );
    armBatchL.add(
      new THREE.Vector3(cx * o.neckHalf, o.armY - 0.07, zOff),
      new THREE.Vector3(cx * (o.neckHalf + 0.17), o.armY - 0.025, zOff),
      new THREE.Vector3(0, -1, 0),
    );
    armBatchD.add(
      new THREE.Vector3(cx * (o.neckHalf + 0.17), o.armY + 0.04, zOff),
      new THREE.Vector3(cx * (o.neckHalf + 0.17), o.armY - 0.025, zOff),
    );
  });
  group.add(armBatchL.build(), armBatchD.build());

  // Peak (earth-wire support): tapering mast above the neck
  const peakBase = levels[levels.length - 1];
  const peakL = new MemberBatch(angleIronGeometry(0.016, 0.004), galv);
  const peakTopY = peakBase + 0.16;
  signs.forEach(([sx, sz]) => {
    peakL.add(
      new THREE.Vector3(sx * o.neckHalf, peakBase, sz * o.neckHalf),
      new THREE.Vector3(sx * 0.014, peakTopY, sz * 0.014),
      new THREE.Vector3(sx, 0, sz),
    );
  });
  group.add(peakL.build());
  const peakCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 24), galv);
  peakCap.position.y = peakTopY + 0.007;
  const peakBall = new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 14), mat.matSteelDark);
  peakBall.position.y = peakTopY + 0.02;
  group.add(peakCap, peakBall);

  return group;
}

/* =========================================================================
 * Cap-and-pin porcelain suspension insulator string
 *
 * Origin at the top attachment point, string hangs down -Y.
 * Returns the group and the y of the conductor clamp (negative).
 * ========================================================================= */

function discGeometry(): THREE.LatheGeometry {
  const prof: Array<[number, number]> = [
    [0.0, 0.012],
    [0.012, 0.0155],
    [0.03, 0.0125],
    [0.046, 0.004],
    [0.0525, -0.0025],
    [0.0505, -0.0085],
    [0.0425, -0.0075],
    [0.0385, -0.0125],
    [0.034, -0.0075],
    [0.0275, -0.0075],
    [0.0235, -0.017],
    [0.018, -0.0075],
    [0.0, -0.0075],
  ];
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 96);
}

function buildInsulatorString(
  mat: PbrMaterialPack,
  discs = 9,
  length = 0.42,
): { group: THREE.Group; clampY: number } {
  const group = new THREE.Group();
  const galv = createGalvanizedMaterial(mat);
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0x6b3b24,
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.4,
  });

  const topFit = 0.05;
  const botFit = 0.075;
  const span = length - topFit - botFit;
  const pitch = span / discs;

  // Top: shackle + yoke plate
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 12, 28, Math.PI * 1.6), galv);
  shackle.position.y = -0.004;
  const yoke = new THREE.Mesh(rbox(0.05, 0.018, 0.014, 0.003), galv);
  yoke.position.y = -0.026;
  const clevis = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.016, 16), mat.matSteelDark);
  clevis.rotation.x = Math.PI / 2;
  clevis.position.y = -0.026;
  group.add(shackle, yoke, clevis);

  // Disc stack (instanced)
  const dGeo = discGeometry();
  const discMesh = new THREE.InstancedMesh(dGeo, glaze, discs);
  const capGeo = new THREE.CylinderGeometry(0.0235, 0.0235, 0.011, 32);
  const capMesh = new THREE.InstancedMesh(capGeo, galv, discs);
  const pinGeo = new THREE.CylinderGeometry(0.007, 0.0085, 0.02, 20);
  const pinMesh = new THREE.InstancedMesh(pinGeo, galv, discs);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < discs; i++) {
    const y = -topFit - pitch * (i + 0.5);
    dummy.position.set(0, y, 0);
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.updateMatrix();
    discMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, y + 0.016, 0);
    dummy.updateMatrix();
    capMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, y - 0.016, 0);
    dummy.updateMatrix();
    pinMesh.setMatrixAt(i, dummy.matrix);
  }
  group.add(discMesh, capMesh, pinMesh);

  // Arcing horns (curved rods)
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.055, -0.03, 0),
      new THREE.Vector3(s * 0.085, -0.07, 0),
      new THREE.Vector3(s * 0.085, -0.16, 0),
      new THREE.Vector3(s * 0.062, -0.22, 0),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0042, 10, false), galv);
    group.add(horn);
  });

  // Bottom: ball-socket + suspension clamp holding the conductor
  const yEnd = -topFit - span;
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 0.03, 20), galv);
  socket.position.y = yEnd - 0.015;
  const clampBody = new THREE.Mesh(rbox(0.1, 0.028, 0.044, 0.008), galv);
  clampBody.position.y = yEnd - 0.05;
  const keeper = new THREE.Mesh(rbox(0.082, 0.014, 0.05, 0.004), mat.matSteelDark);
  keeper.position.y = yEnd - 0.072;
  group.add(socket, clampBody, keeper);
  [-0.032, 0.032].forEach((bx) => {
    const ub = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 12), mat.matSteelDark);
    ub.position.set(bx, yEnd - 0.056, 0);
    const nut = new THREE.Mesh(hexBoltGeo(0.0095, 0.009), mat.matSteelDark);
    nut.position.set(bx, yEnd - 0.082, 0);
    group.add(ub, nut);
  });

  return { group, clampY: yEnd - 0.05 };
}

/* =========================================================================
 * Stranded ACSR-style conductor
 * ========================================================================= */

let strandNormalCache: THREE.CanvasTexture | null = null;

function createStrandNormal(): THREE.CanvasTexture {
  if (strandNormalCache) return strandNormalCache;
  const N = 64;
  const heights = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N; // along the cable
      const v = y / N; // around the cable
      const strands = 9;
      const phase = v * strands + u * 1.0;
      const f = phase - Math.floor(phase);
      const bump = Math.sin(Math.PI * f);
      heights[y * N + x] = Math.pow(Math.max(0, bump), 0.55);
    }
  }
  const can = document.createElement('canvas');
  can.width = can.height = N;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const hv = (xx: number, yy: number) => heights[((yy + N) % N) * N + ((xx + N) % N)];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (hv(x + 1, y) - hv(x - 1, y)) * 2.4;
      const dy = (hv(x, y + 1) - hv(x, y - 1)) * 2.4;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * N + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(can);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  strandNormalCache = tex;
  return tex;
}

function buildConductor(
  points: THREE.Vector3[],
  radius: number,
  lengthRepeat: number,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 160, radius, 24, false);
  const n = createStrandNormal().clone();
  n.repeat.set(lengthRepeat, 1);
  n.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xc4c9cf,
    metalness: 0.95,
    roughness: 0.42,
    normalMap: n,
    normalScale: new THREE.Vector2(1.1, 1.1),
    envMapIntensity: 2.4,
  });
  return new THREE.Mesh(geo, m);
}

/** Stockbridge vibration damper: clamp, messenger cable and two cast weights. */
function buildStockbridgeDamper(mat: PbrMaterialPack): THREE.Group {
  const g = new THREE.Group();
  const galv = createGalvanizedMaterial(mat);
  const clamp = new THREE.Mesh(rbox(0.07, 0.05, 0.05, 0.01), galv);
  clamp.position.y = 0.0;
  g.add(clamp);
  const boltTop = new THREE.Mesh(hexBoltGeo(0.011, 0.012), mat.matSteelDark);
  boltTop.position.y = 0.03;
  g.add(boltTop);
  // Messenger cable
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.4, 14), mat.matSteelDark);
  cable.rotation.z = Math.PI / 2;
  cable.position.y = -0.07;
  g.add(cable);
  [-1, 1].forEach((s) => {
    // Weight: stepped cast iron bell
    const w = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.0, -0.06],
          [0.014, -0.06],
          [0.022, -0.045],
          [0.03, -0.02],
          [0.034, 0.012],
          [0.026, 0.045],
          [0.02, 0.06],
          [0.0, 0.06],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        40,
      ),
      galv,
    );
    w.rotation.z = Math.PI / 2;
    w.position.set(s * 0.2, -0.07, 0);
    g.add(w);
  });
  const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.07, 12), mat.matSteelDark);
  hang.position.y = -0.03;
  g.add(hang);
  return g;
}

/* =========================================================================
 * Inspection quadcopter with split-core induction clamp
 * ========================================================================= */


function buildInspectionDrone(mat: PbrMaterialPack): DroneParts {
  const group = new THREE.Group();
  const props: THREE.Group[] = [];

  const shell = new THREE.MeshPhysicalMaterial({
    color: 0xdcdfe3,
    metalness: 0.05,
    roughness: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.6,
  });
  const graphite = new THREE.MeshPhysicalMaterial({
    color: 0x2a2e34,
    metalness: 0.3,
    roughness: 0.42,
    clearcoat: 0.3,
    envMapIntensity: 1.4,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.85, metalness: 0 });
  const ledGreen = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.6, roughness: 0.2 });
  const ledRed = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 1.6, roughness: 0.2 });
  const anodized = new THREE.MeshPhysicalMaterial({
    color: 0x3a4048,
    metalness: 0.85,
    roughness: 0.36,
    envMapIntensity: 2.0,
  });
  const alu = new THREE.MeshPhysicalMaterial({
    color: 0xc9ced4,
    metalness: 0.9,
    roughness: 0.36,
    envMapIntensity: 2.4,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x070b12,
    metalness: 0,
    roughness: 0.04,
    clearcoat: 1,
    iridescence: 0.8,
    iridescenceIOR: 1.6,
    envMapIntensity: 3,
  });

  // --- Fuselage ---
  const upper = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.42, 2, 0.055), shell);
  upper.position.y = 0.05;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    graphite,
  );
  dome.scale.set(1.05, 0.5, 1.1);
  dome.position.y = 0.105;
  const lower = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.1, 0.38, 2, 0.04), graphite);
  lower.position.y = -0.055;
  const seam = new THREE.Mesh(rbox(0.47, 0.006, 0.43, 0.002), rubber);
  seam.position.y = -0.012;
  group.add(upper, dome, lower, seam);
  // Side vents
  [-1, 1].forEach((sx) => {
    for (let i = 0; i < 6; i++) {
      const v = new THREE.Mesh(rbox(0.006, 0.05, 0.012, 0.002), rubber);
      v.position.set(sx * 0.232, 0.05, -0.12 + i * 0.045);
      group.add(v);
    }
  });
  // Battery pack with latches
  const battery = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.09, 0.3, 2, 0.03), rubber);
  battery.position.y = -0.14;
  const batteryLabel = new THREE.Mesh(
    rbox(0.2, 0.004, 0.12, 0.001),
    new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.5 }),
  );
  batteryLabel.position.set(0, -0.0935, 0);
  group.add(battery, batteryLabel);
  [-0.12, 0.12].forEach((lx) => {
    const latch = new THREE.Mesh(rbox(0.05, 0.03, 0.012, 0.004), alu);
    latch.position.set(lx, -0.115, 0.155);
    group.add(latch);
  });

  // --- Arms, motors, props ---
  const armLen = 0.75;
  const bladeSpecCW = {
    rootR: 0.035,
    tipR: 0.3,
    rootChord: 0.075,
    tipChord: 0.042,
    rootStagger: 28,
    tipStagger: 9,
    rootThickness: 0.14,
    tipThickness: 0.06,
    camber: 0.07,
    sweep: 0,
  };
  const bladeCW = createLoftedBladeGeometry(bladeSpecCW, 14, 26);
  bladeCW.rotateZ(-Math.PI / 2);
  const bladeCCW = createLoftedBladeGeometry({ ...bladeSpecCW, rootStagger: -28, tipStagger: -9 }, 14, 26);
  bladeCCW.rotateZ(-Math.PI / 2);

  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang, idx) => {
    const arm = new THREE.Group();
    arm.rotation.y = -ang;
    group.add(arm);
    // Arm tube (rect carbon) with fold hinge and lever
    const tube = new THREE.Mesh(rbox(0.5, 0.042, 0.062, 0.012), mat.matCarbon);
    tube.position.set(0.22 + 0.25, 0.03, 0);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.085, 40), anodized);
    hinge.position.set(0.24, 0.03, 0);
    const lever = new THREE.Mesh(rbox(0.05, 0.016, 0.03, 0.004), alu);
    lever.position.set(0.3, 0.068, 0);
    arm.add(tube, hinge, lever);
    // ESC pod with heatsink fins
    const esc = new THREE.Mesh(rbox(0.1, 0.03, 0.05, 0.006), graphite);
    esc.position.set(0.58, -0.012, 0);
    arm.add(esc);
    for (let f = 0; f < 5; f++) {
      const fin = new THREE.Mesh(rbox(0.004, 0.02, 0.046, 0.001), alu);
      fin.position.set(0.54 + f * 0.02, -0.036, 0);
      arm.add(fin);
    }
    // Navigation LED
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 14), idx < 2 ? ledGreen : ledRed);
    led.position.set(armLen - 0.1, -0.006, 0);
    arm.add(led);

    // Motor
    const mx = Math.cos(ang) * armLen;
    const mz = Math.sin(ang) * armLen;
    const motor = new THREE.Group();
    motor.position.set(mx, 0.05, mz);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.074, 0.012, 56), alu);
    mount.position.y = -0.006;
    const stator = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.04, 56), anodized);
    stator.position.y = 0.02;
    const bellPts = [
      [0.0, 0.0],
      [0.066, 0.0],
      [0.07, 0.005],
      [0.07, 0.046],
      [0.062, 0.054],
      [0.0, 0.054],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 64), anodized);
    bell.position.y = 0.036;
    // Cooling slots around the bell
    const slotGeo = new THREE.BoxGeometry(0.006, 0.026, 0.014);
    const slots = new THREE.InstancedMesh(slotGeo, rubber, 16);
    const d = new THREE.Object3D();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      d.position.set(Math.cos(a) * 0.0705, 0.066, Math.sin(a) * 0.0705);
      d.rotation.set(0, -a, 0);
      d.updateMatrix();
      slots.setMatrixAt(i, d.matrix);
    }
    const nut = new THREE.Mesh(hexBoltGeo(0.016, 0.02), alu);
    nut.position.y = 0.104;
    motor.add(mount, stator, bell, slots, nut);
    group.add(motor);

    // Propeller (2 airfoil blades)
    const rotor = new THREE.Group();
    rotor.position.set(mx, 0.12, mz);
    const geo = idx % 2 === 0 ? bladeCW : bladeCCW;
    for (let bp = 0; bp < 2; bp++) {
      const blade = new THREE.Mesh(geo, mat.matCarbon);
      blade.rotation.y = bp * Math.PI;
      rotor.add(blade);
    }
    const hubPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 40), alu);
    const spinnerCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      mat.matBrass,
    );
    spinnerCap.position.y = 0.006;
    rotor.add(hubPlate, spinnerCap);
    group.add(rotor);
    props.push(rotor);
  });

  // --- Landing gear ---
  [-0.3, 0.3].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.74, 32), mat.matCarbon);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.4, 0);
    group.add(skid);
    [-0.38, 0.38].forEach((fz) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), rubber);
      foot.position.set(sx, -0.4, fz);
      group.add(foot);
    });
    [-0.16, 0.16].forEach((lz) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.62, -0.1, lz),
        new THREE.Vector3(sx * 0.86, -0.2, lz),
        new THREE.Vector3(sx * 1.0, -0.4, lz),
      ]);
      const leg = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.016, 14, false), mat.matCarbon);
      group.add(leg);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 24), anodized);
      sleeve.position.set(sx * 0.62, -0.1, lz);
      group.add(sleeve);
    });
  });
  // Antennas on rear legs
  [-0.3, 0.3].forEach((sx) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.26, 12), rubber);
    ant.position.set(sx, -0.28, -0.2);
    ant.rotation.z = sx > 0 ? -0.12 : 0.12;
    group.add(ant);
  });

  // --- 3-axis camera gimbal (front, underslung) ---
  const gimbal = new THREE.Group();
  gimbal.position.set(0, -0.14, 0.27);
  const yaw = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.04, 40), anodized);
  yaw.position.y = 0.05;
  const rollArm = new THREE.Mesh(rbox(0.12, 0.016, 0.02, 0.004), graphite);
  rollArm.position.y = 0.0;
  [-0.058, 0.058].forEach((gx) => {
    const fork = new THREE.Mesh(rbox(0.014, 0.1, 0.02, 0.004), graphite);
    fork.position.set(gx, -0.04, 0);
    gimbal.add(fork);
  });
  const camBody = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.08, 0.1, 2, 0.02), graphite);
  camBody.position.set(0, -0.05, 0.015);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.05, 48), anodized);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, -0.05, 0.085);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 12, 40), alu);
  ring.position.set(0, -0.05, 0.111);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.01, 48), glass);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.05, 0.108);
  gimbal.add(yaw, rollArm, camBody, barrel, ring, lens);
  group.add(gimbal);
  // Forward obstacle-sensing eyes
  [-0.12, 0.12].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 24), glass);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(ex, 0.03, 0.212);
    group.add(eye);
  });

  // GPS mast + anti-collision strobe
  const gpsStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 24), anodized);
  gpsStem.position.set(0.17, 0.2, -0.13);
  const gpsPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.022, 48), shell);
  gpsPuck.position.set(0.17, 0.285, -0.13);
  const gpsTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    graphite,
  );
  gpsTop.position.set(0.17, 0.296, -0.13);
  group.add(gpsStem, gpsPuck, gpsTop);

  // --- Split-core induction clamp (ring axis along X, centre at y = 0.48) ---
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 40), anodized);
  mast.position.y = 0.26;
  const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.02, 48), alu);
  mastBase.position.y = 0.115;
  group.add(mast, mastBase);

  const clamp = new THREE.Group();
  clamp.position.y = 0.48;
  const Ro = 0.185;
  const Ri = 0.112;
  const depth = 0.12;
  const makeHalf = (a0: number, a1: number): THREE.ExtrudeGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, 0, Ro, a0, a1, false);
    s.absarc(0, 0, Ri, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 4,
      curveSegments: 72,
    });
    g.translate(0, 0, -depth / 2);
    g.rotateY(Math.PI / 2);
    return g;
  };
  const housingMat = new THREE.MeshPhysicalMaterial({
    color: 0xe5702a,
    metalness: 0.1,
    roughness: 0.36,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.5,
  });
  const upperHalf = new THREE.Mesh(makeHalf(0.04 * Math.PI, 0.96 * Math.PI), housingMat);
  const lowerHalf = new THREE.Mesh(makeHalf(1.04 * Math.PI, 1.96 * Math.PI), housingMat);
  clamp.add(upperHalf, lowerHalf);
  // Mating faces: hinge pin on the left, latch on the right
  [-1, 1].forEach((side) => {
    const mx2 = side * (Ro + Ri) * 0.5;
    const block = new THREE.Mesh(rbox(depth + 0.02, 0.024, 0.074, 0.004), anodized);
    block.position.set(0, 0, mx2);
    clamp.add(block);
  });
  const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, depth + 0.04, 24), alu);
  hingePin.rotation.z = Math.PI / 2;
  hingePin.position.set(0, 0, -(Ro + Ri) * 0.5);
  const latch = new THREE.Mesh(rbox(depth + 0.03, 0.018, 0.02, 0.004), alu);
  latch.position.set(0, 0.018, (Ro + Ri) * 0.5);
  clamp.add(hingePin, latch);

  // Copper winding wrapped around the upper half of the core
  const coilPts: THREE.Vector3[] = [];
  const turns = 22;
  const rc = 0.058;
  const Rm = (Ro + Ri) / 2;
  for (let i = 0; i <= turns * 18; i++) {
    const t = i / (turns * 18);
    const phi = (0.1 + t * 0.8) * Math.PI;
    const th = t * turns * Math.PI * 2;
    const rr = Rm + Math.cos(th) * rc * 0.62;
    const xoff = Math.sin(th) * (depth * 0.5 + 0.012);
    coilPts.push(new THREE.Vector3(xoff, Math.sin(phi) * rr, Math.cos(phi) * -rr));
  }
  const coil = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), turns * 36, 0.0055, 10, false),
    mat.matCopper,
  );
  clamp.add(coil);
  // Core lamination edge strips visible on the inner bore
  const lam = new THREE.Mesh(
    new THREE.CylinderGeometry(Ri - 0.001, Ri - 0.001, depth + 0.002, 96, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x555b63, metalness: 0.9, roughness: 0.45, side: THREE.BackSide }),
  );
  lam.rotation.z = Math.PI / 2;
  clamp.add(lam);
  group.add(clamp);

  return { group, props };
}

/* =========================================================================
 * Oil-filled power transformer (tank, corrugated radiators, conservator, bushings)
 * ========================================================================= */

function buildPorcelainBushing(mat: PbrMaterialPack, height: number): THREE.Group {
  const g = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0x5f3520,
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.4,
  });
  const galv = createGalvanizedMaterial(mat);
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  const sheds = 6;
  const pitch = height / sheds;
  pts.push(new THREE.Vector2(0.034, 0));
  for (let i = 0; i < sheds; i++) {
    const y0 = i * pitch;
    const big = i % 2 === 0 ? 0.062 : 0.05;
    pts.push(
      new THREE.Vector2(0.03, y0 + 0.006),
      new THREE.Vector2(big, y0 + pitch * 0.28),
      new THREE.Vector2(big + 0.004, y0 + pitch * 0.34),
      new THREE.Vector2(0.034, y0 + pitch * 0.6),
      new THREE.Vector2(0.03, y0 + pitch),
    );
  }
  pts.push(new THREE.Vector2(0.02, height), new THREE.Vector2(0, height));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), glaze);
  g.add(body);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.022, 56), galv);
  flange.position.y = 0.011;
  g.add(flange);
  const flBolts = new THREE.InstancedMesh(hexBoltGeo(0.0085, 0.01), mat.matSteelDark, 8);
  const d = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    d.position.set(Math.cos(a) * 0.075, 0.027, Math.sin(a) * 0.075);
    d.updateMatrix();
    flBolts.setMatrixAt(i, d.matrix);
  }
  g.add(flBolts);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 40), galv);
  cap.position.y = height + 0.012;
  const palm = new THREE.Mesh(rbox(0.06, 0.012, 0.04, 0.003), mat.matCopper);
  palm.position.set(0.03, height + 0.04, 0);
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 16), mat.matCopper);
  stud.position.y = height + 0.032;
  g.add(cap, palm, stud);
  return g;
}


function buildPowerTransformer(mat: PbrMaterialPack): TransformerParts {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x80909a,
    metalness: 0.35,
    roughness: 0.46,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.6,
  });
  const galv = createGalvanizedMaterial(mat);

  // Skid base
  [-0.18, 0.18].forEach((z) => {
    const runner = new THREE.Mesh(rbox(1.5, 0.05, 0.08, 0.008), mat.matSteelDark);
    runner.position.set(0, 0.025, z);
    group.add(runner);
  });

  // Tank
  const tankW = 1.26;
  const tankH = 0.56;
  const tankD = 0.5;
  const tank = new THREE.Mesh(new RoundedBoxGeometry(tankW, tankH, tankD, 2, 0.035), paint);
  tank.position.y = 0.05 + tankH / 2;
  group.add(tank);
  // Welded seam band and cover plate with bolts
  const band = new THREE.Mesh(rbox(tankW + 0.02, 0.022, tankD + 0.02, 0.006), paint);
  band.position.y = 0.05 + tankH - 0.04;
  const cover = new THREE.Mesh(rbox(tankW + 0.06, 0.028, tankD + 0.06, 0.008), paint);
  cover.position.y = 0.05 + tankH + 0.014;
  group.add(band, cover);
  const coverBolts: THREE.Matrix4[] = [];
  for (let i = 0; i < 22; i++) {
    const x = -tankW / 2 + 0.02 + (i / 21) * (tankW - 0.04);
    coverBolts.push(new THREE.Matrix4().makeTranslation(x, 0.05 + tankH + 0.032, tankD / 2 + 0.018));
    coverBolts.push(new THREE.Matrix4().makeTranslation(x, 0.05 + tankH + 0.032, -tankD / 2 - 0.018));
  }
  const cb = new THREE.InstancedMesh(hexBoltGeo(0.0085, 0.012), mat.matSteelDark, coverBolts.length);
  coverBolts.forEach((m, i) => cb.setMatrixAt(i, m));
  group.add(cb);

  // Vertical stiffener ribs on the back
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(rbox(0.03, tankH - 0.06, 0.02, 0.004), paint);
    rib.position.set(-0.5 + i * 0.2, 0.05 + tankH / 2, -tankD / 2 - 0.008);
    group.add(rib);
  }

  // Corrugated radiator banks on both ends
  [-1, 1].forEach((sx) => {
    const bank = new THREE.Group();
    bank.position.set(sx * (tankW / 2 + 0.17), 0, 0);
    const panels = 10;
    const pitch = 0.04;
    for (let i = 0; i < panels; i++) {
      const p = new THREE.Mesh(rbox(0.03, 0.47, 0.2, 0.01), paint);
      p.position.set(0, 0.09 + 0.235 + 0.01, (i - (panels - 1) / 2) * pitch);
      // fold ripple
      p.rotation.z = 0;
      bank.add(p);
    }
    // Headers top and bottom
    [0.1, 0.58].forEach((hy) => {
      const header = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, panels * pitch + 0.04, 32), paint);
      header.rotation.x = Math.PI / 2;
      header.position.set(0, hy, 0);
      bank.add(header);
      // Pipe stub to tank
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 28), paint);
      stub.rotation.z = Math.PI / 2;
      stub.position.set(-sx * 0.07, hy, 0);
      bank.add(stub);
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 32), galv);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(-sx * 0.0, hy, 0);
      bank.add(fl);
    });
    group.add(bank);
  });

  // Conservator tank with saddles, breather and oil-level gauge
  const cons = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.95, 56), paint);
  cons.rotation.z = Math.PI / 2;
  cons.position.set(0, 0.05 + tankH + 0.2, -0.08);
  group.add(cons);
  [-1, 1].forEach((sx) => {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      paint,
    );
    dome.rotation.z = -sx * Math.PI / 2;
    dome.position.set(sx * 0.475, 0.05 + tankH + 0.2, -0.08);
    group.add(dome);
    const saddle = new THREE.Mesh(rbox(0.05, 0.12, 0.16, 0.008), mat.matSteelDark);
    saddle.position.set(sx * 0.32, 0.05 + tankH + 0.092, -0.08);
    group.add(saddle);
  });
  const oilGauge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.018, 48),
    new THREE.MeshPhysicalMaterial({ color: 0xe8ecef, roughness: 0.3, metalness: 0.2, clearcoat: 1 }),
  );
  oilGauge.rotation.z = Math.PI / 2;
  oilGauge.position.set(0.535, 0.05 + tankH + 0.2, -0.08);
  const oilRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 12, 40), galv);
  oilRing.rotation.y = Math.PI / 2;
  oilRing.position.copy(oilGauge.position);
  group.add(oilGauge, oilRing);
  // Silica-gel breather
  const breatherPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 16), paint);
  breatherPipe.position.set(-0.5, 0.05 + tankH + 0.07, -0.08);
  const breather = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.12, 40),
    new THREE.MeshPhysicalMaterial({
      color: 0x2f6fd0,
      transmission: 0.5,
      roughness: 0.15,
      thickness: 0.05,
      metalness: 0,
      clearcoat: 1,
    }),
  );
  breather.position.set(-0.5, 0.05 + tankH - 0.02, -0.08);
  group.add(breatherPipe, breather);
  // Buchholz relay between tank and conservator
  const buch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 32), paint);
  buch.position.set(0.2, 0.05 + tankH + 0.08, -0.08);
  const buchWin = new THREE.Mesh(
    new THREE.CircleGeometry(0.022, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: 0.05, clearcoat: 1 }),
  );
  buchWin.position.set(0.2, 0.05 + tankH + 0.08, -0.08 + 0.037);
  group.add(buch, buchWin);

  // HV bushings (three-phase) on the cover
  [-0.4, 0, 0.4].forEach((bx) => {
    const b = buildPorcelainBushing(mat, 0.26);
    b.position.set(bx, 0.05 + tankH + 0.028, 0.1);
    group.add(b);
  });

  // Lifting lugs and earth terminals
  [-1, 1].forEach((sx) => {
    const lug = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 12, 28), galv);
    lug.position.set(sx * (tankW / 2 - 0.05), 0.05 + tankH + 0.056, 0.0);
    group.add(lug);
    const earth = new THREE.Mesh(rbox(0.05, 0.05, 0.008, 0.002), mat.matCopper);
    earth.position.set(sx * (tankW / 2 - 0.08), 0.1, tankD / 2 + 0.006);
    group.add(earth);
  });

  // Oil-temperature gauge on the front face
  const gh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.05, 56), galv);
  gh.rotation.x = Math.PI / 2;
  gh.position.set(0.47, 0.05 + tankH - 0.12, tankD / 2 + 0.03);
  const gf = new THREE.Mesh(new THREE.CircleGeometry(0.072, 48), mat.matGaugeDial);
  gf.position.set(0.47, 0.05 + tankH - 0.12, tankD / 2 + 0.056);
  const glassCover = new THREE.Mesh(
    new THREE.CircleGeometry(0.074, 48),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1 }),
  );
  glassCover.position.set(0.47, 0.05 + tankH - 0.12, tankD / 2 + 0.058);
  group.add(gh, gf, glassCover);

  return {
    group,
    plate: {
      position: new THREE.Vector3(-0.15, 0.27, tankD / 2 + 0.006),
      width: 0.84,
      height: 0.28,
    },
  };
}

/* =========================================================================
 * Gantry leg: box-section column on a welded base plate with anchor bolts and gussets
 * ========================================================================= */

function buildGantryLeg(mat: PbrMaterialPack, height: number): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x6e7881,
    metalness: 0.6,
    roughness: 0.46,
    clearcoat: 0.3,
    envMapIntensity: 1.8,
  });
  const galv = createGalvanizedMaterial(mat);
  const col = new THREE.Mesh(rbox(0.16, height, 0.18, 0.012), paint);
  col.position.y = height / 2;
  g.add(col);
  const plate = new THREE.Mesh(rbox(0.42, 0.03, 0.42, 0.006), galv);
  plate.position.y = 0.015;
  g.add(plate);
  // Gussets
  [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].forEach(([gx, gz]) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.12, 0);
    shape.lineTo(0, 0.2);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false });
    geo.translate(0, 0, -0.007);
    const gus = new THREE.Mesh(geo, paint);
    const rot = Math.atan2(gz, gx);
    gus.rotation.y = -rot;
    gus.position.set(gx * 0.09, 0.03, gz * 0.09);
    g.add(gus);
  });
  // Anchor bolts: stud + washer + double nut
  [
    [-0.16, -0.16],
    [0.16, -0.16],
    [-0.16, 0.16],
    [0.16, 0.16],
  ].forEach(([bx, bz]) => {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 16), mat.matSteelDark);
    stud.position.set(bx, 0.07, bz);
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 28), galv);
    washer.position.set(bx, 0.032, bz);
    const nut1 = new THREE.Mesh(hexBoltGeo(0.0185, 0.018), mat.matSteelDark);
    nut1.position.set(bx, 0.043, bz);
    const nut2 = new THREE.Mesh(hexBoltGeo(0.0185, 0.018), mat.matSteelDark);
    nut2.position.set(bx, 0.062, bz);
    g.add(stud, washer, nut1, nut2);
  });
  // Top cap + bolted bracket for the roller drum
  const cap = new THREE.Mesh(rbox(0.2, 0.02, 0.22, 0.005), galv);
  cap.position.y = height + 0.01;
  g.add(cap);
  return g;
}
return { createGalvanizedMaterial, buildLatticeTower, buildInsulatorString, buildConductor, buildStockbridgeDamper, buildInspectionDrone, buildPowerTransformer, buildGantryLeg };
})();

// --- realWorkshop.ts ---
export const { involuteGear, buildDraftingCompass, brilliantGeometry, buildGimbalStand, drillBreadboard, dressPlinth, hingeKnuckles } = (() => {
/** Precision workshop hardware: involute gears, drafting compass, gimballed prism, optical table. */

/**
 * True involute spur gear (20 degree pressure angle). Gears sharing the same
 * module mesh correctly at a centre distance of module * (z1 + z2) / 2.
 */
function involuteGear(mat: THREE.Material, pbr: PbrMaterialPack, module: number, z: number, width: number): THREE.Group {
  const m = sharedMats(pbr);
  const rp = (module * z) / 2;
  const rb = rp * Math.cos((20 * Math.PI) / 180);
  const ra = rp + module;
  const rf = rp - 1.25 * module;
  const inv = (r: number) => {
    const a = Math.acos(Math.min(1, rb / r));
    return Math.tan(a) - a;
  };
  const halfPitch = Math.PI / (2 * z) - 0.006; // small backlash
  const halfAt = (r: number) => halfPitch + inv(rp) - inv(Math.max(r, rb));
  const shape = new THREE.Shape();
  const pt = (r: number, a: number, first = false) => {
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (first) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  };
  const N = 8;
  for (let i = 0; i < z; i++) {
    const c = (i / z) * Math.PI * 2;
    const r0 = Math.max(rb, rf);
    pt(rf, c - halfAt(r0), i === 0);
    for (let k = 0; k <= N; k++) {
      const r = r0 + ((ra - r0) * k) / N;
      pt(r, c - halfAt(r));
    }
    for (let k = N; k >= 0; k--) {
      const r = r0 + ((ra - r0) * k) / N;
      pt(r, c + halfAt(r));
    }
    pt(rf, c + halfAt(r0));
    pt(rf, c + Math.PI / z);
  }
  const hubR = Math.max(0.085, rp * 0.3);
  const rimR = rf - module * 0.9;
  if (rimR - hubR > 0.08) {
    const spokes = z > 16 ? 6 : 4;
    const web = 0.05;
    for (let s = 0; s < spokes; s++) {
      const a0 = (s / spokes) * Math.PI * 2;
      const a1 = ((s + 1) / spokes) * Math.PI * 2;
      const hole = new THREE.Path();
      const o = Math.asin(web / 2 / rimR);
      const n = Math.asin(web / 2 / (hubR + 0.015));
      hole.absarc(0, 0, rimR, a0 + o, a1 - o, false);
      hole.absarc(0, 0, hubR + 0.015, a1 - n, a0 + n, true);
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  const bore = 0.05;
  const b = new THREE.Path();
  const key = Math.asin(0.016 / bore);
  b.absarc(0, 0, bore, Math.PI / 2 + key, Math.PI / 2 - key + Math.PI * 2, false);
  b.lineTo(0.016, bore + 0.018);
  b.lineTo(-0.016, bore + 0.018);
  shape.holes.push(b);

  const bevel = Math.min(0.008, module * 0.12);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 24 });
  geo.translate(0, 0, -(width - bevel * 2) / 2);

  const g = new THREE.Group();
  put(g, geo, mat);
  const front = width / 2;
  const rx = new THREE.Euler(Math.PI / 2, 0, 0);
  put(g, turned([[bore + 0.02, 0], [hubR, 0], [hubR, 0.03], [hubR - 0.012, 0.042], [bore + 0.02, 0.042]]), mat, 0, 0, front).rotation.copy(rx);
  // shaft end, key and retaining circlip
  put(g, turned([[0, 0], [bore - 0.003, 0], [bore - 0.003, 0.085], [bore - 0.014, 0.095], [0, 0.095]]), m.chrome, 0, 0, front).rotation.copy(rx);
  put(g, new THREE.TorusGeometry(bore + 0.006, 0.008, 8, 40, Math.PI * 1.7), m.black, 0, 0, front + 0.052);
  put(g, bev(0.026, 0.028, 0.08, 0.003), m.alu, 0, bore + 0.002, front + 0.02);
  if (hubR > 0.13) {
    capScrews(g, m, [0, 1, 2, 3].map((i) => V3(Math.cos((i * Math.PI) / 2 + 0.78) * hubR * 0.7, Math.sin((i * Math.PI) / 2 + 0.78) * hubR * 0.7, front + 0.042)), 0.018, rx);
  }
  return g;
}

/** Bow drafting compass: handle, hinge, spread-adjusting screw, needle and lead legs. */
function buildDraftingCompass(pbr: PbrMaterialPack): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const top = V3(0, 0.86, 0);
  knurl(g, pbr.matBrass, 0.03, 0.12, V3(0, 1.0, 0));
  put(g, turned([[0, 0], [0.018, 0], [0.012, 0.04], [0.022, 0.05], [0.022, 0.065], [0, 0.072]]), m.chrome, 0, 1.06, 0);
  put(g, cyl(0.014, 0.014, 0.08), m.chrome, 0, 0.91, 0);
  put(g, cyl(0.075, 0.075, 0.066), m.chrome, 0, top.y, 0).rotation.x = Math.PI / 2;
  put(g, cyl(0.04, 0.04, 0.08), pbr.matBrass, 0, top.y, 0).rotation.x = Math.PI / 2;
  capScrews(g, m, [V3(0, top.y, 0.04)], 0.018, new THREE.Euler(Math.PI / 2, 0, 0));
  [-1, 1].forEach((s) => {
    const knee = V3(s * 0.2, 0.34, 0);
    const tip = V3(s * 0.27, 0.0, 0);
    const a = V3(s * 0.035, top.y - 0.03, 0);
    const dir = knee.clone().sub(a);
    const leg = put(g, bev(0.045, dir.length(), 0.032, 0.012), m.chrome);
    leg.position.copy(a).addScaledVector(dir, 0.5);
    leg.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
    put(g, cyl(0.032, 0.032, 0.048), pbr.matBrass, knee.x, knee.y, 0).rotation.x = Math.PI / 2;
    const low = knee.clone().lerp(tip, 0.6);
    rod(g, knee, low, 0.018, m.chrome);
    const d = tip.clone().sub(low);
    const point = put(g, s < 0 ? turned([[0, 0], [0.002, 0.004], [0.01, 0.12], [0, 0.12]]) : turned([[0, 0], [0.01, 0.03], [0.01, 0.12], [0, 0.12]], 6), s < 0 ? m.chrome : m.black);
    point.position.copy(tip);
    point.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().negate().normalize());
    knurl(g, pbr.matBrass, 0.026, 0.03, low);
  });
  // threaded spreader bar with central thumb wheel
  rod(g, V3(-0.14, 0.52, 0), V3(0.14, 0.52, 0), 0.009, pbr.matBrass);
  for (let i = -11; i <= 11; i++) put(g, new THREE.TorusGeometry(0.009, 0.0022, 6, 16), pbr.matBrass, i * 0.011, 0.52, 0).rotation.y = Math.PI / 2;
  knurl(g, pbr.matBrass, 0.05, 0.03, V3(0, 0.52, 0), new THREE.Euler(0, 0, Math.PI / 2));
  return mergeStatic(g);
}

/** Brilliant-cut optical crystal (flat facets). */
function brilliantGeometry(r: number): THREE.BufferGeometry {
  // standard round brilliant proportions: pavilion 43%, crown 16%, table 57%
  const prof: Array<[number, number]> = [[0, -0.43], [0.5, -0.2], [1, 0], [1, 0.03], [0.82, 0.1], [0.57, 0.16], [0, 0.16]];
  const lathe = (seg: number, rot: number, pts: Array<[number, number]>) => {
    const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * r, y * r * 1.6)), seg).toNonIndexed();
    g.rotateY(rot);
    return g;
  };
  const g = lathe(16, 0, prof);
  g.computeVertexNormals();
  return g;
}

/** Turned brass stand and yoke that physically carries the spinning gimbal ring. */
function buildGimbalStand(pbr: PbrMaterialPack, ringR: number, centreY: number): THREE.Group {
  const m = sharedMats(pbr);
  const g = new THREE.Group();
  const R = ringR + 0.085;
  put(g, turned([[0, 0], [0.3, 0], [0.31, 0.02], [0.3, 0.045], [0.24, 0.06], [0.23, 0.09], [0.12, 0.13], [0.06, 0.16], [0.045, 0.2], [0.045, centreY - R - 0.07], [0.07, centreY - R - 0.05], [0.07, centreY - R - 0.02], [0, centreY - R]]), pbr.matBrass);
  knurl(g, pbr.matBrass, 0.075, 0.035, V3(0, 0.215, 0));
  put(g, new THREE.TorusGeometry(R, 0.022, 16, 120, Math.PI * 1.25), pbr.matBrass, 0, centreY, 0).rotation.z = -Math.PI * 1.125;
  [-1, 1].forEach((s) => {
    const a = -Math.PI / 2 + s * Math.PI * 0.625;
    const p = V3(Math.cos(a) * R, centreY + Math.sin(a) * R, 0);
    put(g, new THREE.SphereGeometry(0.036, 20, 14), pbr.matBrass, p.x, p.y, p.z);
  });
  capScrews(g, m, [0, 1, 2].map((i) => V3(Math.cos((i / 3) * 6.283) * 0.2, 0.09, Math.sin((i / 3) * 6.283) * 0.2)), 0.02);
  return mergeStatic(g);
}

/** Optical table top: M6 tapped holes on a true square grid, counterbored corners. */
function drillBreadboard(parent: THREE.Object3D, pbr: PbrMaterialPack, width: number, depth: number): void {
  const m = sharedMats(pbr);
  const pitch = 0.2;
  const nx = Math.floor((width - 0.3) / pitch);
  const nz = Math.floor((depth - 0.3) / pitch);
  const at: THREE.Vector3[] = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) at.push(V3((i - nx / 2) * pitch, 0.0015, (j - nz / 2) * pitch));
  const flat = new THREE.Euler(-Math.PI / 2, 0, 0);
  instances(parent, new THREE.RingGeometry(0.017, 0.023, 20), m.darkAlu, at.map((p) => mtx(p, flat)));
  instances(parent, new THREE.CircleGeometry(0.0175, 20), new THREE.MeshBasicMaterial({ color: 0x020203 }), at.map((p) => mtx(p, flat)));
}

/** Machined scoreboard plinth details: foot pads, chamfer strip and screws. */
function dressPlinth(parent: THREE.Object3D, pbr: PbrMaterialPack, w: number, h: number, d: number): void {
  const m = sharedMats(pbr);
  put(parent, bev(w + 0.02, 0.02, d + 0.02, 0.006), m.alu, 0, h - 0.004, 0);
  const xs = [-w / 2 + 0.06, w / 2 - 0.06];
  capScrews(parent, m, xs.flatMap((x) => [V3(x, h / 2, d / 2)]), 0.022, new THREE.Euler(Math.PI / 2, 0, 0));
  xs.forEach((x) => [-d / 2 + 0.07, d / 2 - 0.07].forEach((z) => put(parent, cyl(0.045, 0.05, 0.03), m.rubber, x, 0, z)));
}

/** Piano-hinge knuckles along a barrel lying on X. */
function hingeKnuckles(parent: THREE.Object3D, pbr: PbrMaterialPack, length: number, y: number, z: number): void {
  const m = sharedMats(pbr);
  const n = 13;
  const seg = length / n;
  for (let i = 0; i < n; i++) {
    put(parent, turned([[0, -seg * 0.47], [0.094, -seg * 0.47], [0.105, -seg * 0.42], [0.105, seg * 0.42], [0.094, seg * 0.47], [0, seg * 0.47]], 40), i % 2 ? m.darkAlu : pbr.matBrass, -length / 2 + seg * (i + 0.5), y, z).rotation.z = Math.PI / 2;
  }
  [-1, 1].forEach((s) => put(parent, new THREE.SphereGeometry(0.055, 24, 16), m.chrome, s * (length / 2 + 0.02), y, z));
}
return { involuteGear, buildDraftingCompass, brilliantGeometry, buildGimbalStand, drillBreadboard, dressPlinth, hingeKnuckles };
})();

// --- realRooms.ts ---
export interface RoomTools {
  textures: THREE.Texture[];
  applyPhotoAssets: (assets: PhotoAssetPack, registry: THREE.Texture[]) => void;
}

export const { ROOM, buildRooms } = (() => {
/**
 * The building: six real rooms stacked like a sectional model, one per scene.
 * Each has its own wall construction, floor, light fittings and furniture.
 * Nothing here casts a shadow (userData.noCast) so the key light can still reach inside.
 */

const ROOM = { floor: -1.3, ceil: 6.6, halfW: 6.4, back: -3.25, front: 3.1 };

const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Tileable grain: layered value noise, optionally stretched into wood or brushed streaks. */
function grain(renderer: THREE.WebGLRenderer, sx: number, sy: number, contrast: number, speck = 0): THREE.CanvasTexture {
  const N = 64;
  const can = document.createElement('canvas');
  can.width = can.height = N;
  const ctx = can.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const noise = (x: number, y: number, px: number, py: number, seed: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const at = (i: number, j: number) => rnd((((i % px) + px) % px) * 57 + (((j % py) + py) % py) * 131 + seed);
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let n = 0;
      let a = 0.5;
      for (let o = 0; o < 3; o++) {
        const px = sx << o;
        const py = sy << o;
        n += a * noise((x / N) * px, (y / N) * py, px, py, o * 977);
        a *= 0.55;
      }
      let v = 0.86 + (n - 0.55) * contrast;
      if (speck && rnd(x * 7 + y * 997) > 1 - speck) v -= 0.22;
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v * 255));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(can);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

/** Cheap bevelled box for thousands of instances. */
const lite = (w: number, h: number, d: number, r = 0.01) =>
  new RoundedBoxGeometry(w, h, d, 1, Math.max(0.001, Math.min(r, Math.min(w, h, d) * 0.42)));

type Lamp = [number, number];

/** Bakes corner occlusion and lamp pools into a wall's vertices. */
function shaded(w: number, h: number, lamps: Lamp[] = []): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = wallLight(p.getX(i), p.getY(i), w, h, lamps);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function wallLight(x: number, y: number, w: number, h: number, lamps: Lamp[]): number {
  const edge = Math.min(w / 2 - Math.abs(x), y + h / 2, h / 2 - y);
  let k = 0.32 + 0.18 * Math.min(1, Math.max(0, edge / 1.5));
  lamps.forEach(([lx, ly]) => {
    const dy = ly - y;
    const spread = 0.55 + Math.max(0, dy) * 0.58;
    if (dy > -0.3) k += 0.32 * Math.exp(-(((x - lx) / spread) ** 2)) * Math.exp(-dy * 0.32);
  });
  return Math.min(0.82, k);
}

function noCast<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => (c.userData.noCast = true));
  return o;
}

function signMesh(w: number, h: number, bg: string, fg: string, lines: string[]): THREE.Mesh {
  const can = document.createElement('canvas');
  can.width = 512;
  can.height = Math.round((512 * h) / w);
  const ctx = can.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, can.width, can.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, can.width - 28, can.height - 28);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => {
    ctx.font = `700 ${Math.min((can.height * 0.62) / lines.length, 880 / Math.max(8, l.length))}px Arial, sans-serif`;
    ctx.fillText(l, can.width / 2, (can.height * (i + 0.5)) / lines.length, can.width - 50);
  });
  const t = new THREE.CanvasTexture(can);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1 }));
}


function buildRooms(
  root: THREE.Object3D,
  renderer: THREE.WebGLRenderer,
  pbr: PbrMaterialPack,
  levels: Record<'atelier' | 'drone' | 'dna' | 'empires' | 'craft' | 'contact', number>,
  portrait: boolean,
): RoomTools {
  const m = sharedMats(pbr);
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T) => {
    textures.push(t);
    return t;
  };
  const photoBinders: Array<(assets: PhotoAssetPack, registry: THREE.Texture[]) => void> = [];
  const bindPhoto = (fn: (assets: PhotoAssetPack, registry: THREE.Texture[]) => void) => {
    photoBinders.push(fn);
  };
  const { floor, ceil, halfW, back, front } = ROOM;
  const H = ceil - floor;
  const W = halfW * 2;
  const D = front - back;
  const midY = (ceil + floor) / 2;
  const lx = portrait ? 1.9 : 4.15;

  const fine = keep(grain(renderer, 6, 6, 0.55, 0.004));
  const blotch = keep(grain(renderer, 3, 3, 0.7));
  const wood = keep(grain(renderer, 2, 40, 1.0));
  const brushed = keep(grain(renderer, 1, 64, 0.35));
  const tilePack = (() => {
    const S = 128;
    const c = document.createElement('canvas');
    const nCan = document.createElement('canvas');
    const rCan = document.createElement('canvas');
    c.width = c.height = nCan.width = nCan.height = rCan.width = rCan.height = S;
    const ctx = c.getContext('2d')!;
    const rCtx = rCan.getContext('2d')!;
    const nCtx = nCan.getContext('2d')!;
    ctx.fillStyle = '#333940';
    ctx.fillRect(0, 0, S, S);
    rCtx.fillStyle = '#d4d4d4'; // matte grout
    rCtx.fillRect(0, 0, S, S);
    const h = new Float32Array(S * S);
    const cols = 4;
    const rows = 4;
    const tw = S / cols;
    const th = S / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const base = 188 + Math.floor(rnd(i * 11 + j * 29) * 28);
        const cool = Math.floor(rnd(i * 7 + j * 13) * 10);
        const x0 = i * tw + 4;
        const y0 = j * th + 4;
        const w = tw - 8;
        const ht = th - 8;
        const grad = ctx.createLinearGradient(x0, y0, x0 + w, y0 + ht);
        grad.addColorStop(0, `rgb(${base - 4},${base},${base + 6 + cool})`);
        grad.addColorStop(1, `rgb(${base - 14},${base - 9},${base - 2 + cool})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, w, ht);
        const rVal = 36 + Math.floor(rnd(i * 19 + j * 5) * 32);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rCtx.fillRect(x0, y0, w, ht);
        for (let y = Math.floor(y0); y < Math.floor(y0 + ht); y++) {
          for (let x = Math.floor(x0); x < Math.floor(x0 + w); x++) {
            const ex = Math.min(x - x0, x0 + w - 1 - x);
            const ey = Math.min(y - y0, y0 + ht - 1 - y);
            const bevK = Math.min(1, Math.min(ex, ey) / 5);
            const micro = (rnd(x * 13 + y * 97) - 0.5) * 0.025;
            h[y * S + x] = 0.25 + 0.72 * bevK + micro;
          }
        }
      }
    }
    const nImg = nCtx.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      const ym = ((y - 1 + S) % S) * S;
      const yp = ((y + 1) % S) * S;
      const y0 = y * S;
      for (let x = 0; x < S; x++) {
        const xm = (x - 1 + S) % S;
        const xp = (x + 1) % S;
        const dx = -(h[y0 + xp] - h[y0 + xm]) * 3.2;
        const dy = (h[yp + x] - h[ym + x]) * 3.2;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const o = (y0 + x) * 4;
        nImg.data[o] = (dx * inv * 0.5 + 0.5) * 255;
        nImg.data[o + 1] = (dy * inv * 0.5 + 0.5) * 255;
        nImg.data[o + 2] = (inv * 0.5 + 0.5) * 255;
        nImg.data[o + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    const mk = (can: HTMLCanvasElement, srgb: boolean) => {
      const t = new THREE.CanvasTexture(can);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      t.repeat.set(9, 5.5);
      return keep(t);
    };
    return { map: mk(c, true), normalMap: mk(nCan, false), roughnessMap: mk(rCan, false) };
  })();

  const std = (color: number, roughness: number, metalness = 0, map?: THREE.Texture, repeat?: [number, number]) => {
    let tex = map;
    if (map && repeat) {
      tex = keep(map.clone());
      tex.repeat.set(repeat[0], repeat[1]);
    }
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, map: tex ?? null, bumpMap: tex ?? null, bumpScale: tex ? 0.6 : 0 });
  };
  const vshade = (mat: THREE.MeshStandardMaterial) => {
    mat.vertexColors = true;
    return mat;
  };

  /** Back wall and both side walls in one material. */
  const panelled = (mat: THREE.MeshStandardMaterial, w: number) => {
    const p = mat.userData.panel as [number, number] | undefined;
    if (!p) return mat;
    const c = mat.clone();
    (['map', 'roughnessMap', 'normalMap'] as const).forEach((k) => {
      const t = mat[k]!.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.round(w / p[0]), Math.round(H / p[1]));
      textures.push(t);
      c[k] = t;
    });
    return c;
  };
  const walls = (g: THREE.Group, mat: THREE.MeshStandardMaterial, lamps: Lamp[]) => {
    put(g, shaded(W, H, lamps), panelled(mat, W), 0, midY, back);
    [-1, 1].forEach((s) => (put(g, shaded(D, H), panelled(mat, D), s * halfW, midY, back + D / 2).rotation.y = (-s * Math.PI) / 2));
  };

  /** Floor boards / tiles laid individually, with per-piece tone. */
  const laid = (g: THREE.Group, mat: THREE.MeshStandardMaterial, pw: number, pd: number, gap: number, tone: number, stagger: boolean) => {
    put(g, new THREE.PlaneGeometry(W, D), std(0x14100d, 0.95), 0, floor - 0.042, back + D / 2).rotation.x = -Math.PI / 2;
    const ms: THREE.Matrix4[] = [];
    for (let r = 0, z = back + pd / 2; z < front; z += pd, r++) {
      const off = stagger ? rnd(r * 3.3) * pw : 0;
      for (let x = -halfW - off + pw / 2; x < halfW + pw / 2; x += pw) {
        const a = Math.max(-halfW, x - pw / 2);
        const b = Math.min(halfW, x + pw / 2);
        if (b - a < 0.05) continue;
        ms.push(mtx(V3((a + b) / 2, floor - 0.025, z), undefined, V3(b - a - gap, 1, 1)));
      }
    }
    const im = instances(g, lite(1, 0.05, pd - gap, 0.006), mat, ms);
    ms.forEach((_, i) => {
      const k = 1 - tone / 2 + rnd(i * 5.7) * tone;
      im.setColorAt(i, new THREE.Color(k, k, k));
    });
  };

  /** Running-bond masonry on the back wall, each unit with its own shade. */
  const masonry = (g: THREE.Group, mat: THREE.MeshStandardMaterial, mortar: number, bw: number, bh: number, joint: number, lamps: Lamp[], hues: number[]) => {
    walls(g, vshade(std(mortar, 0.95, 0, fine, [8, 5])), lamps);
    const sides: Array<[number, number, THREE.Vector3, number]> = [
      [W, 0, V3(0, 0, back + 0.035), 0],
      [D, -1, V3(-halfW + 0.035, 0, back + D / 2), Math.PI / 2],
      [D, 1, V3(halfW - 0.035, 0, back + D / 2), -Math.PI / 2],
    ];
    const ms: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    sides.forEach(([len, side, at, ry]) => {
      const cy = Math.cos(ry);
      const sy = -Math.sin(ry);
      for (let r = 0, y = floor + bh / 2; y < ceil; y += bh, r++) {
        for (let u = -len / 2 + (r % 2) * (bw / 2) - bw / 2; u < len / 2; u += bw) {
          const a = Math.max(-len / 2, u);
          const b = Math.min(len / 2, u + bw);
          if (b - a < 0.06) continue;
          const c = (a + b) / 2;
          const i = ms.length;
          ms.push(mtx(V3(at.x + c * cy, y, at.z + c * sy), new THREE.Euler((rnd(i) - 0.5) * 0.015, ry, 0), V3(b - a - joint, 1, 1 + rnd(i * 3) * 0.35)));
          const col = new THREE.Color(hues[Math.floor(rnd(i * 9.1) * hues.length)]);
          col.multiplyScalar((0.92 + rnd(i * 2.3) * 0.22) * Math.max(0.58, wallLight(side ? 0 : c, y - midY, len, H, side ? [] : lamps)));
          cols.push(col);
        }
      }
    });
    const im = instances(g, lite(1, bh - joint, 0.07, Math.min(0.014, bh * 0.08)), mat, ms);
    cols.forEach((c, i) => im.setColorAt(i, c));
  };

  /** Structural slab above and below, seen in section between storeys. */
  const concrete = createConcreteWallMaps(renderer);
  Object.values(concrete).forEach(keep);
  concrete.map.repeat.set(3, 1.7);
  concrete.normalMap.repeat.set(3, 1.7);
  concrete.roughnessMap.repeat.set(3, 1.7);
  const slabMat = new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normalMap, roughness: 0.92, color: 0x9a9995 });
  bindPhoto((assets, reg) => {
    if (!assets.concreteFormed) return;
    applyPbrSet(slabMat, assets.concreteFormed, 3, 1.5, 1.05, reg, { keepColor: true, roughness: 0.96 });
    slabMat.color.setHex(0x464a50);
    slabMat.needsUpdate = true;
  });
  const gap = Math.abs(levels.atelier - levels.drone);
  const slabH = gap - H;
  const slabTemplate = new THREE.Group();
  put(slabTemplate, bev(W + 0.5, slabH / 2 - 0.02, D + 0.15, 0.02), slabMat, 0, floor - slabH / 4 - 0.05, back + D / 2);
  put(slabTemplate, bev(W + 0.5, slabH / 2 - 0.02, D + 0.15, 0.02), slabMat, 0, ceil + slabH / 4, back + D / 2);
  [-1, 1].forEach((s) => put(slabTemplate, bev(0.25, H + 0.1, D + 0.15, 0.02), slabMat, s * (halfW + 0.14), midY, back + D / 2));
  noCast(mergeStatic(slabTemplate));
  Object.values(levels).forEach((y) => {
    const g = slabTemplate.clone();
    g.position.y = y;
    root.add(g);
  });

  const room = (y: number) => {
    const g = new THREE.Group();
    g.position.y = y;
    root.add(g);
    return g;
  };
  let latestAssets: PhotoAssetPack | null = null;
  let latestRegistry: THREE.Texture[] | null = null;
  const deferredRooms: Array<() => void> = [];
  const deferRoom = (y: number, build: (g: THREE.Group, bind: typeof bindPhoto) => void) => {
    const g = room(y);
    deferredRooms.push(() => {
      const localBinders: Array<(assets: PhotoAssetPack, registry: THREE.Texture[]) => void> = [];
      const localBind = (fn: (assets: PhotoAssetPack, registry: THREE.Texture[]) => void) => {
        localBinders.push(fn);
        photoBinders.push(fn);
      };
      build(g, localBind);
      if (latestAssets && latestRegistry) {
        localBinders.forEach((fn) => fn(latestAssets!, latestRegistry!));
      }
      noCast(mergeStatic(g));
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.receiveShadow = true;
          o.castShadow = false;
        }
      });
    });
  };

  /* ---------------- luminaires ---------------- */
  const glow = (hex: number) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
  const pendant = (g: THREE.Group, x: number, y: number, z: number, shade: THREE.Material, bulb: number) => {
    rod(g, V3(x, y + 0.32, z), V3(x, ceil, z), 0.012, m.black);
    const s = shade.clone();
    s.side = THREE.DoubleSide;
    put(g, turned([[0.05, 0.34], [0.09, 0.3], [0.1, 0.22], [0.2, 0.19], [0.36, 0.05], [0.4, 0], [0.385, 0]], 56), s, x, y, z);
    put(g, new THREE.SphereGeometry(0.1, 24, 14), glow(bulb), x, y + 0.08, z);
  };
  const linear = (g: THREE.Group, x: number, y: number, z: number, len: number, col: number) => {
    put(g, bev(len, 0.11, 0.24, 0.03), m.darkAlu, x, y, z);
    put(g, bev(len - 0.08, 0.02, 0.18, 0.008), glow(col), x, y - 0.062, z);
    [-1, 1].forEach((s) => rod(g, V3(x + s * len * 0.4, y, z), V3(x + s * len * 0.4, ceil, z), 0.008, m.alu));
  };

  /** Furniture legs from a bench underside down to the floor. */
  const legs = (g: THREE.Group, w: number, d: number, top: number, mat: THREE.Material, t: number) => {
    const h = top - floor;
    const gus = new THREE.Shape();
    gus.moveTo(0, 0); gus.lineTo(t * 1.3, 0); gus.lineTo(0, t * 2.2); gus.closePath();
    const gg = new THREE.ExtrudeGeometry(gus, { depth: 0.012, bevelEnabled: false });
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        const x = (sx * w) / 2, z = (sz * d) / 2;
        put(g, bev(t, h - 0.04, t, 0.012), mat, x, floor + 0.04 + (h - 0.04) / 2, z);
        put(g, bev(t * 0.7, h - 0.06, t * 0.7, 0.01), m.black, x, floor + 0.04 + (h - 0.04) / 2, z).scale.set(1.02, 0.96, 1.02);
        put(g, bev(t * 1.9, 0.02, t * 1.9, 0.004), mat, x, floor + 0.01, z);
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => {
          const gm = put(g, gg, mat, x + a * t * 0.5 - (a === 0 ? 0.006 : 0), floor + 0.02, z + b * t * 0.5);
          gm.rotation.y = a === 1 ? 0 : a === -1 ? Math.PI : b === 1 ? -Math.PI / 2 : Math.PI / 2;
        });
        [-1, 1].forEach((p) => [-1, 1].forEach((q) => put(g, cyl(0.011, 0.011, 0.012, 6), m.chrome, x + p * t * 0.75, floor + 0.026, z + q * t * 0.75)));
        put(g, cyl(0.03, 0.036, 0.02, 24), m.rubber, x, floor - 0.0, z);
      });
      put(g, bev(t * 0.7, t * 0.7, d, 0.01), mat, (sx * w) / 2, floor + h * 0.28, 0);
    });
    put(g, bev(w, t * 0.7, t * 0.7, 0.01), mat, 0, floor + h * 0.28, -d / 2);
    put(g, bev(w, t * 0.7, t * 0.7, 0.01), mat, 0, floor + h * 0.28, d / 2);
  };

  /* ---------------- 1. propulsion lab: board-formed concrete ---------------- */
  {
    const g = room(levels.atelier);
    const lamps: Lamp[] = [[-lx, 4.2 - midY], [0, 4.4 - midY], [lx, 4.2 - midY]];
    const atelierWallMats: THREE.MeshStandardMaterial[] = [];
    const baseAtelierWall = vshade(buildFormedConcrete(renderer, 0x7a7e84));
    const backWallM = panelled(baseAtelierWall, W);
    const sideWallM = panelled(baseAtelierWall, D);
    atelierWallMats.push(backWallM, sideWallM);
    put(g, shaded(W, H, lamps), backWallM, 0, midY, back);
    [-1, 1].forEach((s) => (put(g, shaded(D, H), sideWallM, s * halfW, midY, back + D / 2).rotation.y = (-s * Math.PI) / 2));
    const floorMat = buildFormedConcrete(renderer, 0xb8b8b6, true);
    floorMat.roughness = 0.62;
    const ft = floorMat.map!.clone(); ft.needsUpdate = true; ft.repeat.set(W / 2.4, D / 1.2); keep(ft);
    const fn = floorMat.normalMap!.clone(); fn.needsUpdate = true; fn.repeat.copy(ft.repeat); keep(fn);
    const fr = floorMat.roughnessMap!.clone(); fr.needsUpdate = true; fr.repeat.copy(ft.repeat); keep(fr);
    floorMat.map = ft; floorMat.normalMap = fn; floorMat.roughnessMap = fr;
    bindPhoto((assets, reg) => {
      if (assets.concreteFormed) {
        applyPbrSet(backWallM, assets.concreteFormed, 2.2, 1.35, 1.15, reg, { keepColor: true, roughness: 0.96 });
        applyPbrSet(sideWallM, assets.concreteFormed, 1.1, 1.35, 1.15, reg, { keepColor: true, roughness: 0.96 });
        backWallM.color.setHex(0x646a72);
        sideWallM.color.setHex(0x646a72);
        backWallM.envMapIntensity = 0.55;
        sideWallM.envMapIntensity = 0.55;
      }
      if (assets.concreteFloor) {
        applyPbrSet(floorMat, assets.concreteFloor, 3.2, 1.8, 0.9, reg, { keepColor: true, roughness: 0.95 });
        floorMat.color.setHex(0x585e66);
        floorMat.envMapIntensity = 0.55;
      }
    });
    put(g, new THREE.PlaneGeometry(W, D), floorMat, 0, floor - 0.005, back + D / 2).rotation.x = -Math.PI / 2;
    // saw-cut control joints
    for (let x = -halfW + 2.4; x < halfW - 0.1; x += 2.4) put(g, new THREE.PlaneGeometry(0.012, D), m.black, x, floor - 0.003, back + D / 2).rotation.x = -Math.PI / 2;
    // perforated cable tray under the slab, hung on threaded rod, with cables lying in it
    put(g, bev(W - 0.6, 0.012, 0.42, 0.003), m.alu, 0, 5.65, -1.2);
    [-1, 1].forEach((s) => put(g, bev(W - 0.6, 0.1, 0.012, 0.003), m.alu, 0, 5.7, -1.2 + s * 0.21));
    const holes: THREE.Matrix4[] = [];
    for (let x = -halfW + 0.5; x < halfW - 0.4; x += 0.1) holes.push(mtx(V3(x, 5.652, -1.2), new THREE.Euler(-Math.PI / 2, 0, 0)));
    instances(g, new THREE.CircleGeometry(0.02, 8), m.black, holes);
    for (let x = -halfW + 0.9; x < halfW - 0.5; x += 1.5) {
      [-1, 1].forEach((s) => rod(g, V3(x, 5.62, -1.2 + s * 0.22), V3(x, ceil, -1.2 + s * 0.22), 0.006, m.chrome, 6));
      put(g, bev(0.03, 0.03, 0.48, 0.004), m.darkAlu, x, 5.62, -1.2);
    }
    [0xb12a22, 0x1c1c1e, 0x1f4f8f].forEach((c, i) => put(g, cyl(0.022, 0.022, W - 0.9, 12), std(c, 0.5), 0, 5.69, -1.32 + i * 0.08).rotation.z = Math.PI / 2);
    const exit = buildExitSign();
    exit.position.set(portrait ? 2.4 : 5.2, 5.3, back + 0.05);
    g.add(exit);
    [-lx, 0, lx].forEach((x) => {
      const lt = buildLinearLight(pbr, 2.0, 0xe9f2ff);
      lt.position.set(x, 4.4, -2.4);
      g.add(lt);
      [-0.8, 0.8].forEach((o) => rod(g, V3(x + o, 4.495, -2.4), V3(x + o, ceil, -2.4), 0.004, m.chrome, 6));
    });
    // services run on the wall: pipes on saddles and a cable tray
    [[3.55, 0.07, 0x2c64a8], [3.3, 0.05, 0x2f6fb5], [3.1, 0.05, 0x9aa0a6]].forEach(([y, r, c], k) => {
      put(g, cyl(r, r, W - 0.1, 32), std(c, 0.32, 0.45), 0, y + 1.5, back + 0.16).rotation.z = Math.PI / 2;
      for (let x = -halfW + 0.7; x < halfW; x += 1.6) {
        put(g, bev(0.05, r * 2.8, 0.14, 0.008), m.alu, x, y + 1.5, back + 0.09);
        put(g, new THREE.TorusGeometry(r * 1.12, 0.007, 8, 32, Math.PI * 1.3), m.chrome, x, y + 1.5, back + 0.16).rotation.set(0, Math.PI / 2, -Math.PI * 0.35);
      }
      pipeFittings(g, pbr, y + 1.5, back + 0.16, r, W - 0.1, k === 0 ? 0xf2f2ee : 0xf2f2ee, k === 0 ? 2.1 : k === 1 ? -2.6 : null);
    });
    const cabPaint = buildPaintedSteel(renderer, 0xb9bfc2);
    cabPaint.roughness = 0.4;
    [-1, 1].forEach((s) => {
      const c = buildCabinet(pbr, cabPaint);
      c.position.set(s * 5.45, floor, back + 0.29);
      g.add(c);
    });
    const ext = std(0xb0150f, 0.28, 0.3);
    put(g, turned([[0, 0], [0.15, 0], [0.16, 0.03], [0.16, 0.62], [0.11, 0.73], [0.05, 0.76], [0, 0.76]], 40), ext, -4.55, floor, back + 0.3);
    put(g, cyl(0.05, 0.05, 0.1), pbr.matBrass, -4.55, floor + 0.8, back + 0.3);
    put(g, bev(0.18, 0.04, 0.05, 0.01), m.black, -4.5, floor + 0.87, back + 0.3);
    for (let x = -halfW + 0.3; x < halfW; x += 0.5) put(g, bev(0.25, 0.006, 0.14, 0.001), std(0xd8a511, 0.6), x, floor + 0.004, 2.75);
    legs(g, portrait ? 4.0 : 7.6, 4.4, -0.2, m.darkAlu, 0.2);
    noCast(mergeStatic(g));
  }

  /* ---------------- 2. high-voltage test hall (deferred) ---------------- */
  deferRoom(levels.drone, (g, bindPhoto) => {
    const lamps: Lamp[] = [[-lx, 4.3 - midY], [lx, 4.3 - midY]];
    const hvWall = vshade(std(0x525a62, 0.56, 0.48, brushed, [8, 1]));
    walls(g, hvWall, lamps);
    // trapezoidal steel cladding ribs
    const rib = new THREE.MeshStandardMaterial({ color: 0x8d969e, roughness: 0.38, metalness: 0.78, map: brushed });
    const ms: THREE.Matrix4[] = [];
    for (let x = -halfW + 0.2; x < halfW; x += 0.36) ms.push(mtx(V3(x, midY, back + 0.04)));
    const im = instances(g, lite(0.19, H, 0.07, 0.03), rib, ms);
    ms.forEach((_, i) => {
      const k = wallLight(-halfW + 0.2 + i * 0.36, 0, W, H, lamps) * 0.95;
      im.setColorAt(i, new THREE.Color(k, k, k));
    });
    [1.6, 4.3].forEach((y) => put(g, bev(W - 0.1, 0.14, 0.1, 0.02), m.darkAlu, 0, y, back + 0.12));
    const hvFloor = std(0x6e6f6c, 0.8, 0, fine);
    laid(g, hvFloor, 4.2, 2.1, 0.02, 0.14, false);
    bindPhoto((assets, reg) => {
      if (assets.galvanizedSteel) {
        applyPbrSet(hvWall, assets.galvanizedSteel, 5, 3, 0.75, reg, { keepColor: true, roughness: 0.95 });
        hvWall.color.setHex(0x565e68);
        hvWall.metalness = 0.52;
        hvWall.envMapIntensity = 0.55;
        applyPbrSet(rib, assets.galvanizedSteel, 0.5, 4, 0.65, reg, { keepColor: true, roughness: 0.88 });
        rib.color.setHex(0x6e7680);
        rib.metalness = 0.78;
        rib.envMapIntensity = 0.68;
      }
      if (assets.concreteFloor) {
        applyPbrSet(hvFloor, assets.concreteFloor, 1.5, 1.0, 0.95, reg, { keepColor: true, roughness: 0.96 });
        hvFloor.color.setHex(0x565c64);
        hvFloor.envMapIntensity = 0.52;
      }
    });
    // grounded wire-mesh safety fence in front of the cladding
    const fz = back + 0.75;
    const wire = std(0x9ba2a8, 0.35, 0.85);
    const diag: THREE.Matrix4[] = [];
    const top = 1.15;
    const fh = top - floor - 0.12;
    for (let x = -halfW; x < halfW; x += 0.17) {
      [-1, 1].forEach((s) => diag.push(mtx(V3(x, floor + 0.1 + fh / 2, fz + s * 0.006), new THREE.Euler(0, 0, s * 0.62), V3(1, fh / Math.cos(0.62), 1))));
    }
    instances(g, cyl(0.006, 0.006, 1, 5), wire, diag);
    for (let x = -halfW + 0.1; x <= halfW; x += 2.1) {
      put(g, bev(0.09, top - floor + 0.1, 0.09, 0.012), m.darkAlu, x, floor + (top - floor + 0.1) / 2, fz);
      put(g, bev(0.24, 0.03, 0.24, 0.005), m.alu, x, floor + 0.015, fz);
    }
    [floor + 0.12, top].forEach((y) => put(g, bev(W, 0.07, 0.06, 0.01), m.darkAlu, 0, y, fz));
    [-1, 1].forEach((s) => {
      const sgn = signMesh(1.1, 0.72, '#e7b500', '#14110a', ['DANGER', 'HIGH VOLTAGE', '400 kV']);
      sgn.position.set(s * (portrait ? 1.7 : 4.9), 0.45, fz + 0.06);
      g.add(sgn);
    });
    // portal rafters, purlins and braces so the hall reads as a real workshop roof
    const steel = std(0x2d3238, 0.5, 0.7);
    const apex = ceil - 0.15;
    const eave = 5.4;
    [-2.7, -0.5, 1.7].forEach((z) => {
      [-1, 1].forEach((s) => {
        const a = V3(s * halfW, eave, z), b = V3(0, apex, z);
        rod(g, a, b, 0.07, steel, 8);
        const c = V3(s * halfW * 0.5, eave + (apex - eave) * 0.5 - 0.55, z);
        rod(g, V3(s * halfW, eave - 0.1, z), c, 0.025, steel, 6);
        rod(g, c, V3(0, apex - 0.05, z), 0.025, steel, 6);
        rod(g, V3(s * halfW * 0.5, eave + (apex - eave) * 0.5, z), c, 0.02, steel, 6);
      });
      rod(g, V3(-halfW, eave - 0.1, z), V3(halfW, eave - 0.1, z), 0.03, steel, 6);
    });
    for (const x of [-4.5, -2.3, 0, 2.3, 4.5]) rod(g, V3(x, eave + (apex - eave) * (1 - Math.abs(x) / halfW) - 0.04, -2.9), V3(x, eave + (apex - eave) * (1 - Math.abs(x) / halfW) - 0.04, 1.9), 0.04, steel, 6);
    [-lx, lx].forEach((x) => {
      rod(g, V3(x, 4.5, -1.6), V3(x, apex - 0.4, -1.6), 0.008, m.black, 6);
      put(g, turned([[0.06, 0.3], [0.1, 0.26], [0.34, 0.02], [0.37, 0], [0.34, -0.006]], 40), std(0x42494f, 0.4, 0.6), x, 4.1, -1.6);
      put(g, new THREE.SphereGeometry(0.11, 16, 10), glow(0xfff4e0), x, 4.0, -1.6);
    });
    legs(g, portrait ? 4.2 : 7.8, 4.6, -0.15, m.darkAlu, 0.22);
  });

  /* ---------------- 3. genomics lab (deferred) ---------------- */
  deferRoom(levels.dna, (g, bindPhoto) => {
    const lamps: Lamp[] = [[-lx, 4.4 - midY], [0, 5.2 - midY], [lx, 4.4 - midY]];
    const labWallMat = vshade(new THREE.MeshPhysicalMaterial({
      color: 0x5c646e,
      map: tilePack.map,
      normalMap: tilePack.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: tilePack.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      clearcoat: 0.22,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.55,
    }));
    walls(g, labWallMat, lamps);
    for (let x = -halfW + 1.3; x < halfW; x += 1.6) put(g, bev(0.02, H, 0.012, 0.003), m.darkAlu, x, midY, back + 0.008);
    [2.9, 4.7].forEach((y) => put(g, bev(W, 0.02, 0.012, 0.003), m.darkAlu, 0, y, back + 0.008));
    const labFloor = std(0x586068, 0.48, 0.05, blotch);
    laid(g, labFloor, 1.3, 1.3, 0.008, 0.07, false);
    // wall cabinets, steel counter and reagent shelving
    const cab = std(0x505862, 0.48, 0.06);
    const steel = std(0x525860, 0.34, 0.82, brushed, [1, 2]);
    const counterY = floor + 1.55;
    for (let x = -halfW + 0.55; x < halfW; x += 1.02) {
      put(g, bev(0.98, 1.4, 0.7, 0.012), cab, x, floor + 0.74, back + 0.37);
      put(g, bev(0.34, 0.035, 0.04, 0.012), m.alu, x, floor + 1.3, back + 0.74);
    }
    put(g, bev(W - 0.1, 0.08, 0.85, 0.012), steel, 0, counterY, back + 0.44);
    const amber = new THREE.MeshPhysicalMaterial({ color: 0x6a3005, roughness: 0.08, clearcoat: 1 });
    const white = std(0xd9dcdd, 0.35);
    [-1, 1].forEach((s) => {
      [1.75, 2.45].forEach((y, row) => {
        const cx = s * 4.7;
        put(g, bev(2.3, 0.05, 0.4, 0.008), steel, cx, y, back + 0.22);
        [-0.9, 0.9].forEach((dx) => put(g, bev(0.04, 0.2, 0.3, 0.006), m.alu, cx + dx, y - 0.12, back + 0.17));
        for (let i = 0; i < 8; i++) {
          const k = i + row * 8 + (s > 0 ? 16 : 0);
          const h = 0.24 + rnd(k) * 0.14;
          const r = 0.07 + rnd(k * 3) * 0.035;
          const body = rnd(k * 7) > 0.45 ? amber : white;
          const x = cx - 0.98 + i * 0.28;
          put(g, turned([[0, 0], [r, 0], [r, h * 0.72], [r * 0.45, h * 0.86], [r * 0.45, h], [0, h]], 24), body, x, y + 0.025, back + 0.22);
          put(g, cyl(r * 0.52, r * 0.52, 0.05, 20), m.black, x, y + 0.04 + h, back + 0.22);
          put(g, cyl(r * 1.015, r * 1.015, h * 0.3, 24), white, x, y + 0.025 + h * 0.36, back + 0.22);
        }
      });
    });
    [-lx, lx].forEach((x) => linear(g, x, 4.6, -2.0, 2.0, 0xf4f9ff));
    // the bench itself: stainless top on a white cabinet base
    const bw = portrait ? 4.5 : 7.6;
    const labTop = std(0x14171c, 0.34, 0.08, fine, [3, 2]);
    put(g, bev(bw, 0.14, 5.0, 0.03), labTop, 0, -0.07, 0);
    bindPhoto((assets, reg) => {
      if (!assets.concreteFloor) return;
      applyPbrSet(labFloor, assets.concreteFloor, 1.2, 1.2, 0.55, reg, { keepColor: true, roughness: 0.82 });
      labFloor.color.setHex(0x586068);
      labFloor.envMapIntensity = 0.55;
      applyPbrSet(labTop, assets.concreteFloor, 2.2, 1.6, 0.45, reg, { keepColor: true, roughness: 0.68 });
      labTop.color.setHex(0x2a3038);
      labTop.envMapIntensity = 0.55;
    });
    put(g, bev(bw + 0.04, 0.06, 5.04, 0.015), steel, 0, -0.16, 0);
    const n = portrait ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const cw = (bw - 0.3) / n;
      const x = -(bw - 0.3) / 2 + cw * (i + 0.5);
      put(g, bev(cw - 0.03, -floor - 0.3, 4.4, 0.015), cab, x, (floor - 0.2 + 0.1) / 2, 0);
      put(g, bev(cw * 0.45, 0.035, 0.04, 0.012), m.alu, x, -0.38, 2.23);
    }
  });

  /* ---------------- 4. temple hall: ashlar sandstone (deferred) ---------------- */
  deferRoom(levels.empires, (g, bindPhoto) => {
    const stone = (pbr.matSandstone as THREE.MeshStandardMaterial).clone();
    stone.color.set(0xffffff);
    const lamps: Lamp[] = [[-lx, 2.6 - midY], [lx, 2.6 - midY]];
    masonry(g, stone, 0x5c4a38, 1.85, 0.84, 0.02, lamps, [0xe6d2b4, 0xd9bf9a, 0xefe0c4, 0xd2b896]);
    laid(g, stone, 1.15, 1.0, 0.02, 0.3, true);
    bindPhoto((assets, reg) => {
      if (!assets.sandstoneAshlar) return;
      applyPbrSet(stone, assets.sandstoneAshlar, 1.1, 0.8, 1.25, reg, { keepColor: true, roughness: 0.92 });
      stone.color.setHex(0xfff0d8);
      stone.envMapIntensity = 1.25;
    });
    // carved string course and plinth moulding
    [floor + 0.18, 4.25].forEach((y) => {
      put(g, bev(W - 0.1, 0.2, 0.2, 0.05), pbr.matSandstoneDark, 0, y, back + 0.12);
      for (let x = -halfW + 0.2; x < halfW; x += 0.24) put(g, bev(0.13, 0.09, 0.12, 0.035), pbr.matSandstone, x, y + 0.14, back + 0.1);
    });
    // hanging brass lamps on chains
    [-lx, lx].forEach((x) => {
      const y = 2.75;
      for (let i = 0; i < 34; i++) {
        const link = put(g, new THREE.TorusGeometry(0.045, 0.011, 8, 16), pbr.matBrass, x, y + 0.42 + i * 0.075, -1.9);
        link.rotation.y = (i % 2) * (Math.PI / 2);
        link.scale.y = 1.3;
      }
      put(g, turned([[0, 0], [0.05, 0], [0.09, 0.06], [0.24, 0.13], [0.3, 0.22], [0.27, 0.23], [0.21, 0.17], [0, 0.15]], 56), pbr.matBrass, x, y, -1.9);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        rod(g, V3(x + Math.cos(a) * 0.28, y + 0.22, -1.9 + Math.sin(a) * 0.28), V3(x, y + 0.42, -1.9), 0.007, pbr.matBrass);
      }
      put(g, turned([[0, 0], [0.04, 0.03], [0.03, 0.09], [0, 0.17]], 20), glow(0xffc25e), x, y + 0.19, -1.9);
    });
    const tw = portrait ? 4.8 : 8.9;
    put(g, bev(tw - 0.2, -floor - 0.36, 6.0, 0.03), pbr.matSandstoneDark, 0, (floor - 0.36) / 2, 0);
    for (let x = -tw / 2 + 0.35; x < tw / 2 - 0.2; x += 0.34) put(g, bev(0.2, -floor - 0.62, 0.1, 0.045), pbr.matSandstone, x, (floor - 0.36) / 2, 3.02);
    put(g, bev(tw, 0.14, 6.2, 0.04), pbr.matSandstone, 0, floor + 0.07, 0);
  });

  /* ---------------- 5. machine workshop: brick, pegboard, hand tools (deferred) ---------------- */
  deferRoom(levels.craft, (g, bindPhoto) => {
    const lamps: Lamp[] = [[-lx, 3.9 - midY], [0, 4.3 - midY], [lx, 3.9 - midY]];
    const brickBackMat = vshade(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, map: fine, bumpMap: fine, bumpScale: 0.5 }));
    const brickSideMat = vshade(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, map: fine, bumpMap: fine, bumpScale: 0.5 }));
    put(g, shaded(W, H, lamps), brickBackMat, 0, midY, back);
    [-1, 1].forEach((s) => (put(g, shaded(D, H), brickSideMat, s * halfW, midY, back + D / 2).rotation.y = (-s * Math.PI) / 2));
    const floorWood = std(0x9a7046, 0.56, 0, wood);
    laid(g, floorWood, 2.4, 0.34, 0.008, 0.4, true);
    const oak = std(0xc09056, 0.48, 0, wood);
    const handle = std(0x7a4a24, 0.4, 0, wood);
    const benchLegsWood = std(0x885c34, 0.56, 0, wood);
    bindPhoto((assets, reg) => {
      if (assets.workshopBrick) {
        applyPbrSet(brickBackMat, assets.workshopBrick, 4.2, 2.6, 1.55, reg, { roughness: 0.95 });
        brickBackMat.color.setHex(0xffffff);
        brickBackMat.envMapIntensity = 1.38;
        applyPbrSet(brickSideMat, assets.workshopBrick, 2.2, 2.6, 1.55, reg, { roughness: 0.95 });
        brickSideMat.color.setHex(0xffffff);
        brickSideMat.envMapIntensity = 1.38;
      }
      if (assets.oakWorkbench) {
        applyPbrSet(floorWood, assets.oakWorkbench, 1.2, 0.35, 0.8, reg, { keepColor: true, roughness: 0.85 });
        floorWood.color.setHex(0xfae2c2);
        floorWood.envMapIntensity = 1.28;
        applyPbrSet(oak, assets.oakWorkbench, 2.4, 1.8, 0.72, reg, { roughness: 0.84 });
        oak.color.setHex(0xffe8c6);
        oak.envMapIntensity = 1.3;
        applyPbrSet(benchLegsWood, assets.oakWorkbench, 1.0, 2.0, 0.75, reg, { roughness: 0.88 });
        benchLegsWood.color.setHex(0xd4a476);
        applyPbrSet(handle, assets.oakWorkbench, 0.5, 1.0, 0.6, reg, { roughness: 0.72 });
        handle.color.setHex(0xd0945c);
      }
    });
    [-1, 1].forEach((s) => {
      const cx = s * (portrait ? 2.3 : 5.0);
      const z = back + 0.14;
      put(g, bev(2.3, 2.6, 0.07, 0.012), std(0xa98a5e, 0.75, 0, fine), cx, 1.6, z - 0.03);
      const holes: THREE.Matrix4[] = [];
      for (let i = 0; i < 10; i++) for (let j = 0; j < 11; j++) holes.push(mtx(V3(cx - 1.0 + i * 0.22, 0.4 + j * 0.22, z + 0.007)));
      instances(g, new THREE.CircleGeometry(0.018, 10), new THREE.MeshBasicMaterial({ color: 0x120c07 }), holes);
      // open-ended spanners, graded by size
      for (let i = 0; i < 6; i++) {
        const len = 0.45 + i * 0.075;
        const x = cx - 0.95 + i * 0.19;
        put(g, bev(0.045, len, 0.02, 0.008), m.chrome, x, 2.65 - len / 2, z + 0.04);
        put(g, new THREE.TorusGeometry(0.052, 0.019, 8, 28, Math.PI * 1.5), m.chrome, x, 2.68, z + 0.04).rotation.z = Math.PI * 0.75;
        put(g, new THREE.TorusGeometry(0.042, 0.017, 8, 28), m.chrome, x, 2.62 - len, z + 0.04);
        put(g, cyl(0.012, 0.012, 0.09), m.alu, x, 2.73, z + 0.02).rotation.x = Math.PI / 2;
      }
      // ball-pein hammer
      put(g, cyl(0.028, 0.038, 0.85), handle, cx + 0.45, 2.15, z + 0.06);
      put(g, cyl(0.075, 0.075, 0.24), m.darkAlu, cx + 0.45, 2.6, z + 0.06).rotation.z = Math.PI / 2;
      put(g, new THREE.SphereGeometry(0.074, 20, 14), m.darkAlu, cx + 0.57, 2.6, z + 0.06);
      // try square and screwdrivers
      put(g, bev(0.13, 0.7, 0.03, 0.006), m.chrome, cx + 0.82, 2.25, z + 0.04);
      put(g, bev(0.5, 0.13, 0.07, 0.015), handle, cx + 0.64, 1.9, z + 0.05);
      for (let i = 0; i < 7; i++) {
        const x = cx - 0.9 + i * 0.27;
        put(g, turned([[0, 0], [0.035, 0], [0.05, 0.04], [0.038, 0.22], [0.028, 0.25], [0, 0.25]], 16), std([0xa3201a, 0x1d4f8c, 0xc99512][i % 3], 0.3, 0.1), x, 1.05, z + 0.07);
        put(g, cyl(0.011, 0.011, 0.34, 10), m.chrome, x, 0.89, z + 0.07);
      }
      put(g, bev(2.1, 0.06, 0.18, 0.01), oak, cx, 1.17, z + 0.06);
    });
    pendant(g, -lx, 4.05, -1.9, std(0x2f4a3c, 0.3, 0.6), 0xffe2b0);
    pendant(g, lx, 4.05, -1.9, std(0x2f4a3c, 0.3, 0.6), 0xffe2b0);
    const bw = portrait ? 4.5 : 8.0;
    put(g, bev(bw, 0.2, 5.3, 0.03), oak, 0, -0.37, 0);
    legs(g, bw - 0.5, 4.6, -0.45, benchLegsWood, 0.28);
  });

  /* ---------------- 6. studio: walnut slat wall (deferred) ---------------- */
  deferRoom(levels.contact, (g, bindPhoto) => {
    const lamps: Lamp[] = [[-lx, 3.9 - midY], [lx, 3.9 - midY]];
    walls(g, vshade(std(0x323438, 0.98, 0, fine, [12, 8])), lamps);
    const walnut = std(0xffffff, 0.42, 0, wood, [0.12, 1]);
    const ms: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    for (let x = -halfW + 0.1, i = 0; x < halfW; x += 0.19, i++) {
      ms.push(mtx(V3(x, midY, back + 0.06)));
      cols.push(new THREE.Color(0xf6dfc6).multiplyScalar((0.92 + rnd(i * 4.1) * 0.18) * Math.max(0.84, wallLight(x, 0.3, W, H, lamps))));
    }
    const im = instances(g, lite(0.11, H - 0.05, 0.09, 0.014), walnut, ms);
    cols.forEach((c, i) => im.setColorAt(i, c));
    const walnutFloor = std(0x755236, 0.42, 0, wood);
    laid(g, walnutFloor, 2.6, 0.3, 0.006, 0.35, true);
    // desk on powder-coated frame
    const dw = portrait ? 4.5 : 8.0;
    const deskTop = std(0x4a3322, 0.34, 0, wood, [1, 2]);
    put(g, bev(dw, 0.09, 5.1, 0.02), deskTop, 0, -0.25, 0);
    bindPhoto((assets, reg) => {
      if (!assets.walnutWood) return;
      applyPbrSet(walnut, assets.walnutWood, 0.22, 1.8, 0.72, reg, { roughness: 0.86 });
      walnut.color.setHex(0xfffaf4);
      walnut.envMapIntensity = 1.45;
      applyPbrSet(walnutFloor, assets.walnutWood, 1.3, 0.32, 0.75, reg, { keepColor: true, roughness: 0.82 });
      walnutFloor.color.setHex(0xf0ccb0);
      walnutFloor.envMapIntensity = 1.32;
      applyPbrSet(deskTop, assets.walnutWood, 2.6, 1.8, 0.68, reg, { roughness: 0.76 });
      deskTop.color.setHex(0xd8ac84);
      deskTop.envMapIntensity = 1.32;
    });
    legs(g, dw - 0.6, 4.4, -0.3, m.black, 0.18);
    [-1, 1].forEach((s) => pendant(g, s * lx, 4.1, -2.0, m.black, 0xffdcae));
  });

  // Build off-screen rooms one per frame slice right after first paint so Act 1 appears fast.
  const pumpRooms = () => {
    if (!root.parent) return;
    const fn = deferredRooms.shift();
    if (!fn) return;
    fn();
    if (deferredRooms.length > 0) setTimeout(pumpRooms, 16);
  };
  if (typeof window !== 'undefined') setTimeout(pumpRooms, 24);

  return {
    textures,
    applyPhotoAssets: (assets, registry) => {
      latestAssets = assets;
      latestRegistry = registry;
      photoBinders.forEach((fn) => fn(assets, registry));
    },
  };
}
return { ROOM, buildRooms };
})();
