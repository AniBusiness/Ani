import type { Vec3 } from './types';

export type WorldActId =
  | 'atelier'
  | 'drone'
  | 'dna'
  | 'empires'
  | 'craft'
  | 'contact';

export interface WorldActMeta {
  id: WorldActId;
  shortLabel: string;
  title: string;
  subtitle: string;
  accentHex: string;
  wideProgress: number;
  focalProgress: number;
}

export interface WorldCameraPose {
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  rimHueHex: number;
  accentLightHex: number;
  activeActIndex: number;
  /** 0 = compact/rolled/stowed wide hero state, 1 = fully deployed/unfurled close-up reading state */
  actReveals: Record<WorldActId, number>;
}

export const WORLD_ACT_IDS: readonly WorldActId[] = [
  'atelier',
  'drone',
  'dna',
  'empires',
  'craft',
  'contact',
] as const;

export const WORLD_ACTS_META: readonly WorldActMeta[] = [
  {
    id: 'atelier',
    shortLabel: 'Atelier',
    title: 'Engineering Monolith',
    subtitle: 'B.Tech Mechanical (UCEK) & B.Sc Data Science & AI (IIT Madras)',
    accentHex: '#5ab9fc',
    wideProgress: 0.0,
    focalProgress: 0.1,
  },
  {
    id: 'drone',
    shortLabel: 'EMI Drone',
    title: 'EMI Power-Harvesting Drone',
    subtitle: 'INNO-V8 Phase 1 funded autonomous high-voltage line perching',
    accentHex: '#2dd4bf',
    wideProgress: 0.19,
    focalProgress: 0.29,
  },
  {
    id: 'dna',
    shortLabel: 'HelixTrace',
    title: 'HelixTrace Genomics & ML',
    subtitle: 'Independent human DNA k-mer modeling and motif discovery',
    accentHex: '#38bdf8',
    wideProgress: 0.38,
    focalProgress: 0.48,
  },
  {
    id: 'empires',
    shortLabel: 'Empires',
    title: 'Indian Empires & Sanskrit',
    subtitle: 'Royal dynastic lineages, epigraphy, and classical statecraft',
    accentHex: '#e5a93c',
    wideProgress: 0.57,
    focalProgress: 0.67,
  },
  {
    id: 'craft',
    shortLabel: 'Academics',
    title: 'Dual-Degree Craft & Honors',
    subtitle: 'IITM 8.2 CGPA, UCEK 7.2 CGPA, Harvard CS50, and leadership',
    accentHex: '#60a5fa',
    wideProgress: 0.76,
    focalProgress: 0.85,
  },
  {
    id: 'contact',
    shortLabel: 'Uplink',
    title: 'Direct Correspondence & CV',
    subtitle: 'Kakinada, India — open to robotics, AI, and research roles',
    accentHex: '#5ab9fc',
    wideProgress: 0.93,
    focalProgress: 1.0,
  },
] as const;

/**
 * Compact 8.6-unit vertical spacing connecting 6 uniquely shaped environments
 * with bespoke thematic transitions (HV cables, molecular columns, heritage colonnade,
 * torque shaft, fiber-optic conduits).
 */
export const ACT_Y = {
  atelier: 0,
  drone: -8.6,
  dna: -17.2,
  empires: -25.8,
  craft: -34.4,
  contact: -43.0,
} as const;

export function isPortraitViewport(width: number, height: number): boolean {
  return width > 0 && height > 0 && width < 900 && height > width;
}

interface ScrollKeyframe {
  at: number;
  actIndex: number;
  accentLightHex: number;
  desktop: {
    cameraPosition: Vec3;
    cameraTarget: Vec3;
    rimHueHex: number;
  };
  mobile: {
    cameraPosition: Vec3;
    cameraTarget: Vec3;
    rimHueHex: number;
  };
}

