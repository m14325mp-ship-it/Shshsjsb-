import React, { useRef, useState } from 'react';
import { Diamond, Plus, Trash2, X } from 'lucide-react';
import type { CubicBezier, Keyframe, KeyframeProperty, Language, TimelineTrack } from '../types/studio';
import { EASING_PRESETS, evaluateProperty } from '../engines/animationEngine';
import { getDict } from '../engines/i18n';

interface BezierCurveEditorProps {
  lang: Language;
  track: TimelineTrack;
  currentFrame: number;
  onUpsertKeyframe: (property: KeyframeProperty, value: number | string | boolean, easing: CubicBezier) => void;
  onDeleteKeyframe: (keyframeId: string) => void;
  onClose: () => void;
}

const TRACK_PROPERTIES: KeyframeProperty[] = [
  'x',
  'y',
  'rotation',
  'scaleX',
  'scaleY',
  'opacity',
  'visibility',
  'color',
];

const CAMERA_PROPERTIES: KeyframeProperty[] = ['cameraX', 'cameraY', 'cameraZoom'];

export const BezierCurveEditor: React.FC<BezierCurveEditorProps> = ({
  lang,
  track,
  currentFrame,
  onUpsertKeyframe,
  onDeleteKeyframe,
  onClose,
}) => {
  const t = getDict(lang);
  const props = track.type === 'camera' ? CAMERA_PROPERTIES : TRACK_PROPERTIES;
  const [property, setProperty] = useState<KeyframeProperty>(props[0]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingHandle, setDraggingHandle] = useState<1 | 2 | null>(null);

  const propKfs = track.keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.frame - b.frame);

  const activeKf: Keyframe | undefined =
    propKfs.find((k) => k.frame === currentFrame) ||
    [...propKfs].reverse().find((k) => k.frame <= currentFrame) ||
    propKfs[0];

  const [localBezier, setLocalBezier] = useState<CubicBezier>(
    activeKf?.easing ?? EASING_PRESETS.easeInOut
  );

  const bezier = activeKf ? activeKf.easing : localBezier;
  const currentVal = evaluateProperty(
    track.keyframes,
    property,
    currentFrame,
    property === 'scaleX' || property === 'scaleY' || property === 'opacity' || property === 'cameraZoom'
      ? 1
      : property === 'visibility'
      ? true
      : property === 'color'
      ? '#ff2d6b'
      : 0
  );

  const W = 220;
  const H = 180;
  const pad = 22;
  const plotW = W - pad * 2;
  const plotH = H - pad * 2;

  const toSvg = (bx: number, by: number) => ({
    x: pad + bx * plotW,
    y: H - pad - by * plotH,
  });

  const p0 = toSvg(0, 0);
  const p1 = toSvg(bezier.x1, bezier.y1);
  const p2 = toSvg(bezier.x2, bezier.y2);
  const p3 = toSvg(1, 1);

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - pad) / plotW));
    const ny = Math.max(-0.4, Math.min(1.5, (rect.height - pad - (e.clientY - rect.top)) / plotH));
    const next: CubicBezier =
      draggingHandle === 1
        ? { ...bezier, x1: Number(nx.toFixed(2)), y1: Number(ny.toFixed(2)) }
        : { ...bezier, x2: Number(nx.toFixed(2)), y2: Number(ny.toFixed(2)) };
    setLocalBezier(next);
    if (activeKf) {
      onUpsertKeyframe(property, activeKf.value, next);
    }
  };

  return (
    <div
      className="fixed inset-x-4 bottom-24 sm:inset-auto sm:end-4 sm:top-16 z-50 sm:w-[340px] max-h-[78vh] overflow-y-auto rounded-2xl bg-[#18181d]/98 backdrop-blur-xl border border-white/12 shadow-2xl p-4 flex flex-col gap-3.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">{t.bezierEditor}</h3>
          <p className="text-[11px] text-white/50">
            {track.name} · {t.frame} {currentFrame}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Property Selector */}
      <div className="flex flex-wrap gap-1">
        {props.map((p) => {
          const active = property === p;
          const hasKf = track.keyframes.some((k) => k.property === p && k.frame === currentFrame);
          return (
            <button
              key={p}
              onClick={() => setProperty(p)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1 ${
                active
                  ? 'bg-[#ff2d6b] text-white'
                  : 'bg-[#24242b] text-white/75 hover:bg-white/12'
              }`}
            >
              {hasKf && <Diamond className="w-2.5 h-2.5 fill-current" />}
              {t.properties[p]}
            </button>
          );
        })}
      </div>

      {/* Value Control & Add Keyframe */}
      <div className="bg-[#121216] rounded-xl p-2.5 flex items-center justify-between gap-2 border border-white/6">
        <span className="text-xs text-white/70">{t.keyframeValue}</span>
        <div className="flex items-center gap-2">
          {property === 'visibility' ? (
            <button
              onClick={() => onUpsertKeyframe(property, !currentVal, bezier)}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${
                currentVal ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white/60'
              }`}
            >
              {currentVal ? 'ON' : 'OFF'}
            </button>
          ) : property === 'color' ? (
            <input
              type="color"
              value={String(currentVal)}
              onChange={(e) => onUpsertKeyframe(property, e.target.value, bezier)}
              className="w-9 h-7 rounded bg-transparent cursor-pointer"
            />
          ) : (
            <input
              type="number"
              step={property === 'scaleX' || property === 'scaleY' || property === 'opacity' || property === 'cameraZoom' ? 0.05 : 5}
              value={Number(Number(currentVal).toFixed(2))}
              onChange={(e) => onUpsertKeyframe(property, Number(e.target.value), bezier)}
              className="w-20 bg-[#1c1c22] border border-white/12 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-white text-center focus:outline-none focus:border-[#ff2d6b]"
            />
          )}
          <button
            onClick={() => onUpsertKeyframe(property, currentVal, bezier)}
            className="w-8 h-8 rounded-lg bg-[#ff2d6b] hover:bg-[#ff4279] text-white flex items-center justify-center"
            title={t.addKeyframe}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Cubic Bezier SVG Canvas */}
      <div dir="ltr" className="bg-[#111115] rounded-xl p-2 border border-white/8 flex flex-col items-center">
        <svg
          ref={svgRef}
          width={W}
          height={H}
          className="overflow-visible touch-none-canvas"
          onPointerMove={handleSvgMove}
          onPointerUp={() => setDraggingHandle(null)}
          onPointerLeave={() => setDraggingHandle(null)}
        >
          {/* Grid */}
          <rect
            x={pad}
            y={pad}
            width={plotW}
            height={plotH}
            fill="rgba(255,255,255,0.02)"
            stroke="rgba(255,255,255,0.1)"
          />
          <line x1={p0.x} y1={p0.y} x2={p3.x} y2={p3.y} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />

          {/* Handle stems */}
          <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#ff2d6b" strokeWidth="1.5" opacity="0.8" />
          <line x1={p3.x} y1={p3.y} x2={p2.x} y2={p2.y} stroke="#38bdf8" strokeWidth="1.5" opacity="0.8" />

          {/* Bezier Curve */}
          <path
            d={`M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`}
            fill="none"
            stroke="#f5f5f7"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Anchor points */}
          <circle cx={p0.x} cy={p0.y} r="4" fill="#fff" />
          <circle cx={p3.x} cy={p3.y} r="4" fill="#fff" />

          {/* Draggable Control Handles */}
          <circle
            cx={p1.x}
            cy={p1.y}
            r="8"
            fill="#ff2d6b"
            stroke="#fff"
            strokeWidth="2"
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              setDraggingHandle(1);
            }}
          />
          <circle
            cx={p2.x}
            cy={p2.y}
            r="8"
            fill="#38bdf8"
            stroke="#fff"
            strokeWidth="2"
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              setDraggingHandle(2);
            }}
          />
        </svg>
        <div dir="ltr" className="text-[11px] font-mono tabular-nums text-white/50 mt-1">
          cubic-bezier({bezier.x1.toFixed(2)}, {bezier.y1.toFixed(2)}, {bezier.x2.toFixed(2)}, {bezier.y2.toFixed(2)})
        </div>
      </div>

      {/* Easing Presets */}
      <div className="grid grid-cols-3 gap-1.5">
        {([
          ['linear', t.linear],
          ['easeIn', t.easeIn],
          ['easeOut', t.easeOut],
          ['easeInOut', t.easeInOut],
          ['overshoot', t.overshoot],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              const preset = EASING_PRESETS[key];
              setLocalBezier(preset);
              if (activeKf) onUpsertKeyframe(property, activeKf.value, preset);
            }}
            className="py-1.5 px-2 rounded-lg bg-[#23232a] hover:bg-white/15 text-[11px] font-medium text-white/85 whitespace-nowrap"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Keyframes List for Property */}
      <div className="flex flex-col gap-1 border-t border-white/8 pt-2.5">
        {propKfs.length === 0 ? (
          <span className="text-[11px] text-white/40 text-center py-2">{t.noKeyframes}</span>
        ) : (
          propKfs.map((kf) => (
            <div
              key={kf.id}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#222229] text-[11px]"
            >
              <span className="font-mono tabular-nums text-white/85">
                f{kf.frame} · {String(typeof kf.value === 'number' ? Number(kf.value.toFixed(2)) : kf.value)}
              </span>
              <button
                onClick={() => onDeleteKeyframe(kf.id)}
                className="text-rose-400 hover:text-rose-300 p-1"
                aria-label={t.delete}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
