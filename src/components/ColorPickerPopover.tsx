import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Language } from '../types/studio';
import { getDict } from '../engines/i18n';
import { hexToRgb, rgbToHex } from '../engines/drawingEngine';

interface ColorPickerPopoverProps {
  lang: Language;
  color: string;
  backgroundColor: string;
  swatches: string[];
  onChangeColor: (hex: string) => void;
  onChangeBackground: (hex: string) => void;
  onAddSwatch: (hex: string) => void;
  onClose: () => void;
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  return { h: h * 360, s, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  lang,
  color,
  backgroundColor,
  swatches,
  onChangeColor,
  onChangeBackground,
  onAddSwatch,
  onClose,
}) => {
  const t = getDict(lang);
  const initialRgb = hexToRgb(color);
  const initialHsv = rgbToHsv(initialRgb.r, initialRgb.g, initialRgb.b);

  const [hue, setHue] = useState(initialHsv.h);
  const [sat, setSat] = useState(initialHsv.s);
  const [val, setVal] = useState(initialHsv.v);
  const [hexInput, setHexInput] = useState(color);
  const [target, setTarget] = useState<'brush' | 'bg'>('brush');
  const squareRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setHexInput(target === 'brush' ? color : backgroundColor);
  }, [color, backgroundColor, target]);

  const applyHsv = (nh: number, ns: number, nv: number) => {
    setHue(nh);
    setSat(ns);
    setVal(nv);
    const hex = hsvToHex(nh, ns, nv);
    setHexInput(hex);
    if (target === 'brush') onChangeColor(hex);
    else onChangeBackground(hex);
  };

  const handleSquarePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = squareRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ns = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const nv = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    applyHsv(hue, ns, nv);
  };

  return (
    <div
      className="fixed sm:absolute top-14 end-3 z-50 w-[min(92vw,300px)] rounded-2xl bg-[#1a1a1f]/98 backdrop-blur-xl border border-white/10 shadow-2xl p-4 flex flex-col gap-3.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">{t.colorPalette}</span>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Brush vs Canvas Background */}
      <div className="flex items-center gap-1 p-1 bg-[#121216] rounded-xl">
        <button
          onClick={() => setTarget('brush')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            target === 'brush' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'
          }`}
        >
          {t.colors}
        </button>
        <button
          onClick={() => setTarget('bg')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            target === 'bg' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'
          }`}
        >
          {t.background}
        </button>
      </div>

      {/* Saturation / Value Square */}
      <div
        ref={squareRef}
        dir="ltr"
        className="relative w-full h-44 rounded-xl overflow-hidden cursor-crosshair touch-none-canvas"
        style={{ backgroundColor: `hsl(${hue}, 100%, 50%)` }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          handleSquarePointer(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) handleSquarePointer(e);
        }}
        onPointerUp={() => { draggingRef.current = false; }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        <div
          className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md pointer-events-none"
          style={{
            left: `${sat * 100}%`,
            top: `${(1 - val) * 100}%`,
            backgroundColor: target === 'brush' ? color : backgroundColor,
          }}
        />
      </div>

      {/* Hue Bar */}
      <div dir="ltr" className="relative h-4 flex items-center">
        <input
          type="range"
          min={0}
          max={360}
          value={hue}
          onChange={(e) => applyHsv(Number(e.target.value), sat, val)}
          className="w-full h-3.5 rounded-full appearance-none cursor-pointer"
          style={{
            background:
              'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
          }}
          aria-label="Hue"
        />
      </div>

      {/* Hex Input */}
      <div className="flex items-center gap-2">
        <div
          className="w-9 h-9 rounded-xl border border-white/15 shrink-0"
          style={{ backgroundColor: target === 'brush' ? color : backgroundColor }}
        />
        <input
          dir="ltr"
          value={hexInput}
          onChange={(e) => {
            const v = e.target.value;
            setHexInput(v);
            if (/^#[0-9a-fA-F]{6}$/.test(v)) {
              const rgb = hexToRgb(v);
              const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
              setHue(hsv.h);
              setSat(hsv.s);
              setVal(hsv.v);
              if (target === 'brush') onChangeColor(v);
              else onChangeBackground(v);
            }
          }}
          className="flex-1 bg-[#121216] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#ff2d6b]"
          placeholder="#ff2d6b"
        />
        {target === 'brush' && (
          <button
            onClick={() => onAddSwatch(color)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
            title={t.addSwatch}
            aria-label={t.addSwatch}
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Swatches */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] text-white/50">{t.savedSwatches}</span>
        <div className="grid grid-cols-6 gap-1.5">
          {swatches.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              onClick={() => {
                if (target === 'brush') onChangeColor(hex);
                else onChangeBackground(hex);
                const rgb = hexToRgb(hex);
                const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
                setHue(hsv.h);
                setSat(hsv.s);
                setVal(hsv.v);
              }}
              className={`aspect-square rounded-lg border transition-transform active:scale-95 ${
                (target === 'brush' ? color : backgroundColor).toLowerCase() === hex.toLowerCase()
                  ? 'border-white scale-105'
                  : 'border-white/15'
              }`}
              style={{ backgroundColor: hex }}
              aria-label={hex}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
