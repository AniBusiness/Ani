import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PortfolioData } from '../portfolio/types';
import {
  ACT_Y,
  computeSgpaBarHeight,
  type WorldActId,
} from '../portfolio/worldChoreography';
import {
  createAcademicColumnFaceTexture,
  createBioChamberTexture,
  createContactPrismTexture,
  createCraftConsoleTexture,
  createDroneShroudTexture,
  createEngravedPlateTexture,
  createRoyalCharterScrollTexture,
  createRoyalObeliskTexture,
  createTitaniumMonolithTexture,
} from './diegeticTextures';
import { createPbrMaterialPack } from './pbrMaterials';

export type InteractiveAction = { type: 'open-contact' };

export interface DiegeticWorldHandle {
  root: THREE.Group;
  interactiveMeshes: THREE.Object3D[];
  // Animated sculptural kinetics
  turbineRotor: THREE.Group;
  aiCorePrism: THREE.Mesh;
  aiGyroOuter: THREE.Mesh;
  aiGyroInner: THREE.Mesh;
  lidarTurret: THREE.Group;
  droneGroup: THREE.Group;
  dronePropellers: THREE.Group[];
  emiFieldRings: THREE.Mesh[];
  dnaHelixGroup: THREE.Group;
  neuralNodes: THREE.Mesh[];
  vialBubbles: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[];
  royalChakraWheel: THREE.Group;
  diyaFlames: THREE.Mesh[];
  gears: { mesh: THREE.Mesh; speedRatio: number }[];
  neuralCrystal: THREE.Mesh;
  neuralCrystalRing: THREE.Mesh;
  contactBeaconRing: THREE.Mesh;
  contactDishTurret: THREE.Group;
  transitionTorqueShaft: THREE.Group;
  backdropUniforms: {
    uAccent: { value: THREE.Color };
    uTime: { value: number };
  };
  /** Re-renders Canvas2D textures cleanly once web fonts finish loading */
  rebuildTextures: (nextData: PortfolioData) => void;
  /** Updates all 6 bespoke physical 3D opening/unfurling mechanisms from 0..1 scroll reveals */
  applyScrollReveals: (reveals: Record<WorldActId, number>) => void;
  dispose: () => void;
}

/**
 * Generates an extruded toothed mechanical gear geometry
 */
function createGearGeometry(
  teeth: number,
  outerRadius: number,
  innerRadius: number,
  holeRadius: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * innerRadius;
    const p0y = Math.sin(a0) * innerRadius;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * innerRadius, Math.sin(a4) * innerRadius);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Generates an organic tapered aerospace fan blade geometry
 */
function createAirfoilBladeGeometry(length: number, chord: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-chord * 0.45, 0);
  s.quadraticCurveTo(0, chord * 0.28, chord * 0.52, length * 0.85);
  s.lineTo(chord * 0.25, length);
  s.lineTo(-chord * 0.22, length);
  s.quadraticCurveTo(-chord * 0.34, length * 0.45, -chord * 0.45, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.009);
  return geo;
}

/**
 * Generates a curved ergonomic C-arm laboratory microscope frame
 */
function createMicroscopeArmGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.08, -0.45);
  s.lineTo(0.08, -0.45);
  s.quadraticCurveTo(0.14, -0.05, 0.22, 0.36);
  s.quadraticCurveTo(0.28, 0.56, 0.52, 0.58);
  s.lineTo(0.52, 0.44);
  s.quadraticCurveTo(0.36, 0.43, 0.32, 0.26);
  s.quadraticCurveTo(0.24, -0.1, 0.16, -0.45);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.07);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Generates a tapered knife-edge vernier caliper measuring jaw profile
 */
function createCaliperJawGeometry(height: number, direction: 1 | -1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const tipX = direction * 0.11;
  s.moveTo(0, height * 0.5);
  s.lineTo(tipX * 0.45, height * 0.46);
  s.lineTo(tipX, -height * 0.5);
  s.lineTo(tipX * 0.72, -height * 0.48);
  s.lineTo(-direction * 0.02, -height * 0.14);
  s.lineTo(-direction * 0.02, height * 0.5);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.018);
  return geo;
}

/**
 * Generates a chamfered octo-carbon quadcopter monocoque hull
 */
function createDroneChassisGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.24, -0.34);
  s.lineTo(0.24, -0.34);
  s.lineTo(0.36, -0.14);
  s.lineTo(0.32, 0.24);
  s.lineTo(0.18, 0.38);
  s.lineTo(-0.18, 0.38);
  s.lineTo(-0.32, 0.24);
  s.lineTo(-0.36, -0.14);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Generates a multi-shed ribbed high-voltage porcelain insulator string
 */
function createInsulatorGeometry(sheds: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.035, 0)];
  for (let i = 0; i < sheds; i++) {
    const baseY = (i / sheds) * height;
    const stepH = height / sheds;
    pts.push(new THREE.Vector2(0.038, baseY + stepH * 0.15));
    pts.push(new THREE.Vector2(0.115, baseY + stepH * 0.38));
    pts.push(new THREE.Vector2(0.105, baseY + stepH * 0.55));
    pts.push(new THREE.Vector2(0.038, baseY + stepH * 0.8));
  }
  pts.push(new THREE.Vector2(0.035, height));
  return new THREE.LatheGeometry(pts, 20);
}

/**
 * Generates a traditional lathe-turned fluted Indian Stambha temple column shaft
 */
function createStambhaShaftGeometry(height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.5) * height;
    let r = 0.21 - t * 0.032;
    if (t < 0.12) r += 0.055 * (1 - t / 0.12);
    if (t > 0.42 && t < 0.54) r += Math.sin(((t - 0.42) / 0.12) * Math.PI) * 0.036;
    if (t > 0.84) r += Math.sin(((t - 0.84) / 0.16) * Math.PI) * 0.048;
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 20);
}

/**
 * Generates a classic South Indian Vilakku pedestal brass lamp profile
 */
function createDiyaLampGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.28, 0.06),
    new THREE.Vector2(0.14, 0.12),
    new THREE.Vector2(0.052, 0.2),
    new THREE.Vector2(0.075, 0.38),
    new THREE.Vector2(0.042, 0.56),
    new THREE.Vector2(0.078, 0.68),
    new THREE.Vector2(0.25, 0.78),
    new THREE.Vector2(0.27, 0.84),
    new THREE.Vector2(0.21, 0.84),
    new THREE.Vector2(0.04, 0.74),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Helper to create a richly detailed 3D DNA double helix assembly with phosphate backbone beads
 */
function createDnaHelixAssembly(
  height: number,
  radius: number,
  turns: number,
  rungCount: number,
  strandAMat: THREE.Material,
  strandBMat: THREE.Material,
  rungColors: THREE.Material[],
  bondMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const ptsA: THREE.Vector3[] = [];
  const ptsB: THREE.Vector3[] = [];
  const sampleCount = 72;

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const angle = t * Math.PI * 2 * turns;
    const y = t * height;
    ptsA.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    ptsB.push(
      new THREE.Vector3(
        Math.cos(angle + Math.PI) * radius,
        y,
        Math.sin(angle + Math.PI) * radius,
      ),
    );
  }

  const curveA = new THREE.CatmullRomCurve3(ptsA);
  const curveB = new THREE.CatmullRomCurve3(ptsB);
  const tubeRadius = radius * 0.092;

  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(curveA, 68, tubeRadius, 12, false),
      strandAMat,
    ),
    new THREE.Mesh(
      new THREE.TubeGeometry(curveB, 68, tubeRadius, 12, false),
      strandBMat,
    ),
  );

  const rungHalfLen = radius * 0.94;
  const rungRadius = radius * 0.048;
  const rungGeo = new THREE.CylinderGeometry(rungRadius, rungRadius, rungHalfLen, 8);
  const bondGeo = new THREE.SphereGeometry(radius * 0.088, 10, 10);
  const phosphateGeo = new THREE.SphereGeometry(radius * 0.125, 10, 10);

  for (let i = 1; i <= rungCount; i++) {
    const t = i / (rungCount + 1);
    const angle = t * Math.PI * 2 * turns;
    const y = t * height;

    const rungPivot = new THREE.Group();
    rungPivot.position.set(0, y, 0);
    rungPivot.rotation.y = -angle;

    const halfL = new THREE.Mesh(rungGeo, rungColors[i % rungColors.length]);
    halfL.rotation.z = Math.PI / 2;
    halfL.position.x = -rungHalfLen * 0.5;
    rungPivot.add(halfL);

    const halfR = new THREE.Mesh(rungGeo, rungColors[(i + 1) % rungColors.length]);
    halfR.rotation.z = Math.PI / 2;
    halfR.position.x = rungHalfLen * 0.5;
    rungPivot.add(halfR);

    // Phosphate backbone junction spheres
    const beadL = new THREE.Mesh(phosphateGeo, bondMat);
    beadL.position.x = -radius;
    const beadR = new THREE.Mesh(phosphateGeo, bondMat);
    beadR.position.x = radius;

    rungPivot.add(new THREE.Mesh(bondGeo, bondMat), beadL, beadR);
    group.add(rungPivot);
  }

  return group;
}

/**
 * Creates a gently concave curved cylindrical surface segment facing +Z so textures
 * wrap physically onto curved industrial shrouds, cylindrical bio-chambers, and rolled scrolls.
 * Uses calibrated anti-glare roughness/envMapIntensity so RoomEnvironment never washes dark textures.
 */
function createDisplayFaceMaterial(
  texture: THREE.Texture,
  side: THREE.Side = THREE.FrontSide,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: texture,
    color: 0xefefef,
    toneMapped: false,
    side,
  });
}

function createCurvedSurfaceMesh(
  width: number,
  height: number,
  radius: number,
  texture: THREE.Texture,
  _emissiveIntensity = 0.72,
): THREE.Mesh {
  const thetaLength = width / radius;
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    36,
    1,
    true,
    Math.PI - thetaLength / 2,
    thetaLength,
  );
  geo.scale(-1, 1, 1);
  const mat = createDisplayFaceMaterial(texture, THREE.DoubleSide);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = radius;
  return mesh;
}

/**
 * Creates a concave curved metallic arc shutter collar matching a curved chamber's radius
 */
function createCurvedShutterMesh(
  width: number,
  height: number,
  radius: number,
  material: THREE.Material,
  zOffset = 0.07,
): THREE.Mesh {
  const thetaLength = width / radius;
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    32,
    1,
    true,
    Math.PI - thetaLength / 2,
    thetaLength,
  );
  geo.scale(-1, 1, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.z = radius + zOffset;
  return mesh;
}

