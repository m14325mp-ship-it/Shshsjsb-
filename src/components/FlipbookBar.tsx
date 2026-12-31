import React from 'react';
import { Film, Plus, X } from 'lucide-react';
import type { Language, TimelineTrack } from '../types/studio';
import { getDict } from '../engines/i18n';

interface FlipbookBarProps {
  lang: Language;
  track: TimelineTrack;
  currentFrame: number;
  onSelectFrame: (startFrame: number) => void;
  onAddFrame: () => void;
  onClose: () => void;
}

export const FlipbookBar: React.FC<FlipbookBarProps> = ({
  lang,
  track,
  currentFrame,
  onSelectFrame,
  onAddFrame,
  onClose,
}) => {
  const t = getDict(lang);

  return (
    <div className="fixed bottom-64 start-14 sm:start-20 z-30 max-w-[min(86vw,380px)] rounded-2xl bg-[#18181e]/95 backdrop-blur-xl border border-white/12 shadow-2xl p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Film className="w-3.5 h-3.5 text-[#ff2d6b]" />
          <span>{t.flipbook}</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-md text-white/55 hover:text-white hover:bg-white/10 flex items-center justify-center"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {track.frames.map((cel, idx) => {
          const isCurrent =
            currentFrame >= cel.startFrame && currentFrame < cel.startFrame + cel.duration;
          return (
            <button
              key={cel.id}
              onClick={() => onSelectFrame(cel.startFrame)}
              className={`w-20 h-12 rounded-lg overflow-hidden shrink-0 border-2 studio-checkerboard relative transition-transform ${
                isCurrent ? 'border-[#ff2d6b] scale-105' : 'border-white/15 hover:border-white/40'
              }`}
            >
              {cel.thumbnail && (
                <img
                  src={cel.thumbnail}
                  alt={`Frame ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
              )}
              <span className="absolute bottom-0.5 end-1 text-[9px] font-mono text-white/80 drop-shadow">
                {idx + 1}
              </span>
            </button>
          );
        })}
        <button
          onClick={onAddFrame}
          className="w-12 h-12 rounded-lg border border-dashed border-white/25 hover:border-[#ff2d6b] text-white/70 hover:text-white flex items-center justify-center shrink-0"
          title={t.addFrame}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
