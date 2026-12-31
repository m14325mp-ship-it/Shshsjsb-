import React, { useState } from 'react';
import { FolderOpen, Plus, Trash2, X } from 'lucide-react';
import type { Language, StudioProject } from '../types/studio';
import { getDict } from '../engines/i18n';

interface ProjectsModalProps {
  lang: Language;
  projects: StudioProject[];
  activeProjectId: string;
  onOpenProject: (project: StudioProject) => void;
  onCreateProject: (name: string, width: number, height: number, fps: number) => void;
  onDeleteProject: (projectId: string) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: 'HD 1280×720', w: 1280, h: 720 },
  { label: 'Full HD 1920×1080', w: 1920, h: 1080 },
  { label: 'Square 1080×1080', w: 1080, h: 1080 },
  { label: 'Portrait 720×1280', w: 720, h: 1280 },
];

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  lang,
  projects,
  activeProjectId,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
  onClose,
}) => {
  const t = getDict(lang);
  const [name, setName] = useState('');
  const [sizeIdx, setSizeIdx] = useState(0);
  const [fps, setFps] = useState(12);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[84vh] rounded-2xl bg-[#16161b] border border-white/12 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-[#ff2d6b]" />
            <h2 className="text-base font-semibold text-white">{t.projects}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {/* Create new project */}
          <div className="bg-[#1d1d24] rounded-xl p-4 border border-white/8 flex flex-col gap-3">
            <span className="text-xs font-semibold text-white">{t.newProject}</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.projectTitle}
                className="sm:col-span-2 bg-[#121216] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#ff2d6b]"
              />
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="bg-[#121216] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
              >
                {[8, 12, 16, 24, 30, 60].map((v) => (
                  <option key={v} value={v}>
                    {v} FPS
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p, i) => (
                  <button
                    key={p.label}
                    onClick={() => setSizeIdx(i)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                      sizeIdx === i
                        ? 'bg-white/20 text-white'
                        : 'bg-[#121216] text-white/55 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  const chosen = PRESETS[sizeIdx];
                  onCreateProject(
                    name.trim() || (lang === 'ar' ? `مشروع ${projects.length + 1}` : `Project ${projects.length + 1}`),
                    chosen.w,
                    chosen.h,
                    fps
                  );
                  setName('');
                  onClose();
                }}
                className="px-4 py-2 rounded-lg bg-[#ff2d6b] hover:bg-[#ff457b] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.create}
              </button>
            </div>
          </div>

          {/* Saved projects list */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {projects.length === 0 ? (
              <div className="sm:col-span-2 py-8 text-center text-xs text-white/40">
                {t.noSavedProjects}
              </div>
            ) : (
              projects.map((p) => {
                const isActive = p.id === activeProjectId;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl p-3 border flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'bg-[#ff2d6b]/15 border-[#ff2d6b]'
                        : 'bg-[#1d1d24] border-white/8 hover:bg-[#25252e]'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onOpenProject(p);
                        onClose();
                      }}
                      className="text-start flex-1 min-w-0"
                    >
                      <div className="text-sm font-semibold text-white truncate">{p.name}</div>
                      <div className="text-[11px] font-mono tabular-nums text-white/50 mt-0.5">
                        {p.width}×{p.height} · {p.fps} FPS · {p.totalFrames}f
                      </div>
                    </button>
                    {projects.length > 1 && (
                      <button
                        onClick={() => onDeleteProject(p.id)}
                        className="w-8 h-8 rounded-lg text-rose-400 hover:bg-rose-500/20 flex items-center justify-center shrink-0"
                        title={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