export function buildDiegeticWorld(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): DiegeticWorldHandle {
  const root = new THREE.Group();
  const interactiveMeshes: THREE.Object3D[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const registerTexture = <T extends THREE.Texture>(tex: T): T => {
    ownedTextures.push(tex);
    return tex;
  };

  const tagInteractive = (obj: THREE.Object3D, action: InteractiveAction) => {
    obj.userData.interactiveAction = action;
    interactiveMeshes.push(obj);
  };

  const pbr = createPbrMaterialPack(renderer);
  pbr.textures.forEach((t) => ownedTextures.push(t));

  const addContactShadow = (
    parent: THREE.Object3D,
    x: number,
    z: number,
    width: number,
    depth: number,
    y = 0.008,
  ) => {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      pbr.matContactShadow,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, y, z);
    parent.add(shadow);
  };

  const addHexBolts = (
    parent: THREE.Object3D,
    positions: [number, number, number][],
    mat: THREE.Material,
    rotX = Math.PI / 2,
    r = 0.026,
    h = 0.032,
  ) => {
    const boltGeo = new THREE.CylinderGeometry(r, r, h, 6);
    positions.forEach(([bx, by, bz]) => {
      const bolt = new THREE.Mesh(boltGeo, mat);
      bolt.rotation.x = rotX;
      bolt.position.set(bx, by, bz);
      parent.add(bolt);
    });
  };

  // Procedural textured PBR materials (brushed metals, 2x2 carbon weave, sandstone, optical glass)
  const matObsidian = pbr.matObsidian;
  const matDarkSlate = pbr.matDarkSlate;
  const matBreadboard = pbr.matBreadboard;
  const matTitanium = pbr.matTitanium;
  const matSteelDark = pbr.matSteelDark;
  const matCarbon = pbr.matCarbon;
  const matBrass = pbr.matBrass;
  const matKnurledBrass = pbr.matKnurledBrass;
  const matCopper = pbr.matCopper;
  const matSandstone = pbr.matSandstone;
  const matSandstoneDark = pbr.matSandstoneDark;
  const matCeramic = pbr.matCeramic;
  const matParchmentRoll = pbr.matParchmentRoll;
  const matCrimsonSeal = pbr.matCrimsonSeal;
  const matBioGlass = pbr.matBioGlass;
  const matVialGlass = pbr.matVialGlass;
  const matCrystalGlass = pbr.matCrystalGlass;
  const matVernierScale = pbr.matVernierScale;
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x5ab9fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.38,
  });
  const matTealGlow = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.38,
  });
  const matAmberGlow = new THREE.MeshStandardMaterial({
    color: 0xf5b942,
    emissive: 0xd97706,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.42,
  });
  const matFlameGlow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.55,
    roughness: 0.15,
    metalness: 0.1,
  });
  const matCobaltGlow = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x2563eb,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.42,
  });
  const matRedLed = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.2,
  });
  const matGreenLed = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.2,
  });

  // =========================================================================
  // MONUMENTAL ARCHITECTURAL SHAFT BACKDROP (Shader Atmosphere + Tower Rails)
  // =========================================================================
  const backdropUniforms = {
    uAccent: { value: new THREE.Color(0x5ab9fc) },
    uTime: { value: 0 },
  };

  const shaftShaderMat = new THREE.ShaderMaterial({
    uniforms: backdropUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uAccent;
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec3 baseNight = vec3(0.024, 0.032, 0.052);
        float radialGlow = exp(-length(vWorldPos.xz * vec2(0.045, 0.04)) * 0.85);
        float elevationWave = 0.5 + 0.5 * sin(vWorldPos.y * 0.36 + uTime * 0.18);
        float gridLine = step(0.988, fract(vWorldPos.y * 0.348));
        vec3 col = baseNight + uAccent * (0.075 * radialGlow * (0.55 + 0.45 * elevationWave));
        col += uAccent * (gridLine * 0.045);
        gl_FragColor = vec4(col, 0.86);
      }
    `,
  });

  const shaftBackdrop = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24, 72, 32, 1, true),
    shaftShaderMat,
  );
  shaftBackdrop.position.set(0, -21, 0);
  root.add(shaftBackdrop);

  // Twin rear vertical research-tower elevator spine columns tying all 6 levels together
  [-5.35, 5.35].forEach((rx) => {
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 52, 0.22),
      matSteelDark,
    );
    spine.position.set(rx, -21.5, -2.55);
    root.add(spine);

    const innerGuide = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 51.6, 0.04),
      matTitanium,
    );
    innerGuide.position.set(rx + (rx > 0 ? -0.11 : 0.11), -21.5, -2.44);
    root.add(innerGuide);

    // Elevation index brackets at each of the 6 world floors
    Object.values(ACT_Y).forEach((ay) => {
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 0.32),
        matBrass,
      );
      bracket.position.set(rx, ay, -2.5);
      root.add(bracket);
    });
  });

  // =========================================================================
  // 6 COMPLETELY UNIQUE ARCHITECTURAL WORLD FOUNDATIONS
  // =========================================================================

  // 1. Aerospace Wind-Tunnel Cantilevered Titanium Test Bed (Chamfered Carbon Deck + M6 T-Slot Bed)
  function createAerospaceBench(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    const slab = new THREE.Mesh(
      new RoundedBoxGeometry(8.4, 0.22, 5.2, 3, 0.04),
      matBreadboard,
    );
    slab.position.y = -0.11;
    g.add(slab);

    [-2.58, 2.58].forEach((bz) => {
      const beam = new THREE.Mesh(
        new RoundedBoxGeometry(8.6, 0.14, 0.16, 2, 0.03),
        matSteelDark,
      );
      beam.position.set(0, -0.12, bz);
      g.add(beam);
    });
    for (let rx = -3.2; rx <= 3.2; rx += 1.6) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.02, 4.9),
        matSteelDark,
      );
      slot.position.set(rx, 0.005, 0);
      g.add(slot);
    }
    addHexBolts(
      g,
      [
        [-3.95, 0.015, 2.35],
        [3.95, 0.015, 2.35],
        [-3.95, 0.015, -2.35],
        [3.95, 0.015, -2.35],
      ],
      matTitanium,
      0,
      0.042,
      0.025,
    );

    // Grounded aerodynamic calibration edge rails & bolted intake fairing pylons (no floating wires!)
    [-4.24, 4.24].forEach((sx) => {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.06, 5.1),
        matCyanGlow,
      );
      edge.position.set(sx, -0.08, 0);
      g.add(edge);

      const vaneBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.12, 2.8),
        matSteelDark,
      );
      vaneBase.position.set(sx * 0.94, 0.06, -0.2);
      const vaneFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.42, 2.2),
        matTitanium,
      );
      vaneFin.position.set(sx * 0.94, 0.28, -0.2);
      g.add(vaneBase, vaneFin);
    });

    return g;
  }

  // 2. Open Steel-Girder High-Voltage Substation Gantry
  function createSubstationGrid(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    // Open structural steel perimeter frame & cross girders
    [-2.6, 0, 2.6].forEach((gz) => {
      const girder = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.2, 0.24),
        matSteelDark,
      );
      girder.position.set(0, -0.1, gz);
      g.add(girder);
    });
    [-4.1, -2.1, 0, 2.1, 4.1].forEach((gx) => {
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.18, 5.4),
        matDarkSlate,
      );
      cross.position.set(gx, -0.11, 0);
      g.add(cross);
    });

    // Dark recessed steel grating plate inside the girder grid
    const grate = new THREE.Mesh(
      new THREE.BoxGeometry(8.1, 0.08, 5.1),
      matObsidian,
    );
    grate.position.y = -0.06;
    g.add(grate);

    // Twin copper HV ground busbars + glowing teal substation rails
    [-0.95, 0.95].forEach((bz) => {
      const bus = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 0.03, 0.06),
        matCopper,
      );
      bus.position.set(0, 0.005, bz);
      g.add(bus);
    });
    [-2.74, 2.74].forEach((bz) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(8.4, 0.045, 0.05),
        matTealGlow,
      );
      strip.position.set(0, -0.06, bz);
      g.add(strip);
    });

    return g;
  }

  // 3. Floating Hexagonal Biotech Cleanroom Glass Lab Deck
  function createCleanroomLabDeck(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    // Sleek dark-glass hexagon slab
    const labGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(4.45, 4.55, 0.14, 6),
      matObsidian,
    );
    labGlass.position.y = -0.07;
    g.add(labGlass);

    // Brushed titanium hex rim bezel
    const hexFrame = new THREE.Mesh(
      new THREE.TorusGeometry(4.48, 0.065, 10, 6),
      matTitanium,
    );
    hexFrame.rotation.x = Math.PI / 2;
    hexFrame.position.y = -0.06;
    g.add(hexFrame);

    // Recessed glowing cyan molecular honeycomb cells across the lab floor
    const hexCenters: [number, number][] = [
      [0, 0],
      [-1.35, 0],
      [1.35, 0],
      [-0.68, 1.18],
      [0.68, 1.18],
      [-0.68, -1.18],
      [0.68, -1.18],
    ];
    hexCenters.forEach(([hx, hz]) => {
      const cell = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.015, 8, 6),
        matCyanGlow,
      );
      cell.rotation.x = Math.PI / 2;
      cell.position.set(hx, 0.008, hz);
      g.add(cell);
    });

    return g;
  }

  // 4. Tiered Square Carved Sandstone Indian Temple Courtyard (Adhishthana)
  function createTempleCourtyard(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    const lowerPlinth = new THREE.Mesh(
      new RoundedBoxGeometry(8.9, 0.28, 6.2, 2, 0.035),
      matSandstoneDark,
    );
    lowerPlinth.position.y = -0.22;

    const upperTerrace = new THREE.Mesh(
      new RoundedBoxGeometry(7.9, 0.14, 5.4, 2, 0.025),
      matSandstone,
    );
    upperTerrace.position.y = -0.07;

    const goldBorder = new THREE.Mesh(
      new RoundedBoxGeometry(8.02, 0.045, 5.52, 2, 0.012),
      matBrass,
    );
    goldBorder.position.y = -0.14;

    g.add(lowerPlinth, upperTerrace, goldBorder);

    // Front carved temple entrance steps descending warmly forward
    [0, 1, 2].forEach((s) => {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(2.8 + s * 0.45, 0.1, 0.36),
        s % 2 === 0 ? matSandstone : matSandstoneDark,
      );
      step.position.set(0, -0.06 - s * 0.1, 2.86 + s * 0.34);
      g.add(step);
    });

    // 4 Corner antique-brass courtyard lotus bollards
    [
      [-3.85, -2.55],
      [3.85, -2.55],
      [-3.85, 2.55],
      [3.85, 2.55],
    ].forEach(([bx, bz]) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 0.36, 8),
        matBrass,
      );
      post.position.set(bx, 0.16, bz);
      g.add(post);
    });

    return g;
  }

  // 5. Machined Cast-Iron Precision Optical Breadboard Workbench
  function createOpticalBreadboard(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    const bench = new THREE.Mesh(
      new RoundedBoxGeometry(8.2, 0.26, 5.4, 3, 0.04),
      matBreadboard,
    );
    bench.position.y = -0.13;
    const edgeBezel = new THREE.Mesh(
      new RoundedBoxGeometry(8.38, 0.11, 5.58, 2, 0.03),
      matSteelDark,
    );
    edgeBezel.position.y = -0.18;
    g.add(bench, edgeBezel);
    addHexBolts(
      g,
      [
        [-3.9, 0.015, 2.45],
        [3.9, 0.015, 2.45],
        [-3.9, 0.015, -2.45],
        [3.9, 0.015, -2.45],
      ],
      matBrass,
      0,
      0.04,
      0.025,
    );

    // 4 Heavy brushed-brass vibration-isolation leveling feet
    [
      [-3.6, -2.2],
      [3.6, -2.2],
      [-3.6, 2.2],
      [3.6, 2.2],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 0.46, 12),
        matBrass,
      );
      foot.position.set(fx, -0.44, fz);
      g.add(foot);
    });

    // Recessed cobalt metrology coordinate grid on breadboard top
    for (let gx = -3.5; gx <= 3.5; gx += 1.4) {
      const lineX = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.01, 4.9),
        matCobaltGlow,
      );
      lineX.position.set(gx, 0.004, 0);
      g.add(lineX);
    }
    for (let gz = -2.1; gz <= 2.1; gz += 1.4) {
      const lineZ = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 0.01, 0.025),
        matCobaltGlow,
      );
      lineZ.position.set(0, 0.004, gz);
      g.add(lineZ);
    }

    return g;
  }

  // 6. High-Tech Carbon-Titanium Orbital Command Deck
  function createHoloCommandDeck(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    // Sleek stealth-chamfered dark carbon deck
    const mainSlab = new THREE.Mesh(
      new RoundedBoxGeometry(8.4, 0.2, 5.2, 3, 0.035),
      matCarbon,
    );
    mainSlab.position.y = -0.1;

    // Angled carbon side stealth wings
    [-4.55, 4.55].forEach((wx) => {
      const wing = new THREE.Mesh(
        new RoundedBoxGeometry(0.95, 0.14, 3.6, 2, 0.03),
        matDarkSlate,
      );
      wing.position.set(wx, -0.06, 0.15);
      wing.rotation.z = wx > 0 ? 0.18 : -0.18;
      g.add(wing);
    });

    // Radial glowing electric-cyan fiber-optic data traces converging into the central emitter!
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2 + Math.PI / 6;
      const trace = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.012, 2.35),
        matCyanGlow,
      );
      trace.position.set(Math.cos(a) * 1.65, 0.006, Math.sin(a) * 1.45 - 0.15);
      trace.rotation.y = -a + Math.PI / 2;
      g.add(trace);
    }

    const frontLaserBar = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.04, 0.05),
      matCyanGlow,
    );
    frontLaserBar.position.set(0, -0.05, 2.62);
    g.add(mainSlab, frontLaserBar);

    return g;
  }

  // =========================================================================
  // 5 BESPOKE THEMATIC INTER-WORLD TRANSITIONS (No repeated floating rings!)
  // =========================================================================

  // Transition 1 -> 2: Sweeping High-Voltage Copper Feeder Cables & Ceramic Insulators
  [-2.58, 2.58].forEach((cx) => {
    const feederCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx * 1.35, ACT_Y.atelier - 0.15, -0.4),
      new THREE.Vector3(cx * 1.18, ACT_Y.atelier - 2.6, 0.45),
      new THREE.Vector3(cx * 1.04, ACT_Y.atelier - 5.1, 0.88),
      new THREE.Vector3(cx, ACT_Y.drone + 1.95, 0.92),
    ]);
    root.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(feederCurve, 32, 0.045, 10, false),
        matCopper,
      ),
    );
    // Mid-span ceramic insulator cluster
    for (let d = 0; d < 3; d++) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.125, 0.055, 12),
        matCeramic,
      );
      disc.position.set(cx * 1.12, ACT_Y.atelier - 3.2 - d * 0.11, 0.62);
      root.add(disc);
    }
  });

  // Transition 2 -> 3: Twin Precision Borosilicate Biotech Transfer Columns (Cleanroom Gantry)
  const bioColHeight = Math.abs(ACT_Y.drone - ACT_Y.dna) - 0.18;
  const bioColCenterY = (ACT_Y.drone + ACT_Y.dna) * 0.5;
  const matBioGlassLocal = matBioGlass;

  [-3.28, 3.28].forEach((bx, sideIdx) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(bx, bioColCenterY, -1.78);

    // Outer translucent borosilicate containment cylinder + inner pressurized optical core
    const glassTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, bioColHeight, 24),
      matBioGlassLocal,
    );
    const fluidCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, bioColHeight, 12),
      sideIdx === 0 ? matTealGlow : matCyanGlow,
    );
    colGroup.add(glassTube, fluidCore);

    // Twin slim vertical titanium stabilizer rails flanking each glass column
    [-0.19, 0.19].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, bioColHeight, 8),
        matTitanium,
      );
      rail.position.x = rx;
      colGroup.add(rail);
    });

    // 4 Machined titanium bulkhead clamp collars with crisp luminous rings
    [-2.8, -0.95, 0.95, 2.8].forEach((cy) => {
      const clamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.16, 12),
        matSteelDark,
      );
      clamp.position.y = cy;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.018, 8, 20),
        sideIdx === 0 ? matCyanGlow : matTealGlow,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = cy;
      colGroup.add(clamp, ring);
    });

    root.add(colGroup);
  });

  // Transition 3 -> 4: Grounded Carved Sandstone & Gilded Brass Temple Colonnade Gateway
  const colSpanH = Math.abs(ACT_Y.dna - ACT_Y.empires) - 0.24;
  const colSpanCenterY = (ACT_Y.dna + ACT_Y.empires) * 0.5;
  const colonnadeGroup = new THREE.Group();
  colonnadeGroup.position.set(0, colSpanCenterY, -1.92);
  root.add(colonnadeGroup);

  [-3.38, 3.38].forEach((px) => {
    const pilaster = new THREE.Group();
    pilaster.position.x = px;

    // Octagonal carved sandstone column shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, colSpanH, 8),
      matSandstone,
    );
    // Stepped dark sandstone base plinth & upper corbel capital
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.42, 0.76),
      matSandstoneDark,
    );
    plinth.position.y = -colSpanH * 0.5 + 0.21;
    const capital = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.36, 0.78),
      matSandstone,
    );
    capital.position.y = colSpanH * 0.5 - 0.18;
    const capTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.08, 0.84),
      matBrass,
    );
    capTrim.position.y = colSpanH * 0.5 - 0.36;
    pilaster.add(shaft, plinth, capital, capTrim);

    // Sculpted sandstone & gilded brass temple moldings along the shaft
    [-2.1, 0, 2.1].forEach((my) => {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.22, 0.62),
        matSandstoneDark,
      );
      block.position.y = my;
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.31, 0.036, 8, 20),
        matBrass,
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = my + 0.14;
      pilaster.add(block, band);
    });

    colonnadeGroup.add(pilaster);
  });

  // Solid Stepped Carved Sandstone Temple Cornice Lintels anchored directly into both pilasters
  [1.15, -1.35].forEach((ly, tierIdx) => {
    const mainBeam = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.32, 0.56),
      matSandstone,
    );
    mainBeam.position.y = ly;
    const upperStep = new THREE.Mesh(
      new THREE.BoxGeometry(7.45, 0.14, 0.68),
      matSandstoneDark,
    );
    upperStep.position.y = ly + 0.21;
    const brassFrieze = new THREE.Mesh(
      new THREE.BoxGeometry(6.95, 0.065, 0.6),
      matBrass,
    );
    brassFrieze.position.y = ly - 0.13;
    colonnadeGroup.add(mainBeam, upperStep, brassFrieze);

    // Sculpted brass Kalasha crest finials along the upper lintel
    if (tierIdx === 0) {
      [-2.1, -1.05, 0, 1.05, 2.1].forEach((kx) => {
        const finialBase = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 10, 10),
          matBrass,
        );
        finialBase.position.set(kx, ly + 0.35, 0.12);
        const finialTip = new THREE.Mesh(
          new THREE.ConeGeometry(0.052, 0.16, 10),
          matBrass,
        );
        finialTip.position.set(kx, ly + 0.48, 0.12);
        colonnadeGroup.add(finialBase, finialTip);
      });
    }
  });

  // Transition 4 -> 5: Rotating Vertical Machined Brass Torque Drive Shaft & Couplings
  const transitionTorqueShaft = new THREE.Group();
  transitionTorqueShaft.position.set(-2.24, ACT_Y.empires - 3.3, 0.55);
  const mainShaftRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 5.4, 14),
    matBrass,
  );
  transitionTorqueShaft.add(mainShaftRod);
  [-1.6, 0, 1.6].forEach((cy) => {
    const coupler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8),
      matSteelDark,
    );
    coupler.position.y = cy;
    const boltRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.025, 8, 16),
      matCopper,
    );
    boltRing.rotation.x = Math.PI / 2;
    boltRing.position.y = cy;
    transitionTorqueShaft.add(coupler, boltRing);
  });
  root.add(transitionTorqueShaft);

  // Transition 5 -> 6: Glowing Electric-Cyan Fiber-Optic Data Conduits Descending Along Outer Perimeter
  [-4.1, -3.2, 3.2, 4.1].forEach((fx, idx) => {
    const dataCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx * 0.88, ACT_Y.craft - 0.35, -1.2),
      new THREE.Vector3(fx * 0.96, ACT_Y.craft - 2.6, -1.75),
      new THREE.Vector3(fx * 0.92, ACT_Y.craft - 5.1, -1.65),
      new THREE.Vector3(fx * 0.84, ACT_Y.contact + 0.14, -1.45),
    ]);
    root.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(dataCurve, 28, 0.026, 8, false),
        idx === 0 || idx === 3 ? matCyanGlow : matTealGlow,
      ),
    );
  });

  // =========================================================================
  // ACT 1: AEROSPACE & AI ENGINEERING ATELIER (y = 0)
  // Twin Titanium Vault Bulkhead Doors + 14-Blade Cutaway Turbofan + AI LiDAR Pod + Precision Vernier Caliper
  // =========================================================================
  const atelierDeck = createAerospaceBench(ACT_Y.atelier);
  root.add(atelierDeck);

  const monolithGroup = new THREE.Group();
  monolithGroup.position.set(0, 0, -1.15);
  atelierDeck.add(monolithGroup);
  addContactShadow(atelierDeck, 0, -1.15, 4.6, 1.8);

  const monolithPedestal = new THREE.Mesh(
    new RoundedBoxGeometry(3.45, 0.92, 0.95, 2, 0.03),
    matDarkSlate,
  );
  monolithPedestal.position.y = 0.46;
  const monolithCollar = new THREE.Mesh(
    new RoundedBoxGeometry(3.75, 0.1, 1.04, 2, 0.02),
    matBrass,
  );
  monolithCollar.position.y = 0.94;
  monolithGroup.add(monolithPedestal, monolithCollar);

  const monolithBody = new THREE.Mesh(
    new RoundedBoxGeometry(4.24, 2.78, 0.46, 3, 0.04),
    matCarbon,
  );
  monolithBody.position.y = 2.32;
  monolithGroup.add(monolithBody);

  // Sculpted side armor fins & top/bottom sliding vault rails
  [-2.26, 2.26].forEach((fx) => {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.58, 0.62),
      matSteelDark,
    );
    fin.position.set(fx, 2.32, -0.04);
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 2.18, 0.66),
      matCyanGlow,
    );
    rib.position.set(fx * 0.96, 2.32, -0.02);
    monolithGroup.add(fin, rib);
  });

  // Top & bottom hydraulic vault door tracks
  [3.76, 0.91].forEach((ry) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.11, 0.22),
      matSteelDark,
    );
    rail.position.set(0, ry, 0.26);
    monolithGroup.add(rail);
  });

  const topCowl = new THREE.Mesh(
    new THREE.BoxGeometry(3.7, 0.18, 0.56),
    matSteelDark,
  );
  topCowl.position.set(0, 3.9, -0.02);
  monolithGroup.add(topCowl);

  // Laser-etched Titanium Monolith Front Face (unlit crisp display surface)
  let monolithTex = registerTexture(createTitaniumMonolithTexture(renderer, data));
  const monolithFaceMat = createDisplayFaceMaterial(monolithTex);
  const monolithFace = new THREE.Mesh(
    new THREE.PlaneGeometry(4.06, 2.66),
    monolithFaceMat,
  );
  monolithFace.position.set(0, 2.32, 0.236);
  monolithGroup.add(monolithFace);

  // BESPOKE MECHANISM 1: Twin Seamless Titanium Armored Vault Doors sliding outward on scroll!
  function createVaultDoor(side: -1 | 1): THREE.Group {
    const door = new THREE.Group();
    door.position.set(side * 1.07, 2.32, 0.31);

    const panel = new THREE.Mesh(
      new RoundedBoxGeometry(2.16, 2.74, 0.085, 2, 0.022),
      matSteelDark,
    );
    const inset = new THREE.Mesh(
      new RoundedBoxGeometry(1.82, 2.34, 0.098, 2, 0.02),
      matCarbon,
    );
    const seamGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 2.52, 0.112),
      matTealGlow,
    );
    seamGlow.position.x = -side * 0.99;

    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.72, 16),
      matKnurledBrass,
    );
    handleBar.position.set(-side * 0.82, 0, 0.085);
    [-0.28, 0.28].forEach((hy) => {
      const standoff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.07, 10),
        matTitanium,
      );
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(-side * 0.82, hy, 0.055);
      door.add(standoff);
    });
    addHexBolts(
      door,
      [
        [-0.92, 1.2, 0.05],
        [0.92, 1.2, 0.05],
        [-0.92, -1.2, 0.05],
        [0.92, -1.2, 0.05],
      ],
      matTitanium,
    );

    // Overlapping center astragal locking flange on right door so closed seam is 100% light-tight
    if (side === 1) {
      const astragal = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 2.68, 0.032),
        matSteelDark,
      );
      astragal.position.set(-1.08, 0, 0.054);
      const astragalTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 2.58, 0.014),
        matBrass,
      );
      astragalTrim.position.set(-1.08, 0, 0.072);
      door.add(astragal, astragalTrim);
    }

    // Angled armored titanium chevron ribs
    [-0.68, 0.68].forEach((cy) => {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.065, 0.112),
        matTitanium,
      );
      rib.position.set(side * 0.06, cy, 0.02);
      rib.rotation.z = side * (cy > 0 ? -0.16 : 0.16);
      door.add(rib);
    });

    door.add(panel, inset, seamGlow, handleBar);
    return door;
  }

  const vaultDoorL = createVaultDoor(-1);
  const vaultDoorR = createVaultDoor(1);
  monolithGroup.add(vaultDoorL, vaultDoorR);

  // Left Sculpture: Cutaway Spun-Metal Bellmouth Axial Turbofan Engine
  const turbineStand = new THREE.Group();
  turbineStand.position.set(-2.26, 0, 1.18);
  turbineStand.rotation.y = 0.42;
  turbineStand.scale.setScalar(0.88);
  atelierDeck.add(turbineStand);
  addContactShadow(atelierDeck, -2.26, 1.18, 1.9, 1.6);

  const turbBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.22, 0.34, 0.96, 2, 0.03),
    matDarkSlate,
  );
  turbBase.position.y = 0.17;
  const turbPillarL = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.74, 0.46, 2, 0.02),
    matSteelDark,
  );
  turbPillarL.position.set(-0.48, 0.68, 0);
  const turbPillarR = turbPillarL.clone();
  turbPillarR.position.x = 0.48;
  turbineStand.add(turbBase, turbPillarL, turbPillarR);
  addHexBolts(
    turbineStand,
    [
      [-0.5, 0.35, 0.36],
      [0.5, 0.35, 0.36],
      [-0.5, 0.35, -0.36],
      [0.5, 0.35, -0.36],
    ],
    matBrass,
    0,
  );

  // Spun Lathe bellmouth intake shroud + copper stator collar + aft exhaust cone
  const shroudProfile = [
    new THREE.Vector2(0.62, -0.44),
    new THREE.Vector2(0.68, -0.25),
    new THREE.Vector2(0.71, 0.18),
    new THREE.Vector2(0.74, 0.38),
    new THREE.Vector2(0.66, 0.42),
    new THREE.Vector2(0.61, 0.34),
    new THREE.Vector2(0.62, -0.44),
  ];
  const shroudRing = new THREE.Mesh(
    new THREE.LatheGeometry(shroudProfile, 36),
    matTitanium,
  );
  shroudRing.rotation.x = Math.PI / 2;
  shroudRing.position.y = 1.16;

  const copperStator = new THREE.Mesh(
    new THREE.TorusGeometry(0.69, 0.052, 14, 40),
    matCopper,
  );
  copperStator.position.set(0, 1.16, 0.39);

  const aftNozzle = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.048, 12, 36),
    matSteelDark,
  );
  aftNozzle.position.set(0, 1.16, -0.42);

  const combustorGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.032, 10, 28),
    matCyanGlow,
  );
  combustorGlow.position.set(0, 1.16, -0.18);
  turbineStand.add(shroudRing, copperStator, aftNozzle, combustorGlow);

  // 12 Hex Flange Bolts around intake lip
  for (let rv = 0; rv < 12; rv++) {
    const ang = (rv / 12) * Math.PI * 2;
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.055, 6),
      matBrass,
    );
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(ang) * 0.69, 1.16 + Math.sin(ang) * 0.69, 0.44);
    turbineStand.add(bolt);
  }

  // 14-Blade Contoured Airfoil Compressor Rotor + Parabolic Spinner Nose
  const turbineRotor = new THREE.Group();
  turbineRotor.position.set(0, 1.16, 0.12);
  const spinnerPts: THREE.Vector2[] = [];
  for (let s = 0; s <= 12; s++) {
    const t = s / 12;
    spinnerPts.push(new THREE.Vector2(Math.sin((1 - t) * Math.PI * 0.5) * 0.21, t * 0.48 - 0.1));
  }
  const hubCone = new THREE.Mesh(
    new THREE.LatheGeometry(spinnerPts, 28),
    matBrass,
  );
  hubCone.rotation.x = Math.PI / 2;
  hubCone.position.z = 0.06;
  const spinnerTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 14, 14),
    matTitanium,
  );
  spinnerTip.position.z = 0.43;
  turbineRotor.add(hubCone, spinnerTip);

  const bladeGeo = createAirfoilBladeGeometry(0.54, 0.11);
  for (let b = 0; b < 14; b++) {
    const ang = (b / 14) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = ang;
    const blade = new THREE.Mesh(bladeGeo, b % 2 === 0 ? matTitanium : matSteelDark);
    blade.position.y = 0.12;
    blade.rotation.y = 0.46;
    bladeHolder.add(blade);
    turbineRotor.add(bladeHolder);
  }
  turbineStand.add(turbineRotor);

  let turbPlateTex = registerTexture(
    createEngravedPlateTexture(
      renderer,
      'MECHANICAL CORE',
      'UCEK MECH · 7.2',
      '#5ab9fc',
      384,
      128,
    ),
  );
  const turbPlateMat = createDisplayFaceMaterial(turbPlateTex);
  const turbPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.32),
    turbPlateMat,
  );
  turbPlate.position.set(0, 0.18, 0.486);
  turbineStand.add(turbPlate);

  // Right Sculpture: Optical Quartz AI Compute Pod + Spinning Top LiDAR Turret
  const aiPod = new THREE.Group();
  aiPod.position.set(2.26, 0, 1.18);
  aiPod.rotation.y = -0.42;
  aiPod.scale.setScalar(0.88);
  atelierDeck.add(aiPod);
  addContactShadow(atelierDeck, 2.26, 1.18, 1.85, 1.6);

  const podBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.74, 0.32, 6),
    matDarkSlate,
  );
  podBase.position.y = 0.16;
  const podCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.64, 0.18, 6),
    matTitanium,
  );
  podCap.position.y = 1.78;
  aiPod.add(podBase, podCap);

  // 3 Structural Machined Tie-Rods + Brass Collar Nuts + Quartz Core Containment Shell
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * 0.54;
    const pz = Math.sin(a) * 0.54;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 1.44, 12),
      matSteelDark,
    );
    pillar.position.set(px, 1.02, pz);
    const nutBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.078, 0.08, 6),
      matBrass,
    );
    nutBot.position.set(px, 0.34, pz);
    const nutTop = nutBot.clone();
    nutTop.position.y = 1.66;
    aiPod.add(pillar, nutBot, nutTop);
  }
  [0.62, 1.42].forEach((cy) => {
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.024, 12, 36),
      matCopper,
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = cy;
    aiPod.add(coil);
  });

  const aiCorePrism = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    matCyanGlow,
  );
  aiCorePrism.position.y = 1.04;
  const aiCoreGlassShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    matCrystalGlass,
  );
  aiCoreGlassShell.position.y = 1.04;
  aiPod.add(aiCorePrism, aiCoreGlassShell);

  const aiGyroOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.024, 10, 32),
    matBrass,
  );
  aiGyroOuter.position.y = 1.04;
  aiGyroOuter.rotation.x = Math.PI / 2.6;
  const aiGyroInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.018, 10, 32),
    matTealGlow,
  );
  aiGyroInner.position.y = 1.04;
  aiGyroInner.rotation.y = Math.PI / 3;
  aiPod.add(aiGyroOuter, aiGyroInner);

  // Spinning Robotics LiDAR Sensor Dome atop AI Pod
  const lidarTurret = new THREE.Group();
  lidarTurret.position.set(0, 2.02, 0);
  const lidarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.28, 16),
    matCarbon,
  );
  const lidarVisor = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.16),
    matTealGlow,
  );
  lidarVisor.position.set(0, 0.02, 0.18);
  const lidarCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.06, 16),
    matBrass,
  );
  lidarCap.position.y = 0.17;
  lidarTurret.add(lidarBody, lidarVisor, lidarCap);
  aiPod.add(lidarTurret);

  let aiPlateTex = registerTexture(
    createEngravedPlateTexture(
      renderer,
      'AI & DATA SCIENCE',
      'IIT MADRAS · 8.2',
      '#2dd4bf',
      384,
      128,
    ),
  );
  const aiPlateMat = createDisplayFaceMaterial(aiPlateTex);
  const aiPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.32),
    aiPlateMat,
  );
  aiPlate.position.set(0, 0.2, 0.77);
  aiPod.add(aiPlate);

  // Precision Vernier Caliper with Etched Millimeter Ruler, Beveled Knife Jaws & Knurled Thumbwheel
  const caliperGroup = new THREE.Group();
  caliperGroup.position.set(0, 0.24, 2.08);
  caliperGroup.rotation.set(-0.34, 0.06, 0);
  atelierDeck.add(caliperGroup);
  addContactShadow(atelierDeck, 0, 2.08, 2.3, 0.8);

  const caliperStand = new THREE.Mesh(
    new RoundedBoxGeometry(1.98, 0.14, 0.42, 2, 0.025),
    matDarkSlate,
  );
  caliperStand.position.y = -0.16;
  const caliperBeam = new THREE.Mesh(
    new RoundedBoxGeometry(1.86, 0.13, 0.044, 2, 0.009),
    matSteelDark,
  );
  caliperBeam.position.set(0, 0.14, 0);
  const caliperScalePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.11),
    matVernierScale,
  );
  caliperScalePlate.position.set(0.02, 0.14, 0.024);

  const depthProbe = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.022, 0.012),
    matTitanium,
  );
  depthProbe.position.set(0.98, 0.14, -0.015);

  const fixedJaw = new THREE.Mesh(
    createCaliperJawGeometry(0.4, 1),
    matSteelDark,
  );
  fixedJaw.position.set(-0.92, 0.11, 0);

  const slideCarriage = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.21, 0.088, 2, 0.014),
    matCopper,
  );
  slideCarriage.position.set(-0.18, 0.14, 0.01);

  const movingJaw = new THREE.Mesh(
    createCaliperJawGeometry(0.4, -1),
    matCopper,
  );
  movingJaw.position.set(-0.32, 0.11, 0);

  const thumbWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.08, 24),
    matKnurledBrass,
  );
  thumbWheel.rotation.x = Math.PI / 2;
  thumbWheel.position.set(0.06, 0.02, 0.042);

  const lockScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.07, 16),
    matKnurledBrass,
  );
  lockScrew.position.set(-0.18, 0.27, 0.01);

  caliperGroup.add(
    caliperStand,
    caliperBeam,
    caliperScalePlate,
    depthProbe,
    fixedJaw,
    slideCarriage,
    movingJaw,
    thumbWheel,
    lockScrew,
  );

  // =========================================================================
  // ACT 2: AUTONOMOUS EMI POWER-HARVESTING DRONE SUBSTATION (y = -16)
  // Overhead Industrial Blueprint Roller Drum Curtain + 16-Part Quadcopter + X-Braced Lattice Pylons + Finned Cabinets
  // =========================================================================
  const droneDeck = createSubstationGrid(ACT_Y.drone);
  root.add(droneDeck);

  // BESPOKE MECHANISM 2: Overhead Steel Blueprint Roller Drum Curtain!
  const shroudGroup = new THREE.Group();
  shroudGroup.position.set(0, 3.02, -1.45);
  droneDeck.add(shroudGroup);

  // Heavy overhead industrial roller drum + brass bearings + steel gantry trusses
  const droneRollerDrum = new THREE.Group();
  droneRollerDrum.position.set(0, 1.44, 0.2);
  const drumCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 4.92, 20),
    matSteelDark,
  );
  drumCylinder.rotation.z = Math.PI / 2;
  droneRollerDrum.add(drumCylinder);
  [-2.34, 2.34].forEach((bx) => {
    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16),
      matBrass,
    );
    endCap.rotation.z = Math.PI / 2;
    endCap.position.x = bx;
    droneRollerDrum.add(endCap);
  });
  shroudGroup.add(droneRollerDrum);

  // Top-anchored curtain scale pivot so blueprint sheet physically unrolls downward!
  const droneCurtainPivot = new THREE.Group();
  droneCurtainPivot.position.set(0, 1.36, 0.0);
  shroudGroup.add(droneCurtainPivot);

  let droneShroudTex = registerTexture(createDroneShroudTexture(renderer, data));
  const curvedShroud = createCurvedSurfaceMesh(4.55, 2.72, 6.4, droneShroudTex, 0.72);
  curvedShroud.position.y = -1.36;
  droneCurtainPivot.add(curvedShroud);

  // Weighted brushed-brass bottom hem bar riding smoothly at the trailing edge of the unrolling blueprint
  const droneHemBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 4.62, 14),
    matBrass,
  );
  droneHemBar.rotation.z = Math.PI / 2;
  droneHemBar.position.set(0, -1.36, 0.18);
  shroudGroup.add(droneHemBar);

  // Heavy industrial steel gantry legs bolting the overhead roller drum down to the substation deck
  [-2.38, 2.38].forEach((tx) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 4.46, 0.18),
      matSteelDark,
    );
    leg.position.set(tx, -0.78, 0.2);
    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.12, 0.4),
      matBrass,
    );
    flange.position.set(tx, -2.96, 0.2);
    shroudGroup.add(leg, flange);
  });

  // Enhanced Twin Steel Lattice High-Voltage Transmission Pylons (with diagonal X-braces + 5 ceramic discs)
  function createTransmissionPylon(xPos: number): THREE.Group {
    const pylon = new THREE.Group();
    pylon.position.set(xPos, 0, 0.92);

    const legGeo = new THREE.CylinderGeometry(0.032, 0.044, 2.08, 8);
    const corners: [number, number][] = [
      [-0.25, -0.25],
      [0.25, -0.25],
      [-0.25, 0.25],
      [0.25, 0.25],
    ];
    corners.forEach(([cx, cz]) => {
      const leg = new THREE.Mesh(legGeo, matSteelDark);
      leg.position.set(cx * 0.65, 1.02, cz * 0.65);
      leg.rotation.z = cx > 0 ? 0.09 : -0.09;
      leg.rotation.x = cz > 0 ? -0.09 : 0.09;
      pylon.add(leg);
    });

    [0.42, 0.92, 1.42, 1.9].forEach((hy, idx) => {
      const span = 0.54 - idx * 0.06;
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(span, 0.038, span),
        matSteelDark,
      );
      brace.position.y = hy;
      pylon.add(brace);

      // Front diagonal X-bracing struts
      if (idx < 3) {
        const xDiag1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.56, 0.022),
          matTitanium,
        );
        xDiag1.position.set(0, hy + 0.25, span * 0.45);
        xDiag1.rotation.z = 0.62;
        const xDiag2 = xDiag1.clone();
        xDiag2.rotation.z = -0.62;
        pylon.add(xDiag1, xDiag2);
      }
    });

    const dir = xPos < 0 ? 1 : -1;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.065, 0.09),
      matTitanium,
    );
    arm.position.set(dir * 0.28, 1.92, 0);
    pylon.add(arm);

    const insulatorString = new THREE.Mesh(
      createInsulatorGeometry(6, 0.42),
      matCeramic,
    );
    insulatorString.position.set(dir * 0.44, 1.48, 0);
    pylon.add(insulatorString);

    return pylon;
  }

  droneDeck.add(createTransmissionPylon(-2.58));
  droneDeck.add(createTransmissionPylon(2.58));

  // High-Voltage Copper Transmission Wire
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.14, 1.52, 0.92),
    new THREE.Vector3(-1.05, 1.44, 0.92),
    new THREE.Vector3(0.0, 1.4, 0.92),
    new THREE.Vector3(1.05, 1.44, 0.92),
    new THREE.Vector3(2.14, 1.52, 0.92),
  ]);
  droneDeck.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(wireCurve, 44, 0.038, 12, false),
      matCopper,
    ),
  );

  // Autoclave Carbon-Composite Autonomous EMI Power-Harvesting Quadcopter Drone
  const droneGroup = new THREE.Group();
  droneGroup.position.set(0, 0.92, 0.92);
  droneDeck.add(droneGroup);

  const droneBody = new THREE.Mesh(
    createDroneChassisGeometry(),
    matCarbon,
  );
  const droneCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.3, 0.13, 8),
    matTitanium,
  );
  droneCanopy.position.y = 0.14;
  const droneBattery = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.14, 0.3, 2, 0.025),
    matSteelDark,
  );
  droneBattery.position.y = -0.15;
  const droneBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.04, 0.06),
    matTealGlow,
  );
  droneBeacon.position.set(0, 0.02, 0.3);

  // Front Optical Camera Gimbal Pod
  const gimbalHousing = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 14),
    matDarkSlate,
  );
  gimbalHousing.position.set(0, -0.14, 0.28);
  const gimbalLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14),
    matCyanGlow,
  );
  gimbalLens.rotation.x = Math.PI / 2;
  gimbalLens.position.set(0, -0.14, 0.37);

  // Top GPS Telemetry Puck Mast
  const gpsStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.18, 8),
    matTitanium,
  );
  gpsStem.position.set(0.22, 0.22, -0.14);
  const gpsPuck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.035, 14),
    matBrass,
  );
  gpsPuck.position.set(0.22, 0.32, -0.14);

  // Dual Carbon Landing Skids
  [-0.32, 0.32].forEach((sx) => {
    const skid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.78, 8),
      matCarbon,
    );
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.34, 0);
    [-0.18, 0.18].forEach((sz) => {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8),
        matSteelDark,
      );
      strut.position.set(sx * 0.85, -0.22, sz);
      strut.rotation.z = sx > 0 ? -0.28 : 0.28;
      droneGroup.add(strut);
    });
    droneGroup.add(skid);
  });

  droneGroup.add(
    droneBody,
    droneCanopy,
    droneBattery,
    droneBeacon,
    gimbalHousing,
    gimbalLens,
    gpsStem,
    gpsPuck,
  );

  // Copper EMI Induction Gripper Claws clamping around the high-voltage wire
  const gripperMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.36, 12),
    matTitanium,
  );
  gripperMast.position.y = 0.3;
  const emiCoilCore = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.048, 12, 24),
    matCopper,
  );
  emiCoilCore.rotation.y = Math.PI / 2;
  emiCoilCore.position.y = 0.48;
  droneGroup.add(gripperMast, emiCoilCore);

  [-0.145, 0.145].forEach((gx) => {
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.26), matBrass);
    jaw.position.set(gx, 0.48, 0);
    droneGroup.add(jaw);
  });

  // 4 Carbon X-Arms + Copper Motors + Navigation LEDs + Spinning Propellers
  const dronePropellers: THREE.Group[] = [];
  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach(
    (ang, idx) => {
      const armLen = 0.75;
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, armLen, 10),
        matCarbon,
      );
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = -ang;
      arm.position.set(
        Math.cos(ang) * armLen * 0.5,
        0.03,
        Math.sin(ang) * armLen * 0.5,
      );
      droneGroup.add(arm);

      const mx = Math.cos(ang) * armLen;
      const mz = Math.sin(ang) * armLen;
      const motor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.092, 0.12, 14),
        matCopper,
      );
      motor.position.set(mx, 0.08, mz);

      const navLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        idx < 2 ? matGreenLed : matRedLed,
      );
      navLed.position.set(mx, 0.01, mz);
      droneGroup.add(motor, navLed);

      const rotor = new THREE.Group();
      rotor.position.set(mx, 0.155, mz);
      const bladePairA = new THREE.Mesh(
        new RoundedBoxGeometry(0.58, 0.012, 0.056, 1, 0.005),
        matTitanium,
      );
      bladePairA.rotation.x = 0.12;
      const propHub = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.065, 14),
        matBrass,
      );
      propHub.position.y = 0.028;
      rotor.add(bladePairA, propHub);
      const propRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.31, 0.011, 8, 28),
        matTealGlow,
      );
      propRing.rotation.x = Math.PI / 2;
      rotor.add(propRing);
      droneGroup.add(rotor);
      dronePropellers.push(rotor);
    },
  );

  // 3 Pulsing Cyan/Teal EMI Flux Rings around the wire
  const emiFieldRings: THREE.Mesh[] = [];
  [-0.56, 0, 0.56].forEach((fx, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 + (i === 1 ? 0.08 : 0), 0.017, 10, 32),
      i === 1 ? matCyanGlow : matTealGlow,
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(fx, 1.4, 0.92);
    droneDeck.add(ring);
    emiFieldRings.push(ring);
  });

  // Enhanced Flanking Substation Transformer Cabinets (Cooling Radiator Fins + HV Porcelain Bushings)
  const transformerSpecs: [number, string, string, string][] = [
    [-1.74, 'NATIONAL SYMPOSIUM', 'TORQUE 2K25 · UCEK', '#2dd4bf'],
    [1.74, 'SOLE DEVELOPER', 'CLUB APEX PLATFORM', '#fbbf24'],
  ];
  const substationPlates: {
    mat: THREE.MeshBasicMaterial;
    tex: THREE.CanvasTexture;
    topL: string;
    mainL: string;
    color: string;
  }[] = [];
  transformerSpecs.forEach(([tx, topL, mainL, color]) => {
    const cab = new THREE.Group();
    cab.position.set(tx, 0, 2.15);
    addContactShadow(droneDeck, tx, 2.15, 2.0, 1.0);
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(1.56, 0.58, 0.56, 2, 0.025),
      matDarkSlate,
    );
    body.position.y = 0.29;
    const cap = new THREE.Mesh(
      new RoundedBoxGeometry(1.64, 0.065, 0.62, 2, 0.018),
      matBrass,
    );
    cap.position.y = 0.6;

    // Side cooling fins
    [-0.81, 0.81].forEach((fx) => {
      for (let f = -1; f <= 1; f++) {
        const fin = new THREE.Mesh(
          new RoundedBoxGeometry(0.05, 0.44, 0.06, 1, 0.01),
          matSteelDark,
        );
        fin.position.set(fx, 0.3, f * 0.16);
        cab.add(fin);
      }
    });

    // Twin HV multi-shed porcelain bushings
    [-0.42, 0.42].forEach((bx) => {
      const bushing = new THREE.Mesh(
        createInsulatorGeometry(3, 0.24),
        matCeramic,
      );
      bushing.position.set(bx, 0.63, -0.08);
      const terminal = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 12, 12),
        matCopper,
      );
      terminal.position.set(bx, 0.89, -0.08);
      cab.add(bushing, terminal);
    });

    const tex = registerTexture(
      createEngravedPlateTexture(renderer, topL, mainL, color, 420, 140),
    );
    const plateMat = createDisplayFaceMaterial(tex);
    substationPlates.push({ mat: plateMat, tex, topL, mainL, color });
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.44),
      plateMat,
    );
    plate.position.set(0, 0.3, 0.285);
    cab.add(body, cap, plate);
    droneDeck.add(cab);
  });

  // =========================================================================
  // ACT 3: HELIXTRACE HUMAN DNA & ML BIO-SEQUENCER CHAMBER (y = -17.2)
  // Telescoping Cylindrical Bio-Shutters + Monumental DNA Helix + Reagent Vials + 3D Compound Microscope
  // =========================================================================
  const dnaDeck = createCleanroomLabDeck(ACT_Y.dna);
  root.add(dnaDeck);

  const chamberGroup = new THREE.Group();
  chamberGroup.position.set(1.15, 2.08, -0.9);
  chamberGroup.rotation.y = -0.1;
  dnaDeck.add(chamberGroup);

  let bioChamberTex = registerTexture(createBioChamberTexture(renderer, data));
  const curvedChamber = createCurvedSurfaceMesh(3.85, 2.58, 5.2, bioChamberTex, 0.72);
  chamberGroup.add(curvedChamber);

  // BESPOKE MECHANISM 3: Telescoping Cylindrical Anodized Titanium Containment Shutters!
  const matBioShutter = new THREE.MeshStandardMaterial({
    color: 0x162030,
    roughness: 0.46,
    metalness: 0.52,
    envMapIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  const bioShutterTop = createCurvedShutterMesh(3.92, 1.16, 5.2, matBioShutter, 0.08);
  bioShutterTop.position.y = 0.72;
  const bioShutterBot = createCurvedShutterMesh(3.92, 1.16, 5.2, matBioShutter, 0.08);
  bioShutterBot.position.y = -0.72;
  chamberGroup.add(bioShutterTop, bioShutterBot);

  // Glowing cyan pressure seal rails attached to the leading edge of each shutter
  const flangeCurvePts: THREE.Vector3[] = [];
  const flRadius = 5.22;
  const flSpan = 3.96 / flRadius;
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI - flSpan / 2 + (i / 20) * flSpan;
    flangeCurvePts.push(
      new THREE.Vector3(
        -Math.sin(a) * flRadius,
        0,
        Math.cos(a) * flRadius + flRadius + 0.09,
      ),
    );
  }
  const flangeCurve = new THREE.CatmullRomCurve3(flangeCurvePts);
  const topFlange = new THREE.Mesh(
    new THREE.TubeGeometry(flangeCurve, 24, 0.052, 10, false),
    matCyanGlow,
  );
  topFlange.position.y = 1.32;
  const botFlange = topFlange.clone();
  botFlange.position.y = -1.32;
  chamberGroup.add(topFlange, botFlange);

  const chamberBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.98, 0.72, 24),
    matDarkSlate,
  );
  chamberBase.position.set(0, -1.72, -0.2);
  chamberGroup.add(chamberBase);

  // Monumental 3D Rotating DNA Double Helix (Left Side)
  const dnaPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.88, 0.26, 24),
    matDarkSlate,
  );
  dnaPlinth.position.set(-2.05, 0.13, 0.55);
  const dnaPlinthGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.028, 10, 36),
    matCyanGlow,
  );
  dnaPlinthGlow.rotation.x = Math.PI / 2;
  dnaPlinthGlow.position.set(-2.05, 0.26, 0.55);
  dnaDeck.add(dnaPlinth, dnaPlinthGlow);

  const dnaHelixGroup = createDnaHelixAssembly(
    3.15,
    0.55,
    2.1,
    16,
    matCyanGlow,
    matCopper,
    [matCyanGlow, matAmberGlow, matTealGlow, matCobaltGlow],
    matBrass,
  );
  dnaHelixGroup.position.set(-2.05, 0.32, 0.55);
  dnaDeck.add(dnaHelixGroup);

  // Borosilicate Lathe-Turned Reagent Vials Rack with Tapered Necks & Aluminium Crimp Caps
  const vialRack = new THREE.Group();
  vialRack.position.set(-1.32, 0, 2.08);
  vialRack.rotation.y = 0.28;
  dnaDeck.add(vialRack);
  addContactShadow(dnaDeck, -1.32, 2.08, 1.35, 0.65);

  const rackBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.06, 0.12, 0.38, 2, 0.022),
    matTitanium,
  );
  rackBase.position.y = 0.06;
  const rackTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.06, 0.04, 0.38, 2, 0.012),
    matBrass,
  );
  rackTop.position.y = 0.44;
  vialRack.add(rackBase, rackTop);

  const vialProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.058, 0.015),
    new THREE.Vector2(0.068, 0.06),
    new THREE.Vector2(0.068, 0.56),
    new THREE.Vector2(0.044, 0.63),
    new THREE.Vector2(0.044, 0.69),
    new THREE.Vector2(0.056, 0.7),
  ];
  const vialGeo = new THREE.LatheGeometry(vialProfile, 24);
  const vialBubbles: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[] = [];
  const bubbleGeo = new THREE.SphereGeometry(0.015, 8, 8);
  [matCyanGlow, matTealGlow, matAmberGlow, matCobaltGlow].forEach((lMat, i) => {
    const vx = -0.36 + i * 0.24;
    const tube = new THREE.Mesh(vialGeo, matVialGlass);
    tube.position.set(vx, 0.08, 0);
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.28 + (i % 2) * 0.1, 14),
      lMat,
    );
    liquid.position.set(vx, 0.24, 0);
    const crimpCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.06, 16),
      matTitanium,
    );
    crimpCollar.position.set(vx, 0.78, 0);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.045, 16),
      matSteelDark,
    );
    cap.position.set(vx, 0.82, 0);
    vialRack.add(tube, liquid, crimpCollar, cap);

    const bubble = new THREE.Mesh(bubbleGeo, matCeramic);
    bubble.position.set(vx, 0.2, 0);
    vialRack.add(bubble);
    vialBubbles.push({
      mesh: bubble,
      baseY: 0.14,
      speed: 0.48 + i * 0.09,
      phase: i * 1.4,
    });
  });

  // C-Arm Optical Laboratory Compound Microscope (Right Foreground)
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(2.05, 0, 2.02);
  scopeGroup.rotation.y = -0.48;
  scopeGroup.scale.setScalar(0.95);
  dnaDeck.add(scopeGroup);
  addContactShadow(dnaDeck, 2.05, 2.02, 1.15, 1.25);

  const scopeBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.14, 0.92, 2, 0.025),
    matDarkSlate,
  );
  scopeBase.position.y = 0.07;
  const condenserGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.06, 20),
    matCyanGlow,
  );
  condenserGlow.position.set(0, 0.17, 0.14);
  const scopeArm = new THREE.Mesh(
    createMicroscopeArmGeometry(),
    matTitanium,
  );
  scopeArm.position.set(0, 0.62, -0.34);
  const scopeStage = new THREE.Mesh(
    new RoundedBoxGeometry(0.62, 0.05, 0.56, 2, 0.012),
    matCarbon,
  );
  scopeStage.position.set(0, 0.56, 0.08);
  const slideGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.018, 0.14),
    matVialGlass,
  );
  slideGlass.position.set(0, 0.595, 0.12);
  const specimenSpot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.012, 16),
    matTealGlow,
  );
  specimenSpot.position.set(0, 0.605, 0.12);
  const turretHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.12, 20),
    matBrass,
  );
  turretHead.position.set(0, 0.98, 0.12);
  [-0.1, 0, 0.1].forEach((ox, idx) => {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.026, 0.18 + (idx === 1 ? 0.06 : 0), 14),
      idx === 1 ? matCopper : matSteelDark,
    );
    lens.position.set(ox, 0.84, 0.12 + (idx === 1 ? 0.04 : -0.02));
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.006, 8, 16),
      idx === 1 ? matBrass : matCyanGlow,
    );
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.set(ox, 0.77 - (idx === 1 ? 0.02 : 0), lens.position.z);
    scopeGroup.add(lens, lensRing);
  });
  const ocularTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.086, 0.58, 20),
    matTitanium,
  );
  ocularTube.position.set(0, 1.32, -0.02);
  ocularTube.rotation.x = -0.52;
  const eyeCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.068, 0.08, 18),
    matSteelDark,
  );
  eyeCup.position.set(0, 1.57, -0.17);
  eyeCup.rotation.x = -0.52;
  const focusKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.34, 24),
    matKnurledBrass,
  );
  focusKnob.rotation.z = Math.PI / 2;
  focusKnob.position.set(0, 0.38, -0.34);
  scopeGroup.add(
    scopeBase,
    condenserGlow,
    scopeArm,
    scopeStage,
    slideGlass,
    specimenSpot,
    turretHead,
    ocularTube,
    eyeCup,
    focusKnob,
  );

  // Compact 3D Neural ML Synaptic Lattice beside the DNA Helix
  const neuralNodes: THREE.Mesh[] = [];
  const nodePositions = [
    new THREE.Vector3(-1.18, 0.92, 1.05),
    new THREE.Vector3(-0.92, 1.38, 1.22),
    new THREE.Vector3(-1.22, 1.88, 1.08),
    new THREE.Vector3(-0.92, 2.32, 0.95),
    new THREE.Vector3(-0.82, 1.15, 0.92),
    new THREE.Vector3(-0.8, 1.82, 1.15),
  ];
  const nodeGeo = new THREE.OctahedronGeometry(0.068, 0);
  nodePositions.forEach((pos, idx) => {
    const node = new THREE.Mesh(nodeGeo, idx % 2 === 0 ? matCyanGlow : matAmberGlow);
    node.position.copy(pos);
    dnaDeck.add(node);
    neuralNodes.push(node);
  });
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [1, 4],
    [4, 5],
    [2, 5],
    [3, 5],
  ].forEach(([a, b]) => {
    const curve = new THREE.LineCurve3(nodePositions[a], nodePositions[b]);
    dnaDeck.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 4, 0.012, 6, false), matBrass),
    );
  });

  // =========================================================================
  // ACT 4: INDIAN IMPERIAL SANCTUARY, ROYAL LINEAGE & CLASSICAL SANSKRIT (y = -48)
  // Physically Unrolling Royal Copper-Plate & Sanskrit Scroll + Temple Torana + 16-Spoke Chakra + Fort + Brass Diyas
  // =========================================================================
  const empiresDeck = createTempleCourtyard(ACT_Y.empires);
  root.add(empiresDeck);

  const toranaGroup = new THREE.Group();
  toranaGroup.position.set(0, 0, -1.0);
  empiresDeck.add(toranaGroup);

  // Twin Lathe-Turned Fluted Sandstone Stambha Temple Columns supporting the Torana Arch
  [-2.32, 2.32].forEach((px) => {
    const plinth = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 0.36, 0.62, 2, 0.025),
      matSandstoneDark,
    );
    plinth.position.set(px, 0.18, 0);
    const subPlinth = new THREE.Mesh(
      new RoundedBoxGeometry(0.48, 0.16, 0.48, 2, 0.02),
      matBrass,
    );
    subPlinth.position.set(px, 0.42, 0);
    const shaft = new THREE.Mesh(
      createStambhaShaftGeometry(3.16),
      matSandstone,
    );
    shaft.position.set(px, 2.02, 0);
    const midBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.036, 12, 24),
      matBrass,
    );
    midBand.rotation.x = Math.PI / 2;
    midBand.position.set(px, 2.02, 0);
    const capital = new THREE.Mesh(
      new RoundedBoxGeometry(0.58, 0.24, 0.58, 2, 0.025),
      matBrass,
    );
    capital.position.set(px, 3.68, 0);
    toranaGroup.add(plinth, subPlinth, shaft, midBand, capital);
  });

  // Gilded Torana Lintel Beam, Lotus Medallions & Ornate Crown Arch
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(5.32, 0.24, 0.44),
    matSandstone,
  );
  lintel.position.set(0, 3.9, 0);
  const lintelTrim = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.06, 0.48),
    matBrass,
  );
  lintelTrim.position.set(0, 4.04, 0);
  const crownArch = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.075, 12, 40, Math.PI),
    matBrass,
  );
  crownArch.scale.set(1.12, 0.56, 1);
  crownArch.position.set(0, 3.94, 0.05);
  const kalasha = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 16),
    matAmberGlow,
  );
  kalasha.position.set(0, 4.88, 0.05);
  const kalashaSpire = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.24, 12),
    matBrass,
  );
  kalashaSpire.position.set(0, 5.1, 0.05);
  toranaGroup.add(lintel, lintelTrim, crownArch, kalasha, kalashaSpire);

  // BESPOKE MECHANISM 4: REAL Physically Unrolling Royal Copper-Plate & Sanskrit Scroll!
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(0, 2.22, 0.0);
  toranaGroup.add(scrollGroup);

  const royalScrollPivot = new THREE.Group();
  scrollGroup.add(royalScrollPivot);

  let royalScrollTex = registerTexture(createRoyalCharterScrollTexture(renderer, data));
  const curvedScroll = createCurvedSurfaceMesh(3.96, 2.64, 7.6, royalScrollTex, 0.72);
  royalScrollPivot.add(curvedScroll);

  function createRoyalScrollRoller(): THREE.Group {
    const rollerGrp = new THREE.Group();
    const goldShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 2.94, 18),
      matBrass,
    );
    // Thick rolled parchment spool sleeve around the gold roller shaft
    const parchmentSpool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 2.64, 18),
      matParchmentRoll,
    );
    // Carved bronze collars at top and bottom of spool
    [-1.33, 1.33].forEach((cy) => {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.165, 0.08, 18),
        matBrass,
      );
      collar.position.y = cy;
      rollerGrp.add(collar);
    });
    const finialTop = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), matCopper);
    finialTop.position.y = 1.54;
    const finialBot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), matCopper);
    finialBot.position.y = -1.54;
    // Vertical brass flutes so roller rotation is visibly readable as it unrolls!
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2;
      const flute = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 2.6, 0.022),
        matBrass,
      );
      flute.position.set(Math.cos(a) * 0.148, 0, Math.sin(a) * 0.148);
      rollerGrp.add(flute);
    }
    rollerGrp.add(goldShaft, parchmentSpool, finialTop, finialBot);
    return rollerGrp;
  }

  const scrollRollerL = createRoyalScrollRoller();
  const scrollRollerR = createRoyalScrollRoller();
  scrollGroup.add(scrollRollerL, scrollRollerR);

  // Crimson & gold royal ribbon seal wrapping the closed scroll (opens away as scroll unrolls!)
  const scrollTieBand = new THREE.Group();
  const ribbonLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.045, 10, 28),
    matCrimsonSeal,
  );
  ribbonLoop.rotation.x = Math.PI / 2;
  const waxSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16),
    matAmberGlow,
  );
  waxSeal.rotation.x = Math.PI / 2;
  waxSeal.position.z = 0.34;
  scrollTieBand.add(ribbonLoop, waxSeal);
  scrollGroup.add(scrollTieBand);

  // Left Sculpture: Carved Sandstone Imperial Obelisk + Rotating 16-Spoke Bronze Chakra Capital
  const obeliskGroup = new THREE.Group();
  obeliskGroup.position.set(-2.66, 0, 1.05);
  obeliskGroup.rotation.y = 0.4;
  obeliskGroup.scale.setScalar(0.92);
  empiresDeck.add(obeliskGroup);

  const obeliskBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 0.24, 0.56),
    matSandstoneDark,
  );
  obeliskBase.position.y = 0.12;
  let obeliskTex = registerTexture(createRoyalObeliskTexture(renderer));
  const obeliskFaceMat = createDisplayFaceMaterial(obeliskTex);
  const obeliskPillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 2.15, 0.34),
    [
      matSandstone,
      matSandstone,
      matBrass,
      matSandstoneDark,
      obeliskFaceMat,
      matSandstone,
    ],
  );
  obeliskPillar.position.y = 1.32;
  obeliskGroup.add(obeliskBase, obeliskPillar);

  const lotusBell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.35, 0.26, 16),
    matBrass,
  );
  lotusBell.position.y = 2.52;
  obeliskGroup.add(lotusBell);

  const royalChakraWheel = new THREE.Group();
  royalChakraWheel.position.set(0, 3.06, 0);
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.038, 12, 36),
    matBrass,
  );
  const wheelHub = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 12),
    matAmberGlow,
  );
  royalChakraWheel.add(wheelRim, wheelHub);
  for (let s = 0; s < 16; s++) {
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.72, 8),
      matCopper,
    );
    spoke.rotation.z = (s / 16) * Math.PI;
    royalChakraWheel.add(spoke);
  }
  obeliskGroup.add(royalChakraWheel);

  // Right Sculpture: 3D Indian Royal Fort Bastion & Gilded Chhatri Pavilion
  const fortGroup = new THREE.Group();
  fortGroup.position.set(2.66, 0, 1.05);
  fortGroup.rotation.y = -0.4;
  fortGroup.scale.setScalar(0.92);
  empiresDeck.add(fortGroup);

  const fortPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.88, 0.38, 12),
    matSandstoneDark,
  );
  fortPlinth.position.y = 0.19;
  const fortTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.72, 1.35, 12),
    matSandstone,
  );
  fortTower.position.y = 1.05;
  fortGroup.add(fortPlinth, fortTower);

  for (let m = 0; m < 10; m++) {
    const a = (m / 10) * Math.PI * 2;
    const merlon = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.16),
      matSandstone,
    );
    merlon.position.set(Math.cos(a) * 0.56, 1.82, Math.sin(a) * 0.56);
    merlon.rotation.y = -a;
    fortGroup.add(merlon);
  }

  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.68, 10),
      matBrass,
    );
    col.position.set(Math.cos(a) * 0.32, 2.08, Math.sin(a) * 0.32);
    fortGroup.add(col);
  }
  const chhatriDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    matBrass,
  );
  chhatriDome.position.y = 2.4;
  const amalaka = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.035, 10, 18),
    matCopper,
  );
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.y = 2.83;
  const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 12), matAmberGlow);
  domeSpire.position.y = 2.95;
  fortGroup.add(chhatriDome, amalaka, domeSpire);
  addContactShadow(empiresDeck, -2.66, 1.05, 1.6, 1.2);
  addContactShadow(empiresDeck, 2.66, 1.05, 1.9, 1.6);

  let fortPlateTex = registerTexture(
    createEngravedPlateTexture(
      renderer,
      'ROYAL ARCHITECTURE',
      'EMPIRE & SANSKRIT',
      '#e5a93c',
      384,
      128,
    ),
  );
  const fortPlateMat = createDisplayFaceMaterial(fortPlateTex);
  const fortPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.34),
    fortPlateMat,
  );
  fortPlate.position.set(0, 0.2, 0.84);
  fortGroup.add(fortPlate);

  // Twin Lathe-Turned Heritage Vilakku Brass Diya Pedestal Lamps
  const diyaGeo = createDiyaLampGeometry();
  const diyaFlames: THREE.Mesh[] = [];
  [-1.44, 1.44].forEach((dx) => {
    const diya = new THREE.Group();
    diya.position.set(dx, 0, 2.15);
    addContactShadow(empiresDeck, dx, 2.15, 0.9, 0.9);

    const lampBody = new THREE.Mesh(diyaGeo, matBrass);
    const copperRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.016, 10, 20),
      matCopper,
    );
    copperRing.rotation.x = Math.PI / 2;
    copperRing.position.y = 0.68;
    const oilPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.02, 20),
      matAmberGlow,
    );
    oilPool.position.y = 0.81;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.24, 14),
      matFlameGlow,
    );
    flame.position.y = 0.97;
    diyaFlames.push(flame);

    diya.add(lampBody, copperRing, oilPool, flame);
    empiresDeck.add(diya);
  });

  // =========================================================================
  // ACT 5: DUAL-DEGREE ACADEMICS (IITM 8.2 · UCEK 7.2) & MESHING CRAFT (y = -64)
  // Hinged Industrial Drafting Folio + 4-Gear Planetary Transmission + 3D Brass Compass + 5 Etched Academic Columns
  // =========================================================================
  const craftDeck = createOpticalBreadboard(ACT_Y.craft);
  root.add(craftDeck);

  const wedgeGroup = new THREE.Group();
  wedgeGroup.position.set(1.05, 0, -1.05);
  wedgeGroup.rotation.y = -0.08;
  craftDeck.add(wedgeGroup);

  const wedgeBase = new THREE.Mesh(
    new RoundedBoxGeometry(3.84, 1.02, 0.78, 2, 0.03),
    matDarkSlate,
  );
  wedgeBase.position.y = 0.51;
  const hingeBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 4.18, 20),
    matBrass,
  );
  hingeBarrel.rotation.z = Math.PI / 2;
  hingeBarrel.position.set(0, 1.04, 0.02);
  wedgeGroup.add(wedgeBase, hingeBarrel);

  // BESPOKE MECHANISM 5: Hinged Industrial Drafting Folio folding upright on scroll!
  const craftFolioPivot = new THREE.Group();
  craftFolioPivot.position.set(0, 1.04, 0.02);
  wedgeGroup.add(craftFolioPivot);

  const wedgeHousing = new THREE.Mesh(
    new RoundedBoxGeometry(4.06, 2.74, 0.36, 3, 0.03),
    matCarbon,
  );
  wedgeHousing.position.y = 1.34;
  const wedgeTopTrim = new THREE.Mesh(
    new THREE.BoxGeometry(4.14, 0.08, 0.44),
    matBrass,
  );
  wedgeTopTrim.position.y = 2.74;
  // Back reinforcement ribs visible when folded flat in wide hero shot
  [-1.25, 0, 1.25].forEach((rx) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.48, 0.14),
      matSteelDark,
    );
    rib.position.set(rx, 1.34, -0.2);
    craftFolioPivot.add(rib);
  });
  craftFolioPivot.add(wedgeHousing, wedgeTopTrim);

  let craftTex = registerTexture(createCraftConsoleTexture(renderer, data));
  const craftFaceMat = createDisplayFaceMaterial(craftTex);
  const craftFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.92, 2.62),
    craftFaceMat,
  );
  craftFace.position.set(0, 1.34, 0.186);
  craftFolioPivot.add(craftFace);

  // Enhanced 4-Gear Meshing 3D Planetary Transmission (Left Side)
  const gearAssembly = new THREE.Group();
  gearAssembly.position.set(-2.24, 1.38, 0.55);
  gearAssembly.rotation.y = 0.28;
  gearAssembly.scale.setScalar(0.84);
  craftDeck.add(gearAssembly);

  const gearColumn = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 2.2, 0.24),
    matDarkSlate,
  );
  gearColumn.position.set(0, -0.5, -0.24);
  gearAssembly.add(gearColumn);

  const sunGear = new THREE.Mesh(
    createGearGeometry(14, 0.84, 0.7, 0.24, 0.16),
    matBrass,
  );
  sunGear.position.set(0, 0.25, 0);
  const planetGear = new THREE.Mesh(
    createGearGeometry(10, 0.58, 0.46, 0.16, 0.16),
    matTitanium,
  );
  planetGear.position.set(-0.92, 0.96, 0.02);
  planetGear.rotation.z = 0.22;
  const pinionGear = new THREE.Mesh(
    createGearGeometry(8, 0.44, 0.34, 0.12, 0.16),
    matCopper,
  );
  pinionGear.position.set(0.88, -0.48, 0.04);
  pinionGear.rotation.z = 0.18;
  const idlerGear = new THREE.Mesh(
    createGearGeometry(9, 0.5, 0.39, 0.14, 0.16),
    matSteelDark,
  );
  idlerGear.position.set(-0.88, -0.68, 0.03);
  idlerGear.rotation.z = 0.1;
  gearAssembly.add(sunGear, planetGear, pinionGear, idlerGear);

  // Machined steel drive shafts & brass hub caps for all 4 gears
  [sunGear, planetGear, pinionGear, idlerGear].forEach((g) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.34, 12),
      matTitanium,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(g.position.x, g.position.y, -0.02);
    gearAssembly.add(shaft);
  });

  const gears = [
    { mesh: sunGear, speedRatio: 0.45 },
    { mesh: planetGear, speedRatio: -0.63 },
    { mesh: pinionGear, speedRatio: -0.78 },
    { mesh: idlerGear, speedRatio: -0.7 },
  ];

  // Floating Faceted Neural Core Crystal (Left Foreground) — Cobalt & Cyan, zero violet
  const neuralCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    matCobaltGlow,
  );
  neuralCrystal.position.set(-2.35, 0.95, 1.75);
  const neuralCrystalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.026, 10, 36),
    matCyanGlow,
  );
  neuralCrystalRing.position.set(-2.35, 0.95, 1.75);
  neuralCrystalRing.rotation.x = Math.PI / 3;
  craftDeck.add(neuralCrystal, neuralCrystalRing);

  // Precision Knurled Brass & Tool-Steel Drafting Compass
  const compassGroup = new THREE.Group();
  compassGroup.position.set(-1.32, 0.08, 2.18);
  compassGroup.rotation.y = 0.32;
  craftDeck.add(compassGroup);
  addContactShadow(craftDeck, -1.32, 2.18, 1.15, 0.7);

  const compPlinth = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.14, 0.42, 2, 0.025),
    matDarkSlate,
  );
  const compHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.12, 20),
    matKnurledBrass,
  );
  compHead.rotation.x = Math.PI / 2;
  compHead.position.set(0, 0.66, 0);
  const compLegL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.008, 0.68, 12),
    matTitanium,
  );
  compLegL.position.set(-0.15, 0.36, 0);
  compLegL.rotation.z = -0.34;
  const compLegR = compLegL.clone();
  compLegR.position.set(0.15, 0.36, 0);
  compLegR.rotation.z = 0.34;
  const compArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.016, 10, 24, Math.PI * 0.46),
    matBrass,
  );
  compArc.position.set(0, 0.52, 0);
  compArc.rotation.z = -Math.PI * 0.73;
  compassGroup.add(compPlinth, compHead, compLegL, compLegR, compArc);

  // 5 Direct-Etched 3D Academic Monument Pillars
  const barGroup = new THREE.Group();
  barGroup.position.set(0.88, 0, 1.74);
  craftDeck.add(barGroup);
  addContactShadow(craftDeck, 0.88, 1.74, 3.6, 1.1);

  const barBase = new THREE.Mesh(
    new RoundedBoxGeometry(3.25, 0.14, 0.72, 2, 0.025),
    matDarkSlate,
  );
  barBase.position.y = 0.07;
  barGroup.add(barBase);

  const pillarConfigs: [string, string, number, string, THREE.Material][] = [
    ['CLASS X', '95%', 9.5, '#e5a93c', matAmberGlow],
    ['CLASS XII', '96%', 9.6, '#e5a93c', matAmberGlow],
    ['IITM AI', '8.2', 8.2, '#5ab9fc', matCyanGlow],
    ['MECH', '7.2', 7.2, '#60a5fa', matCobaltGlow],
    ['CS50', 'PY', 9.2, '#2dd4bf', matTealGlow],
  ];

  const academicColumns: {
    mat: THREE.MeshBasicMaterial;
    tex: THREE.CanvasTexture;
    label: string;
    scoreStr: string;
    hex: string;
  }[] = [];
  pillarConfigs.forEach(([label, scoreStr, scoreNum, hex, capMat], idx) => {
    const h = computeSgpaBarHeight(scoreNum, 5.5, 10.0) * 0.64;
    const bx = -1.2 + idx * 0.6;
    const faceTex = registerTexture(
      createAcademicColumnFaceTexture(renderer, label, scoreStr, hex),
    );
    const faceMat = createDisplayFaceMaterial(faceTex);
    academicColumns.push({ mat: faceMat, tex: faceTex, label, scoreStr, hex });
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.44, h, 0.34), [
      matSteelDark,
      matSteelDark,
      matSteelDark,
      matSteelDark,
      faceMat,
      matSteelDark,
    ]);
    col.position.set(bx, 0.14 + h * 0.5, 0);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.36), capMat);
    cap.position.set(bx, 0.14 + h + 0.035, 0);
    barGroup.add(col, cap);
  });

  // =========================================================================
  // ACT 6: HIGH-TECH ORBITAL COMMAND & HOLOGRAPHIC COMM-TERMINAL (y = -43.0)
  // Articulated 4-Arm Robotic Carbon-Titanium Holo-Projector + Projected Comm-HUD +
  // Quantum Encrypted Resume Drive (Left) + Motorized Phased-Array Satellite Dish (Right)
  // =========================================================================
  const contactDeck = createHoloCommandDeck(ACT_Y.contact);
  root.add(contactDeck);

  // Centerpiece High-Tech Holographic Projector Bay
  const holoBay = new THREE.Group();
  holoBay.position.set(0, 0, -0.75);
  contactDeck.add(holoBay);

  // Low stealth-chamfered optical emitter housing + glowing cyan projection lens
  const emitterChassis = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.72, 0.34, 8),
    matDarkSlate,
  );
  emitterChassis.position.y = 0.17;
  emitterChassis.rotation.y = Math.PI / 8;

  const emitterLensBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.08, 0.16, 24),
    matCarbon,
  );
  emitterLensBase.position.y = 0.4;

  const emitterCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.06, 24),
    matCyanGlow,
  );
  emitterCore.position.y = 0.49;

  const contactBeaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.032, 10, 36),
    matCyanGlow,
  );
  contactBeaconRing.rotation.x = Math.PI / 2;
  contactBeaconRing.position.y = 0.46;

  // Rear carbon-titanium structural telemetry spine anchoring the projector array
  const emitterSpine = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 2.2, 0.24),
    matSteelDark,
  );
  emitterSpine.position.set(0, 1.45, -0.58);
  const spineCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.95, 0.28),
    matCyanGlow,
  );
  spineCore.position.set(0, 1.45, -0.56);
  holoBay.add(
    emitterChassis,
    emitterLensBase,
    emitterCore,
    contactBeaconRing,
    emitterSpine,
    spineCore,
  );

  // BESPOKE HIGH-TECH MECHANISM 6:
  // 4 Articulated Robotic Carbon-Titanium Corner Emitter Arms that unfold mechanically outward
  // to project & frame the floating Holographic Comm-Terminal HUD!
  function createRoboticEmitterArm(sx: -1 | 1, sy: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    // Arm housing + brushed titanium servo knuckle + glowing cyan laser projection tip
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.14, 0.2),
      matSteelDark,
    );
    housing.position.x = sx * 0.18;
    const cornerFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.48, 0.2),
      matCarbon,
    );
    cornerFin.position.set(sx * 0.38, -sy * 0.18, 0);
    const servoHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.24, 14),
      matTitanium,
    );
    servoHub.rotation.x = Math.PI / 2;
    servoHub.position.set(sx * 0.38, 0, 0);
    const laserEmitter = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.045, 0.22),
      matCyanGlow,
    );
    laserEmitter.position.set(sx * 0.18, -sy * 0.08, 0.02);
    const vertLaser = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.28, 0.22),
      matCyanGlow,
    );
    vertLaser.position.set(sx * 0.3, -sy * 0.2, 0.02);

    arm.add(housing, cornerFin, servoHub, laserEmitter, vertLaser);
    return arm;
  }

  const holoArmTL = createRoboticEmitterArm(-1, 1);
  const holoArmTR = createRoboticEmitterArm(1, 1);
  const holoArmBL = createRoboticEmitterArm(-1, -1);
  const holoArmBR = createRoboticEmitterArm(1, -1);
  holoBay.add(holoArmTL, holoArmTR, holoArmBL, holoArmBR);

  // Crisp under-screen holographic light projection fan rising from emitter lens into HUD lower bezel
  const holoBeamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const holoProjectionCone = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 0.56, 0.42, 4, 1, true),
    holoBeamMat,
  );
  holoProjectionCone.rotation.y = Math.PI / 4;
  holoProjectionCone.position.set(0, 0.69, 0.04);
  holoBay.add(holoProjectionCone);

  // Floating Anti-Glare Curved High-Tech Holographic Comm-Terminal HUD (Tappable!)
  const holoScreenPivot = new THREE.Group();
  holoScreenPivot.position.set(0, 2.04, 0.06);
  holoBay.add(holoScreenPivot);

  let contactTex = registerTexture(createContactPrismTexture(renderer, data));
  const curvedContactFace = createCurvedSurfaceMesh(4.14, 2.38, 7.6, contactTex, 0.78);
  tagInteractive(curvedContactFace, { type: 'open-contact' });
  holoScreenPivot.add(curvedContactFace);

  // Left Foreground Sculpture: High-Tech Encrypted Titanium Quantum Resume Drive
  const driveBay = new THREE.Group();
  driveBay.position.set(-2.32, 0, 1.48);
  driveBay.rotation.y = 0.42;
  contactDeck.add(driveBay);
  addContactShadow(contactDeck, -2.32, 1.48, 1.8, 1.15);

  const driveBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.42, 0.34, 0.76, 2, 0.03),
    matDarkSlate,
  );
  driveBase.position.y = 0.17;
  const driveChassis = new THREE.Mesh(
    new RoundedBoxGeometry(1.18, 0.62, 0.54, 2, 0.03),
    matSteelDark,
  );
  driveChassis.position.set(0, 0.65, -0.02);
  tagInteractive(driveChassis, { type: 'open-contact' });
  const driveGlassBay = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.24, 0.04),
    matCrystalGlass,
  );
  driveGlassBay.position.set(0, 0.68, 0.255);
  driveBay.add(driveGlassBay);
  const driveTrimL = new THREE.Mesh(
    new RoundedBoxGeometry(0.08, 0.64, 0.58, 2, 0.015),
    matTitanium,
  );
  driveTrimL.position.set(-0.61, 0.65, -0.02);
  const driveTrimR = driveTrimL.clone();
  driveTrimR.position.x = 0.61;
  const driveTopRail = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.035, 0.05),
    matCyanGlow,
  );
  driveTopRail.position.set(0, 0.94, 0.255);
  driveBay.add(driveBase, driveChassis, driveTrimL, driveTrimR, driveTopRail);

  // Machined titanium cooling fins & glowing cyan solid-state activity bars on top
  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.58),
      matTitanium,
    );
    fin.position.set(f * 0.22, 1.04, -0.02);
    driveBay.add(fin);
  }
  for (let led = 0; led < 4; led++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.045, 0.04),
      led % 2 === 0 ? matCyanGlow : matTealGlow,
    );
    bar.position.set(-0.33 + led * 0.22, 0.68, 0.265);
    driveBay.add(bar);
  }

  let resumePlateTex = registerTexture(
    createEngravedPlateTexture(
      renderer,
      'ENCRYPTED VAULT',
      'RESUME · PDF DRIVE',
      '#5ab9fc',
      384,
      128,
    ),
  );
  const resumePlateMat = createDisplayFaceMaterial(resumePlateTex);
  const resumePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.28),
    resumePlateMat,
  );
  resumePlate.position.set(0, 0.18, 0.386);
  tagInteractive(resumePlate, { type: 'open-contact' });
  driveBay.add(resumePlate);

  // Right Foreground Sculpture: 3D Motorized Phased-Array Satellite Uplink Dish (Tappable!)
  const dishPedestal = new THREE.Group();
  dishPedestal.position.set(2.32, 0, 1.48);
  dishPedestal.rotation.y = -0.42;
  contactDeck.add(dishPedestal);
  addContactShadow(contactDeck, 2.32, 1.48, 1.75, 1.15);

  const dishBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.32, 0.34, 0.76, 2, 0.03),
    matDarkSlate,
  );
  dishBase.position.y = 0.17;
  const dishColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 0.58, 12),
    matSteelDark,
  );
  dishColumn.position.y = 0.62;
  dishPedestal.add(dishBase, dishColumn);

  const contactDishTurret = new THREE.Group();
  contactDishTurret.position.set(0, 1.05, 0);
  dishPedestal.add(contactDishTurret);

  // Shared tilted dish assembly so concave parabolic shell, copper rim, and tripod struts align 100% flush
  const dishAssembly = new THREE.Group();
  dishAssembly.rotation.x = Math.PI * 0.36;
  contactDishTurret.add(dishAssembly);

  const dishProfile: THREE.Vector2[] = [];
  for (let p = 0; p <= 12; p++) {
    const r = (p / 12) * 0.62;
    const y = r * r * 0.62;
    dishProfile.push(new THREE.Vector2(r, y));
  }
  const matDishTitanium = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const dishMesh = new THREE.Mesh(
    new THREE.LatheGeometry(dishProfile, 28),
    matDishTitanium,
  );
  tagInteractive(dishMesh, { type: 'open-contact' });

  const dishRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.026, 10, 32),
    matCopper,
  );
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.y = 0.62 * 0.62 * 0.62;

  const dishInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.014, 8, 24),
    matCyanGlow,
  );
  dishInnerRing.rotation.x = Math.PI / 2;
  dishInnerRing.position.y = 0.32 * 0.32 * 0.62 + 0.01;

  // Corrugated Copper Feed Horn Waveguide + 3 Tilted Titanium Tripod Struts
  const hornProfile = [
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.036, 0.25),
    new THREE.Vector2(0.042, 0.44),
    new THREE.Vector2(0.072, 0.5),
    new THREE.Vector2(0.056, 0.52),
  ];
  const feedStem = new THREE.Mesh(
    new THREE.LatheGeometry(hornProfile, 18),
    matCopper,
  );
  const transceiverOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.088, 1),
    matCyanGlow,
  );
  transceiverOrb.position.y = 0.57;
  tagInteractive(transceiverOrb, { type: 'open-contact' });

  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + Math.PI / 6;
    const startPt = new THREE.Vector3(Math.cos(a) * 0.56, 0.2, Math.sin(a) * 0.56);
    const endPt = new THREE.Vector3(0, 0.52, 0);
    const dir = new THREE.Vector3().subVectors(endPt, startPt);
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, dir.length(), 6),
      matTitanium,
    );
    strut.position.copy(startPt).addScaledVector(dir, 0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    dishAssembly.add(strut);
  }

  dishAssembly.add(dishMesh, dishRim, dishInnerRing, feedStem, transceiverOrb);

  let beaconPlateTex = registerTexture(
    createEngravedPlateTexture(
      renderer,
      'ORBITAL COMM-LINK',
      'DIRECT UPLINK',
      '#2dd4bf',
      384,
      128,
    ),
  );
  const beaconPlateMat = createDisplayFaceMaterial(beaconPlateTex);
  const beaconPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.28),
    beaconPlateMat,
  );
  beaconPlate.position.set(0, 0.18, 0.386);
  tagInteractive(beaconPlate, { type: 'open-contact' });
  dishPedestal.add(beaconPlate);

  // =========================================================================
  // SCROLL-DRIVEN 3D UNFURLING / DEPLOYMENT MECHANISMS
  // =========================================================================
  const applyScrollReveals = (reveals: Record<WorldActId, number>) => {
    // 1. Atelier: Seamless Titanium Vault Doors slide smoothly outward on hydraulic rails
    const rAtelier = reveals.atelier;
    const vaultX = 1.07 + rAtelier * 2.09;
    vaultDoorL.position.x = -vaultX;
    vaultDoorR.position.x = vaultX;

    // 2. Drone: Overhead Steel Roller Drum physically unrolls blueprint downward (1:1 UV crop)
    const rDrone = reveals.drone;
    const curtainScaleY = 0.03 + rDrone * 0.97;
    droneCurtainPivot.scale.y = curtainScaleY;
    droneCurtainPivot.visible = rDrone > 0.025;
    droneShroudTex.repeat.set(1, curtainScaleY);
    droneShroudTex.offset.set(0, 0);
    droneRollerDrum.rotation.x = rDrone * Math.PI * 5;
    droneHemBar.position.y = 1.36 - 2.72 * (rDrone > 0.025 ? curtainScaleY : 0.03);

    // 3. DNA: Telescoping Cylindrical Biotech Shutters slide & retract apart vertically
    const rDna = reveals.dna;
    const shutterScaleY = 1.0 - rDna * 0.87;
    const shutterY = 0.72 + rDna * 0.64;
    bioShutterTop.scale.y = shutterScaleY;
    bioShutterTop.position.y = shutterY;
    bioShutterBot.scale.y = shutterScaleY;
    bioShutterBot.position.y = -shutterY;
    const edgeY = 0.15 + rDna * 1.17;
    topFlange.position.y = edgeY;
    botFlange.position.y = -edgeY;

    // 4. Empires: Royal Copper-Plate & Classical Sanskrit Scroll physically unrolls horizontally
    const rEmpires = reveals.empires;
    const scrollScaleX = 0.04 + rEmpires * 0.96;
    royalScrollPivot.scale.x = scrollScaleX;
    royalScrollPivot.visible = rEmpires > 0.02;
    royalScrollTex.repeat.set(scrollScaleX, 1);
    royalScrollTex.offset.set((1 - scrollScaleX) * 0.5, 0);
    const rollerX = 0.16 + rEmpires * 1.86;
    const rollerZ = 0.08 + rEmpires * 0.14;
    scrollRollerL.position.set(-rollerX, 0, rollerZ);
    scrollRollerR.position.set(rollerX, 0, rollerZ);
    scrollRollerL.rotation.y = rEmpires * Math.PI * 4.0;
    scrollRollerR.rotation.y = -rEmpires * Math.PI * 4.0;
    const sealScale = Math.max(0, 1 - rEmpires * 4.5);
    scrollTieBand.visible = sealScale > 0.02;
    scrollTieBand.scale.setScalar(Math.max(0.01, sealScale));

    // 5. Craft: Hinged Industrial Drafting Folio tilts smoothly upright toward the viewer
    const rCraft = reveals.craft;
    craftFolioPivot.rotation.x = -1.16 * (1 - rCraft);

    // 6. Contact High-Tech Comm-Terminal: 4 Robotic Emitter Arms deploy outward & project the Holo-HUD!
    const rContact = reveals.contact;
    const armX = 0.46 + rContact * 1.38; // ±0.46 (folded stealth cluster) -> ±1.84 (locked to HUD corners!)
    const armYTop = 1.48 + rContact * 1.78; // 1.48 -> 3.26
    const armYBot = 1.12 - rContact * 0.28; // 1.12 -> 0.84
    const armZ = -0.15 + rContact * 0.42;

    holoArmTL.position.set(-armX, armYTop, armZ);
    holoArmTR.position.set(armX, armYTop, armZ);
    holoArmBL.position.set(-armX, armYBot, armZ);
    holoArmBR.position.set(armX, armYBot, armZ);

    const stowTilt = (1 - rContact) * 0.55;
    holoArmTL.rotation.z = stowTilt;
    holoArmTR.rotation.z = -stowTilt;
    holoArmBL.rotation.z = -stowTilt;
    holoArmBR.rotation.z = stowTilt;

    // Holographic HUD materializes smoothly with 1:1 UV vertical holographic scan reveal (zero stretching!)
    const holoScaleY = 0.02 + rContact * 0.98;
    holoScreenPivot.visible = rContact > 0.04;
    holoScreenPivot.scale.set(0.75 + rContact * 0.25, holoScaleY, 1);
    contactTex.repeat.set(1, holoScaleY);
    contactTex.offset.set(0, (1 - holoScaleY) * 0.5);

    holoProjectionCone.visible = rContact > 0.04;
    holoBeamMat.opacity = rContact * 0.13;
  };

  // Initialize mechanisms to stowed wide-hero state
  applyScrollReveals({
    atelier: 0,
    drone: 0,
    dna: 0,
    empires: 0,
    craft: 0,
    contact: 0,
  });

  const swapTexture = (
    mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial,
    prev: THREE.CanvasTexture,
    next: THREE.CanvasTexture,
  ) => {
    next.repeat.copy(prev.repeat);
    next.offset.copy(prev.offset);
    mat.map = next;
    if ('emissiveMap' in mat) {
      mat.emissiveMap = next;
    }
    mat.needsUpdate = true;
    prev.dispose();
    const idx = ownedTextures.indexOf(prev);
    if (idx !== -1) ownedTextures.splice(idx, 1);
    ownedTextures.push(next);
    return next;
  };

  const rebuildTextures = (nextData: PortfolioData) => {
    monolithTex = swapTexture(
      monolithFaceMat,
      monolithTex,
      createTitaniumMonolithTexture(renderer, nextData),
    );
    droneShroudTex = swapTexture(
      curvedShroud.material as THREE.MeshBasicMaterial,
      droneShroudTex,
      createDroneShroudTexture(renderer, nextData),
    );
    bioChamberTex = swapTexture(
      curvedChamber.material as THREE.MeshBasicMaterial,
      bioChamberTex,
      createBioChamberTexture(renderer, nextData),
    );
    royalScrollTex = swapTexture(
      curvedScroll.material as THREE.MeshBasicMaterial,
      royalScrollTex,
      createRoyalCharterScrollTexture(renderer, nextData),
    );
    craftTex = swapTexture(
      craftFaceMat,
      craftTex,
      createCraftConsoleTexture(renderer, nextData),
    );
    contactTex = swapTexture(
      curvedContactFace.material as THREE.MeshBasicMaterial,
      contactTex,
      createContactPrismTexture(renderer, nextData),
    );
    turbPlateTex = swapTexture(
      turbPlateMat,
      turbPlateTex,
      createEngravedPlateTexture(
        renderer,
        'MECHANICAL CORE',
        'UCEK MECH · 7.2',
        '#5ab9fc',
        384,
        128,
      ),
    );
    aiPlateTex = swapTexture(
      aiPlateMat,
      aiPlateTex,
      createEngravedPlateTexture(
        renderer,
        'AI & DATA SCIENCE',
        'IIT MADRAS · 8.2',
        '#2dd4bf',
        384,
        128,
      ),
    );
    substationPlates.forEach((entry) => {
      entry.tex = swapTexture(
        entry.mat,
        entry.tex,
        createEngravedPlateTexture(
          renderer,
          entry.topL,
          entry.mainL,
          entry.color,
          420,
          140,
        ),
      );
    });
    obeliskTex = swapTexture(
      obeliskFaceMat,
      obeliskTex,
      createRoyalObeliskTexture(renderer),
    );
    fortPlateTex = swapTexture(
      fortPlateMat,
      fortPlateTex,
      createEngravedPlateTexture(
        renderer,
        'ROYAL ARCHITECTURE',
        'EMPIRE & SANSKRIT',
        '#e5a93c',
        384,
        128,
      ),
    );
    academicColumns.forEach((colEntry) => {
      colEntry.tex = swapTexture(
        colEntry.mat,
        colEntry.tex,
        createAcademicColumnFaceTexture(
          renderer,
          colEntry.label,
          colEntry.scoreStr,
          colEntry.hex,
        ),
      );
    });
    resumePlateTex = swapTexture(
      resumePlateMat,
      resumePlateTex,
      createEngravedPlateTexture(
        renderer,
        'ENCRYPTED VAULT',
        'RESUME · PDF DRIVE',
        '#5ab9fc',
        384,
        128,
      ),
    );
    beaconPlateTex = swapTexture(
      beaconPlateMat,
      beaconPlateTex,
      createEngravedPlateTexture(
        renderer,
        'ORBITAL COMM-LINK',
        'DIRECT UPLINK',
        '#2dd4bf',
        384,
        128,
      ),
    );
  };

  const dispose = () => {
    ownedTextures.forEach((tex) => tex.dispose());
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    root,
    interactiveMeshes,
    turbineRotor,
    aiCorePrism,
    aiGyroOuter,
    aiGyroInner,
    lidarTurret,
    droneGroup,
    dronePropellers,
    emiFieldRings,
    dnaHelixGroup,
    neuralNodes,
    vialBubbles,
    royalChakraWheel,
    diyaFlames,
    gears,
    neuralCrystal,
    neuralCrystalRing,
    contactBeaconRing,
    contactDishTurret,
    transitionTorqueShaft,
    backdropUniforms,
    rebuildTextures,
    applyScrollReveals,
    dispose,
  };
}