const SCROLL_KEYFRAMES: ScrollKeyframe[] = [
  // 1A. ATELIER WIDE HERO (Aerospace Wind-Tunnel Test Bed)
  {
    at: 0.0,
    actIndex: 0,
    accentLightHex: 0x5ab9fc,
    desktop: {
      cameraPosition: { x: 0.3, y: ACT_Y.atelier + 2.75, z: 8.3 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 1.68, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.62, z: 8.6 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 1.98, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
  },
  // 1B. ATELIER ZOOM-IN + VAULT DOORS OPEN
  {
    at: 0.1,
    actIndex: 0,
    accentLightHex: 0x38bdf8,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.38, z: 3.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 2.32, z: -0.95 },
      rimHueHex: 0x3b82f6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.atelier + 2.58, z: 4.95 },
      cameraTarget: { x: 0.0, y: ACT_Y.atelier + 2.54, z: -0.95 },
      rimHueHex: 0x3b82f6,
    },
  },
  // 2A. EMI DRONE WIDE HERO (Open Steel-Girder Substation Grid)
  {
    at: 0.19,
    actIndex: 1,
    accentLightHex: 0x14b8a6,
    desktop: {
      cameraPosition: { x: 0.25, y: ACT_Y.drone + 2.35, z: 8.1 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 1.48, z: 0.25 },
      rimHueHex: 0x2dd4bf,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 2.52, z: 8.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 1.85, z: 0.15 },
      rimHueHex: 0x2dd4bf,
    },
  },
  // 2B. EMI DRONE ZOOM-IN + OVERHEAD BLUEPRINT UNROLLED
  {
    at: 0.29,
    actIndex: 1,
    accentLightHex: 0x2dd4bf,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 3.08, z: 3.45 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 3.02, z: -1.45 },
      rimHueHex: 0x14b8a6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.drone + 3.58, z: 4.65 },
      cameraTarget: { x: 0.0, y: ACT_Y.drone + 3.55, z: -1.45 },
      rimHueHex: 0x14b8a6,
    },
  },
  // 3A. DNA LAB WIDE HERO (Floating Hexagonal Cleanroom Glass Deck)
  {
    at: 0.38,
    actIndex: 2,
    accentLightHex: 0x06b6d4,
    desktop: {
      cameraPosition: { x: -0.32, y: ACT_Y.dna + 2.7, z: 8.3 },
      cameraTarget: { x: -0.1, y: ACT_Y.dna + 1.65, z: 0.0 },
      rimHueHex: 0x22d3ee,
    },
    mobile: {
      cameraPosition: { x: -0.06, y: ACT_Y.dna + 2.58, z: 8.65 },
      cameraTarget: { x: -0.04, y: ACT_Y.dna + 1.92, z: 0.05 },
      rimHueHex: 0x22d3ee,
    },
  },
  // 3B. DNA LAB ZOOM-IN + CYLINDRICAL BIO-SHUTTERS OPEN
  {
    at: 0.48,
    actIndex: 2,
    accentLightHex: 0x22d3ee,
    desktop: {
      cameraPosition: { x: 1.25, y: ACT_Y.dna + 2.15, z: 3.55 },
      cameraTarget: { x: 1.15, y: ACT_Y.dna + 2.08, z: -0.9 },
      rimHueHex: 0x06b6d4,
    },
    mobile: {
      cameraPosition: { x: 0.38, y: ACT_Y.dna + 2.52, z: 4.95 },
      cameraTarget: { x: 0.38, y: ACT_Y.dna + 2.48, z: -0.9 },
      rimHueHex: 0x06b6d4,
    },
  },
  // 4A. INDIAN EMPIRES WIDE HERO (Tiered Carved Sandstone Temple Courtyard)
  {
    at: 0.57,
    actIndex: 3,
    accentLightHex: 0xe5a93c,
    desktop: {
      cameraPosition: { x: 0.24, y: ACT_Y.empires + 2.75, z: 8.5 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 1.65, z: -0.1 },
      rimHueHex: 0xe5a93c,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.68, z: 8.85 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 1.98, z: 0.0 },
      rimHueHex: 0xe5a93c,
    },
  },
  // 4B. INDIAN EMPIRES ZOOM-IN + ROYAL SANSKRIT SCROLL UNROLLED
  {
    at: 0.67,
    actIndex: 3,
    accentLightHex: 0xd97706,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.28, z: 3.55 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 2.22, z: -1.0 },
      rimHueHex: 0xd97706,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.empires + 2.56, z: 4.95 },
      cameraTarget: { x: 0.0, y: ACT_Y.empires + 2.52, z: -1.0 },
      rimHueHex: 0xd97706,
    },
  },
  // 5A. CRAFT & ACADEMICS WIDE HERO (Cast-Iron Precision Optical Breadboard)
  {
    at: 0.76,
    actIndex: 4,
    accentLightHex: 0x60a5fa,
    desktop: {
      cameraPosition: { x: -0.24, y: ACT_Y.craft + 2.65, z: 8.4 },
      cameraTarget: { x: 0.0, y: ACT_Y.craft + 1.55, z: 0.1 },
      rimHueHex: 0x3b82f6,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.craft + 2.58, z: 8.7 },
      cameraTarget: { x: 0.0, y: ACT_Y.craft + 1.88, z: 0.1 },
      rimHueHex: 0x3b82f6,
    },
  },
  // 5B. CRAFT ZOOM-IN + HINGED DRAFTING FOLIO RAISED
  {
    at: 0.85,
    actIndex: 4,
    accentLightHex: 0x3b82f6,
    desktop: {
      cameraPosition: { x: 1.12, y: ACT_Y.craft + 2.48, z: 3.55 },
      cameraTarget: { x: 1.05, y: ACT_Y.craft + 2.38, z: -1.0 },
      rimHueHex: 0x60a5fa,
    },
    mobile: {
      cameraPosition: { x: 0.32, y: ACT_Y.craft + 2.54, z: 4.95 },
      cameraTarget: { x: 0.32, y: ACT_Y.craft + 2.48, z: -1.0 },
      rimHueHex: 0x60a5fa,
    },
  },
  // 6A. HIGH-TECH ORBITAL COMMAND & HOLO-TERMINAL WIDE HERO
  {
    at: 0.93,
    actIndex: 5,
    accentLightHex: 0x38bdf8,
    desktop: {
      cameraPosition: { x: 0.2, y: ACT_Y.contact + 2.45, z: 7.9 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 1.55, z: -0.1 },
      rimHueHex: 0x5ab9fc,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.52, z: 8.4 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 1.85, z: 0.0 },
      rimHueHex: 0x5ab9fc,
    },
  },
  // 6B. HIGH-TECH HOLOGRAPHIC HUD PROJECTED & ROBOTIC ARMS DEPLOYED FINALE
  {
    at: 1.0,
    actIndex: 5,
    accentLightHex: 0x5ab9fc,
    desktop: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.12, z: 4.35 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 2.04, z: -0.75 },
      rimHueHex: 0x0ea5e9,
    },
    mobile: {
      cameraPosition: { x: 0.0, y: ACT_Y.contact + 2.46, z: 5.15 },
      cameraTarget: { x: 0.0, y: ACT_Y.contact + 2.42, z: -0.75 },
      rimHueHex: 0x0ea5e9,
    },
  },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Quintic C2-continuous easing for silky zero-jerk camera flight */
