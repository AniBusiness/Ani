import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { brilliantGeometry, buildActuatorArm, buildBDna, buildBastion, buildBellCapital, buildConductor, buildDharmaChakra, buildDishMount, buildDoorPortal, buildDraftingCompass, buildEntablature, buildGantryLeg, buildGimbalGyroscope, buildGimbalStand, buildInspectionDrone, buildInstrumentPlinth, buildInstrumentStand, buildInsulatorString, buildKalasha, buildLatticeStand, buildLatticeTower, buildLidarSensor, buildMicroscope, buildPaintedSteel, buildParabolicDish, buildPlinth, buildPowerTransformer, buildProjectorHead, buildRooms, buildScrollRoller, buildStambha, buildStockbridgeDamper, buildStorageDrive, buildTestDeck, buildToranaArch, buildTurbofan, buildVaultDoorLeaf, buildVernierCaliper, buildVialRack, createTreadPlateMaterial, dressPlinth, drillBreadboard, hingeKnuckles, involuteGear, layFlagstones, plateFrame, sharedMats } from './models';
import { ACT_Y, computeSgpaBarHeight, type PortfolioData, type WorldActId } from '../portfolio';
import { applyPhotoPbrToPack, applyVertexAmbientOcclusion, createAcademicColumnFaceTexture, createBioChamberTexture, createContactPrismTexture, createCraftConsoleTexture, createDroneShroudTexture, createEngravedPlateTexture, createPbrMaterialPack, createRoyalCharterScrollTexture, createRoyalObeliskTexture, createTitaniumMonolithTexture, type PhotoAssetPack } from './textures';



/**
 * Box with softly rounded edges. RoundedBoxGeometry extends BoxGeometry, so per-face
 * material groups still work. Real bevels catch specular highlights on every edge,
 * which is the single biggest cue that separates CAD-looking solids from photographed ones.
 */
function bevelBox(w: number, h: number, d: number, radius = 0.014): THREE.BufferGeometry {
  const m = Math.min(Math.abs(w), Math.abs(h), Math.abs(d));
  const r = Math.max(0.0015, Math.min(radius, m * 0.42));
  return new RoundedBoxGeometry(w, h, d, 1, r);
}

export type InteractiveAction =
  | { type: 'open-contact' }
  | { type: 'open-url'; url: string };
