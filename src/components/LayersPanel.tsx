import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  Layers as LayersIcon,
  Lock,
  Merge,
  Plus,
  Trash2,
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
  onReorderLayer: (id: string, dir: 'up' | 'down') => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onUpdateOpacity: (id: string, opacity: number) => void;
  onUpdateBlendMode: (id: string, mode: GlobalCompositeOperation) => void;
  onRenameLayer: (id: string, name: string) => void;
  onClearLayer: (id: string) => void;
  onClose: () => void;
}

const BLEND_MODES: GlobalCompositeOperation[] = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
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
  onReorderLayer,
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

  // Show top-most layers first
  const reversed = [...layers].reverse();
  const activeLayer = layers.find((l) => l.id === activeLayerId);

  return (
    <aside className="w-[272px] sm:w-[290px] h-full bg-[#141418]/98 border-x border-white/10 flex flex-col shrink-0 z-30">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <LayersIcon className="w-4 h-4 text-[#ff2d6b]" />
          <h2 className="text-sm font-semibold text-white">{t.layers}</h2>
          <span className="text-[11px] font-mono tabular-nums text-white/45">
            {layers.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onAddLayer}
            className="w-8 h-8 rounded-lg bg-[#ff2d6b] hover:bg-[#ff4279] text-white flex items-center justify-center transition-colors"
            title={t.newLayer}
            aria-label={t.newLayer}
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active Layer Opacity & Blend Mode */}
      {activeLayer && (
        <div className="px-3.5 py-2.5 border-b border-white/8 bg-[#19191f] flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] text-white/70">
            <span>{t.layerOpacity}</span>
            <span className="font-mono tabular-nums">{Math.round(activeLayer.opacity * 100)}%</span>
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
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-white/60">{t.blendMode}</span>
            <select
              value={activeLayer.blendMode}
              onChange={(e) =>
                onUpdateBlendMode(activeLayer.id, e.target.value as GlobalCompositeOperation)
              }
              className="bg-[#101014] border border-white/12 rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#ff2d6b]"
            >
              {BLEND_MODES.map((m) => (
                <option key={m} value={m}>
                  {m === 'source-over' ? 'Normal' : m}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1.5">
        {reversed.length === 0 ? (
          <div className="py-10 text-center text-xs text-white/40">{t.noLayers}</div>
        ) : (
          reversed.map((layer, revIdx) => {
            const active = layer.id === activeLayerId;
            const track = tracks.find((tr) => tr.id === layer.trackId);
            const canMoveUp = revIdx > 0;
            const canMoveDown = revIdx < reversed.length - 1;

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`rounded-xl p-2 transition-colors border cursor-pointer flex flex-col gap-1.5 ${
                  active
                    ? 'bg-[#ff2d6b]/18 border-[#ff2d6b]'
                    : 'bg-[#1c1c22] border-white/6 hover:bg-[#24242b]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {/* Thumbnail */}
                  <div className="w-11 h-7 rounded-md studio-checkerboard border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                    {layer.imageDataUrl ? (
                      <img
                        src={layer.imageDataUrl}
                        alt={layer.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-white/15" />
                    )}
                  </div>

                  {/* Name & Track Link */}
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
                    <div className="text-[10px] text-white/45 flex items-center gap-1.5 truncate">
                      <span>{track ? track.name : t.syncedTrack}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {Math.round(layer.opacity * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Quick Visibility & Lock */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(layer.id);
                    }}
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      layer.locked
                        ? 'text-amber-400 bg-amber-400/15'
                        : 'text-white/45 hover:text-white hover:bg-white/10'
                    }`}
                    title={layer.locked ? t.unlockLayer : t.lockLayer}
                  >
                    {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisibility(layer.id);
                    }}
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      layer.visible
                        ? 'text-white/80 hover:bg-white/10'
                        : 'text-white/30 hover:text-white/60'
                    }`}
                    title={layer.visible ? t.hideLayer : t.showLayer}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Action strip on active layer */}
                {active && (
                  <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                    <div className="flex items-center gap-0.5">
                      <button
                        disabled={!canMoveUp}
                        onClick={(e) => { e.stopPropagation(); onReorderLayer(layer.id, 'up'); }}
                        className="w-7 h-7 rounded flex items-center justify-center text-white/70 hover:bg-white/10 disabled:opacity-25"
                        title={t.moveUp}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={!canMoveDown}
                        onClick={(e) => { e.stopPropagation(); onReorderLayer(layer.id, 'down'); }}
                        className="w-7 h-7 rounded flex items-center justify-center text-white/70 hover:bg-white/10 disabled:opacity-25"
                        title={t.moveDown}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); onDuplicateLayer(layer.id); }}
                        className="w-7 h-7 rounded flex items-center justify-center text-white/70 hover:bg-white/10"
                        title={t.duplicate}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={!canMoveDown}
                        onClick={(e) => { e.stopPropagation(); onMergeDown(layer.id); }}
                        className="w-7 h-7 rounded flex items-center justify-center text-white/70 hover:bg-white/10 disabled:opacity-25"
                        title={t.mergeDown}
                      >
                        <Merge className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); onClearLayer(layer.id); }}
                        className="w-7 h-7 rounded flex items-center justify-center text-white/70 hover:bg-white/10"
                        title={t.clearLayer}
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteLayer(layer.id); }}
                      className="w-7 h-7 rounded flex items-center justify-center text-rose-400 hover:bg-rose-500/20"
                      title={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
