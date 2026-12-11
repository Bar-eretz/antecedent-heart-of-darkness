import * as THREE from 'three';

export interface WoodcutTextureBundle {
  hatchLevels: THREE.CanvasTexture[];
  paperGrain: THREE.CanvasTexture;
  foliageCards: {
    palm: THREE.CanvasTexture;
    canopy: THREE.CanvasTexture;
    reeds: THREE.CanvasTexture;
    snag: THREE.CanvasTexture;
  };
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createHatchTile(level: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRandom(1899 + level * 131);
  ctx.strokeStyle = '#000000';
  ctx.lineCap = 'round';

  const drawWrappedLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    alpha: number
  ) => {
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.lineTo(x2 + ox, y2 + oy);
        ctx.stroke();
      }
    }
  };

  // Level 0: sparse burin parallel strokes
  // Level 1: tighter diagonal burin strokes
  // Level 2: primary diagonal + opposing cross-hatch
  // Level 3: dense 3-axis woodcut shadow hatching
  const primarySpacing = [32, 18, 12, 8][level];
  const primaryWidth = [1.5, 2.0, 2.4, 2.9][level];

  for (let y = 0; y < size; y += primarySpacing) {
    const jitter = (rand() - 0.5) * 3.0;
    const len = size;
    drawWrappedLine(
      0,
      y + jitter,
      len,
      y + len * 0.42 + jitter + (rand() - 0.5) * 4,
      primaryWidth * (0.82 + rand() * 0.35),
      0.88
    );
  }

  if (level >= 2) {
    const crossSpacing = level === 2 ? 16 : 10;
    for (let y = 0; y < size; y += crossSpacing) {
      const jitter = (rand() - 0.5) * 2.5;
      drawWrappedLine(
        0,
        y + jitter,
        size,
        y - size * 0.52 + jitter,
        level === 2 ? 1.8 : 2.3,
        0.84
      );
    }
  }

  if (level >= 3) {
    for (let y = 0; y < size; y += 11) {
      const jitter = (rand() - 0.5) * 2.0;
      drawWrappedLine(0, y + jitter, size, y + jitter * 0.5, 2.1, 0.85);
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPaperGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rand = seededRandom(4242);

  for (let i = 0; i < img.data.length; i += 4) {
    const fiber = (rand() - 0.5) * 36;
    const val = Math.max(200, Math.min(255, 240 + fiber));
    img.data[i] = val;
    img.data[i + 1] = val - 2;
    img.data[i + 2] = val - 6;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Subtle laid-paper horizontal wire lines
  ctx.strokeStyle = 'rgba(0,0,0,0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(size, y + 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSilhouetteCard(
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function drawPalmSilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  // Curved slender trunk
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h);
  ctx.quadraticCurveTo(w * 0.44, h * 0.58, w * 0.52, h * 0.28);
  ctx.lineTo(w * 0.56, h * 0.28);
  ctx.quadraticCurveTo(w * 0.49, h * 0.58, w * 0.54, h);
  ctx.closePath();
  ctx.fill();

  // Radiating fronds with jagged leaflets
  const cx = w * 0.54;
  const cy = h * 0.28;
  const angles = [-2.6, -2.05, -1.5, -0.9, -0.35, 0.25, 0.75];
  for (const ang of angles) {
    const len = 135 + Math.abs(Math.sin(ang * 2)) * 45;
    const ex = cx + Math.cos(ang) * len;
    const ey = cy + Math.sin(ang) * len + 45;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo((cx + ex) * 0.5, cy - 35, ex, ey);
    ctx.stroke();

    for (let t = 0.18; t <= 0.96; t += 0.08) {
      const px = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * ((cx + ex) * 0.5) + t * t * ex;
      const py = (1 - t) * (1 - t) * cy + 2 * (1 - t) * t * (cy - 35) + t * t * ey;
      const leafLen = 28 * Math.sin(t * Math.PI);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang + 1.2) * leafLen, py + Math.abs(Math.sin(ang + 1.2)) * leafLen + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang - 1.2) * leafLen, py + Math.abs(Math.sin(ang - 1.2)) * leafLen + 6);
      ctx.stroke();
    }
  }
}

function drawCanopySilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = seededRandom(8841);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  // Buttress trunk
  ctx.beginPath();
  ctx.moveTo(w * 0.4, h);
  ctx.quadraticCurveTo(w * 0.45, h * 0.65, w * 0.46, h * 0.34);
  ctx.lineTo(w * 0.56, h * 0.34);
  ctx.quadraticCurveTo(w * 0.57, h * 0.65, w * 0.64, h);
  ctx.closePath();
  ctx.fill();

  // Dense layered crown clusters
  for (let i = 0; i < 42; i++) {
    const cx = w * (0.18 + rand() * 0.64);
    const cy = h * (0.14 + rand() * 0.32);
    const r = 24 + rand() * 36;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging lianas
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) {
    const lx = w * (0.18 + i * 0.08 + rand() * 0.03);
    const drop = h * (0.58 + rand() * 0.32);
    ctx.beginPath();
    ctx.moveTo(lx, h * 0.35);
    ctx.quadraticCurveTo(lx + (rand() - 0.5) * 26, (h * 0.35 + drop) * 0.5, lx, drop);
    ctx.stroke();
  }

  // White woodcut carved rim highlights inside the dark foliage mass
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const gx = w * (0.24 + rand() * 0.52);
    const gy = h * (0.16 + rand() * 0.26);
    ctx.beginPath();
    ctx.arc(gx, gy, 10 + rand() * 16, 0.2, 1.8);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawReedsSilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = seededRandom(5512);
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#000000';
  for (let i = 0; i < 34; i++) {
    const bx = w * (0.08 + (i / 34) * 0.84);
    const topY = h * (0.28 + rand() * 0.35);
    const sway = (rand() - 0.5) * 55;
    ctx.lineWidth = 3 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(bx, h);
    ctx.quadraticCurveTo(bx + sway * 0.4, (h + topY) * 0.5, bx + sway, topY);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.ellipse(bx + sway, topY + 12, 5, 16, sway * 0.008, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSnagSilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#000000';
  ctx.lineCap = 'round';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h);
  ctx.quadraticCurveTo(w * 0.48, h * 0.55, w * 0.82, h * 0.24);
  ctx.stroke();

  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.52);
  ctx.lineTo(w * 0.34, h * 0.25);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(w * 0.65, h * 0.38);
  ctx.lineTo(w * 0.86, h * 0.46);
  ctx.stroke();
}

export function createProceduralWoodcutBundle(): WoodcutTextureBundle {
  const hatchLevels = [0, 1, 2, 3].map((lvl) => createHatchTile(lvl));
  const paperGrain = createPaperGrainTexture();
  const foliageCards = {
    palm: createSilhouetteCard(drawPalmSilhouette),
    canopy: createSilhouetteCard(drawCanopySilhouette),
    reeds: createSilhouetteCard(drawReedsSilhouette),
    snag: createSilhouetteCard(drawSnagSilhouette),
  };

  return {
    hatchLevels,
    paperGrain,
    foliageCards,
    dispose: () => {
      hatchLevels.forEach((t) => t.dispose());
      paperGrain.dispose();
      Object.values(foliageCards).forEach((t) => t.dispose());
    },
  };
}