function smootherstep01(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const rA = (hexA >> 16) & 255;
  const gA = (hexA >> 8) & 255;
  const bA = hexA & 255;
  const rB = (hexB >> 16) & 255;
  const gB = (hexB >> 8) & 255;
  const bB = hexB & 255;
  return (
    (Math.round(lerp(rA, rB, t)) << 16) |
    (Math.round(lerp(gA, gB, t)) << 8) |
    Math.round(lerp(bA, bB, t))
  );
}

export function computeActReveal(
  progress: number,
  openStart: number,
  openEnd: number,
): number {
  if (openEnd <= openStart) return 1;
  return smoothstep01((progress - openStart) / (openEnd - openStart));
}

export function computeSgpaBarHeight(
  score: number,
  minScale = 5.5,
  maxScale = 10.0,
): number {
  const normalized = clamp01((score - minScale) / (maxScale - minScale));
  return Number((0.55 + normalized * 1.45).toFixed(3));
}

export function computeScrollProgress(
  scrollTop: number,
  scrollHeight: number,
  viewportHeight: number,
): number {
  const maxScroll = scrollHeight - viewportHeight;
  if (maxScroll <= 0) return 0;
  return clamp01(scrollTop / maxScroll);
}

export function evaluateWorldCameraPose(
  progress: number,
  isMobile: boolean,
): WorldCameraPose {
  const p = clamp01(progress);

  let lower = SCROLL_KEYFRAMES[0];
  let upper = SCROLL_KEYFRAMES[SCROLL_KEYFRAMES.length - 1];

  for (let i = 0; i < SCROLL_KEYFRAMES.length - 1; i++) {
    if (p >= SCROLL_KEYFRAMES[i].at && p <= SCROLL_KEYFRAMES[i + 1].at) {
      lower = SCROLL_KEYFRAMES[i];
      upper = SCROLL_KEYFRAMES[i + 1];
      break;
    }
  }

  const span = upper.at - lower.at;
  const rawT = span > 0 ? clamp01((p - lower.at) / span) : 0;
  const isInterActTransition = lower.actIndex !== upper.actIndex;

  const easedT = isInterActTransition
    ? smootherstep01(rawT)
    : rawT < 0.06
      ? 0
      : rawT > 0.94
        ? 1
        : smootherstep01((rawT - 0.06) / 0.88);

  const a = isMobile ? lower.mobile : lower.desktop;
  const b = isMobile ? upper.mobile : upper.desktop;

  const camPos = lerpVec3(a.cameraPosition, b.cameraPosition, easedT);
  const camTarget = lerpVec3(a.cameraTarget, b.cameraTarget, easedT);

  // Smooth cinematic crane pull-back & S-curve sweep between worlds
  if (isInterActTransition) {
    const arc = Math.sin(Math.PI * easedT);
    const sweepDir = lower.actIndex % 2 === 0 ? 1 : -1;
    const pullBackZ = isMobile ? 2.8 : 3.2;
    const sweepX = (isMobile ? 0.85 : 1.65) * sweepDir;

    camPos.z += pullBackZ * arc;
    camPos.x += sweepX * arc;
    camTarget.y -= 0.7 * arc;
    camTarget.z -= 0.35 * arc;
  }

  const actReveals: Record<WorldActId, number> = {
    atelier: computeActReveal(p, 0.015, 0.088),
    drone: computeActReveal(p, 0.2, 0.278),
    dna: computeActReveal(p, 0.39, 0.468),
    empires: computeActReveal(p, 0.58, 0.658),
    craft: computeActReveal(p, 0.77, 0.838),
    contact: computeActReveal(p, 0.935, 0.992),
  };

  return {
    cameraPosition: camPos,
    cameraTarget: camTarget,
    rimHueHex: lerpHexColor(a.rimHueHex, b.rimHueHex, easedT),
    accentLightHex: lerpHexColor(
      lower.accentLightHex,
      upper.accentLightHex,
      easedT,
    ),
    activeActIndex: easedT < 0.5 ? lower.actIndex : upper.actIndex,
    actReveals,
  };
}

export function getActiveActFromProgress(progress: number): WorldActId {
  const p = clamp01(progress);
  if (p < 0.15) return 'atelier';
  if (p < 0.34) return 'drone';
  if (p < 0.53) return 'dna';
  if (p < 0.72) return 'empires';
  if (p < 0.89) return 'craft';
  return 'contact';
}

export function isTapGesture(
  deltaX: number,
  deltaY: number,
  durationMs: number,
): boolean {
  const distSq = deltaX * deltaX + deltaY * deltaY;
  return distSq <= 10 * 10 && durationMs <= 450;
}
