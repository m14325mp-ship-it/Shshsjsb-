import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Diamond,
  Eye,
  EyeOff,
  Film,
  Flag,
  Layers,
  Mic,
  MicOff,
  MoveRight,
  Music,
  Paintbrush,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language, StudioProject, TimelineTrack, TrackType } from '../types/studio';
import { formatTimecode } from '../engines/animationEngine';
import { getDict } from '../engines/i18n';

interface TimelinePanelProps {
  lang: Language;
  project: StudioProject;
  currentFrame: number;
  activeTrackId: string;
  isPlaying: boolean;
  isLooping: boolean;
  isRecordingAudio: boolean;
  onSeekFrame: (frame: number) => void;
  onSelectTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onStopRewind: () => void;
  onToggleLoop: () => void;
  onToggleRecordAudio: () => void;
  onChangeFps: (fps: number) => void;
  onChangeTotalFrames: (total: number) => void;
  onAddTrack: (type: TrackType) => void;
  onDuplicateTrack: (trackId: string) => void;
  onDeleteTrack: (trackId: string) => void;
  onToggleTrackVisibility: (trackId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onAddFrame: (trackId: string) => void;
  onDuplicateFrame: (trackId: string, celId: string) => void;
  onDeleteFrame: (trackId: string, celId: string) => void;
  onMoveFrame: (trackId: string, celId: string, delta: number) => void;
  onAddMarker: (frame: number, label: string) => void;
  onDeleteMarker: (markerId: string) => void;
  onToggleCurveEditor: () => void;
  onToggleOnionSkin: () => void;
  onToggleLayers: () => void;
  onToggleFlipbook: () => void;
}

const FRAME_WIDTH = 24;
const HEADER_WIDTH = 166;

const TRACK_ICONS: Record<TrackType, React.ComponentType<{ className?: string }>> = {
  drawing: Paintbrush,
  video: Film,
  audio: Music,
  camera: Camera,
  animation: Sparkles,
};

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  lang,
  project,
  currentFrame,
  activeTrackId,
  isPlaying,
  isLooping,
  isRecordingAudio,
  onSeekFrame,
  onSelectTrack,
  onTogglePlay,
  onStopRewind,
  onToggleLoop,
  onToggleRecordAudio,
  onChangeFps,
  onChangeTotalFrames,
  onAddTrack,
  onDuplicateTrack,
  onDeleteTrack,
  onToggleTrackVisibility,
  onToggleTrackMute,
  onAddFrame,
  onDuplicateFrame,
  onDeleteFrame,
  onMoveFrame,
  onAddMarker,
  onDeleteMarker,
  onToggleCurveEditor,
  onToggleOnionSkin,
  onToggleLayers,
  onToggleFlipbook,
}) => {
  const t = getDict(lang);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [selectedCelId, setSelectedCelId] = useState<string | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  const totalWidth = project.totalFrames * FRAME_WIDTH;

  const seekFromClientX = (clientX: number) => {
    const rect = rulerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(totalWidth, clientX - rect.left));
    const frame = Math.max(0, Math.min(project.totalFrames - 1, Math.round(x / FRAME_WIDTH)));
    onSeekFrame(frame);
  };

  const handleMarkerClick = () => {
    const existing = project.markers.find((m) => m.frame === currentFrame);
    if (existing) {
      onDeleteMarker(existing.id);
    } else {
      onAddMarker(currentFrame, `M${project.markers.length + 1}`);
    }
  };

  const activeTrack = project.tracks.find((tr) => tr.id === activeTrackId);

  return (
    <section className="w-full h-[215px] sm:h-[238px] bg-[#111114] border-t border-white/10 flex flex-col shrink-0 z-20 select-none">
      {/* Transport Bar (Procreate Dreams inspired) */}
      <div className="h-11 px-3 border-b border-white/8 bg-[#151519] flex items-center justify-between gap-2 overflow-x-auto">
        {/* Left: Project Name & Timecode */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-semibold text-white truncate max-w-[140px]">
            {project.name}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono tabular-nums text-white/70 bg-[#0d0d10] px-2 py-0.5 rounded-md border border-white/8"
          >
            {formatTimecode(currentFrame, project.fps)}
          </span>
          <span className="hidden md:inline text-[11px] font-mono tabular-nums text-white/45">
            {currentFrame + 1}/{project.totalFrames}
          </span>
        </div>

        {/* Center: Playback & Recording Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onStopRewind}
            className="w-9 h-9 rounded-lg text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={t.stop}
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={onTogglePlay}
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              isPlaying ? 'bg-[#ff2d6b] text-white' : 'bg-white/12 text-white hover:bg-white/20'
            }`}
            title={isPlaying ? t.pause : t.play}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button
            onClick={onToggleLoop}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isLooping ? 'text-[#ff2d6b] bg-[#ff2d6b]/15' : 'text-white/55 hover:text-white hover:bg-white/10'
            }`}
            title={t.loop}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleRecordAudio}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isRecordingAudio
                ? 'bg-rose-600 text-white animate-pulse'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title={isRecordingAudio ? t.recording : t.record}
          >
            {isRecordingAudio ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleMarkerClick}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              project.markers.some((m) => m.frame === currentFrame)
                ? 'text-amber-400 bg-amber-400/15'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
            title={t.addMarker}
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: FPS, Duration, Onion, Curve, Flipbook, Add Track */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1 bg-[#0e0e12] px-2 py-1 rounded-lg border border-white/8 text-[11px]">
            <span className="text-white/45">{t.fps}</span>
            <select
              value={project.fps}
              onChange={(e) => onChangeFps(Number(e.target.value))}
              className="bg-transparent text-white font-mono tabular-nums focus:outline-none cursor-pointer"
            >
              {[8, 12, 16, 24, 30, 60].map((v) => (
                <option key={v} value={v} className="bg-[#18181d]">
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden lg:flex items-center gap-1 bg-[#0e0e12] px-2 py-1 rounded-lg border border-white/8 text-[11px]">
            <span className="text-white/45">{t.frames}</span>
            <input
              type="number"
              min={12}
              max={600}
              value={project.totalFrames}
              onChange={(e) => onChangeTotalFrames(Math.max(12, Math.min(600, Number(e.target.value) || 48)))}
              className="w-11 bg-transparent text-white font-mono tabular-nums text-center focus:outline-none"
            />
          </div>

          <button
            onClick={onToggleOnionSkin}
            className={`h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
              project.onionSkin.enabled
                ? 'bg-[#ff2d6b]/20 text-[#ff6a96]'
                : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
            title={t.onionSkin}
          >
            <span className="w-3.5 h-3.5 rounded-full border-2 border-current inline-block opacity-80" />
          </button>

          <button
            onClick={onToggleCurveEditor}
            className="w-8 h-8 rounded-lg text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={t.curveEditor}
          >
            <MoveRight className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleFlipbook}
            className="w-8 h-8 rounded-lg text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={t.flipbook}
          >
            <Film className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleLayers}
            className="w-8 h-8 rounded-lg text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={t.layers}
          >
            <Layers className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowAddMenu((v) => !v)}
              className="w-8 h-8 rounded-lg bg-[#ff2d6b] hover:bg-[#ff457b] text-white flex items-center justify-center"
              title={t.addTrack}
            >
              <Plus className="w-4 h-4" />
            </button>
            {showAddMenu && (
              <div className="absolute bottom-10 end-0 z-50 w-44 rounded-xl bg-[#1d1d24] border border-white/12 shadow-2xl p-1.5 flex flex-col gap-0.5">
                {(['drawing', 'animation', 'video', 'audio', 'camera'] as TrackType[]).map((type) => {
                  const Icon = TRACK_ICONS[type];
                  return (
                    <button
                      key={type}
                      onClick={() => {
                        onAddTrack(type);
                        setShowAddMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-white/85 hover:bg-white/10 text-start"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#ff2d6b]" />
                      <span>{t.trackTypes[type]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Selected Cel Mini Toolbar */}
      {activeTrack && (activeTrack.type === 'drawing' || activeTrack.type === 'animation') && (
        <div className="h-7 px-3 bg-[#121216] border-b border-white/6 flex items-center justify-between text-[11px]">
          <span className="text-white/55 truncate">
            {activeTrack.name} · {activeTrack.frames.length} {t.frames}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onAddFrame(activeTrack.id)}
              className="px-2 py-0.5 rounded bg-white/8 hover:bg-white/15 text-white flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              {t.addFrame}
            </button>
            {selectedCelId && (
              <>
                <button
                  onClick={() => onMoveFrame(activeTrack.id, selectedCelId, -1)}
                  className="p-0.5 rounded bg-white/8 hover:bg-white/15 text-white"
                  title={t.moveFrameLeft}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onMoveFrame(activeTrack.id, selectedCelId, 1)}
                  className="p-0.5 rounded bg-white/8 hover:bg-white/15 text-white"
                  title={t.moveFrameRight}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDuplicateFrame(activeTrack.id, selectedCelId)}
                  className="p-0.5 rounded bg-white/8 hover:bg-white/15 text-white"
                  title={t.duplicateFrame}
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  onClick={() => {
                    onDeleteFrame(activeTrack.id, selectedCelId);
                    setSelectedCelId(null);
                  }}
                  className="p-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300"
                  title={t.deleteFrame}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Multi-Track Scrollable Timeline Body (always LTR time axis for standard editing precision) */}
      <div dir="ltr" className="flex-1 overflow-auto relative flex">
        {/* Track Headers Column */}
        <div
          className="sticky left-0 z-20 shrink-0 bg-[#141418] border-r border-white/10 flex flex-col"
          style={{ width: HEADER_WIDTH }}
        >
          {/* Ruler corner */}
          <div className="h-6 border-b border-white/8 px-2.5 flex items-center text-[10px] font-mono text-white/40 shrink-0">
            {project.fps} FPS
          </div>
          {project.tracks.map((track) => {
            const Icon = TRACK_ICONS[track.type];
            const active = track.id === activeTrackId;
            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track.id)}
                className={`h-11 px-2 border-b border-white/6 flex items-center justify-between gap-1 cursor-pointer shrink-0 transition-colors ${
                  active ? 'bg-white/10' : 'hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className="w-2.5 h-6 rounded-sm shrink-0"
                    style={{ backgroundColor: track.color }}
                  />
                  <Icon className="w-3.5 h-3.5 text-white/75 shrink-0" />
                  <span className="text-[11px] font-medium text-white truncate">
                    {track.name}
                  </span>
                </div>
                <div className="flex items-center shrink-0">
                  {track.type === 'audio' ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); onToggleTrackMute(track.id); }}
                      className="w-6 h-6 rounded flex items-center justify-center text-white/55 hover:text-white"
                      title={track.muted ? t.unmuteTrack : t.muteTrack}
                    >
                      {track.muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                    </button>
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); onToggleTrackVisibility(track.id); }}
                      className="w-6 h-6 rounded flex items-center justify-center text-white/55 hover:text-white"
                    >
                      {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-40" />}
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); onDuplicateTrack(track.id); }}
                    className="w-5 h-6 rounded flex items-center justify-center text-white/35 hover:text-white"
                    title={t.duplicate}
                  >
                    <Copy className="w-2.5 h-2.5" />
                  </button>
                  {project.tracks.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteTrack(track.id); }}
                      className="w-5 h-6 rounded flex items-center justify-center text-white/35 hover:text-rose-400"
                      title={t.delete}
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Lanes & Ruler */}
        <div className="relative flex-1 min-w-0" style={{ width: totalWidth, minWidth: totalWidth }}>
          {/* Interactive Ruler */}
          <div
            ref={rulerRef}
            className="h-6 bg-[#131317] border-b border-white/8 relative cursor-ew-resize touch-none-canvas sticky top-0 z-10"
            onPointerDown={(e) => {
              scrubbingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              seekFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (scrubbingRef.current) seekFromClientX(e.clientX);
            }}
            onPointerUp={() => { scrubbingRef.current = false; }}
          >
            {Array.from({ length: project.totalFrames }).map((_, f) => {
              const isSec = f % project.fps === 0;
              const isHalf = f % Math.max(1, Math.round(project.fps / 2)) === 0;
              return (
                <div
                  key={f}
                  className="absolute bottom-0 flex flex-col items-start pointer-events-none"
                  style={{ left: f * FRAME_WIDTH }}
                >
                  {isSec && (
                    <span className="text-[9px] font-mono tabular-nums text-white/50 -translate-y-1 pl-0.5">
                      {Math.floor(f / project.fps)}s
                    </span>
                  )}
                  <div
                    className={`w-px ${isSec ? 'h-2.5 bg-white/40' : isHalf ? 'h-2 bg-white/22' : 'h-1 bg-white/10'}`}
                  />
                </div>
              );
            })}

            {/* Markers */}
            {project.markers.map((mk) => (
              <div
                key={mk.id}
                onClick={(e) => { e.stopPropagation(); onSeekFrame(mk.frame); }}
                className="absolute top-0 w-3 h-3 rounded-sm -translate-x-1/2 cursor-pointer flex items-center justify-center"
                style={{ left: mk.frame * FRAME_WIDTH, backgroundColor: mk.color }}
                title={`${mk.label} (f${mk.frame})`}
              >
                <Flag className="w-2 h-2 text-black" />
              </div>
            ))}
          </div>

          {/* Track Lanes */}
          {project.tracks.map((track) => {
            const active = track.id === activeTrackId;
            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track.id)}
                className={`h-11 border-b border-white/6 relative transition-colors ${
                  active ? 'bg-white/[0.04]' : ''
                }`}
              >
                {/* Cel Frames */}
                {track.frames.map((cel) => {
                  const isSel = selectedCelId === cel.id;
                  return (
                    <div
                      key={cel.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTrack(track.id);
                        setSelectedCelId(cel.id);
                        onSeekFrame(cel.startFrame);
                      }}
                      className={`absolute top-1 bottom-1 rounded-md overflow-hidden border transition-colors cursor-pointer flex items-center ${
                        isSel
                          ? 'border-[#ff2d6b] ring-1 ring-[#ff2d6b]'
                          : 'border-white/15 hover:border-white/35'
                      }`}
                      style={{
                        left: cel.startFrame * FRAME_WIDTH + 1,
                        width: Math.max(FRAME_WIDTH - 2, cel.duration * FRAME_WIDTH - 2),
                        backgroundColor: `${track.color}22`,
                      }}
                    >
                      {cel.thumbnail && (
                        <img
                          src={cel.thumbnail}
                          alt=""
                          className="h-full w-full object-cover opacity-85 pointer-events-none"
                        />
                      )}
                      <span
                        className="absolute bottom-0 inset-x-0 h-1"
                        style={{ backgroundColor: track.color }}
                      />
                    </div>
                  );
                })}

                {/* Audio Waveform Clips */}
                {track.audioClips.map((clip) => (
                  <div
                    key={clip.id}
                    className="absolute top-1 bottom-1 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-1 flex items-center gap-[2px] overflow-hidden"
                    style={{
                      left: clip.startFrame * FRAME_WIDTH + 1,
                      width: Math.max(FRAME_WIDTH, clip.durationFrames * FRAME_WIDTH - 2),
                    }}
                    title={clip.name}
                  >
                    {clip.peaks.map((pk, idx) => (
                      <div
                        key={idx}
                        className="w-[2px] bg-emerald-300/85 rounded-full shrink-0"
                        style={{ height: `${Math.max(12, pk * 88)}%` }}
                      />
                    ))}
                  </div>
                ))}

                {/* Video Clips */}
                {track.videoClips.map((clip) => (
                  <div
                    key={clip.id}
                    className="absolute top-1 bottom-1 rounded-md border border-sky-400/50 bg-sky-500/20 px-2 flex items-center gap-1.5 overflow-hidden text-[10px] text-sky-100"
                    style={{
                      left: clip.startFrame * FRAME_WIDTH + 1,
                      width: Math.max(FRAME_WIDTH * 2, clip.durationFrames * FRAME_WIDTH - 2),
                    }}
                  >
                    <Film className="w-3 h-3 shrink-0" />
                    <span className="truncate">{clip.name}</span>
                  </div>
                ))}

                {/* Keyframe Diamonds */}
                {Array.from(new Set(track.keyframes.map((k) => k.frame))).map((kfFrame) => (
                  <button
                    key={kfFrame}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTrack(track.id);
                      onSeekFrame(kfFrame);
                      onToggleCurveEditor();
                    }}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 flex items-center justify-center text-[#fbbf24] hover:scale-125 transition-transform z-10"
                    style={{ left: kfFrame * FRAME_WIDTH }}
                    title={`Keyframe f${kfFrame}`}
                  >
                    <Diamond className="w-3 h-3 fill-[#fbbf24]" />
                  </button>
                ))}
              </div>
            );
          })}

          {/* Coral Playhead Scrubber Line + Clapperboard Handle */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-[#ff2d6b] pointer-events-none z-20"
            style={{ left: currentFrame * FRAME_WIDTH }}
          >
            <div className="absolute -top-0.5 -translate-x-1/2 w-6 h-6 rounded-full bg-[#ff2d6b] shadow-lg flex items-center justify-center">
              <Clapperboard className="w-3 h-3 text-white" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
