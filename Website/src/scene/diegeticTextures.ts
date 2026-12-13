import * as THREE from 'three';
import type { PortfolioData } from '../portfolio/types';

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
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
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
export function createTitaniumMonolithTexture(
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
export function createDroneShroudTexture(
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
export function createBioChamberTexture(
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
export function createRoyalCharterScrollTexture(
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
export function createRoyalObeliskTexture(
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
export function createCraftConsoleTexture(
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
export function createAcademicColumnFaceTexture(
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
export function createContactPrismTexture(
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
export function createEngravedPlateTexture(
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
