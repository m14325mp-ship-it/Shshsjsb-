import type { LayoutPreset, StudioProject, TimelineTrack, ToolSlot } from '../types/studio';

export const DEFAULT_TOOL_SLOTS: ToolSlot[] = [
  { id: 'slot_pencil', kind: 'tool', tool: 'pencil' },
  { id: 'slot_ink', kind: 'tool', tool: 'ink' },
  { id: 'slot_paint', kind: 'tool', tool: 'paint' },
  { id: 'slot_eraser', kind: 'tool', tool: 'eraser' },
  { id: 'slot_bucket', kind: 'tool', tool: 'bucket' },
  { id: 'slot_shape', kind: 'tool', tool: 'shape' },
  { id: 'slot_text', kind: 'tool', tool: 'text' },
  { id: 'slot_select', kind: 'tool', tool: 'select' },
  { id: 'slot_move', kind: 'tool', tool: 'move' },
  { id: 'slot_zoom', kind: 'tool', tool: 'zoom' },
  { id: 'slot_eyedropper', kind: 'tool', tool: 'eyedropper' },
  { id: 'slot_bone', kind: 'tool', tool: 'bone' },
];

export function createDefaultLayoutPreset(): LayoutPreset {
  return {
    id: 'default',
    name: 'Default / الافتراضي',
    timelinePosition: 'bottom',
    panelOrder: ['layers', 'inspector'],
    visiblePanels: {
      layers: false,
      timeline: true,
      inspector: false,
      flipbook: false,
    },
    toolSlots: DEFAULT_TOOL_SLOTS.map((s) => ({ ...s })),
  };
}

export function reorderToolSlots(slots: ToolSlot[], fromIdx: number, toIdx: number): ToolSlot[] {
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= slots.length || toIdx >= slots.length) return slots;
  const next = [...slots];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function groupTwoToolSlots(slots: ToolSlot[], indexA: number, indexB: number, groupName: string): ToolSlot[] {
  if (indexA === indexB || indexA < 0 || indexB < 0 || indexA >= slots.length || indexB >= slots.length) {
    return slots;
  }
  const slotA = slots[indexA];
  const slotB = slots[indexB];
  const toolsA = slotA.kind === 'tool' ? [slotA.tool] : slotA.kind === 'group' ? slotA.tools : [];
  const toolsB = slotB.kind === 'tool' ? [slotB.tool] : slotB.kind === 'group' ? slotB.tools : [];
  const merged = Array.from(new Set([...toolsA, ...toolsB]));
  if (merged.length < 2) return slots;

  const targetIdx = Math.min(indexA, indexB);
  const removeIdx = Math.max(indexA, indexB);
  const next = [...slots];
  next[targetIdx] = {
    id: `grp_${Date.now().toString(36)}`,
    kind: 'group',
    name: groupName || 'Group',
    tools: merged,
  };
  next.splice(removeIdx, 1);
  return next;
}

export function ungroupToolSlot(slots: ToolSlot[], index: number): ToolSlot[] {
  const slot = slots[index];
  if (!slot || slot.kind !== 'group') return slots;
  const expanded: ToolSlot[] = slot.tools.map((t, i) => ({
    id: `slot_${t}_${Date.now().toString(36)}_${i}`,
    kind: 'tool',
    tool: t,
  }));
  const next = [...slots];
  next.splice(index, 1, ...expanded);
  return next;
}

export function addEmptyToolSlot(slots: ToolSlot[]): ToolSlot[] {
  return [...slots, { id: `empty_${Date.now().toString(36)}`, kind: 'empty' }];
}

export function removeEmptyToolSlot(slots: ToolSlot[], index: number): ToolSlot[] {
  if (slots[index]?.kind !== 'empty') return slots;
  return slots.filter((_, i) => i !== index);
}

/**
 * Helper to ensure a project keeps its core layout integrity.
 */
export function ensureSyncedTrackLayers(project: StudioProject): StudioProject {
  const nextTracks: TimelineTrack[] = project.tracks.map((track) => ({
    ...track,
    layerIds: track.layerIds.filter((lid) => project.layers.some((l) => l.id === lid)),
  }));
  return { ...project, tracks: nextTracks };
}
