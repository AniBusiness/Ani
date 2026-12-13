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
import {
  applyVertexAmbientOcclusion,
  createPbrMaterialPack,
  createVolumetricFlameMaterial,
} from './pbrMaterials';

export type InteractiveAction =
  | { type: 'open-contact' }
  | { type: 'open-url'; url: string };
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

  // CNC weight-reduction radial cutouts on larger gears for realistic forged look
  const radialRim = innerRadius - holeRadius;
  if (radialRim > 0.24) {
    const midR = holeRadius + radialRim * 0.52;
    const cutoutCount = outerRadius > 0.78 ? 6 : 5;
    const cutoutR = Math.min(
      radialRim * 0.26,
      (Math.PI * midR) / cutoutCount * 0.54,
    );
    if (cutoutR > 0.045) {
      for (let c = 0; c < cutoutCount; c++) {
        const ca = (c / cutoutCount) * Math.PI * 2;
        const pocket = new THREE.Path();
        pocket.absarc(
          Math.cos(ca) * midR,
          Math.sin(ca) * midR,
          cutoutR,
          0,
          Math.PI * 2,
          true,
        );
        shape.holes.push(pocket);
      }
    }
  }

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
 * Generates an inverted carved lotus (Padma) temple capital profile
 */
function createLotusCapitalGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.36, 0.05),
    new THREE.Vector2(0.37, 0.11),
    new THREE.Vector2(0.31, 0.19),
    new THREE.Vector2(0.22, 0.25),
    new THREE.Vector2(0.19, 0.29),
    new THREE.Vector2(0.27, 0.34),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Generates an extruded chamfered Indian Kangura trefoil fort battlement merlon
 */
function createTrefoilMerlonGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.1, 0);
  s.lineTo(0.1, 0);
  s.lineTo(0.1, 0.14);
  s.quadraticCurveTo(0.09, 0.21, 0.045, 0.23);
  s.quadraticCurveTo(0.025, 0.28, 0, 0.31);
  s.quadraticCurveTo(-0.025, 0.28, -0.045, 0.23);
  s.quadraticCurveTo(-0.09, 0.21, -0.1, 0.14);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.translate(0, -0.14, -0.07);
  return geo;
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
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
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
  isPortrait = false,
): DiegeticWorldHandle {
  const root = new THREE.Group();
  const interactiveMeshes: THREE.Object3D[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const benchW = isPortrait ? 4.6 : 8.4;
  const sideSculptX = isPortrait ? 1.24 : 2.26;
  const sideSculptZ = isPortrait ? 1.54 : 1.18;
  const sideSculptScale = isPortrait ? 0.72 : 0.88;

  const monolithPanelW = isPortrait ? 2.48 : 4.06;
  const monolithPanelH = isPortrait ? 3.72 : 2.66;
  const monolithCenterY = isPortrait ? 2.54 : 2.32;
  const vaultDoorW = (monolithPanelW + 0.24) * 0.5;
  const vaultDoorBaseX = (monolithPanelW + 0.24) * 0.25;

  const droneShroudW = isPortrait ? 2.58 : 4.55;
  const droneShroudH = isPortrait ? 3.56 : 2.72;
  const droneShroudHalfH = droneShroudH * 0.5;
  const droneShroudCenterY = isPortrait ? 3.55 : 3.02;

  const bioChamberW = isPortrait ? 2.46 : 3.85;
  const bioChamberH = isPortrait ? 3.68 : 2.58;
  const bioHalfH = bioChamberH * 0.5;

  const scrollPanelW = isPortrait ? 2.44 : 3.96;
  const scrollPanelH = isPortrait ? 3.66 : 2.64;
  const scrollCenterY = isPortrait ? 2.52 : 2.22;

  const craftPanelW = isPortrait ? 2.46 : 3.92;
  const craftPanelH = isPortrait ? 3.68 : 2.62;
  const wedgeBaseH = isPortrait ? 0.62 : 1.02;

  const contactPanelW = isPortrait ? 2.52 : 4.14;
  const contactPanelH = isPortrait ? 3.66 : 2.38;
  const contactCenterY = isPortrait ? 2.42 : 2.04;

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
  const matOpticalLens = pbr.matOpticalLens;
  const matSpinnerCone = pbr.matSpinnerCone;
  const matPcbBoard = pbr.matPcbBoard;
  const matGaugeDial = pbr.matGaugeDial;
  const matLiquidCyan = pbr.matLiquidCyan;
  const matLiquidTeal = pbr.matLiquidTeal;
  const matLiquidAmber = pbr.matLiquidAmber;
  const matLiquidCobalt = pbr.matLiquidCobalt;
  const matVernierScale = pbr.matVernierScale;
  const matSandstoneAo = matSandstone.clone();
  matSandstoneAo.vertexColors = true;
  const matSandstoneDarkAo = matSandstoneDark.clone();
  matSandstoneDarkAo.vertexColors = true;
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.72,
    roughness: 0.24,
    metalness: 0.35,
  });
  const matTealGlow = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x0f766e,
    emissiveIntensity: 0.68,
    roughness: 0.24,
    metalness: 0.35,
  });
  const matAmberGlow = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.68,
    roughness: 0.24,
    metalness: 0.4,
  });
  const matCobaltGlow = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.4,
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
  [-(benchW * 0.56 + 0.55), benchW * 0.56 + 0.55].forEach((rx) => {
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

    const halfB = benchW * 0.5;
    const slab = new THREE.Mesh(
      new RoundedBoxGeometry(benchW, 0.22, 5.2, 3, 0.04),
      matBreadboard,
    );
    slab.position.y = -0.11;
    g.add(slab);

    [-2.58, 2.58].forEach((bz) => {
      const beam = new THREE.Mesh(
        new RoundedBoxGeometry(benchW + 0.2, 0.14, 0.16, 2, 0.03),
        matSteelDark,
      );
      beam.position.set(0, -0.12, bz);
      g.add(beam);
    });
    const slotStep = isPortrait ? 1.05 : 1.6;
    const slotLimit = halfB - 0.7;
    for (let rx = -slotLimit; rx <= slotLimit + 0.01; rx += slotStep) {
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
        [-(halfB - 0.24), 0.015, 2.35],
        [halfB - 0.24, 0.015, 2.35],
        [-(halfB - 0.24), 0.015, -2.35],
        [halfB - 0.24, 0.015, -2.35],
      ],
      matTitanium,
      0,
      0.042,
      0.025,
    );

    // Grounded aerodynamic calibration edge rails & bolted intake fairing pylons
    [-(halfB + 0.04), halfB + 0.04].forEach((sx) => {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.06, 5.1),
        matTitanium,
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
    const subW = isPortrait ? 4.7 : 8.5;
    const crossStep = isPortrait ? 1.45 : 2.05;
    const crossLim = isPortrait ? 2.18 : 4.1;

    [-2.6, 0, 2.6].forEach((gz) => {
      const girder = new THREE.Mesh(
        new THREE.BoxGeometry(subW, 0.2, 0.24),
        matSteelDark,
      );
      girder.position.set(0, -0.1, gz);
      g.add(girder);
    });
    for (let gx = -crossLim; gx <= crossLim + 0.01; gx += crossStep) {
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.18, 5.4),
        matDarkSlate,
      );
      cross.position.set(gx, -0.11, 0);
      g.add(cross);
    }

    const grate = new THREE.Mesh(
      new THREE.BoxGeometry(subW - 0.4, 0.08, 5.1),
      matObsidian,
    );
    grate.position.y = -0.06;
    g.add(grate);

    [-0.95, 0.95].forEach((bz) => {
      const bus = new THREE.Mesh(
        new THREE.BoxGeometry(subW - 0.65, 0.03, 0.06),
        matCopper,
      );
      bus.position.set(0, 0.005, bz);
      g.add(bus);
    });
    [-2.74, 2.74].forEach((bz) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(subW - 0.1, 0.045, 0.05),
        matBrass,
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
    const hexR = isPortrait ? 2.85 : 4.45;

    const labGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(hexR, hexR + 0.1, 0.14, 6),
      matObsidian,
    );
    labGlass.position.y = -0.07;
    g.add(labGlass);

    const hexFrame = new THREE.Mesh(
      new THREE.TorusGeometry(hexR + 0.03, 0.065, 10, 6),
      matTitanium,
    );
    hexFrame.rotation.x = Math.PI / 2;
    hexFrame.position.y = -0.06;
    g.add(hexFrame);

    const spread = isPortrait ? 0.88 : 1.35;
    const hexCenters: [number, number][] = [
      [0, 0],
      [-spread, 0],
      [spread, 0],
      [-spread * 0.5, spread * 0.87],
      [spread * 0.5, spread * 0.87],
      [-spread * 0.5, -spread * 0.87],
      [spread * 0.5, -spread * 0.87],
    ];
    hexCenters.forEach(([hx, hz]) => {
      const cell = new THREE.Mesh(
        new THREE.TorusGeometry(isPortrait ? 0.42 : 0.62, 0.012, 8, 6),
        matTitanium,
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
    const courtW = isPortrait ? 4.8 : 8.9;
    const terW = isPortrait ? 4.35 : 7.9;

    const lowerPlinth = new THREE.Mesh(
      new RoundedBoxGeometry(courtW, 0.28, 6.2, 2, 0.035),
      matSandstoneDark,
    );
    lowerPlinth.position.y = -0.22;

    const upperTerrace = new THREE.Mesh(
      new RoundedBoxGeometry(terW, 0.14, 5.4, 2, 0.025),
      matSandstone,
    );
    upperTerrace.position.y = -0.07;

    const goldBorder = new THREE.Mesh(
      new RoundedBoxGeometry(terW + 0.12, 0.045, 5.52, 2, 0.012),
      matBrass,
    );
    goldBorder.position.y = -0.14;

    g.add(lowerPlinth, upperTerrace, goldBorder);

    [0, 1, 2].forEach((s) => {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry((isPortrait ? 2.1 : 2.8) + s * 0.4, 0.1, 0.36),
        s % 2 === 0 ? matSandstone : matSandstoneDark,
      );
      step.position.set(0, -0.06 - s * 0.1, 2.86 + s * 0.34);
      g.add(step);
    });

    const postX = terW * 0.5 - 0.16;
    [
      [-postX, -2.54],
      [postX, -2.54],
      [-postX, 2.54],
      [postX, 2.54],
    ].forEach(([bx, bz]) => {
      const postPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.32),
        matSandstoneDark,
      );
      postPlinth.position.set(bx, 0.07, bz);
      const lotusCap = new THREE.Mesh(createLotusCapitalGeometry(), matBrass);
      lotusCap.scale.setScalar(0.38);
      lotusCap.position.set(bx, 0.13, bz);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), matCopper);
      bud.position.set(bx, 0.28, bz);
      g.add(postPlinth, lotusCap, bud);
    });

    return g;
  }

  // 5. Machined Cast-Iron Precision Optical Breadboard Workbench
  function createOpticalBreadboard(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);
    const bbW = isPortrait ? 4.6 : 8.2;
    const halfBB = bbW * 0.5;

    const bench = new THREE.Mesh(
      new RoundedBoxGeometry(bbW, 0.26, 5.4, 3, 0.04),
      matBreadboard,
    );
    bench.position.y = -0.13;
    const edgeBezel = new THREE.Mesh(
      new RoundedBoxGeometry(bbW + 0.18, 0.11, 5.58, 2, 0.03),
      matSteelDark,
    );
    edgeBezel.position.y = -0.18;
    g.add(bench, edgeBezel);
    addHexBolts(
      g,
      [
        [-(halfBB - 0.22), 0.015, 2.45],
        [halfBB - 0.22, 0.015, 2.45],
        [-(halfBB - 0.22), 0.015, -2.45],
        [halfBB - 0.22, 0.015, -2.45],
      ],
      matBrass,
      0,
      0.04,
      0.025,
    );

    const footX = halfBB - 0.45;
    [
      [-footX, -2.2],
      [footX, -2.2],
      [-footX, 2.2],
      [footX, 2.2],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 0.46, 12),
        matBrass,
      );
      foot.position.set(fx, -0.44, fz);
      g.add(foot);
    });

    const gxLim = isPortrait ? 1.8 : 3.5;
    const gxStep = isPortrait ? 0.9 : 1.4;
    for (let gx = -gxLim; gx <= gxLim + 0.01; gx += gxStep) {
      const lineX = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.008, 4.9),
        matTitanium,
      );
      lineX.position.set(gx, 0.004, 0);
      g.add(lineX);
    }
    for (let gz = -2.1; gz <= 2.1; gz += 1.4) {
      const lineZ = new THREE.Mesh(
        new THREE.BoxGeometry(bbW - 0.6, 0.008, 0.022),
        matTitanium,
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
    const cmdW = isPortrait ? 4.6 : 8.4;

    const mainSlab = new THREE.Mesh(
      new RoundedBoxGeometry(cmdW, 0.2, 5.2, 3, 0.035),
      matCarbon,
    );
    mainSlab.position.y = -0.1;

    const wingX = cmdW * 0.5 + (isPortrait ? 0.22 : 0.35);
    [-wingX, wingX].forEach((wx) => {
      const wing = new THREE.Mesh(
        new RoundedBoxGeometry(isPortrait ? 0.55 : 0.95, 0.14, 3.6, 2, 0.03),
        matDarkSlate,
      );
      wing.position.set(wx, -0.06, 0.15);
      wing.rotation.z = wx > 0 ? 0.18 : -0.18;
      g.add(wing);
    });

    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2 + Math.PI / 6;
      const trace = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.012, isPortrait ? 1.65 : 2.35),
        matCopper,
      );
      trace.position.set(
        Math.cos(a) * (isPortrait ? 1.15 : 1.65),
        0.006,
        Math.sin(a) * 1.45 - 0.15,
      );
      trace.rotation.y = -a + Math.PI / 2;
      g.add(trace);
    }

    const frontLaserBar = new THREE.Mesh(
      new THREE.BoxGeometry(isPortrait ? 3.8 : 6.8, 0.04, 0.05),
      matBrass,
    );
    frontLaserBar.position.set(0, -0.05, 2.62);
    g.add(mainSlab, frontLaserBar);

    return g;
  }

  // =========================================================================
  // 5 BESPOKE THEMATIC INTER-WORLD TRANSITIONS (No repeated floating rings!)
  // =========================================================================

  // Transition 1 -> 2: Sweeping High-Voltage Copper Feeder Cables & Ceramic Insulators
  [-(isPortrait ? 1.48 : 2.58), isPortrait ? 1.48 : 2.58].forEach((cx) => {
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

  [-(isPortrait ? 1.85 : 3.28), isPortrait ? 1.85 : 3.28].forEach((bx, sideIdx) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(bx, bioColCenterY, -1.78);

    // Outer translucent borosilicate containment cylinder + inner pressurized optical core
    const glassTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, bioColHeight, 24),
      matBioGlassLocal,
    );
    const fluidCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, bioColHeight, 14),
      sideIdx === 0 ? matLiquidTeal : matLiquidCyan,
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

    // 4 Machined titanium bulkhead clamp collars with brass seal O-rings
    [-2.8, -0.95, 0.95, 2.8].forEach((cy) => {
      const clamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.16, 16),
        matSteelDark,
      );
      clamp.position.y = cy;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.018, 10, 24),
        sideIdx === 0 ? matBrass : matCopper,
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

  const colX = isPortrait ? 1.92 : 3.38;
  [-colX, colX].forEach((px) => {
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
  const colBeamW = isPortrait ? 4.35 : 7.2;
  [1.15, -1.35].forEach((ly, tierIdx) => {
    const mainBeam = new THREE.Mesh(
      new THREE.BoxGeometry(colBeamW, 0.32, 0.56),
      matSandstone,
    );
    mainBeam.position.y = ly;
    const upperStep = new THREE.Mesh(
      new THREE.BoxGeometry(colBeamW + 0.25, 0.14, 0.68),
      matSandstoneDark,
    );
    upperStep.position.y = ly + 0.21;
    const brassFrieze = new THREE.Mesh(
      new THREE.BoxGeometry(colBeamW - 0.25, 0.065, 0.6),
      matBrass,
    );
    brassFrieze.position.y = ly - 0.13;
    colonnadeGroup.add(mainBeam, upperStep, brassFrieze);

    if (tierIdx === 0) {
      const kSpan = isPortrait ? 1.25 : 2.1;
      [-kSpan, -kSpan * 0.5, 0, kSpan * 0.5, kSpan].forEach((kx) => {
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
  transitionTorqueShaft.position.set(isPortrait ? -1.3 : -2.24, ACT_Y.empires - 3.3, 0.72);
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

  // Transition 5 -> 6: Jacketed Shielded Copper & Optical Telemetry Trunk Conduits
  const conduitX = isPortrait ? [-2.25, -1.75, 1.75, 2.25] : [-4.1, -3.2, 3.2, 4.1];
  conduitX.forEach((fx, idx) => {
    const dataCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx * 0.88, ACT_Y.craft - 0.35, -1.2),
      new THREE.Vector3(fx * 0.96, ACT_Y.craft - 2.6, -1.75),
      new THREE.Vector3(fx * 0.92, ACT_Y.craft - 5.1, -1.65),
      new THREE.Vector3(fx * 0.84, ACT_Y.contact + 0.14, -1.45),
    ]);
    root.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(dataCurve, 28, 0.026, 10, false),
        idx === 0 || idx === 3 ? matCopper : matSteelDark,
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
  addContactShadow(atelierDeck, 0, -1.15, isPortrait ? 3.1 : 4.6, 1.8);

  const pedH = isPortrait ? 0.62 : 0.92;
  const monolithPedestal = new THREE.Mesh(
    new RoundedBoxGeometry(isPortrait ? 2.25 : 3.45, pedH, 0.95, 2, 0.03),
    matDarkSlate,
  );
  monolithPedestal.position.y = pedH * 0.5;
  const monolithCollar = new THREE.Mesh(
    new RoundedBoxGeometry(isPortrait ? 2.48 : 3.75, 0.1, 1.04, 2, 0.02),
    matBrass,
  );
  monolithCollar.position.y = pedH + 0.02;
  monolithGroup.add(monolithPedestal, monolithCollar);

  const monolithBody = new THREE.Mesh(
    new RoundedBoxGeometry(monolithPanelW + 0.18, monolithPanelH + 0.12, 0.46, 3, 0.04),
    matDarkSlate,
  );
  monolithBody.position.y = monolithCenterY;
  monolithGroup.add(monolithBody);

  // Sculpted side armor fins & top/bottom sliding vault rails
  const finOffsetX = monolithPanelW * 0.5 + 0.23;
  [-finOffsetX, finOffsetX].forEach((fx) => {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, monolithPanelH - 0.08, 0.62),
      matSteelDark,
    );
    fin.position.set(fx, monolithCenterY, -0.04);
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, monolithPanelH - 0.48, 0.66),
      matTitanium,
    );
    rib.position.set(fx * 0.96, monolithCenterY, -0.02);
    monolithGroup.add(fin, rib);
  });

  // Top & bottom hydraulic vault door tracks
  [
    monolithCenterY + monolithPanelH * 0.5 + 0.11,
    monolithCenterY - monolithPanelH * 0.5 - 0.08,
  ].forEach((ry) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(monolithPanelW + 1.54, 0.11, 0.22),
      matSteelDark,
    );
    rail.position.set(0, ry, 0.26);
    monolithGroup.add(rail);
  });

  const topCowl = new THREE.Mesh(
    new THREE.BoxGeometry(monolithPanelW - 0.24, 0.18, 0.56),
    matSteelDark,
  );
  topCowl.position.set(0, monolithCenterY + monolithPanelH * 0.5 + 0.25, -0.02);
  monolithGroup.add(topCowl);

  // Laser-etched Titanium Monolith Front Face (unlit crisp display surface)
  let monolithTex = registerTexture(
    createTitaniumMonolithTexture(renderer, data, isPortrait),
  );
  const monolithFaceMat = createDisplayFaceMaterial(monolithTex);
  const monolithFace = new THREE.Mesh(
    new THREE.PlaneGeometry(monolithPanelW, monolithPanelH),
    monolithFaceMat,
  );
  monolithFace.position.set(0, monolithCenterY, 0.236);
  monolithGroup.add(monolithFace);

  // BESPOKE MECHANISM 1: Precision Machined Billet-Titanium Aerospace Blast Doors sliding outward on scroll
  function createVaultDoor(side: -1 | 1): THREE.Group {
    const door = new THREE.Group();
    door.position.set(side * vaultDoorBaseX, monolithCenterY, 0.31);

    const doorH = monolithPanelH + 0.08;
    const bayW = vaultDoorW - 0.3;
    const bayH = doorH - 0.36;

    // Outer gunmetal steel bulkhead frame leaf
    const panel = new THREE.Mesh(
      new RoundedBoxGeometry(vaultDoorW, doorH, 0.082, 2, 0.022),
      matSteelDark,
    );
    // Satin titanium chamfered inner frame bezel + dark obsidian armored core bay (zero moiré)
    const bayBezel = new THREE.Mesh(
      new RoundedBoxGeometry(bayW + 0.06, bayH + 0.06, 0.09, 2, 0.016),
      matTitanium,
    );
    const inset = new THREE.Mesh(
      new RoundedBoxGeometry(bayW, bayH, 0.096, 2, 0.014),
      matObsidian,
    );

    // Architectural horizontal structural cross-ribs top & bottom third (no random diagonal sticks)
    [-doorH * 0.22, doorH * 0.22].forEach((ry) => {
      const bolster = new THREE.Mesh(
        new RoundedBoxGeometry(vaultDoorW - 0.14, 0.11, 0.106, 2, 0.014),
        matSteelDark,
      );
      bolster.position.set(0, ry, 0.008);
      const bolsterTrim = new THREE.Mesh(
        new THREE.BoxGeometry(bayW - 0.06, 0.022, 0.112),
        matBrass,
      );
      bolsterTrim.position.set(0, ry, 0.01);
      door.add(bolster, bolsterTrim);
    });

    // Interlocking center lock wheel cam half + stepped brushed astragal seal at meeting seam
    const seamX = -side * (vaultDoorW * 0.5);
    const lockHalfArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.026, 12, 28, Math.PI),
      matBrass,
    );
    lockHalfArc.position.set(seamX, 0, 0.072);
    lockHalfArc.rotation.z = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const hubShape = new THREE.Shape();
    if (side === -1) {
      hubShape.absarc(0, 0, 0.145, Math.PI * 0.5, Math.PI * 1.5, false);
    } else {
      hubShape.absarc(0, 0, 0.145, -Math.PI * 0.5, Math.PI * 0.5, false);
    }
    hubShape.closePath();
    const lockHubPlate = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hubShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
      matTitanium,
    );
    lockHubPlate.position.set(seamX, 0, 0.056);
    door.add(lockHalfArc, lockHubPlate);

    // Ergonomic D-shaped brushed titanium pull handles on stepped steel escutcheons
    const handleX = -side * (vaultDoorW * 0.5 - 0.34);
    const escutcheon = new THREE.Mesh(
      new RoundedBoxGeometry(0.14, isPortrait ? 0.92 : 0.78, 0.028, 2, 0.01),
      matSteelDark,
    );
    escutcheon.position.set(handleX, 0, 0.056);
    const gripSpan = isPortrait ? 0.62 : 0.54;
    const handleGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, gripSpan, 18),
      matKnurledBrass,
    );
    handleGrip.position.set(handleX, 0, 0.115);
    [-gripSpan * 0.44, gripSpan * 0.44].forEach((hy) => {
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.022, 0.075, 12),
        matTitanium,
      );
      arm.rotation.x = Math.PI / 2;
      arm.position.set(handleX, hy, 0.082);
      door.add(arm);
    });

    const bxLim = vaultDoorW * 0.5 - 0.12;
    const byLim = doorH * 0.5 - 0.13;
    addHexBolts(
      door,
      [
        [-bxLim, byLim, 0.048],
        [bxLim, byLim, 0.048],
        [-bxLim, 0, 0.048],
        [bxLim, 0, 0.048],
        [-bxLim, -byLim, 0.048],
        [bxLim, -byLim, 0.048],
      ],
      matBrass,
      Math.PI / 2,
      0.022,
      0.028,
    );

    if (side === 1) {
      const astragal = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, doorH - 0.06, 0.022),
        matTitanium,
      );
      astragal.position.set(-vaultDoorW * 0.5, 0, 0.054);
      door.add(astragal);
    }

    door.add(panel, bayBezel, inset, escutcheon, handleGrip);
    return door;
  }

  const vaultDoorL = createVaultDoor(-1);
  const vaultDoorR = createVaultDoor(1);
  monolithGroup.add(vaultDoorL, vaultDoorR);

  // Left Sculpture: Cutaway Spun-Metal Bellmouth Axial Turbofan Engine
  const turbineStand = new THREE.Group();
  turbineStand.position.set(-sideSculptX, 0, sideSculptZ);
  turbineStand.rotation.y = isPortrait ? 0.34 : 0.42;
  turbineStand.scale.setScalar(sideSculptScale);
  atelierDeck.add(turbineStand);
  addContactShadow(atelierDeck, -sideSculptX, sideSculptZ, isPortrait ? 1.45 : 1.9, 1.5);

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
    new THREE.TorusGeometry(0.62, 0.048, 14, 36),
    matSteelDark,
  );
  aftNozzle.position.set(0, 1.16, -0.42);

  // Heat-tinted stainless core exhaust plug & stationary stator guide vanes
  const exhaustPlug = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.56, 24),
    matSteelDark,
  );
  exhaustPlug.rotation.x = -Math.PI / 2;
  exhaustPlug.position.set(0, 1.16, -0.44);

  const combustorLiner = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.028, 12, 32),
    matCopper,
  );
  combustorLiner.position.set(0, 1.16, -0.2);

  const statorVaneGeo = createAirfoilBladeGeometry(0.46, 0.075);
  for (let sv = 0; sv < 10; sv++) {
    const sAng = (sv / 10) * Math.PI * 2;
    const vaneHolder = new THREE.Group();
    vaneHolder.position.set(0, 1.16, -0.18);
    vaneHolder.rotation.z = sAng;
    const vane = new THREE.Mesh(statorVaneGeo, matSteelDark);
    vane.position.y = 0.14;
    vane.rotation.y = -0.35;
    vaneHolder.add(vane);
    turbineStand.add(vaneHolder);
  }
  turbineStand.add(shroudRing, copperStator, aftNozzle, exhaustPlug, combustorLiner);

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

  // 14-Blade Carbon-Titanium Fan Rotor + Painted Bird-Strike Balance Spiral Spinner Nose
  const turbineRotor = new THREE.Group();
  turbineRotor.position.set(0, 1.16, 0.12);
  const spinnerPts: THREE.Vector2[] = [];
  for (let s = 0; s <= 16; s++) {
    const t = s / 16;
    spinnerPts.push(new THREE.Vector2(Math.sin((1 - t) * Math.PI * 0.5) * 0.21, t * 0.48 - 0.1));
  }
  const hubCone = new THREE.Mesh(
    new THREE.LatheGeometry(spinnerPts, 32),
    matSpinnerCone,
  );
  hubCone.rotation.x = Math.PI / 2;
  hubCone.position.z = 0.06;
  const spinnerCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.015, 10, 28),
    matBrass,
  );
  spinnerCollar.position.z = 0.06;
  const spinnerTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 16, 16),
    matTitanium,
  );
  spinnerTip.position.z = 0.43;
  turbineRotor.add(hubCone, spinnerCollar, spinnerTip);

  const bladeGeo = createAirfoilBladeGeometry(0.54, 0.11);
  for (let b = 0; b < 14; b++) {
    const ang = (b / 14) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = ang;
    const blade = new THREE.Mesh(bladeGeo, b % 2 === 0 ? matCarbon : matTitanium);
    blade.position.y = 0.12;
    blade.rotation.y = 0.48;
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
  aiPod.position.set(sideSculptX, 0, sideSculptZ);
  aiPod.rotation.y = isPortrait ? -0.34 : -0.42;
  aiPod.scale.setScalar(sideSculptScale);
  atelierDeck.add(aiPod);
  addContactShadow(atelierDeck, sideSculptX, sideSculptZ, isPortrait ? 1.45 : 1.85, 1.5);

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
    matOpticalLens,
  );
  aiCorePrism.position.y = 1.04;
  const aiCoreGlassShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.35, 0),
    matCrystalGlass,
  );
  aiCoreGlassShell.position.y = 1.04;
  // Machined copper radial heatsink fins at base & crown of optical AI pod
  for (let hf = 0; hf < 6; hf++) {
    const fin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44 - hf * 0.025, 0.45 - hf * 0.025, 0.02, 24),
      hf % 2 === 0 ? matCopper : matSteelDark,
    );
    fin.position.y = 0.36 + hf * 0.045;
    aiPod.add(fin);
  }
  aiPod.add(aiCorePrism, aiCoreGlassShell);

  const aiGyroOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.024, 12, 36),
    matBrass,
  );
  aiGyroOuter.position.y = 1.04;
  aiGyroOuter.rotation.x = Math.PI / 2.6;
  const aiGyroInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.02, 12, 36),
    matTitanium,
  );
  aiGyroInner.position.y = 1.04;
  aiGyroInner.rotation.y = Math.PI / 3;
  aiPod.add(aiGyroOuter, aiGyroInner);

  // Spinning Multi-Lens Optical LiDAR Sensor Turret atop AI Pod
  const lidarTurret = new THREE.Group();
  lidarTurret.position.set(0, 2.02, 0);
  const lidarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.28, 24),
    matCarbon,
  );
  const lidarShroud = new THREE.Mesh(
    new RoundedBoxGeometry(0.36, 0.12, 0.14, 2, 0.02),
    matDarkSlate,
  );
  lidarShroud.position.set(0, 0.02, 0.19);
  const lidarOpticalBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.246, 0.246, 0.085, 24),
    matOpticalLens,
  );
  lidarOpticalBand.position.y = 0.02;
  [-0.085, 0.085].forEach((lx) => {
    const apertureRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.04, 16),
      matBrass,
    );
    apertureRim.rotation.x = Math.PI / 2;
    apertureRim.position.set(lx, 0.02, 0.25);
    const lensGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.046, 16),
      matOpticalLens,
    );
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(lx, 0.02, 0.252);
    lidarTurret.add(apertureRim, lensGlass);
  });
  const lidarCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.06, 24),
    matBrass,
  );
  lidarCap.position.y = 0.17;
  lidarTurret.add(lidarBody, lidarShroud, lidarOpticalBand, lidarCap);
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
  caliperGroup.position.set(0, 0.24, isPortrait ? 2.15 : 2.08);
  caliperGroup.rotation.set(-0.34, 0.06, 0);
  if (isPortrait) caliperGroup.scale.setScalar(0.76);
  atelierDeck.add(caliperGroup);
  addContactShadow(atelierDeck, 0, isPortrait ? 2.15 : 2.08, isPortrait ? 1.75 : 2.3, 0.8);

  const caliperStand = new THREE.Mesh(
    new RoundedBoxGeometry(1.98, 0.14, 0.42, 2, 0.025),
    matDarkSlate,
  );
  caliperStand.position.y = -0.16;
  const caliperBeam = new THREE.Mesh(
    new RoundedBoxGeometry(1.86, 0.13, 0.044, 2, 0.009),
    matTitanium,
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
    matTitanium,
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
  shroudGroup.position.set(0, droneShroudCenterY, -1.45);
  droneDeck.add(shroudGroup);

  const rollerSpan = droneShroudW + 0.38;
  const droneRollerDrum = new THREE.Group();
  droneRollerDrum.position.set(0, droneShroudHalfH + 0.08, 0.2);
  const drumCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, rollerSpan, 20),
    matSteelDark,
  );
  drumCylinder.rotation.z = Math.PI / 2;
  droneRollerDrum.add(drumCylinder);
  [-(droneShroudW * 0.5 + 0.07), droneShroudW * 0.5 + 0.07].forEach((bx) => {
    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16),
      matBrass,
    );
    endCap.rotation.z = Math.PI / 2;
    endCap.position.x = bx;
    droneRollerDrum.add(endCap);
  });
  shroudGroup.add(droneRollerDrum);

  const droneCurtainPivot = new THREE.Group();
  droneCurtainPivot.position.set(0, droneShroudHalfH, 0.0);
  shroudGroup.add(droneCurtainPivot);

  let droneShroudTex = registerTexture(
    createDroneShroudTexture(renderer, data, isPortrait),
  );
  const curvedShroud = createCurvedSurfaceMesh(
    droneShroudW,
    droneShroudH,
    isPortrait ? 5.6 : 6.4,
    droneShroudTex,
    0.72,
  );
  curvedShroud.position.y = -droneShroudHalfH;
  droneCurtainPivot.add(curvedShroud);

  tagInteractive(curvedShroud, {
    type: 'open-url',
    url: 'https://drive.google.com/drive/folders/1CBDIHavbr6G4BKv584wiJ3evwYHoUePb',
  });

  const droneHemBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, droneShroudW + 0.08, 14),
    matBrass,
  );
  droneHemBar.rotation.z = Math.PI / 2;
  droneHemBar.position.set(0, -droneShroudHalfH, 0.18);
  shroudGroup.add(droneHemBar);

  const gantryLegX = droneShroudW * 0.5 + 0.11;
  const gantryLegTopY = droneShroudHalfH + 0.08;
  const gantryLegH = droneShroudCenterY + gantryLegTopY;
  [-gantryLegX, gantryLegX].forEach((tx) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, gantryLegH, 0.18),
      matSteelDark,
    );
    leg.position.set(tx, gantryLegTopY - gantryLegH * 0.5, 0.2);
    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.12, 0.4),
      matBrass,
    );
    flange.position.set(tx, -droneShroudCenterY + 0.06, 0.2);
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

  const pylonX = isPortrait ? 1.48 : 2.58;
  droneDeck.add(createTransmissionPylon(-pylonX));
  droneDeck.add(createTransmissionPylon(pylonX));

  // High-Voltage Copper Transmission Wire
  const wireEndX = isPortrait ? 1.04 : 2.14;
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-wireEndX, 1.52, 0.92),
    new THREE.Vector3(-wireEndX * 0.5, 1.44, 0.92),
    new THREE.Vector3(0.0, 1.4, 0.92),
    new THREE.Vector3(wireEndX * 0.5, 1.44, 0.92),
    new THREE.Vector3(wireEndX, 1.52, 0.92),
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
  if (isPortrait) droneGroup.scale.setScalar(0.84);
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
  // Recessed anodized sensor bar + micro dual amber navigation stipules (replaces thick neon strip)
  const droneSensorBar = new THREE.Mesh(
    new RoundedBoxGeometry(0.36, 0.042, 0.065, 2, 0.012),
    matDarkSlate,
  );
  droneSensorBar.position.set(0, 0.02, 0.3);
  [-0.12, 0.12].forEach((bx) => {
    const microLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 10, 10),
      matTealGlow,
    );
    microLed.position.set(bx, 0.02, 0.335);
    droneGroup.add(microLed);
  });

  // Front Multi-Element Coated Sapphire Optical Camera Gimbal Pod
  const gimbalHousing = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 18, 18),
    matDarkSlate,
  );
  gimbalHousing.position.set(0, -0.14, 0.28);
  const gimbalLensBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.068, 0.07, 18),
    matSteelDark,
  );
  gimbalLensBarrel.rotation.x = Math.PI / 2;
  gimbalLensBarrel.position.set(0, -0.14, 0.355);
  const gimbalBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.008, 8, 20),
    matBrass,
  );
  gimbalBezel.position.set(0, -0.14, 0.39);
  const gimbalLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.022, 18),
    matOpticalLens,
  );
  gimbalLens.rotation.x = Math.PI / 2;
  gimbalLens.position.set(0, -0.14, 0.382);

  // Top GPS Telemetry Puck Mast
  const gpsStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10),
    matTitanium,
  );
  gpsStem.position.set(0.22, 0.22, -0.14);
  const gpsPuck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.035, 16),
    matBrass,
  );
  gpsPuck.position.set(0.22, 0.32, -0.14);

  // Dual Carbon Landing Skids with Molded Elastomer Rubber Damper Feet
  [-0.32, 0.32].forEach((sx) => {
    const skid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.78, 10),
      matCarbon,
    );
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.34, 0);
    [-0.38, 0.38].forEach((fz) => {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.03, 0.055, 10),
        matObsidian,
      );
      foot.rotation.x = Math.PI / 2;
      foot.position.set(sx, -0.34, fz);
      droneGroup.add(foot);
    });
    [-0.18, 0.18].forEach((sz) => {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.24, 10),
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
    droneSensorBar,
    gimbalHousing,
    gimbalLensBarrel,
    gimbalBezel,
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

  // 4 Carbon X-Arms + Copper Stator Motors + Airfoil Carbon Propellers (no cartoon glow rings)
  const dronePropellers: THREE.Group[] = [];
  const droneBladeGeo = createAirfoilBladeGeometry(0.28, 0.048);
  droneBladeGeo.rotateX(Math.PI / 2);
  const emiFluxArcMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach(
    (ang, idx) => {
      const armLen = 0.75;
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, armLen, 12),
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
      const motorBell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.092, 0.085, 18),
        matCopper,
      );
      motorBell.position.set(mx, 0.068, mz);
      const motorCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.092, 0.035, 18),
        matSteelDark,
      );
      motorCap.position.set(mx, 0.125, mz);

      const navLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 10, 10),
        idx < 2 ? matGreenLed : matRedLed,
      );
      navLed.position.set(mx, 0.015, mz);
      droneGroup.add(motorBell, motorCap, navLed);

      const rotor = new THREE.Group();
      rotor.position.set(mx, 0.155, mz);
      for (let bp = 0; bp < 2; bp++) {
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.y = bp * Math.PI;
        const blade = new THREE.Mesh(droneBladeGeo, matCarbon);
        blade.position.z = 0.024;
        blade.rotation.z = 0.2;
        bladeHolder.add(blade);
        rotor.add(bladeHolder);
      }
      const bladeClamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.022, 14),
        matTitanium,
      );
      const propHub = new THREE.Mesh(
        new THREE.ConeGeometry(0.034, 0.055, 16),
        matBrass,
      );
      propHub.position.y = 0.032;
      rotor.add(bladeClamp, propHub);
      droneGroup.add(rotor);
      dronePropellers.push(rotor);
    },
  );

  // 3 Delicate Hairline Translucent EMI Induction Field Rings around the wire
  const emiFieldRings: THREE.Mesh[] = [];
  [-0.56, 0, 0.56].forEach((fx, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 + (i === 1 ? 0.08 : 0), 0.006, 8, 36),
      emiFluxArcMat,
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(fx, 1.4, 0.92);
    droneDeck.add(ring);
    emiFieldRings.push(ring);
  });

  // Enhanced Flanking Substation Transformer Cabinets (Cooling Radiator Fins + HV Porcelain Bushings)
  const cabOffsetX = isPortrait ? 1.02 : 1.74;
  const transformerSpecs: [number, string, string, string][] = [
    [-cabOffsetX, 'NATIONAL SYMPOSIUM', 'TORQUE 2K25 · UCEK', '#2dd4bf'],
    [cabOffsetX, 'SOLE DEVELOPER', 'CLUB APEX PLATFORM', '#fbbf24'],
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
    if (isPortrait) cab.scale.setScalar(0.74);
    addContactShadow(droneDeck, tx, 2.15, isPortrait ? 1.45 : 2.0, 1.0);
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

    // Analog substation oil-temp pressure gauge mounted above top right corner
    const gaugeHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.065, 20),
      matBrass,
    );
    gaugeHousing.rotation.x = Math.PI / 2;
    gaugeHousing.position.set(0.6, 0.72, 0.14);
    const gaugeStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10),
      matBrass,
    );
    gaugeStem.position.set(0.6, 0.65, 0.14);
    const gaugeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.092, 20),
      matGaugeDial,
    );
    gaugeFace.position.set(0.6, 0.72, 0.175);
    cab.add(gaugeHousing, gaugeStem, gaugeFace);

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
  chamberGroup.position.set(isPortrait ? 0.38 : 1.15, isPortrait ? 2.48 : 2.08, -0.9);
  chamberGroup.rotation.y = isPortrait ? -0.04 : -0.1;
  dnaDeck.add(chamberGroup);

  let bioChamberTex = registerTexture(
    createBioChamberTexture(renderer, data, isPortrait),
  );
  const bioCurveR = isPortrait ? 4.8 : 5.2;
  const curvedChamber = createCurvedSurfaceMesh(
    bioChamberW,
    bioChamberH,
    bioCurveR,
    bioChamberTex,
    0.72,
  );
  chamberGroup.add(curvedChamber);

  // BESPOKE MECHANISM 3: Telescoping Cylindrical Anodized Titanium Containment Shutters!
  const matBioShutter = new THREE.MeshStandardMaterial({
    color: 0x162030,
    roughness: 0.46,
    metalness: 0.52,
    envMapIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  const bioShutterHalfH = bioHalfH * 0.9;
  const bioShutterRestY = bioHalfH * 0.558;
  const bioShutterTop = createCurvedShutterMesh(
    bioChamberW + 0.08,
    bioShutterHalfH,
    bioCurveR,
    matBioShutter,
    0.08,
  );
  bioShutterTop.position.y = bioShutterRestY;
  const bioShutterBot = createCurvedShutterMesh(
    bioChamberW + 0.08,
    bioShutterHalfH,
    bioCurveR,
    matBioShutter,
    0.08,
  );
  bioShutterBot.position.y = -bioShutterRestY;
  chamberGroup.add(bioShutterTop, bioShutterBot);

  const flangeCurvePts: THREE.Vector3[] = [];
  const flRadius = bioCurveR + 0.02;
  const flSpan = (bioChamberW + 0.12) / flRadius;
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
    new THREE.TubeGeometry(flangeCurve, 28, 0.048, 12, false),
    matBrass,
  );
  topFlange.position.y = bioHalfH + 0.03;
  const botFlange = topFlange.clone();
  botFlange.position.y = -(bioHalfH + 0.03);
  chamberGroup.add(topFlange, botFlange);

  const chamberBase = new THREE.Mesh(
    new THREE.CylinderGeometry(isPortrait ? 1.15 : 1.78, isPortrait ? 1.32 : 1.98, 0.62, 24),
    matDarkSlate,
  );
  chamberBase.position.set(0, -(bioHalfH + 0.34), -0.2);
  chamberGroup.add(chamberBase);

  // Monumental 3D Rotating DNA Double Helix (Sapphire Anodized Titanium & Warm Copper Phosphate Strands)
  const dnaX = isPortrait ? -1.25 : -2.05;
  const dnaZ = isPortrait ? 0.92 : 0.55;
  const dnaPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(isPortrait ? 0.58 : 0.76, isPortrait ? 0.68 : 0.88, 0.26, 28),
    matDarkSlate,
  );
  dnaPlinth.position.set(dnaX, 0.13, dnaZ);
  const dnaPlinthCollar = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 0.59 : 0.77, 0.024, 12, 36),
    matBrass,
  );
  dnaPlinthCollar.rotation.x = Math.PI / 2;
  dnaPlinthCollar.position.set(dnaX, 0.26, dnaZ);
  dnaDeck.add(dnaPlinth, dnaPlinthCollar);

  const matDnaBackboneSteel = new THREE.MeshPhysicalMaterial({
    color: 0x1e40af,
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const matRungSapphire = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.88,
    clearcoatRoughness: 0.06,
  });
  const matRungJade = new THREE.MeshPhysicalMaterial({
    color: 0x0f766e,
    roughness: 0.18,
    metalness: 0.12,
    clearcoat: 0.88,
    clearcoatRoughness: 0.06,
  });

  const dnaHelixGroup = createDnaHelixAssembly(
    isPortrait ? 2.65 : 3.15,
    isPortrait ? 0.42 : 0.55,
    2.1,
    16,
    matDnaBackboneSteel,
    matCopper,
    [matCeramic, matBrass, matRungSapphire, matRungJade],
    matBrass,
  );
  dnaHelixGroup.position.set(dnaX, 0.32, dnaZ);
  dnaDeck.add(dnaHelixGroup);

  // Borosilicate Lathe-Turned Reagent Vials Rack with Translucent Physical Serums & Crimp Seals
  const vialRack = new THREE.Group();
  vialRack.position.set(isPortrait ? -0.82 : -1.32, 0, isPortrait ? 1.95 : 2.08);
  vialRack.rotation.y = 0.28;
  if (isPortrait) vialRack.scale.setScalar(0.8);
  dnaDeck.add(vialRack);
  addContactShadow(dnaDeck, isPortrait ? -0.82 : -1.32, isPortrait ? 1.95 : 2.08, 1.15, 0.65);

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
  const vialGeo = new THREE.LatheGeometry(vialProfile, 28);
  const vialBubbles: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[] = [];
  const bubbleGeo = new THREE.SphereGeometry(0.014, 10, 10);
  [matLiquidCyan, matLiquidTeal, matLiquidAmber, matLiquidCobalt].forEach((lMat, i) => {
    const vx = -0.36 + i * 0.24;
    const tube = new THREE.Mesh(vialGeo, matVialGlass);
    tube.position.set(vx, 0.08, 0);
    const liquidH = 0.28 + (i % 2) * 0.1;
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.051, 0.051, liquidH, 18),
      lMat,
    );
    liquid.position.set(vx, 0.095 + liquidH * 0.5, 0);
    // Calibration graduation brass ring at meniscus height
    const meniscusMark = new THREE.Mesh(
      new THREE.TorusGeometry(0.0685, 0.0028, 6, 20),
      matBrass,
    );
    meniscusMark.rotation.x = Math.PI / 2;
    meniscusMark.position.set(vx, 0.095 + liquidH, 0);
    const crimpCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.06, 18),
      matTitanium,
    );
    crimpCollar.position.set(vx, 0.78, 0);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.045, 18),
      matSteelDark,
    );
    cap.position.set(vx, 0.82, 0);
    vialRack.add(tube, liquid, meniscusMark, crimpCollar, cap);

    const bubble = new THREE.Mesh(bubbleGeo, matBioGlass);
    bubble.position.set(vx, 0.2, 0);
    vialRack.add(bubble);
    vialBubbles.push({
      mesh: bubble,
      baseY: 0.14,
      speed: 0.48 + i * 0.09,
      phase: i * 1.4,
    });
  });

  // Binocular Siedentopf C-Arm Optical Compound Microscope (Right Foreground)
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(isPortrait ? 1.08 : 2.05, 0, isPortrait ? 1.85 : 2.02);
  scopeGroup.rotation.y = -0.48;
  scopeGroup.scale.setScalar(isPortrait ? 0.78 : 0.95);
  dnaDeck.add(scopeGroup);
  addContactShadow(dnaDeck, isPortrait ? 1.08 : 2.05, isPortrait ? 1.85 : 2.02, 1.05, 1.15);

  const scopeBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.14, 0.92, 2, 0.025),
    matDarkSlate,
  );
  scopeBase.position.y = 0.07;
  const condenserMount = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.07, 22),
    matSteelDark,
  );
  condenserMount.position.set(0, 0.17, 0.14);
  const condenserLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.025, 22),
    matOpticalLens,
  );
  condenserLens.position.set(0, 0.21, 0.14);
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
  const stageVernierKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.12, 14),
    matKnurledBrass,
  );
  stageVernierKnob.position.set(0.28, 0.5, 0.24);
  const slideGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.016, 0.15),
    matVialGlass,
  );
  slideGlass.position.set(0, 0.594, 0.12);
  // Dual spring-steel slide clips clamping specimen slide
  [-0.13, 0.13].forEach((cx) => {
    const clip = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.012, 0.16),
      matTitanium,
    );
    clip.position.set(cx, 0.6, 0.04);
    scopeGroup.add(clip);
  });
  const specimenStain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.008, 18),
    matLiquidTeal,
  );
  specimenStain.position.set(0, 0.604, 0.12);
  const turretHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.12, 24),
    matBrass,
  );
  turretHead.position.set(0, 0.98, 0.12);
  [-0.1, 0, 0.1].forEach((ox, idx) => {
    const lensH = 0.18 + (idx === 1 ? 0.06 : 0);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.028, lensH, 16),
      idx === 1 ? matCopper : matSteelDark,
    );
    lens.position.set(ox, 0.84, 0.12 + (idx === 1 ? 0.04 : -0.02));
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.006, 8, 18),
      matBrass,
    );
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.set(ox, 0.77 - (idx === 1 ? 0.02 : 0), lens.position.z);
    const objGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.014, 14),
      matOpticalLens,
    );
    objGlass.position.set(ox, lens.position.y - lensH * 0.5, lens.position.z);
    scopeGroup.add(lens, lensRing, objGlass);
  });

  // Binocular prism head + dual diverged titanium eyepieces & rubber cups
  const prismHead = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.14, 0.22, 2, 0.025),
    matDarkSlate,
  );
  prismHead.position.set(0, 1.12, 0.08);
  prismHead.rotation.x = -0.35;
  [-0.072, 0.072].forEach((ex) => {
    const ocular = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.056, 0.44, 18),
      matTitanium,
    );
    ocular.position.set(ex, 1.38, -0.06);
    ocular.rotation.x = -0.56;
    ocular.rotation.z = ex > 0 ? -0.08 : 0.08;
    const eyeCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.052, 0.065, 18),
      matObsidian,
    );
    eyeCup.position.set(ex * 1.12, 1.58, -0.185);
    eyeCup.rotation.x = -0.56;
    eyeCup.rotation.z = ex > 0 ? -0.08 : 0.08;
    const ocularLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.014, 16),
      matOpticalLens,
    );
    ocularLens.position.set(ex * 1.14, 1.605, -0.2);
    ocularLens.rotation.x = -0.56;
    scopeGroup.add(ocular, eyeCup, ocularLens);
  });
  const focusKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.34, 24),
    matKnurledBrass,
  );
  focusKnob.rotation.z = Math.PI / 2;
  focusKnob.position.set(0, 0.38, -0.34);
  scopeGroup.add(
    scopeBase,
    condenserMount,
    condenserLens,
    scopeArm,
    scopeStage,
    stageVernierKnob,
    slideGlass,
    specimenStain,
    turretHead,
    prismHead,
    focusKnob,
  );

  // Precision Coated-Sapphire & Brass Synaptic Lattice beside the DNA Helix
  const neuralNodes: THREE.Mesh[] = [];
  const latOff = isPortrait ? -0.45 : 0;
  const nodePositions = [
    new THREE.Vector3(-1.18 + latOff, 0.92, 1.05),
    new THREE.Vector3(-0.92 + latOff, 1.38, 1.22),
    new THREE.Vector3(-1.22 + latOff, 1.88, 1.08),
    new THREE.Vector3(-0.92 + latOff, 2.32, 0.95),
    new THREE.Vector3(-0.82 + latOff, 1.15, 0.92),
    new THREE.Vector3(-0.8 + latOff, 1.82, 1.15),
  ];
  const nodeGeo = new THREE.SphereGeometry(0.062, 18, 18);
  const collarGeo = new THREE.TorusGeometry(0.072, 0.009, 8, 20);
  nodePositions.forEach((pos, idx) => {
    const node = new THREE.Mesh(nodeGeo, idx % 2 === 0 ? matOpticalLens : matBrass);
    node.position.copy(pos);
    const collar = new THREE.Mesh(collarGeo, matTitanium);
    collar.position.copy(pos);
    collar.rotation.set(idx * 0.6, idx * 0.9, 0);
    dnaDeck.add(node, collar);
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
  const toranaColX = isPortrait ? 1.48 : 2.32;
  const stambhaH = isPortrait ? 4.02 : 3.16;
  const lintelY = isPortrait ? 4.68 : 3.9;
  [-toranaColX, toranaColX].forEach((px) => {
    const plinthGeo = new RoundedBoxGeometry(0.62, 0.36, 0.62, 2, 0.025);
    applyVertexAmbientOcclusion(plinthGeo, -0.18, 0.18, 0.56);
    const plinth = new THREE.Mesh(plinthGeo, matSandstoneDarkAo);
    plinth.position.set(px, 0.18, 0);
    const subPlinth = new THREE.Mesh(
      new RoundedBoxGeometry(0.48, 0.16, 0.48, 2, 0.02),
      matBrass,
    );
    subPlinth.position.set(px, 0.42, 0);
    const shaftGeo = createStambhaShaftGeometry(stambhaH);
    applyVertexAmbientOcclusion(shaftGeo, -stambhaH * 0.5, stambhaH * 0.5, 0.58);
    const shaft = new THREE.Mesh(shaftGeo, matSandstoneAo);
    shaft.position.set(px, 0.48 + stambhaH * 0.5, 0);
    const midBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.036, 12, 24),
      matBrass,
    );
    midBand.rotation.x = Math.PI / 2;
    midBand.position.set(px, 0.48 + stambhaH * 0.5, 0);
    const capital = new THREE.Mesh(
      new RoundedBoxGeometry(0.58, 0.24, 0.58, 2, 0.025),
      matBrass,
    );
    capital.position.set(px, lintelY - 0.22, 0);
    toranaGroup.add(plinth, subPlinth, shaft, midBand, capital);
  });

  // Gilded Torana Lintel Beam, Lotus Medallions & Hammered Copper/Brass Kalasha Crown
  const lintelW = isPortrait ? 3.56 : 5.32;
  const lintelGeo = new THREE.BoxGeometry(lintelW, 0.24, 0.44);
  applyVertexAmbientOcclusion(lintelGeo, -0.12, 0.12, 0.68);
  const lintel = new THREE.Mesh(lintelGeo, matSandstoneAo);
  lintel.position.set(0, lintelY, 0);
  const lintelTrim = new THREE.Mesh(
    new THREE.BoxGeometry(lintelW + 0.08, 0.06, 0.48),
    matBrass,
  );
  lintelTrim.position.set(0, lintelY + 0.14, 0);
  const crownArch = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 1.15 : 1.48, 0.075, 14, 44, Math.PI),
    matBrass,
  );
  crownArch.scale.set(1.12, 0.56, 1);
  crownArch.position.set(0, lintelY + 0.04, 0.05);
  const crownH = isPortrait ? 0.72 : 0.94;
  const kalashaBase = new THREE.Mesh(
    createLotusCapitalGeometry(),
    matBrass,
  );
  kalashaBase.scale.setScalar(0.55);
  kalashaBase.position.set(0, lintelY + crownH - 0.14, 0.05);
  const kalasha = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 20, 20),
    matCopper,
  );
  kalasha.position.set(0, lintelY + crownH, 0.05);
  const kalashaSpire = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.24, 16),
    matBrass,
  );
  kalashaSpire.position.set(0, lintelY + crownH + 0.22, 0.05);
  toranaGroup.add(lintel, lintelTrim, crownArch, kalashaBase, kalasha, kalashaSpire);

  // BESPOKE MECHANISM 4: REAL Physically Unrolling Royal Copper-Plate & Sanskrit Scroll!
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(0, scrollCenterY, 0.0);
  toranaGroup.add(scrollGroup);

  const royalScrollPivot = new THREE.Group();
  scrollGroup.add(royalScrollPivot);

  let royalScrollTex = registerTexture(
    createRoyalCharterScrollTexture(renderer, data, isPortrait),
  );
  const curvedScroll = createCurvedSurfaceMesh(
    scrollPanelW,
    scrollPanelH,
    isPortrait ? 6.4 : 7.6,
    royalScrollTex,
    0.72,
  );
  royalScrollPivot.add(curvedScroll);

  function createRoyalScrollRoller(): THREE.Group {
    const rollerGrp = new THREE.Group();
    const goldShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, scrollPanelH + 0.3, 18),
      matBrass,
    );
    const parchmentSpool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, scrollPanelH, 18),
      matParchmentRoll,
    );
    [-(scrollPanelH * 0.5 + 0.01), scrollPanelH * 0.5 + 0.01].forEach((cy) => {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.165, 0.08, 18),
        matBrass,
      );
      collar.position.y = cy;
      rollerGrp.add(collar);
    });
    const finialTop = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), matCopper);
    finialTop.position.y = scrollPanelH * 0.5 + 0.22;
    const finialBot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), matCopper);
    finialBot.position.y = -(scrollPanelH * 0.5 + 0.22);
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2;
      const flute = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, scrollPanelH - 0.04, 0.022),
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

  const scrollTieBand = new THREE.Group();
  const ribbonLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.045, 10, 28),
    matCrimsonSeal,
  );
  ribbonLoop.rotation.x = Math.PI / 2;
  const waxSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.055, 20),
    matCrimsonSeal,
  );
  waxSeal.rotation.x = Math.PI / 2;
  waxSeal.position.z = 0.34;
  const sealEmboss = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.015, 8, 20),
    matBrass,
  );
  sealEmboss.position.z = 0.365;
  scrollTieBand.add(ribbonLoop, waxSeal, sealEmboss);
  scrollGroup.add(scrollTieBand);

  // Left Sculpture: Carved Sandstone Imperial Obelisk + Sculpted Padma Lotus Bell + Rotating 16-Spoke Bronze Chakra Capital
  const empSideX = isPortrait ? 1.38 : 2.66;
  const empSideZ = isPortrait ? 1.48 : 1.05;
  const empSideScale = isPortrait ? 0.72 : 0.92;

  const obeliskGroup = new THREE.Group();
  obeliskGroup.position.set(-empSideX, 0, empSideZ);
  obeliskGroup.rotation.y = isPortrait ? 0.32 : 0.4;
  obeliskGroup.scale.setScalar(empSideScale);
  empiresDeck.add(obeliskGroup);

  const obeliskBaseGeo = new THREE.BoxGeometry(1.14, 0.24, 0.56);
  applyVertexAmbientOcclusion(obeliskBaseGeo, -0.12, 0.12, 0.54);
  const obeliskBase = new THREE.Mesh(obeliskBaseGeo, matSandstoneDarkAo);
  obeliskBase.position.y = 0.12;
  let obeliskTex = registerTexture(createRoyalObeliskTexture(renderer));
  const obeliskFaceMat = createDisplayFaceMaterial(obeliskTex);
  const obeliskPillarGeo = new THREE.BoxGeometry(0.92, 2.15, 0.34);
  applyVertexAmbientOcclusion(obeliskPillarGeo, -1.075, 1.075, 0.62);
  const obeliskPillar = new THREE.Mesh(obeliskPillarGeo, [
    matSandstoneAo,
    matSandstoneAo,
    matBrass,
    matSandstoneDarkAo,
    obeliskFaceMat,
    matSandstoneAo,
  ]);
  obeliskPillar.position.y = 1.32;
  obeliskGroup.add(obeliskBase, obeliskPillar);

  const lotusBell = new THREE.Mesh(
    createLotusCapitalGeometry(),
    matBrass,
  );
  lotusBell.position.y = 2.4;
  const abacusRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20),
    matSandstoneDark,
  );
  abacusRing.position.y = 2.75;
  obeliskGroup.add(lotusBell, abacusRing);

  const royalChakraWheel = new THREE.Group();
  royalChakraWheel.position.set(0, 3.16, 0);
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.038, 14, 36),
    matBrass,
  );
  const wheelHub = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 16, 16),
    matCopper,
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

  // Right Sculpture: Carved Deccan Sandstone Bastion & Gilded Chhatri Pavilion
  const fortGroup = new THREE.Group();
  fortGroup.position.set(empSideX, 0, empSideZ);
  fortGroup.rotation.y = isPortrait ? -0.32 : -0.4;
  fortGroup.scale.setScalar(empSideScale);
  empiresDeck.add(fortGroup);

  const fortPlinthGeo = new THREE.CylinderGeometry(0.76, 0.88, 0.38, 16);
  applyVertexAmbientOcclusion(fortPlinthGeo, -0.19, 0.19, 0.54);
  const fortPlinth = new THREE.Mesh(fortPlinthGeo, matSandstoneDarkAo);
  fortPlinth.position.y = 0.19;
  const fortTowerGeo = new THREE.CylinderGeometry(0.62, 0.72, 1.35, 16);
  applyVertexAmbientOcclusion(fortTowerGeo, -0.675, 0.675, 0.62);
  const fortTower = new THREE.Mesh(fortTowerGeo, matSandstoneAo);
  fortTower.position.y = 1.05;
  const corniceBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.625, 0.036, 10, 24),
    matSandstoneDark,
  );
  corniceBand.rotation.x = Math.PI / 2;
  corniceBand.position.y = 1.71;
  fortGroup.add(fortPlinth, fortTower, corniceBand);

  const merlonGeo = createTrefoilMerlonGeometry();
  applyVertexAmbientOcclusion(merlonGeo, -0.14, 0.17, 0.66);
  for (let m = 0; m < 10; m++) {
    const a = (m / 10) * Math.PI * 2;
    const merlon = new THREE.Mesh(merlonGeo, matSandstoneAo);
    merlon.position.set(Math.cos(a) * 0.56, 1.84, Math.sin(a) * 0.56);
    merlon.rotation.y = -a + Math.PI / 2;
    fortGroup.add(merlon);
  }

  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.68, 12),
      matBrass,
    );
    col.position.set(Math.cos(a) * 0.32, 2.08, Math.sin(a) * 0.32);
    fortGroup.add(col);
  }
  const chhatriDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    matBrass,
  );
  chhatriDome.position.y = 2.4;
  const amalaka = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.035, 12, 20),
    matCopper,
  );
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.y = 2.83;
  const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 16), matBrass);
  domeSpire.position.y = 2.95;
  fortGroup.add(chhatriDome, amalaka, domeSpire);
  addContactShadow(empiresDeck, -empSideX, empSideZ, isPortrait ? 1.25 : 1.6, 1.2);
  addContactShadow(empiresDeck, empSideX, empSideZ, isPortrait ? 1.4 : 1.9, 1.4);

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

  // Twin Lathe-Turned Heritage Vilakku Brass Diya Pedestal Lamps with Volumetric GLSL Flames & Warm Firelight
  const diyaGeo = createDiyaLampGeometry();
  const diyaFlames: THREE.Mesh[] = [];
  const diyaX = isPortrait ? 0.84 : 1.44;
  [-diyaX, diyaX].forEach((dx, idx) => {
    const diya = new THREE.Group();
    diya.position.set(dx, 0, 2.15);
    if (isPortrait) diya.scale.setScalar(0.84);
    addContactShadow(empiresDeck, dx, 2.15, 0.85, 0.85);

    const lampBody = new THREE.Mesh(diyaGeo, matBrass);
    const copperRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.016, 10, 20),
      matCopper,
    );
    copperRing.rotation.x = Math.PI / 2;
    copperRing.position.y = 0.68;
    const oilPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.022, 24),
      matLiquidAmber,
    );
    oilPool.position.y = 0.812;
    const cottonWick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.02, 0.065, 10),
      matDarkSlate,
    );
    cottonWick.position.y = 0.835;

    // Crossed additive blackbody volumetric oil flames visible cleanly from all angles
    const flameMatA = createVolumetricFlameMaterial(backdropUniforms.uTime, idx * 2.1);
    const flamePlaneA = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.36),
      flameMatA,
    );
    flamePlaneA.position.y = 0.99;
    flamePlaneA.rotation.y = 0.25;
    const flamePlaneB = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.36),
      flameMatA,
    );
    flamePlaneB.position.y = 0.99;
    flamePlaneB.rotation.y = 0.25 + Math.PI / 2;
    diyaFlames.push(flamePlaneA, flamePlaneB);

    // Real localized warm oil-lamp firelight illuminating neighboring stone columns & brass
    const flameLight = new THREE.PointLight(0xff9b3a, 1.55, 5.2, 1.8);
    flameLight.position.set(0, 1.02, 0);

    diya.add(
      lampBody,
      copperRing,
      oilPool,
      cottonWick,
      flamePlaneA,
      flamePlaneB,
      flameLight,
    );
    empiresDeck.add(diya);
  });

  // =========================================================================
  // ACT 5: DUAL-DEGREE ACADEMICS (IITM 8.2 · UCEK 7.2) & MESHING CRAFT (y = -64)
  // Hinged Industrial Drafting Folio + 4-Gear Planetary Transmission + 3D Brass Compass + 5 Etched Academic Columns
  // =========================================================================
  const craftDeck = createOpticalBreadboard(ACT_Y.craft);
  root.add(craftDeck);

  const wedgeGroup = new THREE.Group();
  wedgeGroup.position.set(isPortrait ? 0.32 : 1.05, 0, -1.05);
  wedgeGroup.rotation.y = isPortrait ? -0.04 : -0.08;
  craftDeck.add(wedgeGroup);

  const wedgeBase = new THREE.Mesh(
    new RoundedBoxGeometry(craftPanelW - 0.08, wedgeBaseH, 0.78, 2, 0.03),
    matDarkSlate,
  );
  wedgeBase.position.y = wedgeBaseH * 0.5;
  const hingeBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, craftPanelW + 0.24, 20),
    matBrass,
  );
  hingeBarrel.rotation.z = Math.PI / 2;
  hingeBarrel.position.set(0, wedgeBaseH + 0.02, 0.02);
  wedgeGroup.add(wedgeBase, hingeBarrel);

  // BESPOKE MECHANISM 5: Hinged Industrial Drafting Folio folding upright on scroll!
  const craftFolioPivot = new THREE.Group();
  craftFolioPivot.position.set(0, wedgeBaseH + 0.02, 0.02);
  wedgeGroup.add(craftFolioPivot);

  const craftMidY = craftPanelH * 0.5 + 0.03;
  const wedgeHousing = new THREE.Mesh(
    new RoundedBoxGeometry(craftPanelW + 0.14, craftPanelH + 0.12, 0.36, 3, 0.03),
    matCarbon,
  );
  wedgeHousing.position.y = craftMidY;
  const wedgeTopTrim = new THREE.Mesh(
    new THREE.BoxGeometry(craftPanelW + 0.22, 0.08, 0.44),
    matBrass,
  );
  wedgeTopTrim.position.y = craftPanelH + 0.12;
  const ribX = craftPanelW * 0.31;
  [-ribX, 0, ribX].forEach((rx) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, craftPanelH - 0.14, 0.14),
      matSteelDark,
    );
    rib.position.set(rx, craftMidY, -0.2);
    craftFolioPivot.add(rib);
  });
  craftFolioPivot.add(wedgeHousing, wedgeTopTrim);

  let craftTex = registerTexture(
    createCraftConsoleTexture(renderer, data, isPortrait),
  );
  const craftFaceMat = createDisplayFaceMaterial(craftTex);
  const craftFace = new THREE.Mesh(
    new THREE.PlaneGeometry(craftPanelW, craftPanelH),
    craftFaceMat,
  );
  craftFace.position.set(0, craftMidY, 0.186);
  craftFolioPivot.add(craftFace);

  // Enhanced 4-Gear Meshing 3D Planetary Transmission (Left Side)
  const gearAssembly = new THREE.Group();
  gearAssembly.position.set(isPortrait ? -1.3 : -2.24, 1.38, isPortrait ? 0.9 : 0.55);
  gearAssembly.rotation.y = isPortrait ? 0.22 : 0.28;
  gearAssembly.scale.setScalar(isPortrait ? 0.64 : 0.84);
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

  // Machined steel drive shafts & spinning flanged hub collars for all 4 spoked gears
  [sunGear, planetGear, pinionGear, idlerGear].forEach((g, idx) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.34, 14),
      matTitanium,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(g.position.x, g.position.y, -0.02);
    gearAssembly.add(shaft);

    const collarR = idx === 0 ? 0.31 : idx === 1 ? 0.22 : 0.18;
    const hubFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(collarR, collarR, 0.21, 18),
      idx === 0 ? matSteelDark : matBrass,
    );
    hubFlange.rotation.x = Math.PI / 2;
    g.add(hubFlange);
  });

  const gears = [
    { mesh: sunGear, speedRatio: 0.45 },
    { mesh: planetGear, speedRatio: -0.63 },
    { mesh: pinionGear, speedRatio: -0.78 },
    { mesh: idlerGear, speedRatio: -0.7 },
  ];

  // Precision 3-Axis Brass & Sapphire Optical Gyroscope Interferometer (Left Foreground)
  const crystalX = isPortrait ? -1.35 : -2.35;
  addContactShadow(craftDeck, crystalX, 1.75, 0.9, 0.9);
  const gyroPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(isPortrait ? 0.22 : 0.28, isPortrait ? 0.28 : 0.34, 0.24, 20),
    matDarkSlate,
  );
  gyroPedestal.position.set(crystalX, 0.12, 1.75);
  const gyroStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.34, 12),
    matTitanium,
  );
  gyroStem.position.set(crystalX, 0.38, 1.75);
  const gyroOuterFork = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 0.38 : 0.48, 0.022, 12, 36, Math.PI * 1.35),
    matBrass,
  );
  gyroOuterFork.position.set(crystalX, 0.95, 1.75);
  gyroOuterFork.rotation.z = -Math.PI * 1.18;

  const neuralCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(isPortrait ? 0.2 : 0.26, 0),
    matOpticalLens,
  );
  neuralCrystal.position.set(crystalX, 0.95, 1.75);
  const neuralCrystalRing = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 0.32 : 0.4, 0.02, 12, 36),
    matTitanium,
  );
  neuralCrystalRing.position.set(crystalX, 0.95, 1.75);
  neuralCrystalRing.rotation.x = Math.PI / 3;
  craftDeck.add(
    gyroPedestal,
    gyroStem,
    gyroOuterFork,
    neuralCrystal,
    neuralCrystalRing,
  );

  // Precision Knurled Brass & Tool-Steel Drafting Compass
  const compassX = isPortrait ? -0.96 : -1.32;
  const compassGroup = new THREE.Group();
  compassGroup.position.set(compassX, 0.08, 2.18);
  compassGroup.rotation.y = 0.32;
  if (isPortrait) compassGroup.scale.setScalar(0.82);
  craftDeck.add(compassGroup);
  addContactShadow(craftDeck, compassX, 2.18, 0.95, 0.7);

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
  barGroup.position.set(isPortrait ? 0.54 : 0.88, 0, isPortrait ? 1.92 : 1.74);
  if (isPortrait) barGroup.scale.setScalar(0.68);
  craftDeck.add(barGroup);
  addContactShadow(craftDeck, isPortrait ? 0.54 : 0.88, isPortrait ? 1.92 : 1.74, isPortrait ? 2.5 : 3.6, 1.1);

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
      matBrass,
      matSteelDark,
      faceMat,
      matSteelDark,
    ]);
    col.position.set(bx, 0.14 + h * 0.5, 0);

    const brassTrim = new THREE.Mesh(
      new RoundedBoxGeometry(0.465, 0.032, 0.365, 1, 0.008),
      matBrass,
    );
    brassTrim.position.set(bx, 0.14 + h + 0.016, 0);
    const crystalCap = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.075, 0.32, 2, 0.015),
      matCrystalGlass,
    );
    crystalCap.position.set(bx, 0.14 + h + 0.068, 0);
    const jewelCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.02, 0.2),
      capMat,
    );
    jewelCore.position.set(bx, 0.14 + h + 0.055, 0);
    barGroup.add(col, brassTrim, crystalCap, jewelCore);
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
    new THREE.CylinderGeometry(0.92, 1.08, 0.16, 28),
    matCarbon,
  );
  emitterLensBase.position.y = 0.4;

  // Multi-stage anodized lens collimator barrel + domed coated sapphire optics (replaces flat cyan disc)
  const emitterApertureRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.038, 12, 32),
    matTitanium,
  );
  emitterApertureRing.rotation.x = Math.PI / 2;
  emitterApertureRing.position.y = 0.485;
  const emitterCopperCoil = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.032, 10, 28),
    matCopper,
  );
  emitterCopperCoil.rotation.x = Math.PI / 2;
  emitterCopperCoil.position.y = 0.465;
  const emitterCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.28),
    matOpticalLens,
  );
  emitterCore.position.y = 0.08;
  const emitterLaserSpot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.02, 20),
    matCyanGlow,
  );
  emitterLaserSpot.position.y = 0.47;

  const contactBeaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.028, 12, 40),
    matTitanium,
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
    matBrass,
  );
  spineCore.position.set(0, 1.45, -0.56);
  holoBay.add(
    emitterChassis,
    emitterLensBase,
    emitterApertureRing,
    emitterCopperCoil,
    emitterCore,
    emitterLaserSpot,
    contactBeaconRing,
    emitterSpine,
    spineCore,
  );

  // BESPOKE HIGH-TECH MECHANISM 6:
  // 4 Articulated Robotic Carbon-Titanium Corner Emitter Arms that unfold mechanically outward
  // to project & frame the floating Holographic Comm-Terminal HUD!
  function createRoboticEmitterArm(sx: -1 | 1, sy: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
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
      new THREE.CylinderGeometry(0.085, 0.085, 0.24, 16),
      matTitanium,
    );
    servoHub.rotation.x = Math.PI / 2;
    servoHub.position.set(sx * 0.38, 0, 0);
    const pistonRod = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.036, 0.14),
      matBrass,
    );
    pistonRod.position.set(sx * 0.18, -sy * 0.08, 0.02);
    const opticCollimator = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.26, 0.16),
      matOpticalLens,
    );
    opticCollimator.position.set(sx * 0.3, -sy * 0.2, 0.02);

    arm.add(housing, cornerFin, servoHub, pistonRod, opticCollimator);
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
  holoScreenPivot.position.set(0, contactCenterY, 0.06);
  holoBay.add(holoScreenPivot);

  let contactTex = registerTexture(
    createContactPrismTexture(renderer, data, isPortrait),
  );
  const curvedContactFace = createCurvedSurfaceMesh(
    contactPanelW,
    contactPanelH,
    isPortrait ? 6.2 : 7.6,
    contactTex,
    0.78,
  );
  tagInteractive(curvedContactFace, { type: 'open-contact' });
  holoScreenPivot.add(curvedContactFace);

  // Left Foreground Sculpture: High-Tech Encrypted Titanium Quantum Resume Drive
  const contactSideX = isPortrait ? 1.16 : 2.32;
  const contactSideZ = isPortrait ? 1.62 : 1.48;
  const driveBay = new THREE.Group();
  driveBay.position.set(-contactSideX, 0, contactSideZ);
  driveBay.rotation.y = isPortrait ? 0.34 : 0.42;
  if (isPortrait) driveBay.scale.setScalar(0.72);
  contactDeck.add(driveBay);
  addContactShadow(contactDeck, -contactSideX, contactSideZ, isPortrait ? 1.3 : 1.8, 1.15);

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
    new THREE.BoxGeometry(0.96, 0.26, 0.012),
    matVialGlass,
  );
  driveGlassBay.position.set(0, 0.68, 0.274);
  // Real emerald-gold layered PCB board & silicon NAND packages visible cleanly proud of chassis wall
  const drivePcbPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.22),
    matPcbBoard,
  );
  drivePcbPlate.position.set(0, 0.68, 0.254);
  driveBay.add(driveGlassBay, drivePcbPlate);
  [-0.28, 0.0, 0.28].forEach((nx) => {
    const nandChip = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 0.12, 0.014, 1, 0.004),
      matObsidian,
    );
    nandChip.position.set(nx, 0.695, 0.261);
    driveBay.add(nandChip);
  });

  const driveTrimL = new THREE.Mesh(
    new RoundedBoxGeometry(0.08, 0.64, 0.58, 2, 0.015),
    matTitanium,
  );
  driveTrimL.position.set(-0.61, 0.65, -0.02);
  const driveTrimR = driveTrimL.clone();
  driveTrimR.position.x = 0.61;
  const driveTopRail = new THREE.Mesh(
    new RoundedBoxGeometry(1.18, 0.045, 0.06, 1, 0.01),
    matBrass,
  );
  driveTopRail.position.set(0, 0.94, 0.255);
  driveBay.add(driveBase, driveChassis, driveTrimL, driveTrimR, driveTopRail);

  // Machined titanium cooling fins & miniature SMD status LEDs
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
      new THREE.BoxGeometry(0.036, 0.016, 0.012),
      led % 2 === 0 ? matGreenLed : matCyanGlow,
    );
    bar.position.set(-0.34 + led * 0.11, 0.59, 0.263);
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
  dishPedestal.position.set(contactSideX, 0, contactSideZ);
  dishPedestal.rotation.y = isPortrait ? -0.34 : -0.42;
  if (isPortrait) dishPedestal.scale.setScalar(0.72);
  contactDeck.add(dishPedestal);
  addContactShadow(contactDeck, contactSideX, contactSideZ, isPortrait ? 1.25 : 1.75, 1.15);

  const dishBase = new THREE.Mesh(
    new RoundedBoxGeometry(1.32, 0.34, 0.76, 2, 0.03),
    matDarkSlate,
  );
  dishBase.position.y = 0.17;
  const dishColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.18, 0.5, 16),
    matSteelDark,
  );
  dishColumn.position.y = 0.58;
  const dishYokeNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.088, 0.22, 14),
    matTitanium,
  );
  dishYokeNeck.position.set(0, 0.9, -0.09);
  dishYokeNeck.rotation.x = -0.35;
  dishPedestal.add(dishBase, dishColumn, dishYokeNeck);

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
    new THREE.TorusGeometry(0.32, 0.016, 10, 28),
    matBrass,
  );
  dishInnerRing.rotation.x = Math.PI / 2;
  dishInnerRing.position.y = 0.32 * 0.32 * 0.62 + 0.01;

  // Rear structural radial backing ribs strictly behind parabolic reflector shell
  for (let rb = 0; rb < 6; rb++) {
    const ra = (rb / 6) * Math.PI * 2;
    const rearStart = new THREE.Vector3(0, -0.065, 0);
    const rearEnd = new THREE.Vector3(
      Math.cos(ra) * 0.52,
      0.52 * 0.52 * 0.62 - 0.055,
      Math.sin(ra) * 0.52,
    );
    const rDir = new THREE.Vector3().subVectors(rearEnd, rearStart);
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, rDir.length(), 8),
      matSteelDark,
    );
    rib.position.copy(rearStart).addScaledVector(rDir, 0.5);
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rDir.normalize());
    dishAssembly.add(rib);
  }

  // Corrugated Copper Cassegrain Feed Horn Waveguide + Ti/Sapphire Sub-Reflector Cap
  const hornProfile = [
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.036, 0.25),
    new THREE.Vector2(0.042, 0.44),
    new THREE.Vector2(0.072, 0.5),
    new THREE.Vector2(0.056, 0.52),
  ];
  const feedStem = new THREE.Mesh(
    new THREE.LatheGeometry(hornProfile, 22),
    matCopper,
  );
  const subReflectorCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.11, 0.045, 20),
    matTitanium,
  );
  subReflectorCollar.position.y = 0.54;
  const transceiverOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 20, 20),
    matOpticalLens,
  );
  transceiverOrb.scale.set(1, 0.65, 1);
  transceiverOrb.position.y = 0.575;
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

  dishAssembly.add(
    dishMesh,
    dishRim,
    dishInnerRing,
    feedStem,
    subReflectorCollar,
    transceiverOrb,
  );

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
    const vaultX = vaultDoorBaseX + rAtelier * (monolithPanelW * 0.5 + 0.14);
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
    droneHemBar.position.y =
      droneShroudHalfH - droneShroudH * (rDrone > 0.025 ? curtainScaleY : 0.03);

    // 3. DNA: Telescoping Cylindrical Biotech Shutters slide & retract apart vertically
    const rDna = reveals.dna;
    const shutterScaleY = 1.0 - rDna * 0.87;
    const shutterY = bioHalfH * 0.558 + rDna * (bioHalfH * 0.496);
    bioShutterTop.scale.y = shutterScaleY;
    bioShutterTop.position.y = shutterY;
    bioShutterBot.scale.y = shutterScaleY;
    bioShutterBot.position.y = -shutterY;
    const edgeY = 0.15 + rDna * (bioHalfH - 0.12);
    topFlange.position.y = edgeY;
    botFlange.position.y = -edgeY;

    // 4. Empires: Royal Copper-Plate & Classical Sanskrit Scroll physically unrolls horizontally
    const rEmpires = reveals.empires;
    const scrollScaleX = 0.04 + rEmpires * 0.96;
    royalScrollPivot.scale.x = scrollScaleX;
    royalScrollPivot.visible = rEmpires > 0.02;
    royalScrollTex.repeat.set(scrollScaleX, 1);
    royalScrollTex.offset.set((1 - scrollScaleX) * 0.5, 0);
    const rollerX = 0.16 + rEmpires * (scrollPanelW * 0.5 - 0.12);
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
    const armClosedX = isPortrait ? 0.36 : 0.46;
    const armOpenX = contactPanelW * 0.5 - 0.23;
    const armX = armClosedX + rContact * (armOpenX - armClosedX);
    const armTopOpen = contactCenterY + contactPanelH * 0.5 + 0.03;
    const armBotOpen = contactCenterY - contactPanelH * 0.5 - 0.01;
    const armYTop = 1.48 + rContact * (armTopOpen - 1.48);
    const armYBot = 1.12 - rContact * (1.12 - armBotOpen);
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
      createTitaniumMonolithTexture(renderer, nextData, isPortrait),
    );
    droneShroudTex = swapTexture(
      curvedShroud.material as THREE.MeshBasicMaterial,
      droneShroudTex,
      createDroneShroudTexture(renderer, nextData, isPortrait),
    );
    bioChamberTex = swapTexture(
      curvedChamber.material as THREE.MeshBasicMaterial,
      bioChamberTex,
      createBioChamberTexture(renderer, nextData, isPortrait),
    );
    royalScrollTex = swapTexture(
      curvedScroll.material as THREE.MeshBasicMaterial,
      royalScrollTex,
      createRoyalCharterScrollTexture(renderer, nextData, isPortrait),
    );
    craftTex = swapTexture(
      craftFaceMat,
      craftTex,
      createCraftConsoleTexture(renderer, nextData, isPortrait),
    );
    contactTex = swapTexture(
      curvedContactFace.material as THREE.MeshBasicMaterial,
      contactTex,
      createContactPrismTexture(renderer, nextData, isPortrait),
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
