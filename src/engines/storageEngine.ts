import type { Layer, LayoutPreset, StudioProject, TimelineTrack } from '../types/studio';
import { createId, EASING_PRESETS, TRACK_COLORS } from './animationEngine';
import { createDefaultArmRig } from './riggingEngine';

const DB_NAME = 'haraka_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_MEDIA = 'media';
const STORE_META = 'meta';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToDB(project: StudioProject): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readwrite');
    tx.objectStore(STORE_PROJECTS).put({ ...project, updatedAt: Date.now() });
    tx.objectStore(STORE_META).put(project.id, 'lastProjectId');
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function loadAllProjectsFromDB(): Promise<StudioProject[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).getAll();
    req.onsuccess = () => {
      db.close();
      const list = (req.result as StudioProject[]) || [];
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function deleteProjectFromDB(projectId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(projectId);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getLastProjectIdFromDB(): Promise<string | null> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get('lastProjectId');
    req.onsuccess = () => { db.close(); resolve((req.result as string) || null); };
    req.onerror = () => { db.close(); resolve(null); };
  });
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).put(blob, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function loadMediaBlob(key: string): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const req = tx.objectStore(STORE_MEDIA).get(key);
    req.onsuccess = () => { db.close(); resolve((req.result as Blob) || null); };
    req.onerror = () => { db.close(); resolve(null); };
  });
}

export async function saveLayoutPresetsToDB(presets: LayoutPreset[], activeId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(presets, 'layoutPresets');
    tx.objectStore(STORE_META).put(activeId, 'activeLayoutId');
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function loadLayoutPresetsFromDB(): Promise<{
  presets: LayoutPreset[];
  activeId: string | null;
}> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const pReq = tx.objectStore(STORE_META).get('layoutPresets');
    const aReq = tx.objectStore(STORE_META).get('activeLayoutId');
    tx.oncomplete = () => {
      db.close();
      resolve({
        presets: (pReq.result as LayoutPreset[]) || [],
        activeId: (aReq.result as string) || null,
      });
    };
    tx.onerror = () => { db.close(); resolve({ presets: [], activeId: null }); };
  });
}

/**
 * Generates an evocative starter illustration frame (sunset whale arc inspired by Procreate Dreams)
 * on an offscreen canvas so new users open directly into a rich, playable multi-track animation.
 */
