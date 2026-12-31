import type {
  CelFrame,
  CubicBezier,
  Keyframe,
  KeyframeProperty,
  MotionPathPoint,
  TimelineTrack,
  TrackType,
  TransformState,
} from '../types/studio';
import { hexToRgb, rgbToHex } from './drawingEngine';

export const EASING_PRESETS: Record<string, CubicBezier> = {
  linear: { x1: 0, y1: 0, x2: 1, y2: 1 },
  easeIn: { x1: 0.42, y1: 0, x2: 1, y2: 1 },
  easeOut: { x1: 0, y1: 0, x2: 0.58, y2: 1 },
  easeInOut: { x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  overshoot: { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 },
};

export const TRACK_COLORS: Record<TrackType, string> = {
  drawing: '#a78bfa',
  animation: '#fb7185',
  video: '#38bdf8',
  audio: '#4ade80',
  camera: '#fbbf24',
};

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

/**
 * Formats a frame number as HH:MM:SS.mmm matching Procreate Dreams timecode style.
 */
export function formatTimecode(frame: number, fps: number): string {
  const safeFps = Math.max(1, fps);
  const totalMs = Math.max(0, Math.round((frame / safeFps) * 1000));
  const hours = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/**
 * Newton-Raphson cubic Bezier evaluator matching CSS cubic-bezier(x1,y1,x2,y2).
 */
export function evaluateCubicBezier(bezier: CubicBezier, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const { x1, y1, x2, y2 } = bezier;

  const sampleX = (t: number) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
  const sampleDX = (t: number) => 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1;
  const sampleY = (t: number) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;

  let t = x;
  for (let i = 0; i < 8; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-6) break;
    const dx = sampleDX(t);
    if (Math.abs(dx) < 1e-6) break;
    t -= err / dx;
  }
  t = Math.max(0, Math.min(1, t));
  return sampleY(t);
}

export function interpolateColorHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex(
    ca.r + (cb.r - ca.r) * t,
    ca.g + (cb.g - ca.g) * t,
    ca.b + (cb.b - ca.b) * t
  );
}

export function defaultTransformState(): TransformState {
  return {
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    visibility: true,
    color: '#ffffff',
    cameraX: 0,
    cameraY: 0,
    cameraZoom: 1,
  };
}

/**
 * Evaluates a single keyframed property at a given frame number using cubic Bezier easing.
 */
export function evaluateProperty(
  keyframes: Keyframe[],
  property: KeyframeProperty,
  frame: number,
  fallback: number | string | boolean
): number | string | boolean {
  const list = keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.frame - b.frame);

  if (list.length === 0) return fallback;
  if (frame <= list[0].frame) return list[0].value;
  if (frame >= list[list.length - 1].frame) return list[list.length - 1].value;

  for (let i = 0; i < list.length - 1; i++) {
    const k0 = list[i];
    const k1 = list[i + 1];
    if (frame >= k0.frame && frame <= k1.frame) {
      if (property === 'visibility') {
        return k0.value;
      }
      const span = k1.frame - k0.frame;
      if (span <= 0) return k1.value;
      const rawT = (frame - k0.frame) / span;
      const easedT = evaluateCubicBezier(k0.easing, rawT);

      if (property === 'color' && typeof k0.value === 'string' && typeof k1.value === 'string') {
        return interpolateColorHex(k0.value, k1.value, easedT);
      }
      const v0 = Number(k0.value);
      const v1 = Number(k1.value);
      return v0 + (v1 - v0) * easedT;
    }
  }
  return fallback;
}

/**
 * Computes full evaluated TransformState for a track at the current frame.
 */
