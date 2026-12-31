import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bone,
  Brush,
  Download,
  Eraser,
  Feather,
  FolderOpen,
  Globe,
  Layers,
  LayoutTemplate,
  MousePointer2,
  Move,
  PaintBucket,
  Paintbrush,
  Pencil,
  Pipette,
  Redo2,
  Shapes,
  Smartphone,
  Spline,
  Type,
  Undo2,
  WifiOff,
  ZoomIn,
} from 'lucide-react';
import type {
  BrushPreset,
  CubicBezier,
  KeyframeProperty,
  Language,
  LayoutPreset,
  ShapeType,
  StudioProject,
  TimelineTrack,
  ToastMessage,
  ToolId,
  TrackType,
} from './types/studio';
import {
  BRUSH_PRESETS,
  UndoStack,
} from './engines/drawingEngine';
import {
  createId,
  EASING_PRESETS,
  evaluateTrackTransform,
  moveCelFrame,
  moveCelToFrame,
  moveKeyframesAtFrame,
  reorderArrayItem,
  resizeCelFrame,
  splitCelAtFrame,
  TRACK_COLORS,
  upsertKeyframe,
} from './engines/animationEngine';
import {
  buildSkinMeshForBones,
  createDefaultArmRig,
} from './engines/riggingEngine';
import { extractAudioPeaks, TimelineAudioRecorder } from './engines/audioEngine';
import {
  createDefaultLayoutPreset,
  ensureSyncedTrackLayers,
} from './engines/layoutEngine';
import {
  createBlankProject,
  createStarterProject,
  deleteProjectFromDB,
  getLastProjectIdFromDB,
  loadAllProjectsFromDB,
  loadLayoutPresetsFromDB,
  saveLayoutPresetsToDB,
  saveMediaBlob,
  saveProjectToDB,
} from './engines/storageEngine';
import { getDict } from './engines/i18n';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { StageCanvas } from './components/StageCanvas';
import { BrushLibraryPopover } from './components/BrushLibraryPopover';
import { ColorPickerPopover } from './components/ColorPickerPopover';
import { LayersPanel } from './components/LayersPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { BezierCurveEditor } from './components/BezierCurveEditor';
import { LayoutEditorModal } from './components/LayoutEditorModal';
import { ExportImportModal } from './components/ExportImportModal';
import { ProjectsModal } from './components/ProjectsModal';
import { FlipbookBar } from './components/FlipbookBar';

