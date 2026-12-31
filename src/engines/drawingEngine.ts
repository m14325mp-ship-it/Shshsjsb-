import type { BrushPreset, ShapeType, StrokePoint } from '../types/studio';

export const BRUSH_PRESETS: BrushPreset[] = [
  // Drawing
  {
    id: 'pencil-hb',
    nameAr: 'قلم رصاص HB',
    nameEn: 'HB Pencil',
    category: 'drawing',
    baseTool: 'pencil',
    defaultSize: 4,
    defaultOpacity: 0.85,
    spacing: 0.14,
    hardness: 0.72,
    scatter: 0.08,
    grain: 0.45,
    pressureSize: 0.65,
    pressureOpacity: 0.75,
    taper: 0.4,
  },
  {
    id: 'graphite-sketch',
    nameAr: 'جرافيت خشن',
    nameEn: 'Graphite Sketch',
    category: 'drawing',
    baseTool: 'pencil',
    defaultSize: 10,
    defaultOpacity: 0.68,
    spacing: 0.16,
    hardness: 0.45,
    scatter: 0.18,
    grain: 0.72,
    pressureSize: 0.8,
    pressureOpacity: 0.7,
    taper: 0.35,
  },
  {
    id: 'tech-pen',
    nameAr: 'قلم هندسي دقيق',
    nameEn: 'Technical Pen',
    category: 'drawing',
    baseTool: 'pencil',
    defaultSize: 3,
    defaultOpacity: 1,
    spacing: 0.08,
    hardness: 0.98,
    scatter: 0,
    grain: 0,
    pressureSize: 0.2,
    pressureOpacity: 0.15,
    taper: 0.2,
  },

  // Inking
  {
    id: 'studio-ink',
    nameAr: 'حبر الاستوديو',
    nameEn: 'Studio Ink',
    category: 'inking',
    baseTool: 'ink',
    defaultSize: 7,
    defaultOpacity: 1,
    spacing: 0.06,
    hardness: 0.96,
    scatter: 0,
    grain: 0,
    pressureSize: 0.88,
    pressureOpacity: 0.1,
    taper: 0.7,
  },
  {
    id: 'calligraphy-nib',
    nameAr: 'خط عربي مشطوف',
    nameEn: 'Arabic Calligraphy',
    category: 'inking',
    baseTool: 'ink',
    defaultSize: 18,
    defaultOpacity: 1,
    spacing: 0.05,
    hardness: 0.95,
    scatter: 0,
    grain: 0,
    pressureSize: 0.6,
    pressureOpacity: 0.1,
    taper: 0.8,
    calligraphyAngle: Math.PI / 4,
  },
  {
    id: 'manga-gpen',
    nameAr: 'ريشة مانغا',
    nameEn: 'Manga Nib',
    category: 'inking',
    baseTool: 'ink',
    defaultSize: 5,
    defaultOpacity: 1,
    spacing: 0.05,
    hardness: 0.97,
    scatter: 0,
    grain: 0,
    pressureSize: 0.95,
    pressureOpacity: 0.08,
    taper: 0.9,
  },

  // Painting
  {
    id: 'flat-oil',
    nameAr: 'فرشاة زيت عريضة',
    nameEn: 'Flat Oil',
    category: 'painting',
    baseTool: 'paint',
    defaultSize: 28,
    defaultOpacity: 0.92,
    spacing: 0.1,
    hardness: 0.75,
    scatter: 0.04,
    grain: 0.28,
    pressureSize: 0.45,
    pressureOpacity: 0.65,
    taper: 0.3,
  },
  {
    id: 'soft-gouache',
    nameAr: 'غواش ناعم',
    nameEn: 'Soft Gouache',
    category: 'painting',
    baseTool: 'paint',
    defaultSize: 22,
    defaultOpacity: 0.88,
    spacing: 0.11,
    hardness: 0.68,
    scatter: 0.06,
    grain: 0.22,
    pressureSize: 0.55,
    pressureOpacity: 0.55,
    taper: 0.4,
  },
  {
    id: 'watercolor-wash',
    nameAr: 'ألوان مائية',
    nameEn: 'Watercolor Wash',
    category: 'painting',
    baseTool: 'paint',
    defaultSize: 38,
    defaultOpacity: 0.36,
    spacing: 0.15,
    hardness: 0.25,
    scatter: 0.08,
    grain: 0.35,
    pressureSize: 0.65,
    pressureOpacity: 0.8,
    taper: 0.25,
  },

  // Airbrush
  {
    id: 'soft-airbrush',
    nameAr: 'رش هوائي ناعم',
    nameEn: 'Soft Airbrush',
    category: 'airbrush',
    baseTool: 'paint',
    defaultSize: 44,
    defaultOpacity: 0.42,
    spacing: 0.08,
    hardness: 0.08,
    scatter: 0,
    grain: 0,
    pressureSize: 0.3,
    pressureOpacity: 0.85,
    taper: 0,
  },
  {
    id: 'noise-spray',
    nameAr: 'رذاذ نقطي',
    nameEn: 'Noise Spray',
    category: 'airbrush',
    baseTool: 'paint',
    defaultSize: 32,
    defaultOpacity: 0.72,
    spacing: 0.24,
    hardness: 0.8,
    scatter: 0.85,
    grain: 0.8,
    pressureSize: 0.4,
    pressureOpacity: 0.6,
    taper: 0,
  },

  // Textures
  {
    id: 'charcoal-block',
    nameAr: 'فحم فني',
    nameEn: 'Charcoal Block',
    category: 'textures',
    baseTool: 'paint',
    defaultSize: 24,
    defaultOpacity: 0.78,
    spacing: 0.13,
    hardness: 0.55,
    scatter: 0.22,
    grain: 0.85,
    pressureSize: 0.6,
    pressureOpacity: 0.72,
    taper: 0.3,
  },
  {
    id: 'chalk-grain',
    nameAr: 'طباشير محبب',
    nameEn: 'Chalk Grain',
    category: 'textures',
    baseTool: 'paint',
    defaultSize: 18,
    defaultOpacity: 0.84,
    spacing: 0.14,
    hardness: 0.65,
    scatter: 0.26,
    grain: 0.9,
    pressureSize: 0.5,
    pressureOpacity: 0.68,
    taper: 0.25,
  },
  {
    id: 'soft-eraser',
    nameAr: 'ممحاة ناعمة',
    nameEn: 'Soft Eraser',
    category: 'drawing',
    baseTool: 'eraser',
    defaultSize: 26,
    defaultOpacity: 1,
    spacing: 0.08,
    hardness: 0.5,
    scatter: 0,
    grain: 0,
    pressureSize: 0.5,
    pressureOpacity: 0.5,
    taper: 0.2,
  },
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function computeEffectivePressure(
  rawPressure: number,
  pointerType: string,
  distance: number,
  dt: number
): number {
  if (pointerType === 'pen' && rawPressure > 0) {
    return Math.max(0.05, Math.min(1, rawPressure));
  }
  // Smooth velocity-based fallback for mouse/touch without stylus pressure hardware
  const speed = dt > 0 ? distance / dt : 0; // px/ms
  const normalized = 1 - Math.min(1, speed / 2.2);
  return Math.max(0.28, Math.min(0.95, 0.35 + normalized * 0.6));
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Stamps a single brush dab onto a Canvas 2D context.
 */
export function stampBrushDab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  opacity: number,
  color: string,
  brush: BrushPreset,
  seed: number,
  isEraser: boolean
): void {
  const radius = Math.max(0.6, size * 0.5);
  const { r, g, b } = hexToRgb(color);

  ctx.save();
  if (isEraser) {
    ctx.globalCompositeOperation = 'destination-out';
  } else {
    ctx.globalCompositeOperation = brush.blendMode ?? 'source-over';
  }

  // Scatter offset
  let dx = 0;
  let dy = 0;
  if (brush.scatter > 0) {
    const ang = seededRand(seed) * Math.PI * 2;
    const dist = seededRand(seed + 1.7) * radius * brush.scatter * 2.2;
    dx = Math.cos(ang) * dist;
    dy = Math.sin(ang) * dist;
  }

  const px = x + dx;
  const py = y + dy;

  if (brush.calligraphyAngle !== undefined && !isEraser) {
    ctx.translate(px, py);
    ctx.rotate(brush.calligraphyAngle);
    ctx.fillStyle = `rgba(${r},${g},${b},${opacity})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.15, Math.max(1, radius * 0.28), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (brush.grain > 0.35 && !isEraser) {
    const dots = brush.scatter > 0.5 ? 5 : 4;
    for (let i = 0; i < dots; i++) {
      const a = seededRand(seed + i * 7.3) * Math.PI * 2;
      const d = seededRand(seed + i * 3.1) * radius * (brush.scatter > 0.5 ? 1.1 : 0.72);
      const subR = Math.max(0.6, radius * (0.28 + seededRand(seed + i * 5.9) * 0.42));
      const subAlpha = opacity * (0.35 + seededRand(seed + i * 2.3) * 0.55);
      ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, subAlpha)})`;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, subR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (brush.hardness < 0.75) {
    const grad = ctx.createRadialGradient(px, py, radius * brush.hardness * 0.3, px, py, radius);
    if (isEraser) {
      grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, `rgba(${r},${g},${b},${opacity})`);
      grad.addColorStop(Math.max(0.05, brush.hardness), `rgba(${r},${g},${b},${opacity * 0.5})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = isEraser ? `rgba(0,0,0,${opacity})` : `rgba(${r},${g},${b},${opacity})`;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a smooth stroke segment between two StrokePoints with quadratic interpolation.
 */
export function renderStrokeSegment(
  ctx: CanvasRenderingContext2D,
  prev: StrokePoint,
  curr: StrokePoint,
  baseSize: number,
  baseOpacity: number,
  color: string,
  brush: BrushPreset,
  isEraser: boolean,
  stepIndexRef: { count: number }
): void {
  const dx = curr.x - prev.x;
  const dy = curr.y - prev.y;
  const dist = Math.hypot(dx, dy);
  const avgPressure = (prev.pressure + curr.pressure) * 0.5;
  const dynamicSize = Math.max(
    1,
    baseSize * (1 - brush.pressureSize + brush.pressureSize * avgPressure)
  );
  const stepDist = Math.max(0.75, dynamicSize * brush.spacing);
  const steps = Math.max(1, Math.ceil(dist / stepDist));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = prev.x + dx * t;
    const y = prev.y + dy * t;
    const p = prev.pressure + (curr.pressure - prev.pressure) * t;
    const size = Math.max(0.8, baseSize * (1 - brush.pressureSize + brush.pressureSize * p));
    const opacity = Math.max(
      0.02,
      Math.min(1, baseOpacity * (1 - brush.pressureOpacity * 0.8 + brush.pressureOpacity * 0.8 * p))
    );
    stampBrushDab(ctx, x, y, size, opacity, color, brush, stepIndexRef.count * 0.73 + i, isEraser);
  }
  stepIndexRef.count += steps;
}

/**
 * Renders a crisp stroke preview thumbnail for the Brush Library popover.
 */
export function drawBrushPreview(canvas: HTMLCanvasElement, brush: BrushPreset): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const pts: StrokePoint[] = [];
  const count = 48;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = 14 + t * (w - 28);
    const y = h * 0.5 + Math.sin(t * Math.PI * 2) * (h * 0.18);
    const pressure = Math.sin(t * Math.PI);
    pts.push({ x, y, pressure: Math.max(0.12, pressure), time: i * 16 });
  }
  const ref = { count: 1 };
  const previewSize = Math.min(20, Math.max(5, brush.defaultSize * 0.72));
  for (let i = 1; i < pts.length; i++) {
    renderStrokeSegment(ctx, pts[i - 1], pts[i], previewSize, Math.max(0.55, brush.defaultOpacity), '#f5f5f7', brush, false, ref);
  }
}

/**
 * Scanline stack-based flood fill operating directly on ImageData pixel buffer.
 * Pure function suitable for unit testing and real canvas bucket fills.
 */
export function floodFillImageData(
  imageData: ImageData,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 24
): number {
  const { width, height, data } = imageData;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return 0;

  const targetIdx = (sy * width + sx) * 4;
  const tr = data[targetIdx];
  const tg = data[targetIdx + 1];
  const tb = data[targetIdx + 2];
  const ta = data[targetIdx + 3];

  const { r: fr, g: fg, b: fb } = hexToRgb(fillHex);
  const fa = 255;

  if (tr === fr && tg === fg && tb === fb && ta === fa) return 0;

  const tol = Math.max(0, tolerance);
  const matches = (idx: number) =>
    Math.abs(data[idx] - tr) <= tol &&
    Math.abs(data[idx + 1] - tg) <= tol &&
    Math.abs(data[idx + 2] - tb) <= tol &&
    Math.abs(data[idx + 3] - ta) <= tol;

  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];
  let filled = 0;

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;

    while (x >= 0 && !visited[y * width + x] && matches((y * width + x) * 4)) {
      x--;
    }
    x++;

    let spanAbove = false;
    let spanBelow = false;

    while (x < width && !visited[y * width + x] && matches((y * width + x) * 4)) {
      const pIdx = y * width + x;
      const dIdx = pIdx * 4;
      visited[pIdx] = 1;
      data[dIdx] = fr;
      data[dIdx + 1] = fg;
      data[dIdx + 2] = fb;
      data[dIdx + 3] = fa;
      filled++;

      if (y > 0) {
        const upIdx = (y - 1) * width + x;
        const upMatches = !visited[upIdx] && matches(upIdx * 4);
        if (!spanAbove && upMatches) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }
      if (y < height - 1) {
        const dnIdx = (y + 1) * width + x;
        const dnMatches = !visited[dnIdx] && matches(dnIdx * 4);
        if (!spanBelow && dnMatches) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (spanBelow && !dnMatches) {
          spanBelow = false;
        }
      }
      x++;
    }
  }
  return filled;
}

/**
 * Draws geometric shape primitives onto a canvas context.
 */
export function drawShapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  shape: ShapeType,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  strokeWidth: number,
  opacity: number,
  filled: boolean
): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  const cx = left + w / 2;
  const cy = top + h / 2;

  ctx.beginPath();
  if (shape === 'rect') {
    ctx.rect(left, top, w, h);
  } else if (shape === 'ellipse') {
    ctx.ellipse(cx, cy, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
  } else if (shape === 'line') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    return;
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, top);
    ctx.lineTo(left + w, top + h);
    ctx.lineTo(left, top + h);
    ctx.closePath();
  } else if (shape === 'star') {
    const outerR = Math.max(2, Math.min(w, h) / 2);
    const innerR = outerR * 0.45;
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  if (filled) ctx.fill();
  else ctx.stroke();
  ctx.restore();
}

/**
 * Generates a small crisp thumbnail dataURL from a canvas.
 */
export function generateThumbnail(source: HTMLCanvasElement, maxW = 120, maxH = 68): string {
  const thumb = document.createElement('canvas');
  const ratio = Math.min(maxW / source.width, maxH / source.height);
  thumb.width = Math.max(16, Math.round(source.width * ratio));
  thumb.height = Math.max(12, Math.round(source.height * ratio));
  const ctx = thumb.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/png', 0.65);
}

/**
 * History snapshot manager supporting Undo / Redo across layers.
 */
export interface HistorySnapshot {
  layerId: string;
  imageDataUrl: string | null;
}

export class UndoStack {
  private undoItems: HistorySnapshot[] = [];
  private redoItems: HistorySnapshot[] = [];
  private maxSteps: number;

  constructor(maxSteps = 40) {
    this.maxSteps = maxSteps;
  }

  push(snapshot: HistorySnapshot): void {
    this.undoItems.push(snapshot);
    if (this.undoItems.length > this.maxSteps) {
      this.undoItems.shift();
    }
    this.redoItems = [];
  }

  undo(current: HistorySnapshot): HistorySnapshot | null {
    const prev = this.undoItems.pop();
    if (!prev) return null;
    this.redoItems.push(current);
    return prev;
  }

  redo(current: HistorySnapshot): HistorySnapshot | null {
    const next = this.redoItems.pop();
    if (!next) return null;
    this.undoItems.push(current);
    return next;
  }

  get canUndo(): boolean {
    return this.undoItems.length > 0;
  }

  get canRedo(): boolean {
    return this.redoItems.length > 0;
  }

  clear(): void {
    this.undoItems = [];
    this.redoItems = [];
  }
}

/**
 * Smooths raw stylus input using exponential moving average (EMA) stabilization
 * to eliminate hand jitter while preserving responsiveness.
 */
export function smoothStrokePoint(
  prev: StrokePoint,
  curr: StrokePoint,
  smoothing = 0.28
): StrokePoint {
  const s = Math.max(0, Math.min(0.85, smoothing));
  return {
    x: prev.x * s + curr.x * (1 - s),
    y: prev.y * s + curr.y * (1 - s),
    pressure: prev.pressure * (s * 0.6) + curr.pressure * (1 - s * 0.6),
    tiltX: curr.tiltX,
    tiltY: curr.tiltY,
    time: curr.time,
  };
}

/**
 * Shapes stylus pressure using a gamma curve (gamma < 1 boosts light touches, > 1 stiffens pen feel).
 */
export function applyPressureCurve(pressure: number, gamma = 0.85): number {
  const clamped = Math.max(0, Math.min(1, pressure));
  return Math.pow(clamped, Math.max(0.2, Math.min(3, gamma)));
}

/**
 * Translates an HTMLCanvasElement's pixel contents by (dx, dy) cleanly.
 */
export function translateCanvasContent(
  canvas: HTMLCanvasElement,
  dx: number,
  dy: number
): void {
  const tmp = document.createElement('canvas');
  tmp.width = canvas.width;
  tmp.height = canvas.height;
  const tctx = tmp.getContext('2d');
  const ctx = canvas.getContext('2d');
  if (!tctx || !ctx) return;
  tctx.drawImage(canvas, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(tmp, dx, dy);
}

