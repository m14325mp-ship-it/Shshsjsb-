import React, { useState } from 'react';
import {
  Check,
  Eraser,
  GripVertical,
  Lock,
  Merge,
  Plus,
  Unlock,
  X,
} from 'lucide-react';
import type { Language, Layer, TimelineTrack } from '../types/studio';
import { getDict } from '../engines/i18n';

interface LayersPanelProps {
  lang: Language;
  layers: Layer[];
  tracks: TimelineTrack[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMergeDown: (id: string) => void;
  onMoveLayerIndex: (fromIdx: number, toIdx: number) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onUpdateOpacity: (id: string, opacity: number) => void;
  onUpdateBlendMode: (id: string, mode: GlobalCompositeOperation) => void;
  onRenameLayer: (id: string, name: string) => void;
  onClearLayer: (id: string) => void;
  onClose: () => void;
}

const BLEND_MODES: { value: GlobalCompositeOperation; short: string; label: string }[] = [
  { value: 'source-over', short: 'N', label: 'Normal' },
  { value: 'multiply', short: 'M', label: 'Multiply' },
  { value: 'screen', short: 'S', label: 'Screen' },
  { value: 'overlay', short: 'O', label: 'Overlay' },
  { value: 'darken', short: 'D', label: 'Darken' },
  { value: 'lighten', short: 'L', label: 'Lighten' },
];

export const LayersPanel: React.FC<LayersPanelProps> = ({
  lang,
  layers,
  tracks,
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onMergeDown,
  onMoveLayerIndex,
  onToggleVisibility,
  onToggleLock,
  onUpdateOpacity,
  onUpdateBlendMode,
  onRenameLayer,
  onClearLayer,
  onClose,
}) => {
  const t = getDict(lang);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Display top-most layer first
  const reversed = [...layers].reverse();
  const activeLayer = layers.find((l) => l.id === activeLayerId);
  const activeIndex = layers.findIndex((l) => l.id === activeLayerId);
  const canMergeDown = activeIndex > 0;

  const getBlendShort = (mode: GlobalCompositeOperation) =>
    BLEND_MODES.find((m) => m.value === mode)?.short ?? 'N';

  return (
    <aside className="fixed sm:static top-14 end-3 sm:end-auto z-40 w-[min(90vw,288px)] max-h-[72vh] sm:max-h-none sm:h-full rounded-2xl sm:rounded-none bg-[#17171c]/98 backdrop-blur-xl sm:border-s border border-white/10 sm:border-y-0 sm:border-e-0 shadow-2xl sm:shadow-none flex flex-col shrink-0 overflow-hidden">
      {/* Procreate Dreams Drawing Layers Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t.layers}</h2>
          <span className="text-[11px] font-mono tabular-nums text-white/40">
            {layers.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onAddLayer}
            className="w-8 h-8 rounded-lg hover:bg-white/10 text-white flex items-center justify-center transition-colors"
            title={t.newLayer}
            aria-label={t.newLayer}
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-white/55 hover:text-white hover:bg-white/10 flex items-center justify-center"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Procreate Dreams Top Action Strip for Active Layer (Blend/Visible | Duplicate | Delete) */}
      {activeLayer && (
        <div className="p-2 border-b border-white/8 flex flex-col gap-2 bg-[#141418]">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => onToggleVisibility(activeLayer.id)}
              className="h-10 rounded-xl bg-[#ff2d6b] hover:bg-[#ff4279] text-white flex items-center justify-center gap-2 text-xs font-bold transition-colors"
              title={activeLayer.visible ? t.hideLayer : t.showLayer}
            >
              <span>{getBlendShort(activeLayer.blendMode)}</span>
              <span className={`w-4 h-4 rounded flex items-center justify-center border ${
                activeLayer.visible ? 'bg-white border-white text-[#ff2d6b]' : 'border-white/70 bg-transparent'
              }`}>
                {activeLayer.visible && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
            </button>

            <button
              onClick={() => onDuplicateLayer(activeLayer.id)}
              className="h-10 rounded-xl bg-[#26262e] hover:bg-[#31313c] text-white/90 text-xs font-medium transition-colors"
            >
              {t.duplicate}
            </button>

            <button
              onClick={() => onDeleteLayer(activeLayer.id)}
              className="h-10 rounded-xl bg-[#26262e] hover:bg-rose-500/25 hover:text-rose-200 text-white/90 text-xs font-medium transition-colors"
            >
              {t.delete}
            </button>
          </div>

          {/* Opacity, Blend Mode, Lock, Merge & Clear controls */}
          <div className="px-1 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-white/60">
              <span>{t.layerOpacity}</span>
              <span className="font-mono tabular-nums text-white/85">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={activeLayer.opacity}
              onChange={(e) => onUpdateOpacity(activeLayer.id, Number(e.target.value))}
              className="w-full studio-slider"
            />
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <select
                value={activeLayer.blendMode}
                onChange={(e) =>
                  onUpdateBlendMode(activeLayer.id, e.target.value as GlobalCompositeOperation)
                }
                className="flex-1 bg-[#212128] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#ff2d6b]"
              >
                {BLEND_MODES.map((m) => (
                  <option key={m.value} value={m.value} className="bg-[#18181d]">
                    {m.label} ({m.short})
                  </option>
                ))}
              </select>
              <button
                onClick={() => onToggleLock(activeLayer.id)}
                className={`w-8 h-7 rounded-lg flex items-center justify-center ${
                  activeLayer.locked
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'bg-[#212128] text-white/65 hover:text-white'
                }`}
                title={activeLayer.locked ? t.unlockLayer : t.lockLayer}
              >
                {activeLayer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                disabled={!canMergeDown}
                onClick={() => onMergeDown(activeLayer.id)}
                className="w-8 h-7 rounded-lg bg-[#212128] text-white/65 hover:text-white flex items-center justify-center disabled:opacity-30"
                title={t.mergeDown}
              >
                <Merge className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onClearLayer(activeLayer.id)}
                className="w-8 h-7 rounded-lg bg-[#212128] text-white/65 hover:text-white flex items-center justify-center"
                title={t.clearLayer}
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draggable Layer Stack Rows (Procreate Dreams clean style) */}
      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
        {reversed.length === 0 ? (
          <div className="py-10 text-center text-xs text-white/40">{t.noLayers}</div>
        ) : (
          reversed.map((layer, revIdx) => {
            const realIdx = layers.length - 1 - revIdx;
            const active = layer.id === activeLayerId;
            const isDropTarget = dragOverIdx === realIdx && dragFromIdx !== null && dragFromIdx !== realIdx;
            const track = tracks.find((tr) => tr.id === layer.trackId);

            return (
              <div
                key={layer.id}
                draggable
                onDragStart={() => setDragFromIdx(realIdx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIdx !== realIdx) setDragOverIdx(realIdx);
                }}
                onDragLeave={() => {
                  if (dragOverIdx === realIdx) setDragOverIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFromIdx !== null && dragFromIdx !== realIdx) {
                    onMoveLayerIndex(dragFromIdx, realIdx);
                  }
                  setDragFromIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragFromIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={() => onSelectLayer(layer.id)}
                className={`rounded-xl px-2 py-2 flex items-center gap-2.5 cursor-pointer transition-colors relative border ${
                  isDropTarget
                    ? 'border-t-2 border-t-[#ff2d6b] border-white/10 bg-white/10'
                    : active
                    ? 'bg-[#2a2a33] border-[#ff2d6b]/65'
                    : 'bg-transparent border-transparent hover:bg-white/[0.06]'
                }`}
              >
                <GripVertical className="w-3.5 h-3.5 text-white/30 cursor-grab shrink-0" />

                {/* Clean Thumbnail */}
                <div className="w-11 h-9 rounded-lg studio-checkerboard border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                  {layer.imageDataUrl ? (
                    <img
                      src={layer.imageDataUrl}
                      alt={layer.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  )}
                </div>

                {/* Name + quiet track link */}
                <div className="flex-1 min-w-0">
                  {editingId === layer.id ? (
                    <input
                      autoFocus
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={() => {
                        if (draftName.trim()) onRenameLayer(layer.id, draftName.trim());
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (draftName.trim()) onRenameLayer(layer.id, draftName.trim());
                          setEditingId(null);
                        }
                      }}
                      className="w-full bg-[#0e0e11] border border-[#ff2d6b] rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                    />
                  ) : (
                    <div
                      className="text-xs font-medium text-white truncate"
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(layer.id);
                        setDraftName(layer.name);
                      }}
                    >
                      {layer.name}
                    </div>
                  )}
                  <div className="text-[10px] text-white/40 truncate">
                    {track ? track.name : t.syncedTrack}
                  </div>
                </div>

                {/* Right Blend Short Letter & Visibility Checkbox (Image 3 style) */}
                <div className="flex items-center gap-2 shrink-0">
                  {layer.locked && <Lock className="w-3 h-3 text-amber-400" />}
                  <span className="text-[11px] font-mono text-white/55">
                    {getBlendShort(layer.blendMode)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisibility(layer.id);
                    }}
                    className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                      layer.visible
                        ? 'bg-white/90 border-white/90 text-[#141418]'
                        : 'border-white/35 bg-transparent'
                    }`}
                    aria-label={layer.visible ? t.hideLayer : t.showLayer}
                  >
                    {layer.visible && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
