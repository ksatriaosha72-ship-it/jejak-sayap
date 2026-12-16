import React, { useRef, useState } from 'react';
import { Download, FolderOpen, Plus, Trash2, Upload } from 'lucide-react';
import { getTotalStudioDuration, parseProjectJson } from '../studio/projectLogic';
import { CategorizedTemplate } from '../studio/starterTemplates';
import { StudioProject } from '../studio/types';
import { StudioFrameThumb } from './StudioFrameThumb';

interface ProjectsViewProps {
  savedProjects: StudioProject[];
  templates: CategorizedTemplate[];
  activeProjectId: string;
  onOpenProject: (project: StudioProject, asCopy?: boolean) => void;
  onDeleteSaved: (id: string) => void;
  onImportProject: (project: StudioProject) => void;
}

type TemplateFilter = 'all' | 'manusia' | 'burung';

export function ProjectsView({
  savedProjects,
  templates,
  activeProjectId,
  onOpenProject,
  onDeleteSaved,
  onImportProject,
}: ProjectsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState('');
  const [tplFilter, setTplFilter] = useState<TemplateFilter>('all');

  const handleExportJson = (proj: StudioProject) => {
    const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'sketsa'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseProjectJson(text);
      if (!parsed) {
        setImportError('Berkas JSON tidak valid untuk proyek sketsa.');
        return;
      }
      onImportProject(parsed);
    } catch {
      setImportError('Gagal membaca berkas proyek.');
    } finally {
      ev.target.value = '';
    }
  };

  const visibleTemplates = templates.filter((t) => {
    if (tplFilter === 'all') return true;
    return t.category === tplFilter;
  });

  return (
    <div className="space-y-10">
      {/* Saved User Projects */}
      <section aria-labelledby="heading-proyek-tersimpan">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
          <div>
            <h1
              id="heading-proyek-tersimpan"
              className="font-serif text-3xl font-semibold text-[#181715]"
            >
              Proyek Sketsa Tersimpan
            </h1>
            <p className="mt-1 text-sm text-[#5C564E]">
              Simpan karya animasi Anda di peramban, ekspor sebagai JSON, atau muat kembali kapan saja.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor JSON</span>
            </button>
          </div>
        </div>

        {importError && (
          <p className="mb-4 text-xs font-medium text-[#9B2C2C]">{importError}</p>
        )}

        {savedProjects.length === 0 ? (
          <div className="rounded-2xl border border-[#DFD9CE] bg-[#F2EFE9] p-8 text-center">
            <p className="text-sm text-[#5C564E]">
              Belum ada salinan proyek tersimpan. Klik &ldquo;Simpan Salinan&rdquo; di Studio Gambar atau mulai dari templat di bawah.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedProjects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              return (
                <article
                  key={proj.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    isActive
                      ? 'bg-[#F2EFE9] border-[#2C5282]'
                      : 'bg-[#FAF8F5] border-[#E3DDD2]'
                  }`}
                >
                  <div className="rounded-xl overflow-hidden border border-[#DFD9CE]">
                    <StudioFrameThumb frame={proj.frames[0]} paperStyle={proj.paperStyle} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#6B655D]">
                    <span className="font-mono tabular-nums">
                      {proj.frames.length} frame · {proj.fps} fps
                    </span>
                    <span className="font-mono tabular-nums">
                      {getTotalStudioDuration(proj.frames, proj.fps).toFixed(1)}s
                    </span>
                  </div>
                  <h2 className="mt-1 font-serif text-xl font-semibold text-[#181715] truncate">
                    {proj.title}
                  </h2>

                  <div className="mt-3 pt-3 border-t border-[#E3DDD2] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs font-medium hover:bg-[#2E2C28] cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Buka di Studio</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleExportJson(proj)}
                        aria-label={`Ekspor JSON ${proj.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(proj.id)}
                        aria-label={`Hapus proyek ${proj.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#9B2C2C] hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Starter Templates */}
      <section aria-labelledby="heading-templat-mulai" className="pt-8 border-t border-[#E3DDD2]">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
          <div>
            <h2
              id="heading-templat-mulai"
              className="font-serif text-2xl font-semibold text-[#181715]"
            >
              Templat Animasi Sketsa
            </h2>
            <p className="mt-1 text-sm text-[#5C564E]">
              Pilih templat sketsa manusia, burung, atau kanvas kosong siap edit.
            </p>
          </div>

          <div role="group" aria-label="Filter templat" className="flex items-center p-1 rounded-lg bg-[#E6E0D5] self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'manusia', label: 'Sketsa Manusia' },
                { id: 'burung', label: 'Burung & Alam' },
              ] as Array<{ id: TemplateFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTplFilter(tab.id)}
                aria-pressed={tplFilter === tab.id}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tplFilter === tab.id
                    ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#181715]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTemplates.map((tpl) => (
            <article
              key={tpl.id}
              className="flex flex-col rounded-2xl border border-[#E3DDD2] bg-[#FAF8F5] p-3.5"
            >
              <div className="rounded-xl overflow-hidden border border-[#DFD9CE]">
                <StudioFrameThumb frame={tpl.frames[0]} paperStyle={tpl.paperStyle} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-[#6B655D]">
                <span>
                  {tpl.category === 'manusia'
                    ? 'Sketsa Manusia'
                    : tpl.category === 'burung'
                      ? 'Burung & Alam'
                      : 'Kanvas Kosong'}
                </span>
                <span className="font-mono tabular-nums">
                  {tpl.frames.length} frame · {tpl.fps} fps
                </span>
              </div>
              <h3 className="mt-1 font-serif text-xl font-semibold text-[#181715]">
                {tpl.title}
              </h3>
              <p className="mt-1 text-xs text-[#5C564E] leading-relaxed flex-1">
                {tpl.description}
              </p>
              <button
                type="button"
                onClick={() => onOpenProject(tpl, true)}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#F2EFE9] text-xs font-medium text-[#181715] hover:bg-[#E6E0D5] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Gunakan Templat Ini</span>
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
