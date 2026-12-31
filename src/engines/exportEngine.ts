import JSZip from 'jszip';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { StudioProject } from '../types/studio';
import { evaluateCameraAtFrame, evaluateTrackTransform, getActiveCelAtFrame } from './animationEngine';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Loads an image dataURL into an HTMLImageElement for compositing exports.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Renders a complete composited frame of the project onto a target canvas
 * respecting track order, visibility, active cels, keyframes, and camera transforms.
 */
export async function renderProjectFrame(
  project: StudioProject,
  frame: number,
  targetCanvas: HTMLCanvasElement,
  layerCanvasCache?: Map<string, HTMLCanvasElement>
): Promise<void> {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const sx = w / project.width;
  const sy = h / project.height;

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = project.backgroundColor;
  ctx.fillRect(0, 0, w, h);

  // Camera transform
  const cam = evaluateCameraAtFrame(project.tracks, frame);
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.cameraZoom, cam.cameraZoom);
  ctx.translate(-w / 2 - cam.cameraX * sx, -h / 2 - cam.cameraY * sy);

  // Render tracks back-to-front (bottom of tracks array is background)
  const orderedTracks = [...project.tracks].reverse();
  for (const track of orderedTracks) {
    if (!track.visible || track.type === 'audio' || track.type === 'camera') continue;
    const tf = evaluateTrackTransform(track, frame);
    if (!tf.visibility || tf.opacity <= 0.001) continue;

    ctx.save();
    ctx.globalAlpha = tf.opacity;
    ctx.translate(w / 2 + tf.x * sx, h / 2 + tf.y * sy);
    ctx.rotate((tf.rotation * Math.PI) / 180);
    ctx.scale(tf.scaleX, tf.scaleY);
    ctx.translate(-w / 2, -h / 2);

    // Determine which layers to paint
    const cel = getActiveCelAtFrame(track, frame);
    const layerIds = cel ? [cel.layerId] : track.frames.length === 0 ? track.layerIds : [];

    for (const lid of layerIds) {
      const layer = project.layers.find((l) => l.id === lid);
      if (!layer || !layer.visible || layer.opacity <= 0.001) continue;

      ctx.save();
      ctx.globalAlpha *= layer.opacity;
      ctx.globalCompositeOperation = layer.blendMode || 'source-over';

      const cached = layerCanvasCache?.get(layer.id);
      if (cached) {
        ctx.drawImage(cached, 0, 0, w, h);
      } else if (layer.imageDataUrl) {
        try {
          const img = await loadImage(layer.imageDataUrl);
          ctx.drawImage(img, 0, 0, w, h);
        } catch {
          // ignore broken frame image
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

export async function exportFrameAsPNG(
  project: StudioProject,
  frame: number,
  layerCache?: Map<string, HTMLCanvasElement>
): Promise<void> {
  const c = document.createElement('canvas');
  c.width = project.width;
  c.height = project.height;
  await renderProjectFrame(project, frame, c, layerCache);
  return new Promise((resolve, reject) => {
    c.toBlob((blob) => {
      if (!blob) { reject(new Error('Failed to encode PNG')); return; }
      triggerDownload(blob, `${sanitizeFilename(project.name)}_f${String(frame).padStart(4, '0')}.png`);
      resolve();
    }, 'image/png');
  });
}

export async function exportPNGSequenceZip(
  project: StudioProject,
  layerCache: Map<string, HTMLCanvasElement> | undefined,
  onProgress?: (pct: number) => void
): Promise<void> {
  const zip = new JSZip();
  const c = document.createElement('canvas');
  c.width = project.width;
  c.height = project.height;

  for (let f = 0; f < project.totalFrames; f++) {
    await renderProjectFrame(project, f, c, layerCache);
    const dataUrl = c.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    zip.file(`frame_${String(f).padStart(4, '0')}.png`, base64, { base64: true });
    onProgress?.(Math.round(((f + 1) / project.totalFrames) * 90));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100);
  triggerDownload(blob, `${sanitizeFilename(project.name)}_sequence.zip`);
}

export async function exportAnimatedGIF(
  project: StudioProject,
  layerCache: Map<string, HTMLCanvasElement> | undefined,
  onProgress?: (pct: number) => void
): Promise<void> {
  const maxW = 640;
  const scale = Math.min(1, maxW / project.width);
  const w = Math.max(64, Math.round(project.width * scale));
  const h = Math.max(64, Math.round(project.height * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const gif = GIFEncoder();
  const delay = Math.max(20, Math.round(1000 / Math.max(1, project.fps)));

  for (let f = 0; f < project.totalFrames; f++) {
    await renderProjectFrame(project, f, c, layerCache);
    const imgData = ctx.getImageData(0, 0, w, h);
    const palette = quantize(imgData.data, 128);
    const index = applyPalette(imgData.data, palette);
    gif.writeFrame(index, w, h, { palette, delay });
    onProgress?.(Math.round(((f + 1) / project.totalFrames) * 95));
  }

  gif.finish();
  const bytes = gif.bytes();
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'image/gif' });
  onProgress?.(100);
  triggerDownload(blob, `${sanitizeFilename(project.name)}.gif`);
}

export async function exportProjectVideo(
  project: StudioProject,
  layerCache: Map<string, HTMLCanvasElement> | undefined,
  onProgress?: (pct: number) => void
): Promise<{ format: string }> {
  const c = document.createElement('canvas');
  c.width = project.width;
  c.height = project.height;

  const stream = c.captureStream(project.fps);
  const preferredTypes = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const chosenMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';
  const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';
  const recorder = new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: chosenMime }));
  });

  recorder.start();
  const frameDelayMs = Math.max(16, Math.round(1000 / Math.max(1, project.fps)));

  for (let f = 0; f < project.totalFrames; f++) {
    await renderProjectFrame(project, f, c, layerCache);
    onProgress?.(Math.round(((f + 1) / project.totalFrames) * 95));
    await new Promise((r) => setTimeout(r, frameDelayMs));
  }
  recorder.stop();
  const blob = await donePromise;
  onProgress?.(100);
  triggerDownload(blob, `${sanitizeFilename(project.name)}.${ext}`);
  return { format: ext.toUpperCase() };
}

export function exportProjectJSON(project: StudioProject): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  triggerDownload(blob, `${sanitizeFilename(project.name)}.haraka.json`);
}

export async function parseImportedProjectFile(file: File): Promise<StudioProject> {
  const text = await file.text();
  const parsed = JSON.parse(text) as StudioProject;
  if (!parsed || !Array.isArray(parsed.layers) || !Array.isArray(parsed.tracks)) {
    throw new Error('Invalid project structure');
  }
  return parsed;
}

function sanitizeFilename(name: string): string {
  return (name || 'haraka_project').replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '_').slice(0, 48);
}