export function evaluateTrackTransform(track: TimelineTrack, frame: number): TransformState {
  const base = defaultTransformState();
  const kfs = track.keyframes;
  const x = Number(evaluateProperty(kfs, 'x', frame, base.x));
  const y = Number(evaluateProperty(kfs, 'y', frame, base.y));
  const rotation = Number(evaluateProperty(kfs, 'rotation', frame, base.rotation));
  const scaleX = Number(evaluateProperty(kfs, 'scaleX', frame, base.scaleX));
  const scaleY = Number(evaluateProperty(kfs, 'scaleY', frame, base.scaleY));
  const opacity = Number(evaluateProperty(kfs, 'opacity', frame, base.opacity));
  const visibility = Boolean(evaluateProperty(kfs, 'visibility', frame, base.visibility));
  const color = String(evaluateProperty(kfs, 'color', frame, base.color));
  const cameraX = Number(evaluateProperty(kfs, 'cameraX', frame, base.cameraX));
  const cameraY = Number(evaluateProperty(kfs, 'cameraY', frame, base.cameraY));
  const cameraZoom = Number(evaluateProperty(kfs, 'cameraZoom', frame, base.cameraZoom));

  return {
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    opacity: Math.max(0, Math.min(1, opacity)),
    visibility,
    color,
    cameraX,
    cameraY,
    cameraZoom: Math.max(0.1, cameraZoom),
  };
}

/**
 * Inserts or updates a keyframe on a track for a given property and frame.
 */
export function upsertKeyframe(
  track: TimelineTrack,
  frame: number,
  property: KeyframeProperty,
  value: number | string | boolean,
  easing: CubicBezier = EASING_PRESETS.easeInOut
): TimelineTrack {
  const existingIdx = track.keyframes.findIndex(
    (k) => k.frame === frame && k.property === property
  );
  const nextKfs = [...track.keyframes];
  if (existingIdx >= 0) {
    nextKfs[existingIdx] = {
      ...nextKfs[existingIdx],
      value,
      easing,
    };
  } else {
    nextKfs.push({
      id: createId('kf'),
      frame,
      property,
      value,
      easing,
    });
  }
  nextKfs.sort((a, b) => a.frame - b.frame);
  return { ...track, keyframes: nextKfs };
}

/**
 * Finds the active cel frame covering a given timeline frame on a track.
 */
export function getActiveCelAtFrame(track: TimelineTrack, frame: number): CelFrame | null {
  for (const cel of track.frames) {
    if (frame >= cel.startFrame && frame < cel.startFrame + cel.duration) {
      return cel;
    }
  }
  return null;
}

/**
 * Returns sorted motion path points extracted from position keyframes on a track.
 */
export function computeMotionPath(track: TimelineTrack, stepsPerSegment = 10): { x: number; y: number }[] {
  const xKfs = track.keyframes.filter((k) => k.property === 'x').sort((a, b) => a.frame - b.frame);
  const yKfs = track.keyframes.filter((k) => k.property === 'y').sort((a, b) => a.frame - b.frame);
  const frames = Array.from(new Set([...xKfs.map((k) => k.frame), ...yKfs.map((k) => k.frame)])).sort((a, b) => a - b);
  if (frames.length < 2) return [];

  const points: { x: number; y: number }[] = [];
  const start = frames[0];
  const end = frames[frames.length - 1];
  const totalSteps = Math.max(stepsPerSegment, (frames.length - 1) * stepsPerSegment);
  for (let i = 0; i <= totalSteps; i++) {
    const f = start + ((end - start) * i) / totalSteps;
    points.push({
      x: Number(evaluateProperty(track.keyframes, 'x', f, 0)),
      y: Number(evaluateProperty(track.keyframes, 'y', f, 0)),
    });
  }
  return points;
}

/**
 * Moves a cel frame by a delta in frames, keeping it non-negative.
 */
export function moveCelFrame(track: TimelineTrack, celId: string, deltaFrames: number): TimelineTrack {
  return {
    ...track,
    frames: track.frames
      .map((cel) =>
        cel.id === celId
          ? { ...cel, startFrame: Math.max(0, cel.startFrame + deltaFrames) }
          : cel
      )
      .sort((a, b) => a.startFrame - b.startFrame),
  };
}

/**
 * Returns the camera transform across all camera tracks at the specified frame.
 */
