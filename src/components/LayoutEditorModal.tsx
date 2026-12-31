import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  GripVertical,
  LayoutTemplate,
  RotateCcw,
  Save,
  SquareDashed,
  Trash2,
  Ungroup,
  X,
} from 'lucide-react';
import type { Language, LayoutPreset, PanelId, ToolSlot } from '../types/studio';
import {
  addEmptyToolSlot,
  groupTwoToolSlots,
  removeEmptyToolSlot,
  reorderToolSlots,
  ungroupToolSlot,
} from '../engines/layoutEngine';
import { getDict } from '../engines/i18n';

interface LayoutEditorModalProps {
  lang: Language;
  layout: LayoutPreset;
  savedLayouts: LayoutPreset[];
  onApplyLayout: (layout: LayoutPreset) => void;
  onSavePreset: (name: string, layout: LayoutPreset) => void;
  onDeletePreset: (presetId: string) => void;
  onRestoreDefault: () => void;
  onClose: () => void;
}

export const LayoutEditorModal: React.FC<LayoutEditorModalProps> = ({
  lang,
  layout,
  savedLayouts,
  onApplyLayout,
  onSavePreset,
  onDeletePreset,
  onRestoreDefault,
  onClose,
}) => {
  const t = getDict(lang);
  const [presetName, setPresetName] = useState('');
  const [selectedForGroup, setSelectedForGroup] = useState<number[]>([]);
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const update = (next: LayoutPreset) => onApplyLayout(next);

  const toggleGroupPick = (idx: number) => {
    setSelectedForGroup((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].slice(-2)
    );
  };

  const handleGroup = () => {
    if (selectedForGroup.length < 2) return;
    const [a, b] = selectedForGroup;
    const nextSlots = groupTwoToolSlots(
      layout.toolSlots,
      a,
      b,
      lang === 'ar' ? 'مجموعة' : 'Group'
    );
    update({ ...layout, toolSlots: nextSlots });
    setSelectedForGroup([]);
  };

  const renderSlotLabel = (slot: ToolSlot) => {
    if (slot.kind === 'empty') return lang === 'ar' ? 'خانة فارغة' : 'Empty Slot';
    if (slot.kind === 'group') {
      return `${slot.name} (${slot.tools.map((id) => t.tools[id]).join(' / ')})`;
    }
    return t.tools[slot.tool];
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] rounded-2xl bg-[#16161b] border border-white/12 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LayoutTemplate className="w-5 h-5 text-[#ff2d6b]" />
            <h2 className="text-base font-semibold text-white">{t.layoutEditorTitle}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {/* Lock constraint rule note */}
          <p className="text-xs text-white/60 bg-white/5 border border-white/8 rounded-xl px-3.5 py-2.5">
            {t.layoutRuleNote}
          </p>

          {/* Timeline Position (Top / Bottom ONLY) & Panel Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#1d1d24] rounded-xl p-3.5 border border-white/6 flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-white">{t.timelinePosition}</span>
              <div className="flex gap-1.5">
                {(['bottom', 'top'] as const).map((pos) => (
                  <button
                    key={pos}
                    onClick={() => update({ ...layout, timelinePosition: pos })}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                      layout.timelinePosition === pos
                        ? 'bg-[#ff2d6b] text-white'
                        : 'bg-[#121216] text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {pos === 'bottom' ? t.bottom : t.top}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#1d1d24] rounded-xl p-3.5 border border-white/6 flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-white">{t.panelsVisibility}</span>
              <div className="flex flex-wrap gap-1.5">
                {(['layers', 'timeline', 'flipbook'] as PanelId[]).map((pid) => {
                  const visible = layout.visiblePanels[pid];
                  return (
                    <button
                      key={pid}
                      onClick={() =>
                        update({
                          ...layout,
                          visiblePanels: { ...layout.visiblePanels, [pid]: !visible },
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        visible ? 'bg-white/18 text-white' : 'bg-[#121216] text-white/45'
                      }`}
                    >
                      {t[pid]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Drag-and-Drop Tool Slots Reorder / Grouping / Empty Slots */}
          <div className="bg-[#1d1d24] rounded-xl p-3.5 border border-white/6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">{t.toolSlots}</span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={selectedForGroup.length < 2}
                  onClick={handleGroup}
                  className="px-2.5 py-1.5 rounded-lg bg-[#ff2d6b] text-white text-[11px] font-medium flex items-center gap-1 disabled:opacity-35"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  {t.createGroup}
                </button>
                <button
                  onClick={() =>
                    update({ ...layout, toolSlots: addEmptyToolSlot(layout.toolSlots) })
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-white text-[11px] font-medium flex items-center gap-1"
                >
                  <SquareDashed className="w-3.5 h-3.5" />
                  {t.addEmptySlot}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
              {layout.toolSlots.map((slot, idx) => {
                const picked = selectedForGroup.includes(idx);
                const isDropTarget = dragOverIdx === idx && dragFromIdx !== null && dragFromIdx !== idx;
                return (
                  <div
                    key={slot.id}
                    draggable
                    onDragStart={() => setDragFromIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIdx !== idx) setDragOverIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverIdx === idx) setDragOverIdx(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragFromIdx !== null && dragFromIdx !== idx) {
                        update({ ...layout, toolSlots: reorderToolSlots(layout.toolSlots, dragFromIdx, idx) });
                      }
                      setDragFromIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragFromIdx(null);
                      setDragOverIdx(null);
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors ${
                      isDropTarget
                        ? 'border-t-2 border-t-[#ff2d6b] bg-white/10 border-white/10'
                        : picked
                        ? 'bg-[#ff2d6b]/20 border-[#ff2d6b]'
                        : 'bg-[#121216] border-white/6'
                    }`}
                  >
                    <button
                      onClick={() => slot.kind !== 'empty' && toggleGroupPick(idx)}
                      className="flex items-center gap-2 text-start flex-1 min-w-0"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-white/35 cursor-grab shrink-0" />
                      <span className="truncate text-white/90">{renderSlotLabel(slot)}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        disabled={idx === 0}
                        onClick={() =>
                          update({ ...layout, toolSlots: reorderToolSlots(layout.toolSlots, idx, idx - 1) })
                        }
                        className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center disabled:opacity-25"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={idx === layout.toolSlots.length - 1}
                        onClick={() =>
                          update({ ...layout, toolSlots: reorderToolSlots(layout.toolSlots, idx, idx + 1) })
                        }
                        className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center disabled:opacity-25"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {slot.kind === 'group' && (
                        <button
                          onClick={() =>
                            update({ ...layout, toolSlots: ungroupToolSlot(layout.toolSlots, idx) })
                          }
                          className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center"
                          title={t.ungroup}
                        >
                          <Ungroup className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {slot.kind === 'empty' && (
                        <button
                          onClick={() =>
                            update({ ...layout, toolSlots: removeEmptyToolSlot(layout.toolSlots, idx) })
                          }
                          className="w-7 h-7 rounded bg-rose-500/20 text-rose-300 flex items-center justify-center"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Save & Load Named Presets */}
          <div className="bg-[#1d1d24] rounded-xl p-3.5 border border-white/6 flex flex-col gap-3">
            <span className="text-xs font-semibold text-white">{t.savedLayouts}</span>
            <div className="flex gap-2">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={t.layoutNamePlaceholder}
                className="flex-1 bg-[#121216] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff2d6b]"
              />
              <button
                onClick={() => {
                  const name = presetName.trim() || `${lang === 'ar' ? 'تخطيط' : 'Layout'} ${savedLayouts.length + 1}`;
                  onSavePreset(name, layout);
                  setPresetName('');
                }}
                className="px-3.5 py-2 rounded-lg bg-[#ff2d6b] hover:bg-[#ff457b] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {t.saveLayoutPreset}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {savedLayouts.map((preset) => (
                <div
                  key={preset.id}
                  className={`flex items-center gap-1 border rounded-lg px-2.5 py-1.5 text-xs ${
                    preset.id === layout.id
                      ? 'bg-[#ff2d6b]/20 border-[#ff2d6b]'
                      : 'bg-[#121216] border-white/10'
                  }`}
                >
                  <button
                    onClick={() => onApplyLayout(preset)}
                    className="text-white/90 hover:text-white"
                  >
                    {preset.name}
                  </button>
                  {preset.id !== 'default' && (
                    <button
                      onClick={() => onDeletePreset(preset.id)}
                      className="text-rose-400 hover:text-rose-300 ms-1"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-white/10 bg-[#121216] flex items-center justify-between">
          <button
            onClick={onRestoreDefault}
            className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.restoreDefault}
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#ff2d6b] hover:bg-[#ff457b] text-xs font-semibold text-white"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};