export interface DiegeticWorldHandle {
  root: THREE.Group;
  interactiveMeshes: THREE.Object3D[];
  // Animated sculptural kinetics
  turbineRotor: THREE.Group;
  aiCorePrism: THREE.Object3D;
  aiGyroOuter: THREE.Object3D;
  aiGyroInner: THREE.Object3D;
  lidarTurret: THREE.Group;
  droneGroup: THREE.Group;
  dronePropellers: THREE.Group[];
  emiFieldRings: THREE.Mesh[];
  dnaHelixGroup: THREE.Group;
  neuralNodes: THREE.Mesh[];
  vialBubbles: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[];
  royalChakraWheel: THREE.Group;
  gears: { mesh: THREE.Object3D; speedRatio: number; phase: number }[];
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
  /** Patches live PBR materials and room finishes with photographic Nano Banana textures */
  applyPhotoAssets: (assets: PhotoAssetPack) => void;
  /** Updates all 6 bespoke physical 3D opening/unfurling mechanisms from 0..1 scroll reveals */
  applyScrollReveals: (reveals: Record<WorldActId, number>) => void;
  dispose: () => void;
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
  return new THREE.LatheGeometry(pts, 72);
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
    bevelSegments: 5,
    curveSegments: 32,
  });
  geo.translate(0, -0.14, -0.07);
  return geo;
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
    72,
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
    72,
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
  const hw = sharedMats(pbr);
  const plinthPaint = buildPaintedSteel(renderer, 0x2b3137);
  ownedTextures.push(plinthPaint.normalMap!);
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x0f1d33, roughness: 0.95, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x4a6a9a) });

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
  const matDarkSlate = pbr.matDarkSlate;
  const matBreadboard = pbr.matBreadboard;
  const matTitanium = pbr.matTitanium;
  const matSteelDark = pbr.matSteelDark;
  const matCarbon = pbr.matCarbon;
  const matBrass = pbr.matBrass;
  const matCopper = pbr.matCopper;
  const matSandstone = pbr.matSandstone;
  const matSandstoneDark = pbr.matSandstoneDark;
  const matParchmentRoll = pbr.matParchmentRoll;
  const matCrimsonSeal = pbr.matCrimsonSeal;
  const matCrystalGlass = pbr.matCrystalGlass;
  const matOpticalLens = pbr.matOpticalLens;
  const matLiquidCyan = pbr.matLiquidCyan;
  const matLiquidTeal = pbr.matLiquidTeal;
  const matLiquidAmber = pbr.matLiquidAmber;
  const matLiquidCobalt = pbr.matLiquidCobalt;
  const matSandstoneAo = matSandstone.clone();
  matSandstoneAo.vertexColors = true;
  const matSandstoneDarkAo = matSandstoneDark.clone();
  matSandstoneDarkAo.vertexColors = true;
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.24,
    metalness: 0.35,
  });
  const matTealGlow = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x0f766e,
    emissiveIntensity: 0.25,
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

  const roomTools = buildRooms(root, renderer, pbr, ACT_Y, isPortrait);
  roomTools.textures.forEach((t) => ownedTextures.push(t));

  // =========================================================================
  // 6 COMPLETELY UNIQUE ARCHITECTURAL WORLD FOUNDATIONS
  // =========================================================================

  // 1. Aerospace Wind-Tunnel Cantilevered Titanium Test Bed (Chamfered Carbon Deck + M6 T-Slot Bed)
  function createAerospaceBench(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);
    g.add(buildTestDeck(pbr, benchW, 5.2));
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
        bevelBox(subW, 0.2, 0.24),
        matSteelDark,
      );
      girder.position.set(0, -0.1, gz);
      g.add(girder);
    });
    for (let gx = -crossLim; gx <= crossLim + 0.01; gx += crossStep) {
      const cross = new THREE.Mesh(
        bevelBox(0.22, 0.18, 5.4),
        matDarkSlate,
      );
      cross.position.set(gx, -0.118, 0);
      g.add(cross);
    }

    const grate = new THREE.Mesh(
      bevelBox(subW - 0.4, 0.08, 5.1),
      createTreadPlateMaterial(subW - 0.4, 5.1),
    );
    grate.position.y = -0.06;
    g.add(grate);

    [-0.95, 0.95].forEach((bz) => {
      const bus = new THREE.Mesh(
        bevelBox(subW - 0.65, 0.03, 0.06),
        matCopper,
      );
      bus.position.set(0, 0.005, bz);
      g.add(bus);
    });
    [-2.74, 2.74].forEach((bz) => {
      const strip = new THREE.Mesh(
        bevelBox(subW - 0.1, 0.045, 0.05),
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
    layFlagstones(g, matSandstone as THREE.MeshStandardMaterial, terW - 0.08, 5.32, 0.004);

    [0, 1, 2].forEach((s) => {
      const step = new THREE.Mesh(
        bevelBox((isPortrait ? 2.1 : 2.8) + s * 0.4, 0.1, 0.36),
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
        bevelBox(0.32, 0.14, 0.32),
        matSandstoneDark,
      );
      postPlinth.position.set(bx, 0.07, bz);
      const lotusCap = new THREE.Mesh(createLotusCapitalGeometry(), matBrass);
      lotusCap.scale.setScalar(0.38);
      lotusCap.position.set(bx, 0.13, bz);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.065, 32, 24), matCopper);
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
      new RoundedBoxGeometry(bbW, 0.26, 5.4, 1, 0.04),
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
        new THREE.CylinderGeometry(0.24, 0.3, 0.46, 40),
        matBrass,
      );
      foot.position.set(fx, -0.44, fz);
      g.add(foot);
    });

    drillBreadboard(g, pbr, bbW, 5.4);

    return g;
  }

  // 6. High-Tech Carbon-Titanium Orbital Command Deck
  function createHoloCommandDeck(yLevel: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, yLevel, 0);

    return g;
  }

  // =========================================================================
  // 5 BESPOKE THEMATIC INTER-WORLD TRANSITIONS (No repeated floating rings!)
  // =========================================================================

  // Temple hall colonnade: two pillars carrying two carved lintels
  const colonnadeGroup = new THREE.Group();
  colonnadeGroup.position.set(0, ACT_Y.empires, -1.92);
  root.add(colonnadeGroup);
  const colX = isPortrait ? 1.92 : 3.38;
  const colH = 5.2;
  [-colX, colX].forEach((px) => {
    const pillar = buildStambha(matSandstone, matSandstoneDark, matBrass, colH - 0.9);
    pillar.scale.set(1.15, colH / (colH - 0.9 + 1.08), 1.15);
    pillar.position.x = px;
    colonnadeGroup.add(pillar);
  });
  const colBeamW = isPortrait ? 4.35 : 7.2;
  [4.75, 3.95].forEach((ly) => {
    const beam = buildEntablature(matSandstone, matSandstoneDark, matBrass, colBeamW);
    beam.position.y = ly;
    colonnadeGroup.add(beam);
  });

  // kept for the canvas animation hook; nothing is attached to it any more
  const transitionTorqueShaft = new THREE.Group();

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
  const monolithPedestal = buildPlinth(pbr, plinthPaint, isPortrait ? 2.25 : 3.45, pedH, 0.95);
  monolithGroup.add(monolithPedestal);
  monolithGroup.add(buildDoorPortal(pbr, plinthPaint, monolithPanelW, monolithPanelH, monolithCenterY));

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
    const door = buildVaultDoorLeaf(pbr, {
      side,
      width: vaultDoorW,
      height: monolithPanelH + 0.08,
      compact: isPortrait,
    });
    door.position.set(side * vaultDoorBaseX, monolithCenterY, 0.31);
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

  // Wide-chord, 18-blade high-bypass turbofan on a two-saddle engine transport cradle
  const turbBase = buildPlinth(pbr, plinthPaint, 1.74, 0.34, 0.96);
  turbineStand.add(turbBase);
  addHexBolts(
    turbineStand,
    [
      [-0.78, 0.35, 0.4],
      [0.78, 0.35, 0.4],
      [-0.78, 0.35, -0.4],
      [0.78, 0.35, -0.4],
    ],
    matBrass,
    0,
  );

  const turbofan = buildTurbofan(pbr, 18);
  turbofan.group.position.set(0, 1.16, 0);
  turbineStand.add(turbofan.group);
  const turbineRotor = turbofan.rotor;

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
  const turbBezel = plateFrame(pbr, 1.08, 0.32);
  turbBezel.position.copy(turbPlate.position);
  turbineStand.add(turbBezel);

  // Right Sculpture: Optical Quartz AI Compute Pod + Spinning Top LiDAR Turret
  const aiPod = new THREE.Group();
  aiPod.position.set(sideSculptX, 0, sideSculptZ);
  aiPod.rotation.y = isPortrait ? -0.34 : -0.42;
  aiPod.scale.setScalar(sideSculptScale);
  atelierDeck.add(aiPod);
  addContactShadow(atelierDeck, sideSculptX, sideSculptZ, isPortrait ? 1.45 : 1.85, 1.5);

  const podBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.74, 0.32, 6),
    plinthPaint,
  );
  podBase.position.y = 0.16;
  aiPod.add(podBase);

  // Real 3-ring gimbal gyroscope (brass outer ring with degree scale, chrome inner ring,
  // spoked brass flywheel on a steel axle) hung between two posts under a bridge,
  // with a Velodyne-style spinning LiDAR sensor mounted on top.
  const instBaseTop = 0.32;
  const bridgeY = 1.755;
  aiPod.add(buildInstrumentStand(pbr, plinthPaint, instBaseTop, bridgeY, 0.62));

  const gyroY = 1.12;
  const gyro = buildGimbalGyroscope(pbr, renderer);
  gyro.group.position.y = gyroY;
  gyro.outer.rotation.y = 0.6;
  gyro.inner.rotation.x = 0.35;
  aiPod.add(gyro.group);

  // Pedestal under the lower pivot
  const pedBottom = instBaseTop + 0.2;
  const lowerCupY = gyroY - gyro.outerRadius - 0.045;
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, lowerCupY - pedBottom, 48),
    matTitanium,
  );
  pedestal.position.y = (pedBottom + lowerCupY) / 2;
  const lowerCup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.02, 48), matBrass);
  lowerCup.position.y = lowerCupY - 0.01;
  aiPod.add(pedestal, lowerCup);

  // posts and bridge are part of the instrument stand above
  const upperPinLen = bridgeY - 0.035 - (gyroY + gyro.outerRadius + 0.045);
  const upperPin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, upperPinLen, 32), matSteelDark);
  upperPin.position.y = gyroY + gyro.outerRadius + 0.045 + upperPinLen / 2;
  const upperCup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.02, 48), matBrass);
  upperCup.position.y = gyroY + gyro.outerRadius + 0.055;
  aiPod.add(upperPin, upperCup);

  const lidar = buildLidarSensor(pbr);
  lidar.root.position.set(0, bridgeY + 0.035, 0);
  lidar.root.scale.setScalar(1.4);
  aiPod.add(lidar.root);

  const aiCorePrism: THREE.Object3D = gyro.rotor;
  const aiGyroOuter: THREE.Object3D = gyro.outer;
  const aiGyroInner: THREE.Object3D = gyro.inner;
  const lidarTurret = lidar.head;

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
  const aiBezel = plateFrame(pbr, 1.08, 0.32);
  aiBezel.position.copy(aiPlate.position);
  aiPod.add(aiBezel);

  // Precision Vernier Caliper with Etched Millimeter Ruler, Beveled Knife Jaws & Knurled Thumbwheel
  const caliperGroup = new THREE.Group();
  caliperGroup.position.set(0, 0.24, isPortrait ? 2.15 : 2.08);
  caliperGroup.rotation.set(0, 0.05, 0);
  caliperGroup.scale.setScalar(isPortrait ? 0.7 : 0.9);
  atelierDeck.add(caliperGroup);
  addContactShadow(atelierDeck, 0, isPortrait ? 2.15 : 2.08, isPortrait ? 1.75 : 2.3, 0.8);

  // Real 150 mm stainless vernier caliper (0.05 mm vernier, mm + inch scales) reading 37.45 mm,
  // resting on a presentation card propped at an angle so the graduations face the viewer.
  const caliperModel = buildVernierCaliper(pbr, renderer, 37.45);
  caliperModel.rotation.x = -1.2;
  caliperModel.position.set(0, 0.38, 0);
  caliperGroup.add(caliperModel);

  const caliperCard = new THREE.Mesh(
    new RoundedBoxGeometry(2.5, 1.0, 0.03, 1, 0.012),
    velvet,
  );
  caliperCard.rotation.x = -1.2;
  caliperCard.position.set(0.12, 0.38, 0);
  caliperCard.translateZ(-0.018);
  caliperCard.translateY(-0.04);
  caliperGroup.add(caliperCard);

  const caliperProp = new THREE.Mesh(bevelBox(2.3, 0.05, 0.4), hw.darkAlu);
  caliperProp.position.set(0.1, 0.012, -0.4);
  caliperProp.rotation.x = 0.0;
  caliperGroup.add(caliperProp);
  const caliperStrut = new THREE.Mesh(bevelBox(2.3, 0.62, 0.04), hw.darkAlu);
  caliperStrut.position.set(0.1, 0.36, -0.42);
  caliperStrut.rotation.x = 0.36;
  caliperGroup.add(caliperStrut);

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
    new THREE.CylinderGeometry(0.14, 0.14, rollerSpan, 56),
    matSteelDark,
  );
  drumCylinder.rotation.z = Math.PI / 2;
  droneRollerDrum.add(drumCylinder);
  [-(droneShroudW * 0.5 + 0.07), droneShroudW * 0.5 + 0.07].forEach((bx) => {
    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.16, 56),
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
    new THREE.CylinderGeometry(0.055, 0.055, droneShroudW + 0.08, 56),
    matBrass,
  );
  droneHemBar.rotation.z = Math.PI / 2;
  droneHemBar.position.set(0, -droneShroudHalfH, 0.18);
  shroudGroup.add(droneHemBar);

  const gantryLegX = droneShroudW * 0.5 + 0.11;
  const gantryLegTopY = droneShroudHalfH + 0.08;
  const gantryLegH = droneShroudCenterY + gantryLegTopY;
  [-gantryLegX, gantryLegX].forEach((tx) => {
    const leg = buildGantryLeg(pbr, gantryLegH);
    leg.position.set(tx, gantryLegTopY - gantryLegH, 0.2);
    shroudGroup.add(leg);
  });

  // Enhanced Twin Steel Lattice High-Voltage Transmission Pylons (with diagonal X-braces + 5 ceramic discs)
  function createTransmissionPylon(xPos: number): THREE.Group {
    const pylon = new THREE.Group();
    pylon.position.set(xPos, 0, 0.92);
    const dir: 1 | -1 = xPos < 0 ? 1 : -1;
    pylon.add(
      buildLatticeTower(pbr, {
        height: 2.08,
        baseHalf: 0.27,
        neckHalf: 0.075,
        armY: 1.9,
        armLen: 0.5,
        armDir: dir,
      }),
    );
    const ins = buildInsulatorString(pbr, 6, 0.36);
    ins.group.position.set(dir * 0.44, 1.865, 0);
    pylon.add(ins.group);
    return pylon;
  }

  const pylonX = isPortrait ? 1.48 : 2.58;
  droneDeck.add(createTransmissionPylon(-pylonX));
  droneDeck.add(createTransmissionPylon(pylonX));

  // Stranded aluminium (ACSR-style) conductor with a natural sag + Stockbridge dampers
  const wireEndX = isPortrait ? 1.04 : 2.14;
  const wirePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * 2 - 1;
    wirePts.push(new THREE.Vector3(t * wireEndX, 1.4 + 0.13 * t * t, 0.92));
  }
  droneDeck.add(buildConductor(wirePts, 0.03, 7));
  [-0.74, 0.74].forEach((f) => {
    const x = f * wireEndX;
    const t = f;
    const damper = buildStockbridgeDamper(pbr);
    damper.position.set(x, 1.4 + 0.13 * t * t + 0.0, 0.92);
    droneDeck.add(damper);
  });

  // Autoclave Carbon-Composite Autonomous EMI Power-Harvesting Quadcopter Drone
  const drone = buildInspectionDrone(pbr);
  const droneGroup = drone.group;
  droneGroup.position.set(0, 0.92, 0.92);
  if (isPortrait) droneGroup.scale.setScalar(0.84);
  droneDeck.add(droneGroup);
  const dronePropellers: THREE.Group[] = drone.props;
  const emiFluxArcMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  // 3 Delicate Hairline Translucent EMI Induction Field Rings around the wire
  const emiFieldRings: THREE.Mesh[] = [];
  [-0.56, 0, 0.56].forEach((fx, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 + (i === 1 ? 0.08 : 0), 0.006, 16, 108),
      emiFluxArcMat,
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(fx, 1.4, 0.92);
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
    const xf = buildPowerTransformer(pbr);
    cab.add(xf.group);

    const tex = registerTexture(
      createEngravedPlateTexture(renderer, topL, mainL, color, 420, 140),
    );
    const plateMat = createDisplayFaceMaterial(tex);
    substationPlates.push({ mat: plateMat, tex, topL, mainL, color });
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(xf.plate.width, xf.plate.height),
      plateMat,
    );
    plate.position.copy(xf.plate.position);
    cab.add(plate);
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
  const matBioShutter = new THREE.MeshPhysicalMaterial({
    color: 0x1e2530,
    roughness: 0.34,
    metalness: 0.78,
    map: matSteelDark.map,
    normalMap: matSteelDark.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: matSteelDark.roughnessMap,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.9,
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
    new THREE.TubeGeometry(flangeCurve, 56, 0.048, 16, false),
    matBrass,
  );
  topFlange.position.y = bioHalfH + 0.03;
  const botFlange = topFlange.clone();
  botFlange.position.y = -(bioHalfH + 0.03);
  chamberGroup.add(topFlange, botFlange);

  const chamberBase = buildInstrumentPlinth(pbr, matDarkSlate, isPortrait ? 1.15 : 1.78, isPortrait ? 1.32 : 1.98, 0.62);
  chamberBase.position.set(0, -(bioHalfH + 0.34), -0.2);
  chamberGroup.add(chamberBase);

  // Monumental 3D Rotating DNA Double Helix (Sapphire Anodized Titanium & Warm Copper Phosphate Strands)
  const dnaX = isPortrait ? -1.25 : -2.05;
  const dnaZ = isPortrait ? 0.92 : 0.55;
  const dnaPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(isPortrait ? 0.58 : 0.76, isPortrait ? 0.68 : 0.88, 0.26, 72),
    matDarkSlate,
  );
  dnaPlinth.position.set(dnaX, 0.13, dnaZ);
  const dnaPlinthCollar = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 0.59 : 0.77, 0.024, 16, 108),
    matBrass,
  );
  dnaPlinthCollar.rotation.x = Math.PI / 2;
  dnaPlinthCollar.position.set(dnaX, 0.26, dnaZ);
  dnaDeck.add(dnaPlinth, dnaPlinthCollar);

  const dnaHelixGroup = buildBDna(isPortrait ? 2.65 : 3.15, isPortrait ? 0.4 : 0.52);
  dnaHelixGroup.position.set(dnaX, 0.32, dnaZ);
  dnaDeck.add(dnaHelixGroup);

  // Borosilicate Lathe-Turned Reagent Vials Rack with Translucent Physical Serums & Crimp Seals
  const vials = buildVialRack(pbr, [matLiquidCyan, matLiquidTeal, matLiquidAmber, matLiquidCobalt]);
  const vialRack = vials.group;
  vialRack.position.set(isPortrait ? -0.82 : -1.32, 0, isPortrait ? 1.95 : 2.08);
  vialRack.rotation.y = 0.28;
  if (isPortrait) vialRack.scale.setScalar(0.8);
  dnaDeck.add(vialRack);
  addContactShadow(dnaDeck, isPortrait ? -0.82 : -1.32, isPortrait ? 1.95 : 2.08, 1.15, 0.65);
  const vialBubbles = vials.bubbles;

  // Binocular Siedentopf C-Arm Optical Compound Microscope (Right Foreground)
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(isPortrait ? 1.08 : 2.05, 0, isPortrait ? 1.85 : 2.02);
  scopeGroup.rotation.y = -0.48;
  scopeGroup.scale.setScalar(isPortrait ? 0.78 : 0.95);
  dnaDeck.add(scopeGroup);
  addContactShadow(dnaDeck, isPortrait ? 1.08 : 2.05, isPortrait ? 1.85 : 2.02, 1.05, 1.15);

  scopeGroup.add(buildMicroscope(pbr));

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
  const nodeGeo = new THREE.SphereGeometry(0.062, 36, 36);
  const collarGeo = new THREE.TorusGeometry(0.072, 0.009, 16, 60);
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

  dnaDeck.add(buildLatticeStand(pbr, nodePositions));

  // =========================================================================
  // ACT 4: INDIAN IMPERIAL SANCTUARY, ROYAL LINEAGE & CLASSICAL SANSKRIT (y = -48)
  // Physically Unrolling Royal Copper-Plate & Sanskrit Scroll + Temple Torana + 16-Spoke Chakra + Fort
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
  const lintelW = isPortrait ? 3.56 : 5.32;
  const crownH = isPortrait ? 0.72 : 0.94;
  [-toranaColX, toranaColX].forEach((px) => {
    const pillar = buildStambha(matSandstone, matSandstoneDark, matBrass, stambhaH);
    pillar.position.x = px;
    // corbel tops meet the underside of the lintel
    pillar.scale.y = (lintelY - 0.12) / (stambhaH + 0.72);
    toranaGroup.add(pillar);
  });

  const lintel = buildEntablature(matSandstone, matSandstoneDark, matBrass, lintelW);
  lintel.position.set(0, lintelY, 0);
  const crownArch = buildToranaArch(matBrass, isPortrait ? 1.29 : 1.66, crownH * 0.74);
  crownArch.position.set(0, lintelY + 0.21, 0.1);
  const kalasha = buildKalasha(matBrass, 0.52);
  kalasha.position.set(0, lintelY + crownH * 0.74 + 0.22, 0.1);
  toranaGroup.add(lintel, crownArch, kalasha);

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
    return buildScrollRoller(matBrass, matParchmentRoll, scrollPanelH + 0.04);
  }

  const scrollRollerL = createRoyalScrollRoller();
  const scrollRollerR = createRoyalScrollRoller();
  scrollGroup.add(scrollRollerL, scrollRollerR);

  const scrollTieBand = new THREE.Group();
  const ribbonLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.045, 16, 84),
    matCrimsonSeal,
  );
  ribbonLoop.rotation.x = Math.PI / 2;
  const waxSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.055, 56),
    matCrimsonSeal,
  );
  waxSeal.rotation.x = Math.PI / 2;
  waxSeal.position.z = 0.34;
  const sealEmboss = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.015, 16, 60),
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

  const obeliskBaseGeo = bevelBox(1.14, 0.24, 0.56);
  applyVertexAmbientOcclusion(obeliskBaseGeo, -0.12, 0.12, 0.54);
  const obeliskBase = new THREE.Mesh(obeliskBaseGeo, matSandstoneDarkAo);
  obeliskBase.position.y = 0.12;
  let obeliskTex = registerTexture(createRoyalObeliskTexture(renderer));
  const obeliskFaceMat = createDisplayFaceMaterial(obeliskTex);
  const obeliskPillarGeo = bevelBox(0.92, 2.15, 0.34);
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

  const bellCapital = buildBellCapital(matSandstone, matBrass);
  bellCapital.position.y = 2.42;
  obeliskGroup.add(bellCapital);

  const royalChakraWheel = buildDharmaChakra(matBrass);
  royalChakraWheel.position.set(0, 3.24, 0);
  obeliskGroup.add(royalChakraWheel);

  // Right Sculpture: Carved Deccan Sandstone Bastion & Gilded Chhatri Pavilion
  const fortGroup = new THREE.Group();
  fortGroup.position.set(empSideX, 0, empSideZ);
  fortGroup.rotation.y = isPortrait ? -0.32 : -0.4;
  fortGroup.scale.setScalar(empSideScale);
  empiresDeck.add(fortGroup);

  const merlonGeo = createTrefoilMerlonGeometry();
  applyVertexAmbientOcclusion(merlonGeo, -0.14, 0.17, 0.66);
  fortGroup.add(buildBastion(matSandstone as THREE.MeshStandardMaterial, matSandstoneDark as THREE.MeshStandardMaterial, matBrass, merlonGeo));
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
  fortPlate.position.set(0, 0.2, 0.89);
  fortGroup.add(fortPlate);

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
    new THREE.CylinderGeometry(0.095, 0.095, craftPanelW + 0.24, 56),
    matBrass,
  );
  hingeBarrel.rotation.z = Math.PI / 2;
  hingeBarrel.position.set(0, wedgeBaseH + 0.02, 0.02);
  wedgeGroup.add(wedgeBase, hingeBarrel);
  hingeKnuckles(wedgeGroup, pbr, craftPanelW + 0.24, wedgeBaseH + 0.02, 0.02);

  // BESPOKE MECHANISM 5: Hinged Industrial Drafting Folio folding upright on scroll!
  const craftFolioPivot = new THREE.Group();
  craftFolioPivot.position.set(0, wedgeBaseH + 0.02, 0.02);
  wedgeGroup.add(craftFolioPivot);

  const craftMidY = craftPanelH * 0.5 + 0.03;
  const wedgeHousing = new THREE.Mesh(
    new RoundedBoxGeometry(craftPanelW + 0.14, craftPanelH + 0.12, 0.36, 1, 0.03),
    matCarbon,
  );
  wedgeHousing.position.y = craftMidY;
  const wedgeTopTrim = new THREE.Mesh(
    bevelBox(craftPanelW + 0.22, 0.08, 0.44),
    matBrass,
  );
  wedgeTopTrim.position.y = craftPanelH + 0.12;
  const ribX = craftPanelW * 0.31;
  [-ribX, 0, ribX].forEach((rx) => {
    const rib = new THREE.Mesh(
      bevelBox(0.18, craftPanelH - 0.14, 0.14),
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
    bevelBox(0.36, 2.2, 0.24),
    matDarkSlate,
  );
  gearColumn.position.set(0, -0.5, -0.24);
  gearAssembly.add(gearColumn);

  // Involute gear train: common module, true centre distances and matched speeds
  const MOD = 0.07;
  const sunZ = 22;
  const sunSpeed = 0.45;
  const sunGear = involuteGear(matBrass, pbr, MOD, sunZ, 0.16);
  sunGear.position.set(0, 0.25, 0);
  gearAssembly.add(sunGear);
  const gears: { mesh: THREE.Object3D; speedRatio: number; phase: number }[] = [
    { mesh: sunGear, speedRatio: sunSpeed, phase: 0 },
  ];
  ([
    [matTitanium, 12, 2.48],
    [matCopper, 10, -0.69],
    [matSteelDark, 11, 3.97],
  ] as [THREE.Material, number, number][]).forEach(([mat, z, theta]) => {
    const gear = involuteGear(mat, pbr, MOD, z, 0.16);
    const dist = (MOD * (sunZ + z)) / 2;
    gear.position.set(Math.cos(theta) * dist, 0.25 + Math.sin(theta) * dist, 0);
    const phase = theta + Math.PI - (Math.PI - sunZ * theta) / z;
    gear.rotation.z = phase;
    gearAssembly.add(gear);
    gears.push({ mesh: gear, speedRatio: (-sunSpeed * sunZ) / z, phase });
    // bearing arm back to the column
    const a = new THREE.Vector3(0, 0.25, -0.13);
    const b = new THREE.Vector3(gear.position.x, gear.position.y, -0.13);
    const link = new THREE.Mesh(bevelBox(0.11, a.distanceTo(b) + 0.11, 0.05, 0.02), hw.darkAlu);
    link.position.copy(a).lerp(b, 0.5);
    link.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    gearAssembly.add(link);
  });

  // Precision 3-Axis Brass & Sapphire Optical Gyroscope Interferometer (Left Foreground)
  const crystalX = isPortrait ? -1.35 : -2.35;
  addContactShadow(craftDeck, crystalX, 1.75, 0.9, 0.9);
  const gimbalStand = buildGimbalStand(pbr, isPortrait ? 0.32 : 0.4, 0.95);
  gimbalStand.position.set(crystalX, 0, 1.75);

  const neuralCrystal = new THREE.Mesh(brilliantGeometry(isPortrait ? 0.2 : 0.26), matCrystalGlass);
  neuralCrystal.position.set(crystalX, 0.95, 1.75);
  const neuralCrystalRing = new THREE.Mesh(
    new THREE.TorusGeometry(isPortrait ? 0.32 : 0.4, 0.02, 16, 108),
    matTitanium,
  );
  neuralCrystalRing.position.set(crystalX, 0.95, 1.75);
  neuralCrystalRing.rotation.x = Math.PI / 3;
  craftDeck.add(
    gimbalStand,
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
  const compass = buildDraftingCompass(pbr);
  compass.scale.setScalar(0.82);
  compass.position.y = 0.07;
  compassGroup.add(compPlinth, compass);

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
  dressPlinth(barGroup, pbr, 3.25, 0.14, 0.72);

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
    const col = new THREE.Mesh(bevelBox(0.44, h, 0.34), [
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
      bevelBox(0.28, 0.02, 0.2),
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

  const projectorHead = buildProjectorHead(pbr);
  const emitterDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6ecff,
    roughness: 0.03,
    metalness: 0.0,
    transparent: true,
    opacity: 0.24,
    ior: 1.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.65,
    iridescenceIOR: 1.4,
    envMapIntensity: 2.2,
  });
  const emitterLaserSpot = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    emitterDomeMat,
  );
  emitterLaserSpot.scale.set(1, 0.55, 1);
  emitterLaserSpot.position.y = 0.725;
  const emitterCore = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x52ebff).multiplyScalar(3.2), toneMapped: false }),
  );
  emitterCore.rotation.x = -Math.PI / 2;
  emitterCore.position.y = 0.008;
  emitterLaserSpot.add(emitterCore);

  const contactBeaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.028, 16, 120),
    matTitanium,
  );
  contactBeaconRing.rotation.x = Math.PI / 2;
  contactBeaconRing.position.y = 0.46;

  // Rear carbon-titanium structural telemetry spine anchoring the projector array
  const emitterSpine = new THREE.Mesh(
    bevelBox(0.42, 2.2, 0.24),
    matSteelDark,
  );
  emitterSpine.position.set(0, 1.45, -0.58);
  const spineCore = new THREE.Mesh(
    bevelBox(0.08, 1.95, 0.28),
    matBrass,
  );
  spineCore.position.set(0, 1.45, -0.56);
  holoBay.add(emitterChassis, projectorHead, emitterLaserSpot, contactBeaconRing, emitterSpine, spineCore);

  // BESPOKE HIGH-TECH MECHANISM 6:
  // 4 Articulated Robotic Carbon-Titanium Corner Emitter Arms that unfold mechanically outward
  // to project & frame the floating Holographic Comm-Terminal HUD!
  function createRoboticEmitterArm(sx: -1 | 1, sy: -1 | 1): THREE.Group {
    return buildActuatorArm(pbr, sx, sy, matCyanGlow);
  }

  const holoArmTL = createRoboticEmitterArm(-1, 1);
  const holoArmTR = createRoboticEmitterArm(1, 1);
  const holoArmBL = createRoboticEmitterArm(-1, -1);
  const holoArmBR = createRoboticEmitterArm(1, -1);
  holoBay.add(holoArmTL, holoArmTR, holoArmBL, holoArmBR);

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
  const bezel = createCurvedSurfaceMesh(contactPanelW + 0.14, contactPanelH + 0.14, isPortrait ? 6.2 : 7.6, contactTex, 0.78);
  bezel.material = hw.black;
  bezel.position.z = -0.018;
  holoScreenPivot.add(bezel);
  // VESA plate and two-joint swing arm back to the spine, so the monitor is actually held up
  const vesa = new THREE.Mesh(bevelBox(0.62, 0.5, 0.03, 0.008), hw.darkAlu);
  vesa.position.set(0, 0, -0.07);
  holoScreenPivot.add(vesa);
  const swing = new THREE.Mesh(bevelBox(0.16, 0.12, 0.5, 0.02), hw.darkAlu);
  swing.position.set(0, 0, -0.34);
  holoScreenPivot.add(swing);
  [-0.09, -0.58].forEach((jz) => {
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 32), hw.chrome);
    joint.position.set(0, 0, jz);
    holoScreenPivot.add(joint);
  });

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
  // invisible hit target around the drive so tapping it still opens contact
  const driveChassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.62, 0.54),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  driveChassis.position.set(0, 0.65, -0.02);
  tagInteractive(driveChassis, { type: 'open-contact' });
  driveBay.add(driveChassis);
  driveBay.add(driveBase, buildStorageDrive(pbr));
  [0, 1, 2, 3].forEach((led) => {
    const bar = new THREE.Mesh(bevelBox(0.036, 0.016, 0.012, 0.003), led % 2 === 0 ? matGreenLed : matCyanGlow);
    bar.position.set(-0.16 + led * 0.11, 0.42, 0.25);
    driveBay.add(bar);
  });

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
  dishPedestal.add(dishBase, buildDishMount(pbr));

  const contactDishTurret = new THREE.Group();
  contactDishTurret.position.set(0, 1.05, 0);
  dishPedestal.add(contactDishTurret);

  // Shared tilted dish assembly so concave parabolic shell, copper rim, and tripod struts align 100% flush
  const dishAssembly = new THREE.Group();
  dishAssembly.rotation.x = Math.PI * 0.36;
  contactDishTurret.add(dishAssembly);

  dishAssembly.add(buildParabolicDish(pbr));
  // invisible hit target so tapping the antenna still opens contact
  const dishHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.3, 0.34, 24),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  dishHit.position.y = 0.14;
  tagInteractive(dishHit, { type: 'open-contact' });
  dishAssembly.add(dishHit);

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

    // 6. Contact monitor: fixed on its swing arm, the corner clips never move; the panel simply
    // powers on (backlight ramps up from black), like any real display.
    const rContact = reveals.contact;
    const armX = contactPanelW * 0.5 - 0.23;
    const armYTop = contactCenterY + contactPanelH * 0.5 + 0.03;
    const armYBot = contactCenterY - contactPanelH * 0.5 - 0.01;
    holoArmTL.position.set(-armX, armYTop, 0.27);
    holoArmTR.position.set(armX, armYTop, 0.27);
    holoArmBL.position.set(-armX, armYBot, 0.27);
    holoArmBR.position.set(armX, armYBot, 0.27);
    const on = Math.min(1, Math.max(0, (rContact - 0.15) / 0.7));
    const glow = on * on * (3 - 2 * on);
    (curvedContactFace.material as THREE.MeshBasicMaterial).color.setScalar(0.03 + 0.907 * glow);
    contactTex.repeat.set(1, 1);
    contactTex.offset.set(0, 0);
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

  const applyPhotoAssets = (assets: PhotoAssetPack) => {
    applyPhotoPbrToPack(pbr, assets, ownedTextures);
    roomTools.applyPhotoAssets(assets, ownedTextures);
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
    gears,
    neuralCrystal,
    neuralCrystalRing,
    contactBeaconRing,
    contactDishTurret,
    transitionTorqueShaft,
    backdropUniforms,
    rebuildTextures,
    applyPhotoAssets,
    applyScrollReveals,
    dispose,
  };
}