export function evaluateCameraAtFrame(
  tracks: TimelineTrack[],
  frame: number
): { cameraX: number; cameraY: number; cameraZoom: number } {
  const camTrack = tracks.find((t) => t.type === 'camera' && t.visible);
  if (!camTrack) return { cameraX: 0, cameraY: 0, cameraZoom: 1 };
  const tf = evaluateTrackTransform(camTrack, frame);
  return {
    cameraX: tf.cameraX,
    cameraY: tf.cameraY,
    cameraZoom: tf.cameraZoom,
  };
}

export function buildMotionPathFromPoints(pts: MotionPathPoint[]): MotionPathPoint[] {
  return [...pts].sort((a, b) => a.frame - b.frame);
}

/**
 * Resizes a cel frame duration (trimming or extending) while clamping to at least 1 frame.
 */
export function resizeCelFrame(
  track: TimelineTrack,
  celId: string,
  newStartFrame: number,
  newDuration: number,
  maxTotalFrames = 600
): TimelineTrack {
  const safeStart = Math.max(0, Math.min(maxTotalFrames - 1, Math.round(newStartFrame)));
  const safeDur = Math.max(1, Math.min(maxTotalFrames - safeStart, Math.round(newDuration)));
  return {
    ...track,
    frames: track.frames
      .map((cel) =>
        cel.id === celId
          ? { ...cel, startFrame: safeStart, duration: safeDur }
          : cel
      )
      .sort((a, b) => a.startFrame - b.startFrame),
  };
}

/**
 * Moves a cel frame directly to an absolute startFrame (used by timeline drag-and-drop).
 */
export function moveCelToFrame(
  track: TimelineTrack,
  celId: string,
  targetFrame: number,
  maxTotalFrames = 600
): TimelineTrack {
  const target = track.frames.find((c) => c.id === celId);
  if (!target) return track;
  const clampedStart = Math.max(0, Math.min(maxTotalFrames - target.duration, Math.round(targetFrame)));
  return {
    ...track,
    frames: track.frames
      .map((cel) => (cel.id === celId ? { ...cel, startFrame: clampedStart } : cel))
      .sort((a, b) => a.startFrame - b.startFrame),
  };
}

/**
 * Splits a cel frame into two adjacent cels at the specified playhead frame.
 */
export function splitCelAtFrame(
  track: TimelineTrack,
  celId: string,
  splitFrame: number
): TimelineTrack {
  const cel = track.frames.find((c) => c.id === celId);
  if (!cel) return track;
  const cut = Math.round(splitFrame);
  if (cut <= cel.startFrame || cut >= cel.startFrame + cel.duration) return track;

  const firstDur = cut - cel.startFrame;
  const secondDur = cel.startFrame + cel.duration - cut;
  const nextFrames = track.frames.flatMap((item) => {
    if (item.id !== celId) return [item];
    return [
      { ...item, duration: firstDur },
      { ...item, id: createId('cel'), startFrame: cut, duration: secondDur },
    ];
  });
  return { ...track, frames: nextFrames.sort((a, b) => a.startFrame - b.startFrame) };
}

/**
 * Retimes all keyframes sitting on `fromFrame` to `toFrame` on a track.
 */
export function moveKeyframesAtFrame(
  track: TimelineTrack,
  fromFrame: number,
  toFrame: number,
  maxTotalFrames = 600
): TimelineTrack {
  const safeTo = Math.max(0, Math.min(maxTotalFrames - 1, Math.round(toFrame)));
  if (safeTo === fromFrame) return track;
  const occupied = new Set(
    track.keyframes.filter((k) => k.frame === safeTo).map((k) => k.property)
  );
  const nextKfs = track.keyframes
    .filter((k) => !(k.frame === fromFrame && occupied.has(k.property)))
    .map((k) => (k.frame === fromFrame ? { ...k, frame: safeTo } : k))
    .sort((a, b) => a.frame - b.frame);
  return { ...track, keyframes: nextKfs };
}

/**
 * Moves a layer inside an array from `fromIndex` to `toIndex`.
 */
export function reorderArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

