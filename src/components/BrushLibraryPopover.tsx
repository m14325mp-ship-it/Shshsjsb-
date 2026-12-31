import React, { useEffect, useRef, useState } from 'react';
import { Brush, Feather, Paintbrush, Pencil, Sparkles, X } from 'lucide-react';
import type { BrushCategory, BrushPreset, Language } from '../types/studio';
import { BRUSH_PRESETS, drawBrushPreview } from '../engines/drawingEngine';
import { getDict } from '../engines/i18n';

interface BrushStrokeCanvasProps {
  brush: BrushPreset;
}

const BrushStrokeCanvas: React.FC<BrushStrokeCanvasProps> = ({ brush }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) {
      drawBrushPreview(ref.current, brush);
    }
  }, [brush]);
  return <canvas ref={ref} width={220} height={42} className="w-full h-10 block" />;
};

interface BrushLibraryPopoverProps {
  lang: Language;
  activeBrushId: string;
  onSelectBrush: (brush: BrushPreset) => void;
  onClose: () => void;
}

const CATEGORIES: { id: BrushCategory; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'drawing', icon: Pencil },
  { id: 'inking', icon: Feather },
  { id: 'painting', icon: Paintbrush },
  { id: 'airbrush', icon: Sparkles },
  { id: 'textures', icon: Brush },
];

export const BrushLibraryPopover: React.FC<BrushLibraryPopoverProps> = ({
  lang,
  activeBrushId,
  onSelectBrush,
  onClose,
}) => {
  const t = getDict(lang);
  const currentBrush = BRUSH_PRESETS.find((b) => b.id === activeBrushId) || BRUSH_PRESETS[0];
  const [category, setCategory] = useState<BrushCategory>(currentBrush.category);

  const visibleBrushes = BRUSH_PRESETS.filter(
    (b) => b.category === category && b.baseTool !== 'eraser'
  );

  return (
    <div
      className="fixed sm:absolute top-14 end-3 z-50 w-[min(94vw,430px)] rounded-2xl bg-[#1a1a1f]/98 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <span className="text-sm font-semibold text-white">{t.brushes}</span>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex min-h-[290px] max-h-[60vh]">
        {/* Category column */}
        <div className="w-[136px] shrink-0 bg-[#141418] border-e border-white/8 p-2 flex flex-col gap-1 overflow-y-auto">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ff2d6b] text-white'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.brushCategories[cat.id]}</span>
              </button>
            );
          })}
        </div>

        {/* Live rendered stroke previews */}
        <div className="flex-1 p-2.5 flex flex-col gap-2 overflow-y-auto">
          {visibleBrushes.map((brush) => {
            const active = brush.id === activeBrushId;
            return (
              <button
                key={brush.id}
                onClick={() => {
                  onSelectBrush(brush);
                  onClose();
                }}
                className={`w-full rounded-xl p-2.5 text-start transition-colors flex flex-col gap-1 border ${
                  active
                    ? 'bg-[#ff2d6b]/20 border-[#ff2d6b]'
                    : 'bg-[#222228]/70 border-transparent hover:bg-[#2a2a32]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">
                    {lang === 'ar' ? brush.nameAr : brush.nameEn}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-white/50">
                    {brush.defaultSize}px
                  </span>
                </div>
                <BrushStrokeCanvas brush={brush} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
