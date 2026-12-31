import React, { useRef, useState } from 'react';
import {
  Download,
  FileArchive,
  FileImage,
  FileJson,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Upload,
  X,
} from 'lucide-react';
import type { Language, StudioProject } from '../types/studio';
import {
  exportAnimatedGIF,
  exportFrameAsPNG,
  exportPNGSequenceZip,
  exportProjectJSON,
  exportProjectVideo,
  parseImportedProjectFile,
} from '../engines/exportEngine';
import { getDict } from '../engines/i18n';

interface ExportImportModalProps {
  lang: Language;
  project: StudioProject;
  currentFrame: number;
  layerCacheRef: React.MutableRefObject<Map<string, HTMLCanvasElement>>;
  onImportImage: (file: File) => void;
  onImportVideo: (file: File) => void;
  onImportAudio: (file: File) => void;
  onImportProject: (proj: StudioProject) => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
  onClose: () => void;
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  lang,
  project,
  currentFrame,
  layerCacheRef,
  onImportImage,
  onImportVideo,
  onImportAudio,
  onImportProject,
  onNotify,
  onClose,
}) => {
  const t = getDict(lang);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const imgInput = useRef<HTMLInputElement>(null);
  const vidInput = useRef<HTMLInputElement>(null);
  const audInput = useRef<HTMLInputElement>(null);
  const projInput = useRef<HTMLInputElement>(null);

  const runExport = async (fn: () => Promise<void>) => {
    setBusy(true);
    setProgress(5);
    try {
      await fn();
      onNotify('success', t.exportSuccess);
    } catch {
      onNotify('error', t.exportError);
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[86vh] rounded-2xl bg-[#16161b] border border-white/12 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Download className="w-5 h-5 text-[#ff2d6b]" />
            <h2 className="text-base font-semibold text-white">{t.exportTitle}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {busy && (
            <div className="bg-[#ff2d6b]/15 border border-[#ff2d6b]/40 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-white">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#ff2d6b]" />
                  {t.exportProgress}
                </span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#ff2d6b] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Export Grid */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-white/75">{t.export}</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                disabled={busy}
                onClick={() => runExport(() => exportFrameAsPNG(project, currentFrame, layerCacheRef.current))}
                className="p-3.5 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 text-start flex flex-col gap-1 disabled:opacity-50"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileImage className="w-4 h-4 text-[#ff2d6b]" />
                  {t.exportPNG}
                </div>
                <span className="text-[11px] text-white/55">{t.exportPNGDesc}</span>
              </button>

              <button
                disabled={busy}
                onClick={() =>
                  runExport(() =>
                    exportPNGSequenceZip(project, layerCacheRef.current, setProgress)
                  )
                }
                className="p-3.5 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 text-start flex flex-col gap-1 disabled:opacity-50"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileArchive className="w-4 h-4 text-sky-400" />
                  {t.exportSeq}
                </div>
                <span className="text-[11px] text-white/55">{t.exportSeqDesc}</span>
              </button>

              <button
                disabled={busy}
                onClick={() =>
                  runExport(() => exportAnimatedGIF(project, layerCacheRef.current, setProgress))
                }
                className="p-3.5 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 text-start flex flex-col gap-1 disabled:opacity-50"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Film className="w-4 h-4 text-amber-400" />
                  {t.exportGIF}
                </div>
                <span className="text-[11px] text-white/55">{t.exportGIFDesc}</span>
              </button>

              <button
                disabled={busy}
                onClick={() =>
                  runExport(async () => {
                    const res = await exportProjectVideo(
                      project,
                      layerCacheRef.current,
                      setProgress
                    );
                    onNotify('info', `${t.exportSuccess} (${res.format})`);
                  })
                }
                className="p-3.5 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 text-start flex flex-col gap-1 disabled:opacity-50"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Film className="w-4 h-4 text-emerald-400" />
                  {t.exportVideo}
                </div>
                <span className="text-[11px] text-white/55">{t.exportVideoDesc}</span>
              </button>

              <button
                disabled={busy}
                onClick={() => {
                  exportProjectJSON(project);
                  onNotify('success', t.exportSuccess);
                }}
                className="sm:col-span-2 p-3.5 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 text-start flex items-center justify-between gap-2 disabled:opacity-50"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <FileJson className="w-4 h-4 text-violet-400" />
                    {t.exportProjectJSON}
                  </div>
                  <span className="text-[11px] text-white/55">{t.exportProjectJSONDesc}</span>
                </div>
                <Download className="w-4 h-4 text-white/40 shrink-0" />
              </button>
            </div>
            <p className="text-[11px] text-white/45 pt-1">{t.videoFormatNote}</p>
          </div>

          {/* Import Grid */}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
            <span className="text-xs font-semibold text-white/75">{t.import}</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => imgInput.current?.click()}
                className="py-3 px-2 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 flex flex-col items-center gap-1.5 text-[11px] text-white/90"
              >
                <ImagePlus className="w-4 h-4 text-[#ff2d6b]" />
                <span>{t.importImage}</span>
              </button>
              <button
                onClick={() => vidInput.current?.click()}
                className="py-3 px-2 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 flex flex-col items-center gap-1.5 text-[11px] text-white/90"
              >
                <Film className="w-4 h-4 text-sky-400" />
                <span>{t.importVideo}</span>
              </button>
              <button
                onClick={() => audInput.current?.click()}
                className="py-3 px-2 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 flex flex-col items-center gap-1.5 text-[11px] text-white/90"
              >
                <Music className="w-4 h-4 text-emerald-400" />
                <span>{t.importAudio}</span>
              </button>
              <button
                onClick={() => projInput.current?.click()}
                className="py-3 px-2 rounded-xl bg-[#1e1e26] hover:bg-[#272731] border border-white/8 flex flex-col items-center gap-1.5 text-[11px] text-white/90"
              >
                <Upload className="w-4 h-4 text-violet-400" />
                <span>{t.importProject}</span>
              </button>
            </div>
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={imgInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportImage(f);
              e.target.value = '';
            }}
          />
          <input
            ref={vidInput}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportVideo(f);
              e.target.value = '';
            }}
          />
          <input
            ref={audInput}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportAudio(f);
              e.target.value = '';
            }}
          />
          <input
            ref={projInput}
            type="file"
            accept=".json,.haraka.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                try {
                  const p = await parseImportedProjectFile(f);
                  onImportProject(p);
                  onNotify('success', t.importSuccess);
                  onClose();
                } catch {
                  onNotify('error', t.importError);
                }
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
};