const TOOL_ICONS: Record<ToolId, React.ComponentType<{ className?: string }>> = {
  pencil: Pencil,
  ink: Feather,
  paint: Paintbrush,
  eraser: Eraser,
  bucket: PaintBucket,
  shape: Shapes,
  text: Type,
  select: MousePointer2,
  move: Move,
  zoom: ZoomIn,
  eyedropper: Pipette,
  bone: Bone,
};

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const t = getDict(lang);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Studio Projects & Active State
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [project, setProject] = useState<StudioProject | null>(null);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [activeTrackId, setActiveTrackId] = useState('');
  const [activeLayerId, setActiveLayerId] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);

  // Tools & Brush Settings
  const [activeTool, setActiveTool] = useState<ToolId>('ink');
  const [activeBrushId, setActiveBrushId] = useState('studio-ink');
  const [brushSize, setBrushSize] = useState(8);
  const [brushOpacity, setBrushOpacity] = useState(0.95);
  const [color, setColor] = useState('#ff2d6b');
  const [shapeType, setShapeType] = useState<ShapeType>('rect');
  const [shapeFilled, setShapeFilled] = useState(false);
  const [bucketTolerance, setBucketTolerance] = useState(28);
  const [fontSize, setFontSize] = useState(48);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [showSkinMesh, setShowSkinMesh] = useState(true);

  // Popovers & Modals
  const [openPopover, setOpenPopover] = useState<'brushes' | 'colors' | 'curves' | 'bone' | null>(null);
  const [openModal, setOpenModal] = useState<'layout' | 'export' | 'projects' | null>(null);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);

  // Layout Customization
  const [layout, setLayout] = useState<LayoutPreset>(() => createDefaultLayoutPreset());
  const [savedLayouts, setSavedLayouts] = useState<LayoutPreset[]>([createDefaultLayoutPreset()]);

  // Persistence status & Toasts
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const undoStackRef = useRef(new UndoStack(40));
  const layerCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const audioRecorderRef = useRef(new TimelineAudioRecorder());
  const saveTimerRef = useRef<number | null>(null);

  const notify = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  // Sync HTML dir/lang with Arabic RTL vs English LTR
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Boot from IndexedDB (never lose projects on close!)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const stored = await loadAllProjectsFromDB();
        const lastId = await getLastProjectIdFromDB();
        const layoutData = await loadLayoutPresetsFromDB();

        if (!alive) return;
        if (layoutData.presets.length > 0) {
          setSavedLayouts(layoutData.presets);
          const found = layoutData.presets.find((p) => p.id === layoutData.activeId);
          if (found) setLayout(found);
        }

        if (stored.length > 0) {
          setProjects(stored);
          const chosen = stored.find((p) => p.id === lastId) || stored[0];
          setProject(chosen);
          const firstDrawTrack =
            chosen.tracks.find((tr) => tr.type === 'animation' || tr.type === 'drawing') ||
            chosen.tracks[0];
          setActiveTrackId(firstDrawTrack?.id || '');
          setActiveLayerId(firstDrawTrack?.layerIds[0] || chosen.layers[0]?.id || '');
        } else {
          const starter = createStarterProject(t.sampleProjectName);
          await saveProjectToDB(starter);
          if (!alive) return;
          setProjects([starter]);
          setProject(starter);
          const heroTrack = starter.tracks.find((tr) => tr.type === 'animation') || starter.tracks[0];
          setActiveTrackId(heroTrack.id);
          setActiveLayerId(heroTrack.layerIds[0] || starter.layers[0].id);
        }
      } catch {
        const starter = createStarterProject(t.sampleProjectName);
        if (!alive) return;
        setProjects([starter]);
        setProject(starter);
        setActiveTrackId(starter.tracks[0].id);
        setActiveLayerId(starter.layers[0].id);
      }
    })();
    return () => { alive = false; };
  }, []);

  // Debounced autosave to IndexedDB whenever project changes
  useEffect(() => {
    if (!project) return;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await saveProjectToDB(project);
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === project.id);
          if (exists) return prev.map((p) => (p.id === project.id ? project : p));
          return [project, ...prev];
        });
        setSaveState('saved');
      } catch {
        setSaveState('saved');
      }
    }, 600);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [project]);

  // Playback loop honoring exact project FPS
  const projectFps = project?.fps ?? 12;
  const projectTotalFrames = project?.totalFrames ?? 48;
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.max(16, Math.round(1000 / Math.max(1, projectFps)));
    const timer = window.setInterval(() => {
      setCurrentFrame((prev) => {
        if (prev + 1 >= projectTotalFrames) {
          if (isLooping) return 0;
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, isLooping, projectFps, projectTotalFrames]);

  // Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === 'ArrowRight') {
        setCurrentFrame((f) => Math.min((project?.totalFrames ?? 48) - 1, f + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentFrame((f) => Math.max(0, f - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeBrush: BrushPreset =
    BRUSH_PRESETS.find((b) => b.id === activeBrushId) || BRUSH_PRESETS[0];

  const handleSelectTool = (tool: ToolId) => {
    setActiveTool(tool);
    if (tool === 'pencil') {
      setActiveBrushId('pencil-hb');
    } else if (tool === 'ink') {
      setActiveBrushId('studio-ink');
    } else if (tool === 'paint') {
      setActiveBrushId('flat-oil');
    } else if (tool === 'eraser') {
      setActiveBrushId('soft-eraser');
    } else if (tool === 'bone') {
      setProject((p) => (p ? { ...p, showBoneRig: true } : p));
      setOpenPopover('bone');
    }
  };

  const handleBeforeLayerMutate = useCallback((layerId: string) => {
    const c = layerCacheRef.current.get(layerId);
    undoStackRef.current.push({
      layerId,
      imageDataUrl: c ? c.toDataURL('image/png') : null,
    });
  }, []);

  const handleUndo = () => {
    if (!project) return;
    const currentLayer = project.layers.find((l) => l.id === activeLayerId);
    const prev = undoStackRef.current.undo({
      layerId: activeLayerId,
      imageDataUrl: currentLayer?.imageDataUrl ?? null,
    });
    if (!prev) return;
    setProject((p) =>
      p
        ? {
            ...p,
            layers: p.layers.map((l) =>
              l.id === prev.layerId ? { ...l, imageDataUrl: prev.imageDataUrl } : l
            ),
          }
        : p
    );
  };

  const handleRedo = () => {
    if (!project) return;
    const currentLayer = project.layers.find((l) => l.id === activeLayerId);
    const next = undoStackRef.current.redo({
      layerId: activeLayerId,
      imageDataUrl: currentLayer?.imageDataUrl ?? null,
    });
    if (!next) return;
    setProject((p) =>
      p
        ? {
            ...p,
            layers: p.layers.map((l) =>
              l.id === next.layerId ? { ...l, imageDataUrl: next.imageDataUrl } : l
            ),
          }
        : p
    );
  };

  const handleLayerCommitted = useCallback(
    (layerId: string, dataUrl: string, thumbnail: string) => {
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          layers: prev.layers.map((l) =>
            l.id === layerId ? { ...l, imageDataUrl: dataUrl } : l
          ),
          tracks: prev.tracks.map((tr) => ({
            ...tr,
            frames: tr.frames.map((cel) =>
              cel.layerId === layerId ? { ...cel, thumbnail } : cel
            ),
          })),
        };
      });
    },
    []
  );

  // Layer Operations
  const handleAddLayer = () => {
    if (!project) return;
    const targetTrack =
      project.tracks.find((tr) => tr.id === activeTrackId && (tr.type === 'drawing' || tr.type === 'animation')) ||
      project.tracks.find((tr) => tr.type === 'drawing' || tr.type === 'animation');
    const trkId = targetTrack?.id || project.tracks[0].id;
    const lyrId = createId('lyr');
    const newLayer = {
      id: lyrId,
      name: `${lang === 'ar' ? 'طبقة' : 'Layer'} ${project.layers.length + 1}`,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over' as GlobalCompositeOperation,
      colorTag: targetTrack?.color || '#a78bfa',
      imageDataUrl: null,
      trackId: trkId,
    };
    setProject((p) =>
      p
        ? {
            ...p,
            layers: [...p.layers, newLayer],
            tracks: p.tracks.map((tr) =>
              tr.id === trkId ? { ...tr, layerIds: [...tr.layerIds, lyrId] } : tr
            ),
          }
        : p
    );
    setActiveLayerId(lyrId);
  };

  const handleDeleteLayer = (id: string) => {
    if (!project) return;
    if (project.layers.length <= 1) {
      notify('error', t.deleteLastLayerError);
      return;
    }
    const remaining = project.layers.filter((l) => l.id !== id);
    layerCacheRef.current.delete(id);
    setProject((p) =>
      p
        ? ensureSyncedTrackLayers({
            ...p,
            layers: remaining,
            tracks: p.tracks.map((tr) => ({
              ...tr,
              frames: tr.frames.filter((cel) => cel.layerId !== id),
            })),
          })
        : p
    );
    if (activeLayerId === id) {
      setActiveLayerId(remaining[remaining.length - 1].id);
    }
  };

  const handleDuplicateLayer = (id: string) => {
    if (!project) return;
    const orig = project.layers.find((l) => l.id === id);
    if (!orig) return;
    const newId = createId('lyr');
    const copy = { ...orig, id: newId, name: `${orig.name} Copy` };
    setProject((p) => {
      if (!p) return p;
      const idx = p.layers.findIndex((l) => l.id === id);
      const nextLayers = [...p.layers];
      nextLayers.splice(idx + 1, 0, copy);
      return {
        ...p,
        layers: nextLayers,
        tracks: p.tracks.map((tr) =>
          tr.id === orig.trackId ? { ...tr, layerIds: [...tr.layerIds, newId] } : tr
        ),
      };
    });
    setActiveLayerId(newId);
  };

  const handleMergeDown = (id: string) => {
    if (!project) return;
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const top = project.layers[idx];
    const bottom = project.layers[idx - 1];
    const topC = layerCacheRef.current.get(top.id);
    const botC = layerCacheRef.current.get(bottom.id);
    if (topC && botC) {
      const ctx = botC.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalAlpha = top.opacity;
        ctx.globalCompositeOperation = top.blendMode;
        ctx.drawImage(topC, 0, 0);
        ctx.restore();
        const mergedUrl = botC.toDataURL('image/png');
        botC.dataset.lastUrl = mergedUrl;
        layerCacheRef.current.delete(top.id);
        setProject((p) =>
          p
            ? ensureSyncedTrackLayers({
                ...p,
                layers: p.layers
                  .filter((l) => l.id !== top.id)
                  .map((l) => (l.id === bottom.id ? { ...l, imageDataUrl: mergedUrl } : l)),
              })
            : p
        );
        setActiveLayerId(bottom.id);
      }
    }
  };

  const handleReorderLayer = (id: string, dir: 'up' | 'down') => {
    setProject((p) => {
      if (!p) return p;
      const idx = p.layers.findIndex((l) => l.id === id);
      if (idx < 0) return p;
      const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= p.layers.length) return p;
      const next = [...p.layers];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...p, layers: next };
    });
  };

  // Track & Frame Operations
  const handleAddTrack = (type: TrackType) => {
    if (!project) return;
    const trkId = createId('trk');
    const lyrId = createId('lyr');
    const celId = createId('cel');
    const hasDrawing = type === 'drawing' || type === 'animation';

    const newTrack: TimelineTrack = {
      id: trkId,
      name: `${t.trackTypes[type]} ${project.tracks.length + 1}`,
      type,
      color: TRACK_COLORS[type],
      visible: true,
      locked: false,
      muted: false,
      expanded: true,
      layerIds: hasDrawing ? [lyrId] : [],
      frames: hasDrawing ? [{ id: celId, startFrame: currentFrame, duration: 6, layerId: lyrId }] : [],
      keyframes: [],
      motionPath: [],
      bones: [],
      audioClips: [],
      videoClips: [],
    };

    setProject((p) =>
      p
        ? {
            ...p,
            layers: hasDrawing
              ? [
                  ...p.layers,
                  {
                    id: lyrId,
                    name: `${newTrack.name} · 1`,
                    visible: true,
                    locked: false,
                    opacity: 1,
                    blendMode: 'source-over',
                    colorTag: newTrack.color,
                    imageDataUrl: null,
                    trackId: trkId,
                    celFrameId: celId,
                  },
                ]
              : p.layers,
            tracks: [newTrack, ...p.tracks],
          }
        : p
    );
    setActiveTrackId(trkId);
    if (hasDrawing) setActiveLayerId(lyrId);
  };

  const handleDuplicateTrack = (trackId: string) => {
    if (!project) return;
    const orig = project.tracks.find((tr) => tr.id === trackId);
    if (!orig) return;
    const copy: TimelineTrack = {
      ...orig,
      id: createId('trk'),
      name: `${orig.name} Copy`,
      keyframes: orig.keyframes.map((k) => ({ ...k, id: createId('kf') })),
      frames: orig.frames.map((c) => ({ ...c, id: createId('cel') })),
    };
    setProject((p) => (p ? { ...p, tracks: [copy, ...p.tracks] } : p));
  };

  const handleDeleteTrack = (trackId: string) => {
    if (!project || project.tracks.length <= 1) return;
    const remaining = project.tracks.filter((tr) => tr.id !== trackId);
    setProject((p) => (p ? { ...p, tracks: remaining } : p));
    if (activeTrackId === trackId) setActiveTrackId(remaining[0].id);
  };

  const handleAddFrame = (trackId: string) => {
    if (!project) return;
    const track = project.tracks.find((tr) => tr.id === trackId);
    if (!track) return;
    const lyrId = createId('lyr');
    const celId = createId('cel');
    const lastEnd = track.frames.reduce((max, c) => Math.max(max, c.startFrame + c.duration), 0);
    const startFrame = Math.min(project.totalFrames - 1, lastEnd);

    setProject((p) =>
      p
        ? {
            ...p,
            layers: [
              ...p.layers,
              {
                id: lyrId,
                name: `${track.name} — ${track.frames.length + 1}`,
                visible: true,
                locked: false,
                opacity: 1,
                blendMode: 'source-over',
                colorTag: track.color,
                imageDataUrl: null,
                trackId: track.id,
                celFrameId: celId,
              },
            ],
            tracks: p.tracks.map((tr) =>
              tr.id === trackId
                ? {
                    ...tr,
                    layerIds: [...tr.layerIds, lyrId],
                    frames: [...tr.frames, { id: celId, startFrame, duration: 4, layerId: lyrId }],
                  }
                : tr
            ),
          }
        : p
    );
    setActiveLayerId(lyrId);
    setCurrentFrame(startFrame);
  };

  const handleDuplicateFrame = (trackId: string, celId: string) => {
    if (!project) return;
    const track = project.tracks.find((tr) => tr.id === trackId);
    const cel = track?.frames.find((c) => c.id === celId);
    const origLayer = project.layers.find((l) => l.id === cel?.layerId);
    if (!track || !cel || !origLayer) return;

    const newLyrId = createId('lyr');
    const newCelId = createId('cel');
    const newStart = Math.min(project.totalFrames - 1, cel.startFrame + cel.duration);
    setProject((p) =>
      p
        ? {
            ...p,
            layers: [
              ...p.layers,
              { ...origLayer, id: newLyrId, name: `${origLayer.name} Copy`, celFrameId: newCelId },
            ],
            tracks: p.tracks.map((tr) =>
              tr.id === trackId
                ? {
                    ...tr,
                    layerIds: [...tr.layerIds, newLyrId],
                    frames: [
                      ...tr.frames,
                      { ...cel, id: newCelId, startFrame: newStart, layerId: newLyrId },
                    ].sort((a, b) => a.startFrame - b.startFrame),
                  }
                : tr
            ),
          }
        : p
    );
  };

  const handleDeleteFrame = (trackId: string, celId: string) => {
    setProject((p) =>
      p
        ? {
            ...p,
            tracks: p.tracks.map((tr) =>
              tr.id === trackId ? { ...tr, frames: tr.frames.filter((c) => c.id !== celId) } : tr
            ),
          }
        : p
    );
  };

  // Audio Recording linked directly to timeline Audio Track
  const handleToggleRecordAudio = async () => {
    if (!project) return;
    if (isRecordingAudio) {
      try {
        const blob = await audioRecorderRef.current.stop();
        setIsRecordingAudio(false);
        const mediaKey = createId('aud');
        await saveMediaBlob(mediaKey, blob);
        const { peaks, durationSec } = await extractAudioPeaks(blob, 72);
        const durationFrames = Math.max(4, Math.round(durationSec * project.fps));
        const audioTrack = project.tracks.find((tr) => tr.type === 'audio');
        const clip = {
          id: createId('clip'),
          name: `Voice ${new Date().toLocaleTimeString()}`,
          startFrame: currentFrame,
          durationFrames,
          mediaKey,
          peaks,
          volume: 1,
        };
        if (audioTrack) {
          setProject((p) =>
            p
              ? {
                  ...p,
                  tracks: p.tracks.map((tr) =>
                    tr.id === audioTrack.id ? { ...tr, audioClips: [...tr.audioClips, clip] } : tr
                  ),
                }
              : p
          );
        }
        notify('success', t.audioRecorded);
      } catch {
        setIsRecordingAudio(false);
        notify('error', t.micPermissionError);
      }
    } else {
      try {
        await audioRecorderRef.current.start();
        setIsRecordingAudio(true);
      } catch {
        notify('error', t.micPermissionError);
      }
    }
  };

  // Media Imports (Image / Video / Audio)
  const handleImportImage = (file: File) => {
    if (!project) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const trkId = activeTrackId || project.tracks[0].id;
      const lyrId = createId('lyr');
      setProject((p) =>
        p
          ? {
              ...p,
              layers: [
                ...p.layers,
                {
                  id: lyrId,
                  name: file.name.replace(/\.[^.]+$/, ''),
                  visible: true,
                  locked: false,
                  opacity: 1,
                  blendMode: 'source-over',
                  colorTag: '#38bdf8',
                  imageDataUrl: dataUrl,
                  trackId: trkId,
                },
              ],
              tracks: p.tracks.map((tr) =>
                tr.id === trkId ? { ...tr, layerIds: [...tr.layerIds, lyrId] } : tr
              ),
            }
          : p
      );
      setActiveLayerId(lyrId);
      notify('success', t.importSuccess);
    };
    reader.readAsDataURL(file);
  };

  const handleImportAudio = async (file: File) => {
    if (!project) return;
    try {
      const mediaKey = createId('aud');
      await saveMediaBlob(mediaKey, file);
      const { peaks, durationSec } = await extractAudioPeaks(file, 96);
      const durationFrames = Math.max(4, Math.round(durationSec * project.fps));
      let audioTrack = project.tracks.find((tr) => tr.type === 'audio');
      const clip = {
        id: createId('clip'),
        name: file.name,
        startFrame: currentFrame,
        durationFrames,
        mediaKey,
        peaks,
        volume: 1,
      };
      if (audioTrack) {
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === audioTrack!.id
                    ? { ...tr, audioClips: [...tr.audioClips, clip] }
                    : tr
                ),
              }
            : p
        );
      } else {
        const newTrk: TimelineTrack = {
          id: createId('trk'),
          name: 'Audio',
          type: 'audio',
          color: '#4ade80',
          visible: true,
          locked: false,
          muted: false,
          expanded: false,
          layerIds: [],
          frames: [],
          keyframes: [],
          motionPath: [],
          bones: [],
          audioClips: [clip],
          videoClips: [],
        };
        setProject((p) => (p ? { ...p, tracks: [...p.tracks, newTrk] } : p));
      }
      notify('success', t.importSuccess);
    } catch {
      notify('error', t.importError);
    }
  };

  const handleImportVideo = async (file: File) => {
    if (!project) return;
    try {
      const mediaKey = createId('vid');
      await saveMediaBlob(mediaKey, file);
      const clip = {
        id: createId('vclip'),
        name: file.name,
        startFrame: currentFrame,
        durationFrames: 24,
        mediaKey,
        opacity: 1,
      };
      const newTrk: TimelineTrack = {
        id: createId('trk'),
        name: file.name.slice(0, 18),
        type: 'video',
        color: '#38bdf8',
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
        videoClips: [clip],
      };
      setProject((p) => (p ? { ...p, tracks: [newTrk, ...p.tracks] } : p));
      notify('success', t.importSuccess);
    } catch {
      notify('error', t.importError);
    }
  };

  // Layout Preset Persistence
  const handleApplyLayout = (next: LayoutPreset) => {
    setLayout(next);
    const updated = savedLayouts.map((p) => (p.id === next.id ? next : p));
    setSavedLayouts(updated);
    saveLayoutPresetsToDB(updated, next.id).catch(() => {});
  };

  const handleSaveLayoutPreset = (name: string, current: LayoutPreset) => {
    const newPreset: LayoutPreset = {
      ...current,
      id: createId('layout'),
      name,
    };
    const updated = [...savedLayouts, newPreset];
    setSavedLayouts(updated);
    setLayout(newPreset);
    saveLayoutPresetsToDB(updated, newPreset.id).catch(() => {});
    notify('success', t.layoutSaved);
  };

  const handleDeleteLayoutPreset = (presetId: string) => {
    const updated = savedLayouts.filter((p) => p.id !== presetId);
    setSavedLayouts(updated);
    const fallback = updated[0] || createDefaultLayoutPreset();
    setLayout(fallback);
    saveLayoutPresetsToDB(updated, fallback.id).catch(() => {});
  };

  const handleRestoreDefaultLayout = () => {
    const def = createDefaultLayoutPreset();
    setLayout(def);
    saveLayoutPresetsToDB(savedLayouts, def.id).catch(() => {});
    notify('info', t.layoutRestored);
  };

  const togglePanel = (panel: keyof LayoutPreset['visiblePanels']) => {
    setLayout((prev) => ({
      ...prev,
      visiblePanels: { ...prev.visiblePanels, [panel]: !prev.visiblePanels[panel] },
    }));
  };

  if (!project) {
    return (
      <div className="w-full h-full bg-[#0a0a0c] flex items-center justify-center text-white/70 text-sm">
        {t.appName}...
      </div>
    );
  }

  const activeTrack = project.tracks.find((tr) => tr.id === activeTrackId) || project.tracks[0];

  const timelineElement = layout.visiblePanels.timeline && (
    <TimelinePanel
      lang={lang}
      project={project}
      currentFrame={currentFrame}
      activeTrackId={activeTrackId}
      isPlaying={isPlaying}
      isLooping={isLooping}
      isRecordingAudio={isRecordingAudio}
      onSeekFrame={setCurrentFrame}
      onSelectTrack={(tid) => {
        setActiveTrackId(tid);
        const tr = project.tracks.find((x) => x.id === tid);
        if (tr && tr.layerIds.length > 0) setActiveLayerId(tr.layerIds[0]);
      }}
      onTogglePlay={() => setIsPlaying((p) => !p)}
      onStopRewind={() => {
        setIsPlaying(false);
        setCurrentFrame(0);
      }}
      onToggleLoop={() => setIsLooping((l) => !l)}
      onToggleRecordAudio={handleToggleRecordAudio}
      onChangeFps={(fps) => setProject((p) => (p ? { ...p, fps } : p))}
      onChangeTotalFrames={(totalFrames) =>
        setProject((p) => (p ? { ...p, totalFrames } : p))
      }
      onAddTrack={handleAddTrack}
      onDuplicateTrack={handleDuplicateTrack}
      onDeleteTrack={handleDeleteTrack}
      onToggleTrackVisibility={(tid) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? { ...tr, visible: !tr.visible } : tr
                ),
              }
            : p
        )
      }
      onToggleTrackMute={(tid) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? { ...tr, muted: !tr.muted } : tr
                ),
              }
            : p
        )
      }
      onAddFrame={handleAddFrame}
      onDuplicateFrame={handleDuplicateFrame}
      onDeleteFrame={handleDeleteFrame}
      onMoveFrame={(tid, celId, delta) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? moveCelFrame(tr, celId, delta) : tr
                ),
              }
            : p
        )
      }
      onMoveFrameTo={(tid, celId, targetFrame) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? moveCelToFrame(tr, celId, targetFrame, p.totalFrames) : tr
                ),
              }
            : p
        )
      }
      onResizeFrame={(tid, celId, newStart, newDur) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? resizeCelFrame(tr, celId, newStart, newDur, p.totalFrames) : tr
                ),
              }
            : p
        )
      }
      onSplitFrame={(tid, celId, atFrame) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? splitCelAtFrame(tr, celId, atFrame) : tr
                ),
              }
            : p
        )
      }
      onMoveKeyframesAt={(tid, fromFrame, toFrame) =>
        setProject((p) =>
          p
            ? {
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === tid ? moveKeyframesAtFrame(tr, fromFrame, toFrame, p.totalFrames) : tr
                ),
              }
            : p
        )
      }
      onAddMarker={(frame, label) =>
        setProject((p) =>
          p
            ? {
                ...p,
                markers: [
                  ...p.markers,
                  { id: createId('mk'), frame, label, color: '#fbbf24' },
                ],
              }
            : p
        )
      }
      onDeleteMarker={(mid) =>
        setProject((p) =>
          p ? { ...p, markers: p.markers.filter((m) => m.id !== mid) } : p
        )
      }
      onToggleCurveEditor={() =>
        setOpenPopover((prev) => (prev === 'curves' ? null : 'curves'))
      }
      onToggleOnionSkin={() =>
        setProject((p) =>
          p
            ? { ...p, onionSkin: { ...p.onionSkin, enabled: !p.onionSkin.enabled } }
            : p
        )
      }
      onToggleLayers={() => togglePanel('layers')}
      onToggleFlipbook={() => togglePanel('flipbook')}
    />
  );

  return (
    <div
      className="w-full h-full bg-[#0a0a0c] text-[#f2f2f5] flex flex-col overflow-hidden relative"
      onClick={() => {
        if (expandedGroupId) setExpandedGroupId(null);
      }}
    >
      {/* Top Studio Bar (Procreate Dreams inspired) */}
      <header className="h-12 px-2.5 sm:px-3.5 bg-[#121216] border-b border-white/10 flex items-center justify-between gap-2 shrink-0 z-30">
        {/* Zone 1: Brand + Projects */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setOpenModal('projects')}
            className="h-9 px-2.5 rounded-xl bg-white/6 hover:bg-white/12 flex items-center gap-2 transition-colors whitespace-nowrap"
            title={t.projects}
          >
            <FolderOpen className="w-4 h-4 text-[#ff2d6b]" />
            <span className="text-sm font-bold tracking-tight text-white">{t.appName}</span>
          </button>
          <span className="hidden md:inline text-[11px] text-white/40 whitespace-nowrap">
            {saveState === 'saving' ? t.saving : t.saved}
          </span>
        </div>

        {/* Zone 2: Undo / Redo / Animation Overlays */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            onClick={handleUndo}
            className="w-9 h-9 rounded-lg text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center shrink-0"
            title={t.undo}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            className="w-9 h-9 rounded-lg text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center shrink-0"
            title={t.redo}
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />
          <button
            onClick={() =>
              setProject((p) => (p ? { ...p, showMotionPaths: !p.showMotionPaths } : p))
            }
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              project.showMotionPaths
                ? 'bg-[#ff2d6b]/20 text-[#ff6a96]'
                : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
            title={t.motionPaths}
          >
            <Spline className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setProject((p) => (p ? { ...p, showBoneRig: !p.showBoneRig } : p));
              setOpenPopover((v) => (v === 'bone' ? null : 'bone'));
            }}
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              project.showBoneRig
                ? 'bg-[#ff2d6b]/20 text-[#ff6a96]'
                : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
            title={t.boneRig}
          >
            <Bone className="w-4 h-4" />
          </button>
          <button
            onClick={() => setOpenPopover((v) => (v === 'brushes' ? null : 'brushes'))}
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              openPopover === 'brushes'
                ? 'bg-[#ff2d6b] text-white'
                : 'text-white/75 hover:text-white hover:bg-white/10'
            }`}
            title={t.brushes}
          >
            <Brush className="w-4 h-4" />
          </button>
          <button
            onClick={() => togglePanel('layers')}
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              layout.visiblePanels.layers
                ? 'bg-white/15 text-white'
                : 'text-white/75 hover:text-white hover:bg-white/10'
            }`}
            title={t.layers}
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            onClick={() => setOpenPopover((v) => (v === 'colors' ? null : 'colors'))}
            className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center shrink-0"
            title={t.colors}
          >
            <span
              className="w-5 h-5 rounded-full border-2 border-white/80 shadow"
              style={{ backgroundColor: color }}
            />
          </button>
        </div>

        {/* Zone 3: Layout / Lang / Install / Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setOpenModal('layout')}
            className="w-9 h-9 rounded-lg text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={t.customizeUI}
          >
            <LayoutTemplate className="w-4 h-4" />
          </button>
          <button
            onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            className="h-9 px-2 rounded-lg text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 flex items-center gap-1 whitespace-nowrap"
            title={t.language}
          >
            <Globe className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="h-9 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t.installApp}</span>
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="h-9 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => setOpenModal('export')}
            className="h-9 px-3 rounded-lg bg-[#ff2d6b] hover:bg-[#ff457b] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.export}</span>
          </button>
        </div>
      </header>

      {/* Top Timeline option (when customized via Layout Editor) */}
      {layout.timelinePosition === 'top' && timelineElement}

      {/* Main Studio Workspace: Fixed-size Tool Dock + Central Canvas + Layers Panel */}
      <main className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Customizable Tool Sidebar (icon sizes strictly locked at 44x44px per spec) */}
        <nav className="w-[56px] shrink-0 bg-[#121216] border-e border-white/10 py-2 px-1.5 flex flex-col items-center gap-1.5 overflow-y-auto z-20">
          {layout.toolSlots.map((slot) => {
            if (slot.kind === 'empty') {
              return (
                <div
                  key={slot.id}
                  className="w-11 h-11 shrink-0 rounded-xl border border-dashed border-white/12"
                />
              );
            }
            if (slot.kind === 'group') {
              const firstTool = slot.tools[0];
              const Icon = TOOL_ICONS[firstTool];
              const groupActive = slot.tools.includes(activeTool);
              return (
                <div key={slot.id} className="relative shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedGroupId((prev) => (prev === slot.id ? null : slot.id));
                    }}
                    className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center relative transition-colors ${
                      groupActive
                        ? 'bg-[#ff2d6b] text-white'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                    title={slot.name}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="absolute bottom-1 end-1 w-1.5 h-1.5 rounded-full bg-white/70" />
                  </button>
                  {expandedGroupId === slot.id && (
                    <div
                      className="fixed start-16 top-20 z-50 bg-[#1b1b22] border border-white/12 rounded-xl p-1.5 flex gap-1 shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {slot.tools.map((tid) => {
                        const TIcon = TOOL_ICONS[tid];
                        return (
                          <button
                            key={tid}
                            onClick={() => {
                              handleSelectTool(tid);
                              setExpandedGroupId(null);
                            }}
                            className={`w-11 h-11 shrink-0 rounded-lg flex items-center justify-center ${
                              activeTool === tid
                                ? 'bg-[#ff2d6b] text-white'
                                : 'text-white/75 hover:bg-white/10'
                            }`}
                            title={t.tools[tid]}
                          >
                            <TIcon className="w-5 h-5" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
            const Icon = TOOL_ICONS[slot.tool];
            const active = activeTool === slot.tool;
            return (
              <button
                key={slot.id}
                onClick={() => handleSelectTool(slot.tool)}
                className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#ff2d6b] text-white shadow-lg shadow-[#ff2d6b]/25'
                    : 'text-white/65 hover:text-white hover:bg-white/10'
                }`}
                title={t.tools[slot.tool]}
                aria-label={t.tools[slot.tool]}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </nav>

        {/* Central Locked Drawing & Animation Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative">
          {/* Contextual Sub-toolbar for Shapes / Bucket / Text / Zoom */}
          {(activeTool === 'shape' ||
            activeTool === 'bucket' ||
            activeTool === 'text' ||
            activeTool === 'zoom') && (
            <div className="h-10 px-3 bg-[#15151a] border-b border-white/8 flex items-center gap-2 overflow-x-auto text-xs shrink-0">
              {activeTool === 'shape' && (
                <>
                  {(['rect', 'ellipse', 'line', 'triangle', 'star'] as ShapeType[]).map((s) => (
                    <button
                      key={s}
                      onClick={() => setShapeType(s)}
                      className={`px-2.5 py-1 rounded-lg whitespace-nowrap ${
                        shapeType === s ? 'bg-[#ff2d6b] text-white' : 'bg-white/8 text-white/75'
                      }`}
                    >
                      {t.shapes[s]}
                    </button>
                  ))}
                  <button
                    onClick={() => setShapeFilled((f) => !f)}
                    className={`px-2.5 py-1 rounded-lg whitespace-nowrap ms-2 ${
                      shapeFilled ? 'bg-white/20 text-white' : 'bg-white/8 text-white/60'
                    }`}
                  >
                    {t.fillShape}
                  </button>
                </>
              )}
              {activeTool === 'bucket' && (
                <div className="flex items-center gap-2">
                  <span className="text-white/60">{t.tolerance}</span>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={bucketTolerance}
                    onChange={(e) => setBucketTolerance(Number(e.target.value))}
                    className="w-32 studio-slider"
                  />
                  <span className="font-mono tabular-nums text-white/80">{bucketTolerance}</span>
                </div>
              )}
              {activeTool === 'text' && (
                <div className="flex items-center gap-2">
                  <span className="text-white/60">{t.fontSize}</span>
                  <input
                    type="range"
                    min={16}
                    max={160}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-32 studio-slider"
                  />
                  <span className="font-mono tabular-nums text-white/80">{fontSize}px</span>
                </div>
              )}
              {activeTool === 'zoom' && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setZoom((z) => Math.max(0.25, z - 0.15))}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-white"
                  >
                    −
                  </button>
                  <span className="font-mono tabular-nums text-white/85">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    onClick={() => setZoom((z) => Math.min(4, z + 0.15))}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-white"
                  >
                    +
                  </button>
                  <button
                    onClick={() => { setZoom(1); setPanX(0); setPanY(0); }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-white ms-1"
                  >
                    {t.fitView}
                  </button>
                </div>
              )}
            </div>
          )}

          <StageCanvas
            lang={lang}
            project={project}
            currentFrame={currentFrame}
            activeTrackId={activeTrackId}
            activeLayerId={activeLayerId}
            activeTool={activeTool}
            activeBrush={activeBrush}
            brushSize={brushSize}
            brushOpacity={brushOpacity}
            color={color}
            shapeType={shapeType}
            shapeFilled={shapeFilled}
            bucketTolerance={bucketTolerance}
            fontSize={fontSize}
            zoom={zoom}
            panX={panX}
            panY={panY}
            showSkinMesh={showSkinMesh}
            layerCacheRef={layerCacheRef}
            onChangeZoomPan={(z, px, py) => { setZoom(z); setPanX(px); setPanY(py); }}
            onBeforeLayerMutate={handleBeforeLayerMutate}
            onLayerCommitted={handleLayerCommitted}
            onPickColor={(hex) => {
              setColor(hex);
              setActiveTool('ink');
            }}
            onUpdateTrackBones={(tid, nextBones) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      tracks: p.tracks.map((tr) =>
                        tr.id === tid ? { ...tr, bones: nextBones } : tr
                      ),
                    }
                  : p
              )
            }
            onUpdateLayerOffsetKeyframe={(dx, dy) => {
              if (!activeTrack) return;
              const tf = evaluateTrackTransform(activeTrack, currentFrame);
              setProject((p) =>
                p
                  ? {
                      ...p,
                      tracks: p.tracks.map((tr) => {
                        if (tr.id !== activeTrack.id) return tr;
                        let next = upsertKeyframe(tr, currentFrame, 'x', tf.x + dx, EASING_PRESETS.easeInOut);
                        next = upsertKeyframe(next, currentFrame, 'y', tf.y + dy, EASING_PRESETS.easeInOut);
                        return next;
                      }),
                    }
                  : p
              );
            }}
            onNotify={notify}
            onChangeBrushSize={setBrushSize}
            onChangeBrushOpacity={setBrushOpacity}
          />
        </div>

        {/* Layers Side Panel */}
        {layout.visiblePanels.layers && (
          <LayersPanel
            lang={lang}
            layers={project.layers}
            tracks={project.tracks}
            activeLayerId={activeLayerId}
            onSelectLayer={(id) => {
              setActiveLayerId(id);
              // True sync: jump active track & playhead to the synced cel frame
              const layer = project.layers.find((l) => l.id === id);
              if (layer) {
                setActiveTrackId(layer.trackId);
                const tr = project.tracks.find((x) => x.id === layer.trackId);
                const cel = tr?.frames.find((c) => c.layerId === id);
                if (cel) setCurrentFrame(cel.startFrame);
              }
            }}
            onAddLayer={handleAddLayer}
            onDeleteLayer={handleDeleteLayer}
            onDuplicateLayer={handleDuplicateLayer}
            onMergeDown={handleMergeDown}
            onMoveLayerIndex={(fromIdx, toIdx) =>
              setProject((p) =>
                p ? { ...p, layers: reorderArrayItem(p.layers, fromIdx, toIdx) } : p
              )
            }
            onToggleVisibility={(id) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, visible: !l.visible } : l
                      ),
                    }
                  : p
              )
            }
            onToggleLock={(id) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, locked: !l.locked } : l
                      ),
                    }
                  : p
              )
            }
            onUpdateOpacity={(id, opacity) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, opacity } : l
                      ),
                    }
                  : p
              )
            }
            onUpdateBlendMode={(id, blendMode) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, blendMode } : l
                      ),
                    }
                  : p
              )
            }
            onRenameLayer={(id, name) =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, name } : l
                      ),
                    }
                  : p
              )
            }
            onClearLayer={(id) => {
              handleBeforeLayerMutate(id);
              const c = layerCacheRef.current.get(id);
              c?.getContext('2d')?.clearRect(0, 0, project.width, project.height);
              setProject((p) =>
                p
                  ? {
                      ...p,
                      layers: p.layers.map((l) =>
                        l.id === id ? { ...l, imageDataUrl: null } : l
                      ),
                    }
                  : p
              );
            }}
            onClose={() => togglePanel('layers')}
          />
        )}
      </main>

      {/* Bottom Timeline (default position) */}
      {layout.timelinePosition === 'bottom' && timelineElement}

      {/* Floating Flipbook Bar */}
      {layout.visiblePanels.flipbook && activeTrack && (
        <FlipbookBar
          lang={lang}
          track={activeTrack}
          currentFrame={currentFrame}
          onSelectFrame={setCurrentFrame}
          onAddFrame={() => handleAddFrame(activeTrack.id)}
          onClose={() => togglePanel('flipbook')}
        />
      )}

      {/* Popovers */}
      {openPopover === 'brushes' && (
        <BrushLibraryPopover
          lang={lang}
          activeBrushId={activeBrushId}
          onSelectBrush={(b) => {
            setActiveBrushId(b.id);
            setActiveTool(b.baseTool);
            setBrushSize(b.defaultSize);
            setBrushOpacity(b.defaultOpacity);
          }}
          onClose={() => setOpenPopover(null)}
        />
      )}

      {openPopover === 'colors' && (
        <ColorPickerPopover
          lang={lang}
          color={color}
          backgroundColor={project.backgroundColor}
          swatches={project.palette}
          onChangeColor={setColor}
          onChangeBackground={(bg) =>
            setProject((p) => (p ? { ...p, backgroundColor: bg } : p))
          }
          onAddSwatch={(hex) =>
            setProject((p) =>
              p && !p.palette.includes(hex)
                ? { ...p, palette: [hex, ...p.palette].slice(0, 24) }
                : p
            )
          }
          onClose={() => setOpenPopover(null)}
        />
      )}

      {openPopover === 'curves' && activeTrack && (
        <BezierCurveEditor
          lang={lang}
          track={activeTrack}
          currentFrame={currentFrame}
          onUpsertKeyframe={(prop: KeyframeProperty, val, easing: CubicBezier) =>
            setProject((p) =>
              p
                ? {
                    ...p,
                    tracks: p.tracks.map((tr) =>
                      tr.id === activeTrack.id
                        ? upsertKeyframe(tr, currentFrame, prop, val, easing)
                        : tr
                    ),
                  }
                : p
            )
          }
          onDeleteKeyframe={(kfId) =>
            setProject((p) =>
              p
                ? {
                    ...p,
                    tracks: p.tracks.map((tr) =>
                      tr.id === activeTrack.id
                        ? { ...tr, keyframes: tr.keyframes.filter((k) => k.id !== kfId) }
                        : tr
                    ),
                  }
                : p
            )
          }
          onClose={() => setOpenPopover(null)}
        />
      )}

      {openPopover === 'bone' && activeTrack && (
        <div className="fixed top-16 end-4 z-40 w-[264px] rounded-2xl bg-[#18181e]/98 border border-white/12 shadow-2xl p-3.5 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">{t.riggingTitle}</span>
            <button
              onClick={() => setOpenPopover(null)}
              className="text-white/50 hover:text-white"
            >
              ×
            </button>
          </div>
          <p className="text-[11px] text-white/55">{t.rigHint}</p>
          <button
            onClick={() => {
              const rig = createDefaultArmRig(project.width, project.height);
              setProject((p) =>
                p
                  ? {
                      ...p,
                      showBoneRig: true,
                      tracks: p.tracks.map((tr) =>
                        tr.id === activeTrack.id
                          ? { ...tr, bones: rig.bones, rigMesh: rig.rigMesh }
                          : tr
                      ),
                    }
                  : p
              );
              setActiveTool('bone');
            }}
            className="py-2 rounded-lg bg-[#ff2d6b] text-white font-medium"
          >
            {t.addArmRig}
          </button>
          <button
            onClick={() => {
              const parent = activeTrack.bones[activeTrack.bones.length - 1];
              const nextBones = [
                ...activeTrack.bones,
                {
                  id: createId('bone'),
                  name: `Bone ${activeTrack.bones.length + 1}`,
                  parentId: parent?.id ?? null,
                  length: 90,
                  localAngle: 0.35,
                  restAngle: 0.35,
                  x: project.width * 0.45,
                  y: project.height * 0.5,
                  color: '#4ade80',
                },
              ];
              setProject((p) =>
                p
                  ? {
                      ...p,
                      showBoneRig: true,
                      tracks: p.tracks.map((tr) =>
                        tr.id === activeTrack.id
                          ? {
                              ...tr,
                              bones: nextBones,
                              rigMesh: buildSkinMeshForBones(nextBones, 28),
                            }
                          : tr
                      ),
                    }
                  : p
              );
              setActiveTool('bone');
            }}
            className="py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white"
          >
            {t.addBone}
          </button>
          <label className="flex items-center justify-between pt-1 text-[11px] text-white/75 cursor-pointer">
            <span>{t.skinMeshToggle}</span>
            <input
              type="checkbox"
              checked={showSkinMesh}
              onChange={(e) => setShowSkinMesh(e.target.checked)}
              className="accent-[#ff2d6b]"
            />
          </label>
          <button
            onClick={() =>
              setProject((p) =>
                p
                  ? {
                      ...p,
                      tracks: p.tracks.map((tr) =>
                        tr.id === activeTrack.id
                          ? { ...tr, bones: [], rigMesh: undefined }
                          : tr
                      ),
                    }
                  : p
              )
            }
            className="py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px]"
          >
            {t.clearRig}
          </button>
        </div>
      )}

      {/* Modals */}
      {openModal === 'layout' && (
        <LayoutEditorModal
          lang={lang}
          layout={layout}
          savedLayouts={savedLayouts}
          onApplyLayout={handleApplyLayout}
          onSavePreset={handleSaveLayoutPreset}
          onDeletePreset={handleDeleteLayoutPreset}
          onRestoreDefault={handleRestoreDefaultLayout}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'export' && (
        <ExportImportModal
          lang={lang}
          project={project}
          currentFrame={currentFrame}
          layerCacheRef={layerCacheRef}
          onImportImage={handleImportImage}
          onImportVideo={handleImportVideo}
          onImportAudio={handleImportAudio}
          onImportProject={(p) => {
            setProject(p);
            setActiveTrackId(p.tracks[0]?.id || '');
            setActiveLayerId(p.layers[0]?.id || '');
            setCurrentFrame(0);
            layerCacheRef.current.clear();
          }}
          onNotify={notify}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'projects' && (
        <ProjectsModal
          lang={lang}
          projects={projects}
          activeProjectId={project.id}
          onOpenProject={(p) => {
            setProject(p);
            setActiveTrackId(p.tracks[0]?.id || '');
            setActiveLayerId(p.layers[0]?.id || '');
            setCurrentFrame(0);
            layerCacheRef.current.clear();
            undoStackRef.current.clear();
          }}
          onCreateProject={(name, w, h, fps) => {
            const p = createBlankProject(name, w, h, fps);
            setProject(p);
            setProjects((prev) => [p, ...prev]);
            setActiveTrackId(p.tracks[0].id);
            setActiveLayerId(p.layers[0].id);
            setCurrentFrame(0);
            layerCacheRef.current.clear();
            undoStackRef.current.clear();
          }}
          onDeleteProject={async (id) => {
            await deleteProjectFromDB(id);
            setProjects((prev) => {
              const next = prev.filter((p) => p.id !== id);
              if (project.id === id && next.length > 0) {
                setProject(next[0]);
              }
              return next;
            });
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {/* iOS Safari Install Guide */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="max-w-sm w-full rounded-2xl bg-[#1a1a22] border border-white/12 p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold">{t.installIOS}</h3>
            <p className="mt-2 text-xs text-white/70 whitespace-pre-line">{t.installIOSDesc}</p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full py-2 rounded-xl bg-[#ff2d6b] text-xs font-semibold"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-black shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-2 rounded-xl text-xs font-medium shadow-xl border ${
              toast.kind === 'error'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
                : toast.kind === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
                : 'bg-[#1c1c24]/95 border-white/15 text-white'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
