import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Plus, Trash2, X } from 'lucide-react';
import type {
  BrushPreset,
  Language,
  SelectionRect,
  ShapeType,
  StrokePoint,
  StudioProject,
  TimelineTrack,
  ToolId,
} from '../types/studio';
import {
  applyPressureCurve,
  computeEffectivePressure,
  drawShapeOnCanvas,
  floodFillImageData,
  generateThumbnail,
  renderStrokeSegment,
  rgbToHex,
  smoothStrokePoint,
} from '../engines/drawingEngine';
import {
  computeMotionPath,
  evaluateCameraAtFrame,
  evaluateTrackTransform,
  formatTimecode,
  getActiveCelAtFrame,
} from '../engines/animationEngine';
import {
  computeWorldBones,
  evaluateSkinnedMesh,
  solveBoneChainIK,
} from '../engines/riggingEngine';
import { loadMediaBlob } from '../engines/storageEngine';
import { getDict } from '../engines/i18n';

interface StageCanvasProps {
  lang: Language;
  project: StudioProject;
  currentFrame: number;
  activeTrackId: string;
  activeLayerId: string;
  activeTool: ToolId;
  activeBrush: BrushPreset;
  brushSize: number;
  brushOpacity: number;
  color: string;
  shapeType: ShapeType;
  shapeFilled: boolean;
  bucketTolerance: number;
  fontSize: number;
  zoom: number;
  panX: number;
  panY: number;
  showSkinMesh: boolean;
  layerCacheRef: React.MutableRefObject<Map<string, HTMLCanvasElement>>;
  onChangeZoomPan: (zoom: number, panX: number, panY: number) => void;
  onBeforeLayerMutate: (layerId: string) => void;
  onLayerCommitted: (layerId: string, dataUrl: string, thumbnail: string) => void;
  onPickColor: (hex: string) => void;
  onUpdateTrackBones: (trackId: string, nextBones: TimelineTrack['bones']) => void;
  onUpdateLayerOffsetKeyframe: (dx: number, dy: number) => void;
  onNotify: (kind: 'error' | 'info' | 'success', text: string) => void;
  onChangeBrushSize: (size: number) => void;
  onChangeBrushOpacity: (opacity: number) => void;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({
  lang,
  project,
  currentFrame,
  activeTrackId,
  activeLayerId,
  activeTool,
  activeBrush,
  brushSize,
  brushOpacity,
  color,
  shapeType,
  shapeFilled,
  bucketTolerance,
  fontSize,
  zoom,
  panX,
  panY,
  showSkinMesh,
  layerCacheRef,
  onChangeZoomPan,
  onBeforeLayerMutate,
  onLayerCommitted,
  onPickColor,
  onUpdateTrackBones,
  onUpdateLayerOffsetKeyframe,
  onNotify,
  onChangeBrushSize,
  onChangeBrushOpacity,
}) => {
  const t = getDict(lang);
  const containerRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoElementsRef = useRef<Map<string, HTMLVideoElement>>(new Map());

  // Multi-touch pinch-to-zoom & pan tracking for Android Tablets
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; cx: number; cy: number; startZoom: number; startPanX: number; startPanY: number } | null>(null);

  const drawingRef = useRef(false);
  const lastPointRef = useRef<StrokePoint | null>(null);
  const stepCountRef = useRef({ count: 0 });
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const draggingBoneIdRef = useRef<string | null>(null);
  const selectionModeRef = useRef<'new' | 'move' | 'resize-br' | null>(null);

