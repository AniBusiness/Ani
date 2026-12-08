import * as THREE from 'three';
import type { PortfolioData } from '../portfolio/types';

function configureTexture(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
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
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}…`, x, currY);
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * ACT 1: Brushed Aerospace Titanium & Obsidian Monolith Face (Close-Up First Screen!)
 */
export function createTitaniumMonolithTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 680;

  // Machined gunmetal-titanium brushed gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0d1524');
  grad.addColorStop(0.5, '#0a101c');
  grad.addColorStop(1, '#060a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine brushed horizontal grain lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }

  // Precision vernier calibration ticks along left & right machined edges
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  for (let ty = 48; ty <= h - 48; ty += 28) {
    const tickLen = ty % 112 === 0 ? 18 : 9;
    ctx.beginPath();
    ctx.moveTo(16, ty);
    ctx.lineTo(16 + tickLen, ty);
    ctx.moveTo(w - 16, ty);
    ctx.lineTo(w - 16 - tickLen, ty);
    ctx.stroke();
  }

  // Chamfered gold/cyan industrial frame
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 24, w - 84, h - 48);

  // Header tag
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `ENGINEERING MONOLITH  ·  ${data.profile.location.toUpperCase()}`,
    68,
    68,
  );

  // Name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 66px "Outfit", system-ui, sans-serif';
  ctx.fillText(data.profile.fullName.toUpperCase(), 68, 152);

  // Dual Degree line
  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(data.profile.roleHeadline, 68, 196);

  // 4 Etched Metric Bays
  const metrics = [
    { k: 'IIT MADRAS AI', v: '8.2 CGPA', s: 'B.Sc Data Science', c: '#38bdf8' },
    { k: 'UCEK MECH', v: '7.2 CGPA', s: 'B.Tech Mechanical', c: '#2dd4bf' },
    { k: 'INNO-V8 FUND', v: 'PHASE 1', s: 'EMI Drone Lead', c: '#f59e0b' },
    { k: 'CLASS XII / X', v: '96% / 95%', s: 'Harvard CS50 Py', c: '#a78bfa' },
  ];

  metrics.forEach((m, i) => {
    const mx = 68 + i * 226;
    const my = 232;
    drawRoundedRect(ctx, mx, my, 212, 136, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = m.c;
    ctx.fillRect(mx + 16, my + 16, 40, 3);

    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(m.k, mx + 16, my + 44);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "Outfit", system-ui, sans-serif';
    ctx.fillText(m.v, mx + 16, my + 90);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(m.s, mx + 16, my + 118);
  });

  // Manifesto & Lead
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 23px "Outfit", system-ui, sans-serif';
  wrapText(ctx, data.profile.heroHeadline, 68, 422, 888, 30, 1);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapText(ctx, data.profile.heroLead, 68, 464, 888, 32, 3);

  // Scroll guidance etched bar
  drawRoundedRect(ctx, 68, 584, 888, 48, 8);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    'SCROLL TO ZOOM IN, OPEN EACH MECHANISM & EXPLORE ALL 6 WORLDS  ↓',
    w / 2,
    614,
  );
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * ACT 2: Curved Substation Telemetry Shroud (Mounted behind/above the Perched EMI Drone)
 */
export function createDroneShroudTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 640;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#071722');
  grad.addColorStop(1, '#040b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Industrial high-voltage hazard trim top & bottom
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = '#f59e0b';
  for (let sx = 0; sx < w; sx += 64) {
    ctx.fillRect(sx, 0, 26, 10);
  }
  ctx.fillStyle = 'rgba(20, 184, 166, 0.4)';
  ctx.fillRect(0, h - 8, w, 8);

  const drone = data.projects[0];

  ctx.fillStyle = '#2dd4bf';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('FLAGSHIP FUNDED HARDWARE  ·  EMI POWER-HARVESTING DRONE', 48, 56);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('INNO-V8 PHASE 1 FUNDED (APR 2025)', w - 48, 56);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 40px "Outfit", system-ui, sans-serif';
  ctx.fillText('Autonomous High-Voltage Line Perching', 48, 114);
  ctx.fillText('& Electromagnetic Induction Harvester', 48, 160);

  // Metric Bar
  drawRoundedRect(ctx, 48, 184, w - 96, 52, 8);
  ctx.fillStyle = 'rgba(20, 184, 166, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#99f6e4';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(drone.headlineMetric, 68, 217);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
  let y = wrapText(ctx, drone.summary, 48, 274, w - 96, 30, 3);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
  y = wrapText(ctx, `ARCHITECTURE: ${drone.architecture}`, 48, y + 8, w - 96, 28, 2);

  let by = Math.max(y + 18, 410);
  drone.outcomes.slice(0, 3).forEach((item) => {
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(48, by - 12, 10, 10);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
    by = wrapText(ctx, item, 72, by, w - 120, 26, 2) + 8;
  });

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(48, h - 72, w - 96, 44);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('STACK:', 66, h - 44);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(drone.technologies.slice(0, 68), 140, h - 44);

  return configureTexture(canvas, renderer);
}

/**
 * ACT 3: Curved Cylindrical Bio-Incubator Chamber Texture (DNA & ML Startup Story)
 */
export function createBioChamberTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 680;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#071522');
  grad.addColorStop(0.5, '#091a28');
  grad.addColorStop(1, '#050c14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Volumetric lab cylinder tick scale along left edge
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)';
  ctx.fillStyle = 'rgba(103, 232, 249, 0.65)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  for (let i = 0; i < 8; i++) {
    const ty = 80 + i * 74;
    ctx.beginPath();
    ctx.moveTo(12, ty);
    ctx.lineTo(30, ty);
    ctx.stroke();
    ctx.fillText(`${(8 - i) * 10}µL`, 12, ty - 6);
  }

  // Base-pair bars top right
  const bases = ['A', 'T', 'G', 'C', 'C', 'G', 'T', 'A'];
  const colors: Record<string, string> = {
    A: '#38bdf8',
    T: '#f59e0b',
    G: '#14b8a6',
    C: '#a78bfa',
  };
  bases.forEach((b, i) => {
    const bx = 720 + i * 32;
    ctx.fillStyle = colors[b];
    ctx.fillRect(bx, 34, 20, 6);
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(b, bx + 5, 58);
  });

  ctx.fillStyle = '#22d3ee';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('BIO-SEQUENCER CHAMBER  ·  PERSONAL DNA & ML STARTUP', 64, 54);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px "Outfit", system-ui, sans-serif';
  ctx.fillText('HelixTrace: Machine Learning', 64, 118);
  ctx.fillText('Meets the Human Genome', 64, 168);

  const pub = data.publications[0];
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '400 22px "Plus Jakarta Sans", system-ui, sans-serif';
  let y = wrapText(ctx, pub.abstract, 64, 218, 900, 32, 4);

  const pillars = [
    {
      tag: '01  ML PIPELINES',
      title: 'Python, NumPy & Sequence Pattern Discovery',
      body: 'Built k-mer encoders, unsupervised clustering & Ollama workflows to detect genomic motifs.',
      c: '#22d3ee',
    },
    {
      tag: '02  HUMAN DNA FASCINATION',
      title: 'Nature’s Densest Hereditary Archive',
      body: 'Explored open genetic datasets and subtle biological signatures preserved across generations.',
      c: '#f59e0b',
    },
    {
      tag: '03  FOUNDER GRIT',
      title: 'Relentless Iteration Beyond Textbooks',
      body: 'Self-taught bioinformatics through late-night startup experiments, noisy data, and deep curiosity.',
      c: '#a78bfa',
    },
  ];

  y = Math.max(y + 18, 362);
  pillars.forEach((p, idx) => {
    const py = y + idx * 94;
    drawRoundedRect(ctx, 64, py, 900, 82, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.fillStyle = p.c;
    ctx.fillRect(64, py, 6, 82);

    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(p.tag, 86, py + 28);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 21px "Outfit", system-ui, sans-serif';
    ctx.fillText(p.title, 276, py + 29);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(p.body, 86, py + 60);
  });

  return configureTexture(canvas, renderer);
}

/**
 * ACT 4: Curved Royal Copper-Plate Charter & Classical Sanskrit Manuscript Scroll
 * (Indian Empires, Royal Lineages, Sovereign Statecraft & Classical Sanskrit — ZERO forbidden words)
 */
export function createRoyalCharterScrollTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 680;

  // Warm royal burnished bronze-parchment gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1e140b');
  grad.addColorStop(0.5, '#26190d');
  grad.addColorStop(1, '#150d07');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Intricate double antique-gold imperial border
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 22, w - 48, h - 44);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 34, w - 72, h - 68);

  // Subtle decorative diamond lotus motifs along top & bottom borders
  ctx.fillStyle = '#f59e0b';
  for (let dx = 92; dx <= w - 92; dx += 60) {
    ctx.beginPath();
    ctx.moveTo(dx, 22);
    ctx.lineTo(dx + 6, 28);
    ctx.lineTo(dx, 34);
    ctx.lineTo(dx - 6, 28);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(dx, h - 34);
    ctx.lineTo(dx + 6, h - 28);
    ctx.lineTo(dx, h - 22);
    ctx.lineTo(dx - 6, h - 28);
    ctx.closePath();
    ctx.fill();
  }

  // Classical Sanskrit Header Motif + Tag
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('TAMRAPATRA CHARTER  ·  INDIAN EMPIRES & CLASSICAL SANSKRIT', 62, 74);

  ctx.fillStyle = '#fcd34d';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('इतिहास  ·  संस्कृतम्', w - 62, 74);
  ctx.textAlign = 'left';

  // Main Headline
  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 42px "Outfit", system-ui, sans-serif';
  ctx.fillText('Imperial Lineages of India &', 62, 134);
  ctx.fillText('Classical Sanskrit Chronicles', 62, 182);

  const pub = data.publications[1];
  ctx.fillStyle = '#f5e6cf';
  ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
  let y = wrapText(ctx, pub.abstract, 62, 232, 900, 32, 4);

  const bands = [
    {
      tag: 'SOVEREIGN EMPIRES',
      title: 'Maurya · Satavahana · Chola · Chalukya · Kakatiya · Vijayanagara',
      desc: 'Studying dynastic chronicles, maritime empires, Deccan kingdoms, and monumental fort engineering.',
    },
    {
      tag: 'SANSKRIT STUDY',
      title: 'Classical Literature, Epigraphy & Statecraft',
      desc: 'Engaging with Sanskrit grammar, ancient treatises, stone inscriptions, and copper-plate royal charters.',
    },
    {
      tag: 'ROYAL HERITAGE',
      title: 'Personal Roots Driving Historical Scholarship',
      desc: 'Belonging to a royal Indian lineage inspired years of deep study into heritage and statecraft.',
    },
  ];

  y = Math.max(y + 16, 370);
  bands.forEach((b, idx) => {
    const by = y + idx * 90;
    drawRoundedRect(ctx, 62, by, 900, 78, 8);
    ctx.fillStyle = 'rgba(15, 10, 6, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(62, by, 6, 78);

    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(b.tag, 84, by + 26);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 19px "Outfit", system-ui, sans-serif';
    wrapText(ctx, b.title, 260, by + 27, 686, 22, 1);

    ctx.fillStyle = '#e7d5bc';
    ctx.font = '400 16px "Plus Jakarta Sans", system-ui, sans-serif';
    wrapText(ctx, b.desc, 84, by + 57, 858, 20, 1);
  });

  return configureTexture(canvas, renderer);
}

/**
 * ACT 4: Carved Sandstone & Gold Inscription Face for the 3D Temple Chronicle Obelisk
 */
export function createRoyalObeliskTexture(
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#2a1d12');
  grad.addColorStop(1, '#140e09');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 988);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText('IMPERIAL CHRONICLE', 256, 86);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(96, 108, 320, 3);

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
    ctx.fillStyle = '#f59e0b';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(yr, 256, ey);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 28px "Outfit", system-ui, sans-serif';
    ctx.fillText(title, 256, ey + 36);

    ctx.fillStyle = '#d6c1a3';
    ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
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
 * ACT 5: Machined Steel Drafting Console / Instrument Wedge (IITM 8.2 + UCEK 7.2 + All Skills)
 */
export function createCraftConsoleTexture(
  renderer: THREE.WebGLRenderer,
  data: PortfolioData,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 680;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0d1326');
  grad.addColorStop(1, '#070a14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(129, 140, 248, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#a5b4fc';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('DUAL-DEGREE ACADEMICS & ENGINEERING CRAFT CONSOLE', 50, 58);

  // 4 Academic Metric Cards (IITM 8.2 CGPA!)
  const edu = [
    { k: 'IIT MADRAS', v: '8.2 CGPA', s: 'B.Sc Data Science & AI' },
    { k: 'UCEK-JNTUK', v: '7.2 CGPA', s: 'B.Tech Mechanical Eng' },
    { k: 'CLASS XII / X', v: '96% / 95%', s: 'AP Board Distinction' },
    { k: 'HARVARD UNIV.', v: 'CS50 PY', s: 'Python Certification' },
  ];
  edu.forEach((c, i) => {
    const cx = 50 + i * 234;
    drawRoundedRect(ctx, cx, 78, 220, 96, 8);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(c.k, cx + 14, 102);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 27px "Outfit", system-ui, sans-serif';
    ctx.fillText(c.v, cx + 14, 138);

    ctx.fillStyle = '#c7d2fe';
    ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(c.s, cx + 14, 162);
  });

  // 4 Core Polymath Skill Rows (All visible via scroll — no filter clicks required!)
  const rows = data.skills.slice(0, 4);
  rows.forEach((sk, idx) => {
    const sy = 198 + idx * 104;
    drawRoundedRect(ctx, 50, sy, w - 100, 92, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Outfit", system-ui, sans-serif';
    ctx.fillText(sk.name, 70, sy + 30);

    // Depth gauge bar
    const barW = 148;
    const bx = w - 70 - barW;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, sy + 18, barW, 10);
    ctx.fillStyle = '#818cf8';
    ctx.fillRect(bx, sy + 18, (sk.depthScore / 100) * barW, 10);

    ctx.fillStyle = '#a5b4fc';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(sk.stack.slice(0, 74), 70, sy + 56);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 16px "Plus Jakarta Sans", system-ui, sans-serif';
    wrapText(ctx, sk.proof, 70, sy + 80, w - 150, 20, 1);
  });

  // Honors Footer
  ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
  ctx.fillRect(50, h - 56, w - 100, 34);
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(
    'INNO-V8 FUNDED DRONE  ·  SPARKS FELLOW  ·  HARVARD CS50  ·  TORQUE 2K25 & CLUB APEX',
    68,
    h - 33,
  );

  return configureTexture(canvas, renderer);
}

/**
 * ACT 5: Direct-Etched Face for Each 3D Academic Monument Column (Content ON the 3D Bars!)
 */
export function createAcademicColumnFaceTexture(
  renderer: THREE.WebGLRenderer,
  label: string,
  scoreText: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 496);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(label.toUpperCase(), 128, 110);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 62px "Outfit", system-ui, sans-serif';
  ctx.fillText(scoreText, 128, 240);

  // Etched calibration markings down the column
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 310; y <= 460; y += 26) {
    ctx.fillRect(68, y, 120, 4);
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
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 590;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 590;

  // Deep aerospace holo-glass background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#041222');
  grad.addColorStop(0.5, '#030b16');
  grad.addColorStop(1, '#061529');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle holographic scanlines & micro telemetry grid
  ctx.fillStyle = 'rgba(56, 189, 248, 0.032)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 64; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 24);
    ctx.lineTo(gx, h - 24);
    ctx.stroke();
  }

  // Outer precision HUD perimeter frame
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  // Laser-cyan corner targeting brackets
  const brackets: [number, number, number, number][] = [
    [16, 16, 1, 1],
    [w - 16, 16, -1, 1],
    [16, h - 16, 1, -1],
    [w - 16, h - 16, -1, -1],
  ];
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  brackets.forEach(([bx, by, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(bx, by + dy * 36);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + dx * 36, by);
    ctx.stroke();
  });

  // Top Telemetry Status Strip
  ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
  ctx.fillRect(46, 40, w - 92, 34);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(46, 40, 6, 34);
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('COMM-LINK // UPLINK READY', 66, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('NODE: KAKINADA · ENCRYPTED CHANNEL', w - 64, 62);
  ctx.textAlign = 'left';

  // Main Identity Callout
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 56px "Outfit", system-ui, sans-serif';
  ctx.fillText(data.profile.fullName.toUpperCase(), 58, 146);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(data.profile.roleHeadline, 58, 186);

  // Precision signal bar separator
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.fillRect(58, 208, w - 116, 2);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(58, 208, 180, 2);

  // 2x2 High-Tech Telemetry Channel Cards
  const rows: [string, string, string][] = [
    ['01 // DIRECT EMAIL', data.profile.email, '#38bdf8'],
    ['02 // VOICE & SMS', '+91-9347022157', '#2dd4bf'],
    ['03 // LINKEDIN UPLINK', data.profile.linkedin, '#818cf8'],
    ['04 // COORDINATES', data.profile.location, '#38bdf8'],
  ];

  rows.forEach(([k, v, accent], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = 58 + col * 460;
    const ry = 234 + row * 98;
    drawRoundedRect(ctx, rx, ry, 444, 82, 6);
    ctx.fillStyle = 'rgba(8, 22, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.fillRect(rx, ry, 5, 82);

    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(k, rx + 22, ry + 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(v, rx + 22, ry + 61);
  });

  // High-Tech Interactive Uplink CTA Bar
  drawRoundedRect(ctx, 58, 452, w - 116, 70, 8);
  const ctaGrad = ctx.createLinearGradient(58, 452, w - 58, 522);
  ctaGrad.addColorStop(0, 'rgba(6, 182, 212, 0.24)');
  ctaGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.36)');
  ctaGrad.addColorStop(1, 'rgba(6, 182, 212, 0.24)');
  ctx.fillStyle = ctaGrad;
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    '[  INITIATE DIRECT UPLINK  //  DOWNLOAD RESUME.PDF  //  MESSAGE  ]',
    w / 2,
    494,
  );
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}

/**
 * Reusable engraved obsidian & metal plate texture with auto-fit typography (zero clipping!)
 */
export function createEngravedPlateTexture(
  renderer: THREE.WebGLRenderer,
  topLabel: string,
  mainText: string,
  accentHex: string,
  w = 512,
  h = 160,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c111a';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const maxW = w - 40;
  ctx.textAlign = 'center';

  let topSize = w <= 384 ? 18 : 20;
  ctx.font = `600 ${topSize}px "JetBrains Mono", monospace`;
  while (ctx.measureText(topLabel.toUpperCase()).width > maxW && topSize > 12) {
    topSize -= 1;
    ctx.font = `600 ${topSize}px "JetBrains Mono", monospace`;
  }
  ctx.fillStyle = accentHex;
  ctx.fillText(topLabel.toUpperCase(), w / 2, h * 0.36);

  let mainSize = w <= 384 ? 26 : 34;
  ctx.font = `700 ${mainSize}px "Outfit", system-ui, sans-serif`;
  while (ctx.measureText(mainText).width > maxW && mainSize > 15) {
    mainSize -= 1;
    ctx.font = `700 ${mainSize}px "Outfit", system-ui, sans-serif`;
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(mainText, w / 2, h * 0.76);
  ctx.textAlign = 'left';

  return configureTexture(canvas, renderer);
}