function renderSampleBackdrop(w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#071b36');
  sky.addColorStop(0.55, '#0b3c75');
  sky.addColorStop(1, '#126ca8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle god-rays
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const gx = w * (0.14 + i * 0.18);
    const rg = ctx.createLinearGradient(gx, 0, gx + 120, h);
    rg.addColorStop(0, 'rgba(90, 210, 255, 0.22)');
    rg.addColorStop(1, 'rgba(90, 210, 255, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + 110, 0);
    ctx.lineTo(gx + 260, h);
    ctx.lineTo(gx - 30, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Stylized water horizon ripples
  ctx.fillStyle = 'rgba(42, 198, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.9, w * 0.58, h * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(130, 232, 255, 0.18)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(w * (0.2 + i * 0.2), h * (0.86 + (i % 2) * 0.04), 95, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.toDataURL('image/png');
}

function renderSampleHeroFrame(w: number, h: number, phase: number): { full: string; thumb: string } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return { full: '', thumb: '' };

  const cx = w * 0.5;
  const cy = h * 0.48 + Math.sin(phase * Math.PI * 2) * 18;
  const rot = Math.sin(phase * Math.PI * 2) * 0.08 - 0.12;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Main silhouette body
  ctx.fillStyle = '#0d1b2e';
  ctx.beginPath();
  ctx.moveTo(-210, 48);
  ctx.bezierCurveTo(-175, -60, -25, -135, 145, -75);
  ctx.bezierCurveTo(215, -50, 230, -8, 170, 22);
  ctx.bezierCurveTo(100, 56, -20, 44, -95, 86);
  ctx.bezierCurveTo(-130, 108, -165, 138, -182, 168);
  ctx.bezierCurveTo(-208, 132, -210, 104, -248, 106);
  ctx.bezierCurveTo(-228, 82, -218, 66, -210, 48);
  ctx.closePath();
  ctx.fill();

  // Bright underside highlight
  ctx.fillStyle = '#d4f4ff';
  ctx.beginPath();
  ctx.moveTo(-110, 28);
  ctx.bezierCurveTo(-20, 24, 95, 18, 168, -6);
  ctx.bezierCurveTo(188, 6, 152, 24, 110, 32);
  ctx.bezierCurveTo(32, 46, -42, 46, -110, 28);
  ctx.closePath();
  ctx.fill();

  // Crisp glowing fin rim
  ctx.strokeStyle = '#73dcff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-165, -24);
  ctx.bezierCurveTo(-60, -108, 70, -112, 158, -64);
  ctx.stroke();

  // Animated splash droplets
  ctx.fillStyle = 'rgba(205, 246, 255, 0.85)';
  for (let i = 0; i < 8; i++) {
    const t = (phase + i * 0.12) % 1;
    const dx = -195 - i * 16 + Math.cos(i) * 20;
    const dy = 110 + t * 55 + Math.sin(i * 1.9) * 24;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 8 - t * 4, 5 - t * 2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const full = c.toDataURL('image/png');
  const t = document.createElement('canvas');
  t.width = 96;
  t.height = 54;
  t.getContext('2d')?.drawImage(c, 0, 0, 96, 54);
  return { full, thumb: t.toDataURL('image/png', 0.6) };
}

function renderSampleFxFrame(w: number, h: number, phase: number): { full: string; thumb: string } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return { full: '', thumb: '' };

  ctx.save();
  for (let i = 0; i < 14; i++) {
    const px = w * (0.12 + ((i * 0.067 + phase * 0.25) % 0.78));
    const py = h * (0.18 + Math.sin(phase * Math.PI * 2 + i * 1.3) * 0.24 + (i % 3) * 0.16);
    const r = 4 + (i % 3) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 45, 107, 0.72)' : 'rgba(130, 232, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const full = c.toDataURL('image/png');
  const t = document.createElement('canvas');
  t.width = 96;
  t.height = 54;
  t.getContext('2d')?.drawImage(c, 0, 0, 96, 54);
  return { full, thumb: t.toDataURL('image/png', 0.6) };
}

export function createStarterProject(name = 'رقصة ضوء الصباح'): StudioProject {
  const width = 1280;
  const height = 720;
  const fps = 12;
  const totalFrames = 48;

  const bgTrackId = createId('trk');
  const heroTrackId = createId('trk');
  const fxTrackId = createId('trk');
  const camTrackId = createId('trk');
  const audioTrackId = createId('trk');

  const bgLayerId = createId('lyr');
  const bgData = renderSampleBackdrop(width, height);

  const layers: Layer[] = [
    {
      id: bgLayerId,
      name: 'الخلفية / Ocean Backdrop',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
      colorTag: TRACK_COLORS.drawing,
      imageDataUrl: bgData,
      trackId: bgTrackId,
    },
  ];

  // Create 4 animated hero cels (repeating across 48 frames for smooth live playback)
  const heroCels = [];
  for (let i = 0; i < 4; i++) {
    const lid = createId('lyr');
    const celId = createId('cel');
    const rendered = renderSampleHeroFrame(width, height, i / 4);
    layers.push({
      id: lid,
      name: `الشخصية — إطار ${i + 1}`,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
      colorTag: TRACK_COLORS.animation,
      imageDataUrl: rendered.full,
      trackId: heroTrackId,
      celFrameId: celId,
    });
    heroCels.push({
      id: celId,
      startFrame: i * 6,
      duration: 6,
      layerId: lid,
      thumbnail: rendered.thumb,
    });
  }

  // Create 2 spark FX cels
  const fxCels = [];
  for (let i = 0; i < 2; i++) {
    const lid = createId('lyr');
    const celId = createId('cel');
    const rendered = renderSampleFxFrame(width, height, i * 0.5);
    layers.push({
      id: lid,
      name: `إضاءة وتأثيرات ${i + 1}`,
      visible: true,
      locked: false,
      opacity: 0.9,
      blendMode: 'screen',
      colorTag: TRACK_COLORS.video,
      imageDataUrl: rendered.full,
      trackId: fxTrackId,
      celFrameId: celId,
    });
    fxCels.push({
      id: celId,
      startFrame: i * 12,
      duration: 12,
      layerId: lid,
      thumbnail: rendered.thumb,
    });
  }

  const rig = createDefaultArmRig(width, height);

  const tracks: TimelineTrack[] = [
    {
      id: fxTrackId,
      name: 'Lighting FX',
      type: 'drawing',
      color: '#38bdf8',
      visible: true,
      locked: false,
      muted: false,
      expanded: false,
      layerIds: fxCels.map((c) => c.layerId),
      frames: fxCels,
      keyframes: [
        { id: createId('kf'), frame: 0, property: 'opacity', value: 0.65, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 24, property: 'opacity', value: 1, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 47, property: 'opacity', value: 0.7, easing: EASING_PRESETS.easeInOut },
      ],
      motionPath: [],
      bones: [],
      audioClips: [],
      videoClips: [],
    },
    {
      id: heroTrackId,
      name: 'Character',
      type: 'animation',
      color: '#a78bfa',
      visible: true,
      locked: false,
      muted: false,
      expanded: true,
      layerIds: heroCels.map((c) => c.layerId),
      frames: heroCels,
      keyframes: [
        { id: createId('kf'), frame: 0, property: 'x', value: -55, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 0, property: 'y', value: 26, easing: EASING_PRESETS.easeOut },
        { id: createId('kf'), frame: 18, property: 'x', value: 30, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 18, property: 'y', value: -28, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 36, property: 'x', value: 65, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 36, property: 'y', value: 12, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 0, property: 'rotation', value: -6, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 24, property: 'rotation', value: 5, easing: EASING_PRESETS.easeInOut },
      ],
      motionPath: [],
      bones: rig.bones,
      rigMesh: rig.rigMesh,
      audioClips: [],
      videoClips: [],
    },
    {
      id: bgTrackId,
      name: 'Background',
      type: 'drawing',
      color: '#4ade80',
      visible: true,
      locked: false,
      muted: false,
      expanded: false,
      layerIds: [bgLayerId],
      frames: [
        {
          id: createId('cel'),
          startFrame: 0,
          duration: totalFrames,
          layerId: bgLayerId,
          thumbnail: bgData,
        },
      ],
      keyframes: [],
      motionPath: [],
      bones: [],
      audioClips: [],
      videoClips: [],
    },
    {
      id: camTrackId,
      name: 'Camera',
      type: 'camera',
      color: '#fbbf24',
      visible: true,
      locked: false,
      muted: false,
      expanded: false,
      layerIds: [],
      frames: [],
      keyframes: [
        { id: createId('kf'), frame: 0, property: 'cameraZoom', value: 1, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 24, property: 'cameraZoom', value: 1.08, easing: EASING_PRESETS.easeInOut },
        { id: createId('kf'), frame: 47, property: 'cameraZoom', value: 1, easing: EASING_PRESETS.easeInOut },
      ],
      motionPath: [],
      bones: [],
      audioClips: [],
      videoClips: [],
    },
    {
      id: audioTrackId,
      name: 'Soundtrack',
      type: 'audio',
      color: '#fb7185',
      visible: true,
      locked: false,
      muted: false,
      expanded: false,
      layerIds: [],
      frames: [],
      keyframes: [],
      motionPath: [],
      bones: [],
      audioClips: [],
      videoClips: [],
    },
  ];

  return {
    id: createId('proj'),
    name,
    width,
    height,
    fps,
    totalFrames,
    backgroundColor: '#0e1726',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    layers,
    tracks,
    markers: [
      { id: createId('mk'), frame: 0, label: 'Start', color: '#4ade80' },
      { id: createId('mk'), frame: 18, label: 'Peak', color: '#ff2d6b' },
      { id: createId('mk'), frame: 36, label: 'Splash', color: '#38bdf8' },
    ],
    onionSkin: {
      enabled: false,
      prevFrames: 2,
      nextFrames: 1,
      prevColor: '#ff2d6b',
      nextColor: '#38bdf8',
      opacity: 0.35,
    },
    showMotionPaths: false,
    showBoneRig: false,
    palette: [
      '#ff2d6b', '#ffffff', '#0d1b2e', '#73dcff', '#38bdf8',
      '#a78bfa', '#4ade80', '#fbbf24', '#fb923c', '#f43f5e',
      '#1e293b', '#94a3b8',
    ],
  };
}

export function createBlankProject(name: string, width = 1280, height = 720, fps = 12): StudioProject {
  const trkId = createId('trk');
  const lyrId = createId('lyr');
  const celId = createId('cel');

  return {
    id: createId('proj'),
    name,
    width,
    height,
    fps,
    totalFrames: 48,
    backgroundColor: '#141418',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    layers: [
      {
        id: lyrId,
        name: 'Layer 1',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        colorTag: '#a78bfa',
        imageDataUrl: null,
        trackId: trkId,
        celFrameId: celId,
      },
    ],
    tracks: [
      {
        id: trkId,
        name: 'Drawing 1',
        type: 'drawing',
        color: '#a78bfa',
        visible: true,
        locked: false,
        muted: false,
        expanded: true,
        layerIds: [lyrId],
        frames: [{ id: celId, startFrame: 0, duration: 12, layerId: lyrId }],
        keyframes: [],
        motionPath: [],
        bones: [],
        audioClips: [],
        videoClips: [],
      },
    ],
    markers: [],
    onionSkin: {
      enabled: true,
      prevFrames: 2,
      nextFrames: 1,
      prevColor: '#ff2d6b',
      nextColor: '#38bdf8',
      opacity: 0.35,
    },
    showMotionPaths: false,
    showBoneRig: false,
    palette: [
      '#ff2d6b', '#ffffff', '#000000', '#38bdf8', '#a78bfa',
      '#4ade80', '#fbbf24', '#fb923c', '#ef4444', '#64748b',
    ],
  };
}