  const [cacheVersion, setCacheVersion] = useState(0);
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);
  const [livePressure, setLivePressure] = useState<number>(0);
  const [reticlePos, setReticlePos] = useState<{ x: number; y: number } | null>(null);

  const activeTrack = project.tracks.find((tr) => tr.id === activeTrackId);
  const activeLayer = project.layers.find((l) => l.id === activeLayerId);

  // Sync persisted layer imageDataUrls into offscreen HTMLCanvasElements
  useEffect(() => {
    let alive = true;
    const cache = layerCacheRef.current;

    const ensureLayer = (layerId: string, dataUrl: string | null) => {
      let c = cache.get(layerId);
      if (!c || c.width !== project.width || c.height !== project.height) {
        c = document.createElement('canvas');
        c.width = project.width;
        c.height = project.height;
        cache.set(layerId, c);
        if (dataUrl) {
          c.dataset.lastUrl = dataUrl;
          const img = new Image();
          img.onload = () => {
            if (!alive) return;
            const ctx = c!.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, c!.width, c!.height);
              ctx.drawImage(img, 0, 0, c!.width, c!.height);
              setCacheVersion((v) => v + 1);
            }
          };
          img.src = dataUrl;
        }
      } else if (dataUrl && c.dataset.lastUrl !== dataUrl) {
        c.dataset.lastUrl = dataUrl;
        const img = new Image();
        img.onload = () => {
          if (!alive) return;
          const ctx = c!.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, c!.width, c!.height);
            ctx.drawImage(img, 0, 0, c!.width, c!.height);
            setCacheVersion((v) => v + 1);
          }
        };
        img.src = dataUrl;
      } else if (!dataUrl && c.dataset.lastUrl) {
        c.dataset.lastUrl = '';
        c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
        setCacheVersion((v) => v + 1);
      }
    };

    project.layers.forEach((l) => ensureLayer(l.id, l.imageDataUrl));
    return () => { alive = false; };
  }, [project.layers, project.width, project.height, layerCacheRef]);

  // Preload Video Track blobs from IndexedDB and seek to currentFrame
  useEffect(() => {
    let alive = true;
    const videoClips = project.tracks
      .filter((tr) => tr.type === 'video' && tr.visible)
      .flatMap((tr) => tr.videoClips);

    videoClips.forEach(async (clip) => {
      let vid = videoElementsRef.current.get(clip.mediaKey);
      if (!vid) {
        const blob = await loadMediaBlob(clip.mediaKey);
        if (!blob || !alive) return;
        vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.src = URL.createObjectURL(blob);
        vid.onloadeddata = () => {
          if (alive) setCacheVersion((v) => v + 1);
        };
        videoElementsRef.current.set(clip.mediaKey, vid);
      }
      const localTime = Math.max(0, (currentFrame - clip.startFrame) / Math.max(1, project.fps));
      if (vid.readyState >= 2 && Math.abs(vid.currentTime - localTime) > 0.04) {
        vid.currentTime = localTime;
        vid.onseeked = () => {
          if (alive) setCacheVersion((v) => v + 1);
        };
      }
    });
    return () => { alive = false; };
  }, [project.tracks, project.fps, currentFrame]);

  // Composite Stage Frame whenever project, frame, onion skin, camera, or layer cache updates
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = project.width;
    const h = project.height;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = project.backgroundColor;
    ctx.fillRect(0, 0, w, h);

    const cam = evaluateCameraAtFrame(project.tracks, currentFrame);
    ctx.translate(w / 2, h / 2);
    ctx.scale(cam.cameraZoom, cam.cameraZoom);
    ctx.translate(-w / 2 - cam.cameraX, -h / 2 - cam.cameraY);

    const drawLayerCanvas = (layerId: string, alpha: number, blend: GlobalCompositeOperation, tint?: string) => {
      const src = layerCacheRef.current.get(layerId);
      if (!src) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = blend;
      if (tint) {
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        const tctx = tmp.getContext('2d');
        if (tctx) {
          tctx.drawImage(src, 0, 0);
          tctx.globalCompositeOperation = 'source-in';
          tctx.fillStyle = tint;
          tctx.fillRect(0, 0, w, h);
          ctx.drawImage(tmp, 0, 0);
        }
      } else {
        ctx.drawImage(src, 0, 0, w, h);
      }
      ctx.restore();
    };

    const orderedTracks = [...project.tracks].reverse();

    // Onion Skin pass (previous & next cels tinted)
    if (project.onionSkin.enabled) {
      const os = project.onionSkin;
      for (const track of orderedTracks) {
        if (!track.visible || track.frames.length === 0) continue;
        for (let i = 1; i <= os.prevFrames; i++) {
          const f = currentFrame - i;
          if (f < 0) continue;
          const cel = getActiveCelAtFrame(track, f);
          if (cel) {
            const fade = os.opacity * (1 - (i - 1) / (os.prevFrames + 0.5));
            drawLayerCanvas(cel.layerId, fade, 'source-over', os.prevColor);
          }
        }
        for (let i = 1; i <= os.nextFrames; i++) {
          const f = currentFrame + i;
          if (f >= project.totalFrames) continue;
          const cel = getActiveCelAtFrame(track, f);
          if (cel) {
            const fade = os.opacity * (1 - (i - 1) / (os.nextFrames + 0.5));
            drawLayerCanvas(cel.layerId, fade, 'source-over', os.nextColor);
          }
        }
      }
    }

    // Normal track & layer compositing (including Video Clips!)
    for (const track of orderedTracks) {
      if (!track.visible || track.type === 'audio' || track.type === 'camera') continue;
      const tf = evaluateTrackTransform(track, currentFrame);
      if (!tf.visibility || tf.opacity <= 0.001) continue;

      ctx.save();
      ctx.globalAlpha = tf.opacity;
      ctx.translate(w / 2 + tf.x, h / 2 + tf.y);
      ctx.rotate((tf.rotation * Math.PI) / 180);
      ctx.scale(tf.scaleX, tf.scaleY);
      ctx.translate(-w / 2, -h / 2);

      // Render imported Video clips
      if (track.type === 'video') {
        for (const vclip of track.videoClips) {
          if (currentFrame >= vclip.startFrame && currentFrame < vclip.startFrame + vclip.durationFrames) {
            const vid = videoElementsRef.current.get(vclip.mediaKey);
            if (vid && vid.readyState >= 2) {
              ctx.save();
              ctx.globalAlpha *= vclip.opacity;
              ctx.drawImage(vid, 0, 0, w, h);
              ctx.restore();
            }
          }
        }
      }

      const cel = getActiveCelAtFrame(track, currentFrame);
      const ids = cel ? [cel.layerId] : track.frames.length === 0 ? track.layerIds : [];
      for (const lid of ids) {
        const layer = project.layers.find((l) => l.id === lid);
        if (!layer || !layer.visible || layer.opacity <= 0.001) continue;
        drawLayerCanvas(layer.id, layer.opacity, layer.blendMode || 'source-over');
      }
      ctx.restore();
    }

    ctx.restore();
  }, [project, currentFrame, cacheVersion, layerCacheRef]);

  const toCanvasPoint = (e: React.PointerEvent): { x: number; y: number } => {
    const rect = displayCanvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * project.width,
      y: ((e.clientY - rect.top) / rect.height) * project.height,
    };
  };

  const commitLayer = (layerId: string) => {
    const c = layerCacheRef.current.get(layerId);
    if (!c) return;
    const dataUrl = c.toDataURL('image/png');
    c.dataset.lastUrl = dataUrl;
    const thumb = generateThumbnail(c, 110, 62);
    setCacheVersion((v) => v + 1);
    onLayerCommitted(layerId, dataUrl, thumb);
  };

  const guardWritable = (): HTMLCanvasElement | null => {
    if (!activeLayer) return null;
    if (activeLayer.locked) {
      onNotify('error', t.layerLockedError);
      return null;
    }
    let c = layerCacheRef.current.get(activeLayer.id);
    if (!c) {
      c = document.createElement('canvas');
      c.width = project.width;
      c.height = project.height;
      layerCacheRef.current.set(activeLayer.id, c);
    }
    return c;
  };

  const isBrushTool = activeTool === 'pencil' || activeTool === 'ink' || activeTool === 'paint' || activeTool === 'eraser';

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-finger pinch-to-zoom & pan gesture for Android Tablets!
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const cx = (pts[0].x + pts[1].x) * 0.5;
      const cy = (pts[0].y + pts[1].y) * 0.5;
      pinchRef.current = { dist, cx, cy, startZoom: zoom, startPanX: panX, startPanY: panY };
      drawingRef.current = false;
      return;
    }

    const pt = toCanvasPoint(e);

    // Bone / IK drag
    if (activeTool === 'bone' && activeTrack && activeTrack.bones.length > 0) {
      const worldBones = computeWorldBones(activeTrack.bones);
      for (const wb of worldBones) {
        if (Math.hypot(pt.x - wb.endX, pt.y - wb.endY) < 30) {
          draggingBoneIdRef.current = wb.id;
          return;
        }
      }
      return;
    }

    // Pan / Zoom drag
    if (activeTool === 'zoom' || e.button === 1) {
      panStartRef.current = { x: e.clientX, y: e.clientY, px: panX, py: panY };
      return;
    }

    // Eyedropper samples composited pixel
    if (activeTool === 'eyedropper') {
      const ctx = displayCanvasRef.current?.getContext('2d');
      if (ctx) {
        const px = Math.max(0, Math.min(project.width - 1, Math.floor(pt.x)));
        const py = Math.max(0, Math.min(project.height - 1, Math.floor(pt.y)));
        const d = ctx.getImageData(px, py, 1, 1).data;
        onPickColor(rgbToHex(d[0], d[1], d[2]));
      }
      return;
    }

    // Text tool opens inline canvas editor
    if (activeTool === 'text') {
      if (!guardWritable()) return;
      setTextDraft({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    // Bucket flood fill
    if (activeTool === 'bucket') {
      const layerCanvas = guardWritable();
      if (!layerCanvas) return;
      onBeforeLayerMutate(activeLayer!.id);
      const ctx = layerCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, layerCanvas.width, layerCanvas.height);
      floodFillImageData(imgData, pt.x, pt.y, color, bucketTolerance);
      ctx.putImageData(imgData, 0, 0);
      commitLayer(activeLayer!.id);
      return;
    }

    // Selection marquee with move & bottom-right resize handle support
    if (activeTool === 'select') {
      dragStartRef.current = pt;
      drawingRef.current = true;
      if (selection && selection.w > 8 && selection.h > 8) {
        const brX = selection.x + selection.w;
        const brY = selection.y + selection.h;
        if (Math.hypot(pt.x - brX, pt.y - brY) < 28) {
          selectionModeRef.current = 'resize-br';
          return;
        }
        if (pt.x >= selection.x && pt.x <= brX && pt.y >= selection.y && pt.y <= brY) {
          selectionModeRef.current = 'move';
          return;
        }
      }
      selectionModeRef.current = 'new';
      setSelection({ x: pt.x, y: pt.y, w: 0, h: 0 });
      return;
    }

    if (activeTool === 'shape' || activeTool === 'move') {
      dragStartRef.current = pt;
      drawingRef.current = true;
      return;
    }

    // Freehand Brush / Pencil / Ink / Eraser with pressure curve & smoothing
    const layerCanvas = guardWritable();
    if (!layerCanvas) return;
    onBeforeLayerMutate(activeLayer!.id);
    drawingRef.current = true;
    stepCountRef.current = { count: 1 };
    const rawP = computeEffectivePressure(e.pressure, e.pointerType, 0, 16);
    const pressure = applyPressureCurve(rawP, 0.85);
    setLivePressure(pressure);
    const sp: StrokePoint = {
      x: pt.x,
      y: pt.y,
      pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      time: performance.now(),
    };
    lastPointRef.current = sp;

    const ctx = layerCanvas.getContext('2d');
    if (ctx) {
      renderStrokeSegment(
        ctx,
        sp,
        sp,
        brushSize,
        brushOpacity,
        color,
        activeBrush,
        activeTool === 'eraser',
        stepCountRef.current
      );
      setCacheVersion((v) => v + 1);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pt = toCanvasPoint(e);
    if (isBrushTool) {
      setReticlePos(pt);
    } else if (reticlePos) {
      setReticlePos(null);
    }

    // Live 2-finger pinch zoom & pan
    if (pinchRef.current && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const cx = (pts[0].x + pts[1].x) * 0.5;
      const cy = (pts[0].y + pts[1].y) * 0.5;
      const scaleRatio = dist / Math.max(20, pinchRef.current.dist);
      const nextZoom = Math.max(0.3, Math.min(4, pinchRef.current.startZoom * scaleRatio));
      const nextPanX = pinchRef.current.startPanX + (cx - pinchRef.current.cx);
      const nextPanY = pinchRef.current.startPanY + (cy - pinchRef.current.cy);
      onChangeZoomPan(nextZoom, nextPanX, nextPanY);
      return;
    }

    if (draggingBoneIdRef.current && activeTrack) {
      const nextBones = solveBoneChainIK(
        activeTrack.bones,
        draggingBoneIdRef.current,
        pt.x,
        pt.y
      );
      onUpdateTrackBones(activeTrack.id, nextBones);
      return;
    }

    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      onChangeZoomPan(zoom, panStartRef.current.px + dx, panStartRef.current.py + dy);
      return;
    }

    if (!drawingRef.current) return;

    if (activeTool === 'select' && dragStartRef.current) {
      if (selectionModeRef.current === 'move' && selection) {
        const dx = pt.x - dragStartRef.current.x;
        const dy = pt.y - dragStartRef.current.y;
        dragStartRef.current = pt;
        setSelection({ ...selection, x: selection.x + dx, y: selection.y + dy });
      } else if (selectionModeRef.current === 'resize-br' && selection) {
        setSelection({
          ...selection,
          w: Math.max(8, pt.x - selection.x),
          h: Math.max(8, pt.y - selection.y),
        });
      } else {
        const sx = dragStartRef.current.x;
        const sy = dragStartRef.current.y;
        setSelection({
          x: Math.min(sx, pt.x),
          y: Math.min(sy, pt.y),
          w: Math.abs(pt.x - sx),
          h: Math.abs(pt.y - sy),
        });
      }
      return;
    }

    if (activeTool === 'shape' && dragStartRef.current) {
      const pctx = previewCanvasRef.current?.getContext('2d');
      if (pctx) {
        pctx.clearRect(0, 0, project.width, project.height);
        drawShapeOnCanvas(
          pctx,
          shapeType,
          dragStartRef.current.x,
          dragStartRef.current.y,
          pt.x,
          pt.y,
          color,
          Math.max(2, brushSize * 0.45),
          brushOpacity,
          shapeFilled
        );
      }
      return;
    }

    if (activeTool === 'move' && dragStartRef.current) {
      const dx = pt.x - dragStartRef.current.x;
      const dy = pt.y - dragStartRef.current.y;
      dragStartRef.current = pt;
      onUpdateLayerOffsetKeyframe(dx, dy);
      return;
    }

    // Freehand stroke with EMA stabilization
    const prev = lastPointRef.current;
    const layerCanvas = activeLayer ? layerCacheRef.current.get(activeLayer.id) : null;
    if (!prev || !layerCanvas) return;
    const now = performance.now();
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    const rawP = computeEffectivePressure(e.pressure, e.pointerType, dist, now - prev.time);
    const pressure = applyPressureCurve(rawP, 0.85);
    setLivePressure(pressure);

    const rawCurr: StrokePoint = {
      x: pt.x,
      y: pt.y,
      pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      time: now,
    };
    const curr = smoothStrokePoint(prev, rawCurr, 0.24);

    const ctx = layerCanvas.getContext('2d');
    if (ctx) {
      renderStrokeSegment(
        ctx,
        prev,
        curr,
        brushSize,
        brushOpacity,
        color,
        activeBrush,
        activeTool === 'eraser',
        stepCountRef.current
      );
      setCacheVersion((v) => v + 1);
    }
    lastPointRef.current = curr;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    draggingBoneIdRef.current = null;
    panStartRef.current = null;
    selectionModeRef.current = null;

    if (!drawingRef.current) return;
    drawingRef.current = false;
    setLivePressure(0);

    if (activeTool === 'shape' && dragStartRef.current && activeLayer) {
      const pt = toCanvasPoint(e);
      const pctx = previewCanvasRef.current?.getContext('2d');
      pctx?.clearRect(0, 0, project.width, project.height);
      const layerCanvas = guardWritable();
      if (layerCanvas) {
        onBeforeLayerMutate(activeLayer.id);
        const lctx = layerCanvas.getContext('2d');
        if (lctx) {
          drawShapeOnCanvas(
            lctx,
            shapeType,
            dragStartRef.current.x,
            dragStartRef.current.y,
            pt.x,
            pt.y,
            color,
            Math.max(2, brushSize * 0.45),
            brushOpacity,
            shapeFilled
          );
          commitLayer(activeLayer.id);
        }
      }
      dragStartRef.current = null;
      return;
    }

    if (activeTool === 'select' || activeTool === 'move') {
      dragStartRef.current = null;
      return;
    }

    if (activeLayer) {
      commitLayer(activeLayer.id);
    }
    lastPointRef.current = null;
  };

  const commitText = () => {
    if (!textDraft || !textDraft.value.trim() || !activeLayer) {
      setTextDraft(null);
      return;
    }
    const layerCanvas = guardWritable();
    if (!layerCanvas) return;
    onBeforeLayerMutate(activeLayer.id);
    const ctx = layerCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.globalAlpha = brushOpacity;
      ctx.fillStyle = color;
      ctx.font = `700 ${fontSize}px "IBM Plex Sans Arabic", "DM Sans", sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(textDraft.value, textDraft.x, textDraft.y);
      ctx.restore();
      commitLayer(activeLayer.id);
    }
    setTextDraft(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.3, Math.min(4, zoom * factor));
    onChangeZoomPan(nextZoom, panX, panY);
  };

  const motionPathPts =
    project.showMotionPaths && activeTrack ? computeMotionPath(activeTrack) : [];

  const worldBones =
    (project.showBoneRig || activeTool === 'bone') && activeTrack
      ? computeWorldBones(activeTrack.bones)
      : [];
  const deformedMesh =
    showSkinMesh &&
    (project.showBoneRig || activeTool === 'bone') &&
    activeTrack?.rigMesh
      ? evaluateSkinnedMesh(activeTrack.rigMesh, activeTrack.bones)
      : [];

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="flex-1 min-w-0 min-h-0 stage-backdrop-grid relative overflow-hidden flex items-center justify-center"
    >
      {/* Procreate Dreams Tactile Vertical Capsule Size & Opacity Sliders */}
      <div dir="ltr" className="absolute start-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-3">
        <div
          className="relative w-8 h-32 rounded-xl bg-[#202026]/92 backdrop-blur-md border border-white/10 shadow-xl flex items-center justify-center"
          title={`${t.brushSize}: ${brushSize}px`}
        >
          <input
            type="range"
            min={1}
            max={120}
            value={brushSize}
            onChange={(e) => onChangeBrushSize(Number(e.target.value))}
            className="w-24 -rotate-90 dreams-capsule-slider origin-center"
            aria-label={t.brushSize}
          />
          <span className="absolute -bottom-4 text-[9px] font-mono tabular-nums text-white/45 pointer-events-none">
            {brushSize}
          </span>
        </div>

        <div
          className="relative w-8 h-36 rounded-xl bg-[#202026]/92 backdrop-blur-md border border-white/10 shadow-xl flex items-center justify-center mt-2"
          title={`${t.brushOpacity}: ${Math.round(brushOpacity * 100)}%`}
        >
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.01}
            value={brushOpacity}
            onChange={(e) => onChangeBrushOpacity(Number(e.target.value))}
            className="w-28 -rotate-90 dreams-capsule-slider origin-center"
            aria-label={t.brushOpacity}
          />
          <span className="absolute -bottom-4 text-[9px] font-mono tabular-nums text-white/45 pointer-events-none">
            {Math.round(brushOpacity * 100)}%
          </span>
        </div>
      </div>

      {/* Main Zoomable / Pannable Stage Frame */}
      <div
        className="relative shadow-[0_26px_80px_rgba(0,0,0,0.85)] rounded-lg border border-white/12 studio-checkerboard transition-shadow"
        style={{
          width: `min(84%, ${Math.round(project.width * zoom)}px)`,
          maxHeight: '90%',
          aspectRatio: `${project.width} / ${project.height}`,
          transform: `translate(${panX}px, ${panY}px) scale(${zoom > 1.25 ? Math.min(2.6, zoom / 1.25) : 1})`,
          transformOrigin: 'center center',
        }}
      >
        <canvas
          ref={displayCanvasRef}
          width={project.width}
          height={project.height}
          className={`w-full h-full block rounded-lg touch-none-canvas ${
            activeTool === 'eyedropper'
              ? 'cursor-crosshair'
              : activeTool === 'zoom'
              ? 'cursor-grab'
              : activeTool === 'move'
              ? 'cursor-move'
              : isBrushTool
              ? 'cursor-none'
              : 'cursor-crosshair'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => setReticlePos(null)}
        />

        {/* Preview Canvas (live shape drags) */}
        <canvas
          ref={previewCanvasRef}
          width={project.width}
          height={project.height}
          className="absolute inset-0 w-full h-full pointer-events-none rounded-lg"
        />

        {/* Overlays: Brush Reticle, Motion Path, Selection Handles, Skin Mesh & Bones */}
        <svg
          viewBox={`0 0 ${project.width} ${project.height}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {/* Live Brush Size Reticle */}
          {reticlePos && isBrushTool && (
            <circle
              cx={reticlePos.x}
              cy={reticlePos.y}
              r={Math.max(2, brushSize * 0.5)}
              fill="none"
              stroke={activeTool === 'eraser' ? '#ffffff' : color}
              strokeWidth="1.5"
              opacity="0.85"
            />
          )}

          {/* Motion Path */}
          {motionPathPts.length > 1 && (
            <g>
              <path
                d={motionPathPts
                  .map(
                    (p, i) =>
                      `${i === 0 ? 'M' : 'L'} ${project.width / 2 + p.x} ${project.height / 2 + p.y}`
                  )
                  .join(' ')}
                fill="none"
                stroke="#ff2d6b"
                strokeWidth="3"
                strokeDasharray="10 6"
                opacity="0.9"
              />
              {motionPathPts
                .filter((_, idx) => idx % 10 === 0)
                .map((p, idx) => (
                  <circle
                    key={idx}
                    cx={project.width / 2 + p.x}
                    cy={project.height / 2 + p.y}
                    r="6"
                    fill="#ff2d6b"
                    stroke="#fff"
                    strokeWidth="2"
                  />
                ))}
            </g>
          )}

          {/* Selection Marquee with Transform Resize Handle */}
          {selection && selection.w > 2 && selection.h > 2 && (
            <g>
              <rect
                x={selection.x}
                y={selection.y}
                width={selection.w}
                height={selection.h}
                fill="rgba(56, 189, 248, 0.1)"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="8 6"
              />
              <rect
                x={selection.x + selection.w - 8}
                y={selection.y + selection.h - 8}
                width="16"
                height="16"
                rx="4"
                fill="#38bdf8"
                stroke="#fff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Multi-Influence Linear Blend Skinning Mesh */}
          {deformedMesh.length > 0 && activeTrack?.rigMesh && (
            <g opacity="0.65">
              {activeTrack.rigMesh.edges.map(([a, b], idx) => {
                const va = deformedMesh[a];
                const vb = deformedMesh[b];
                if (!va || !vb) return null;
                return (
                  <line
                    key={idx}
                    x1={va.x}
                    y1={va.y}
                    x2={vb.x}
                    y2={vb.y}
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                  />
                );
              })}
              {deformedMesh.map((v, idx) => (
                <circle key={idx} cx={v.x} cy={v.y} r="3" fill="#7dd3fc" />
              ))}
            </g>
          )}

          {/* Bone Rigging & IK Handles */}
          {worldBones.map((wb) => (
            <g key={wb.id}>
              <line
                x1={wb.startX}
                y1={wb.startY}
                x2={wb.endX}
                y2={wb.endY}
                stroke={wb.color}
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.92"
              />
              <circle cx={wb.startX} cy={wb.startY} r="9" fill="#141418" stroke="#fff" strokeWidth="3" />
              <circle
                cx={wb.endX}
                cy={wb.endY}
                r="11"
                fill={wb.color}
                stroke="#fff"
                strokeWidth="3"
              />
            </g>
          ))}
        </svg>

        {/* Inline Text Entry Overlay */}
        {textDraft && (
          <div
            className="absolute z-30 flex items-center gap-1 bg-[#141418]/95 border border-[#ff2d6b] rounded-lg p-1.5 shadow-xl"
            style={{
              left: `${(textDraft.x / project.width) * 100}%`,
              top: `${(textDraft.y / project.height) * 100}%`,
            }}
          >
            <input
              autoFocus
              value={textDraft.value}
              onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitText();
                if (e.key === 'Escape') setTextDraft(null);
              }}
              placeholder={t.textPlaceholder}
              className="bg-transparent text-white text-sm px-2 py-1 focus:outline-none min-w-[140px]"
            />
            <button
              onClick={commitText}
              className="px-2 py-1 rounded bg-[#ff2d6b] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTextDraft(null)}
              className="p-1 text-white/60 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Selection Floating Actions */}
      {selection && selection.w > 8 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-[#1a1a22]/95 border border-white/12 rounded-xl px-2 py-1.5 flex items-center gap-1.5 shadow-xl text-xs">
          <button
            onClick={() => {
              const lc = guardWritable();
              if (!lc || !activeLayer) return;
              onBeforeLayerMutate(activeLayer.id);
              const ctx = lc.getContext('2d');
              if (ctx) {
                ctx.fillStyle = color;
                ctx.fillRect(selection.x, selection.y, selection.w, selection.h);
                commitLayer(activeLayer.id);
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-[#ff2d6b] text-white font-medium"
          >
            {t.fillSelection}
          </button>
          <button
            onClick={() => {
              const lc = guardWritable();
              if (!lc || !activeLayer) return;
              onBeforeLayerMutate(activeLayer.id);
              const ctx = lc.getContext('2d');
              if (ctx) {
                ctx.clearRect(selection.x, selection.y, selection.w, selection.h);
                commitLayer(activeLayer.id);
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            {t.deleteSelection}
          </button>
          <button
            onClick={() => setSelection(null)}
            className="px-2 py-1 rounded-lg text-white/60 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Zoom Reset Pill (only shown when zoomed or panned) */}
      {(Math.abs(zoom - 1) > 0.04 || Math.abs(panX) > 4 || Math.abs(panY) > 4) && (
        <button
          onClick={() => onChangeZoomPan(1, 0, 0)}
          className="absolute top-3 end-3 z-20 px-2.5 py-1 rounded-lg bg-[#1c1c23]/90 hover:bg-[#26262f] border border-white/12 text-[11px] font-mono tabular-nums text-white/85 flex items-center gap-1.5 shadow-lg"
          title={t.fitView}
        >
          <Maximize2 className="w-3 h-3" />
          <span>{Math.round(zoom * 100)}%</span>
        </button>
      )}

      {/* Procreate Dreams Floating Timecode Stamp */}
      <div
        dir="ltr"
        className="absolute bottom-3 start-4 pointer-events-none font-mono tabular-nums text-sm sm:text-base font-medium text-white/82 drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]"
      >
        {formatTimecode(currentFrame, project.fps)}
      </div>

      {/* Live Stylus Pressure Indicator (visible while drawing) */}
      {livePressure > 0 && (
        <div className="absolute bottom-3 end-4 pointer-events-none flex items-center gap-2 bg-[#141418]/82 px-2.5 py-1 rounded-lg border border-white/10 text-[11px] font-mono tabular-nums text-white/85">
          <span>{t.stylusPressure}</span>
          <span>{Math.round(livePressure * 100)}%</span>
        </div>
      )}
    </div>
  );
};
