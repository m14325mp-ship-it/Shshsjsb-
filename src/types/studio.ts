export type Language = 'ar' | 'en';

export type ToolId =
  | 'pencil'
  | 'ink'
  | 'paint'
  | 'eraser'
  | 'select'
  | 'move'
  | 'zoom'
  | 'bucket'
  | 'shape'
  | 'text'
  | 'eyedropper'
  | 'bone';

export type BrushCategory = 'drawing' | 'painting' | 'inking' | 'airbrush' | 'textures';

export interface BrushPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  category: BrushCategory;
  baseTool: 'pencil' | 'ink' | 'paint' | 'eraser';
  defaultSize: number;
  defaultOpacity: number;
  spacing: number;
  hardness: number; // 0..1
  scatter: number; // 0..1
  grain: number; // 0..1
  pressureSize: number; // 0..1
  pressureOpacity: number; // 0..1
  taper: number; // 0..1
  calligraphyAngle?: number; // radians
  blendMode?: GlobalCompositeOperation;
}

export type ShapeType = 'rect' | 'ellipse' | 'line' | 'triangle' | 'star';

export type TrackType = 'drawing' | 'video' | 'audio' | 'camera' | 'animation';

export type KeyframeProperty =
  | 'x'
  | 'y'
  | 'rotation'
  | 'scaleX'
  | 'scaleY'
  | 'opacity'
  | 'visibility'
  | 'color'
  | 'cameraX'
  | 'cameraY'
  | 'cameraZoom';

export interface CubicBezier {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Keyframe {
  id: string;
  frame: number;
  property: KeyframeProperty;
  value: number | string | boolean;
  easing: CubicBezier;
}

export interface TransformState {
  x: number;
  y: number;
  rotation: number; // degrees
  scaleX: number;
  scaleY: number;
  opacity: number; // 0..1
  visibility: boolean;
  color: string; // tint / fill reference hex
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
}

export interface MotionPathPoint {
  frame: number;
  x: number;
  y: number;
  cpInX?: number;
  cpInY?: number;
  cpOutX?: number;
  cpOutY?: number;
}

export interface BoneNode {
  id: string;
  name: string;
  parentId: string | null;
  length: number;
  localAngle: number; // radians
  restAngle: number; // radians
  x: number; // root offset (used when parentId === null)
  y: number;
  color: string;
  ikTarget?: { x: number; y: number } | null;
  isIkEndEffector?: boolean;
}

export interface SkinWeight {
  boneId: string;
  weight: number;
}

export interface SkinVertex {
  id: string;
  restX: number;
  restY: number;
  weights: SkinWeight[];
}

export interface RigMesh {
  vertices: SkinVertex[];
  edges: [number, number][];
}

export interface CelFrame {
  id: string;
  startFrame: number;
  duration: number; // number of frames this cel holds
  layerId: string; // links directly to the synced layer surface
  thumbnail?: string; // small dataURL for fast timeline rendering
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  blendMode: GlobalCompositeOperation;
  colorTag: string;
  imageDataUrl: string | null; // persisted PNG dataURL
  trackId: string;
  celFrameId?: string;
}

export interface TimelineMarker {
  id: string;
  frame: number;
  label: string;
  color: string;
}

export interface AudioClip {
  id: string;
  name: string;
  startFrame: number;
  durationFrames: number;
  mediaKey: string; // IndexedDB blob key
  peaks: number[]; // normalized 0..1 waveform bars
  volume: number;
}

export interface VideoClip {
  id: string;
  name: string;
  startFrame: number;
  durationFrames: number;
  mediaKey: string; // IndexedDB blob key
  thumbnail?: string;
  opacity: number;
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  color: string;
  visible: boolean;
  locked: boolean;
  muted: boolean;
  expanded: boolean;
  layerIds: string[]; // synchronized layers for drawing/animation tracks
  frames: CelFrame[]; // frame-by-frame cels
  keyframes: Keyframe[];
  motionPath: MotionPathPoint[];
  bones: BoneNode[];
  rigMesh?: RigMesh;
  audioClips: AudioClip[];
  videoClips: VideoClip[];
}

export interface OnionSkinSettings {
  enabled: boolean;
  prevFrames: number;
  nextFrames: number;
  prevColor: string;
  nextColor: string;
  opacity: number;
}

export interface StudioProject {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  backgroundColor: string;
  createdAt: number;
  updatedAt: number;
  layers: Layer[];
  tracks: TimelineTrack[];
  markers: TimelineMarker[];
  onionSkin: OnionSkinSettings;
  showMotionPaths: boolean;
  showBoneRig: boolean;
  palette: string[];
}

export type PanelId = 'layers' | 'timeline' | 'inspector' | 'flipbook';

export type ToolSlot =
  | { id: string; kind: 'tool'; tool: ToolId }
  | { id: string; kind: 'group'; name: string; tools: ToolId[] }
  | { id: string; kind: 'empty' };

export interface LayoutPreset {
  id: string;
  name: string;
  timelinePosition: 'bottom' | 'top';
  panelOrder: ('layers' | 'inspector')[]; // side dock panels
  visiblePanels: Record<PanelId, boolean>;
  toolSlots: ToolSlot[];
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
  time: number;
}

export interface SelectionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ExportFormat = 'png' | 'png-sequence' | 'gif' | 'video';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'error' | 'warning';
  text: string;
}
