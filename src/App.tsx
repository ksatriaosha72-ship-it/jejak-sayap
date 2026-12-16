import { useEffect, useMemo, useState } from 'react';
import { Download, Layers, LockKeyhole, LogOut, Sparkles } from 'lucide-react';
import { LoginPanel } from './components/LoginPanel';
import { activeSession, authFetch, clearSession, UNAUTHORIZED_EVENT, type AuthSession } from './auth/session';
import { ProjectsView } from './components/ProjectsView';
import { StudioWorkspace } from './components/StudioWorkspace';
import { TemplatePickerModal } from './components/TemplatePickerModal';
import { VideoExportModal } from './components/VideoExportModal';
import { makeId, parseProjectJson } from './studio/projectLogic';
import { createStarterTemplates } from './studio/starterTemplates';
import { StudioProject } from './studio/types';

type AppMode = 'studio' | 'projects';

const STORAGE_ACTIVE_KEY = 'jejak-sayap-active-project-v1';
const STORAGE_LIBRARY_KEY = 'jejak-sayap-saved-library-v1';

function cloneProject(src: StudioProject, newId = false): StudioProject {
  return {
    ...src,
    id: newId ? makeId('prj') : src.id,
    updatedAt: Date.now(),
    soundFx: (src.soundFx ?? []).map((clip) => ({
      ...clip,
      id: newId ? makeId('sfx') : clip.id,
    })),
    frames: src.frames.map((f) => ({
      ...f,
      id: newId ? makeId('frm') : f.id,
      strokes: f.strokes.map((s) => ({
        ...s,
        id: newId ? makeId('stk') : s.id,
        points: s.points.map((p) => ({ ...p })),
      })),
      redoStack: [],
      backgroundImage: f.backgroundImage ? { ...f.backgroundImage } : null,
    })),
  };
}

export default function App() {
  const templates = useMemo(() => createStarterTemplates(), []);

  const [mode, setMode] = useState<AppMode>('studio');
  const [studioProject, setStudioProject] = useState<StudioProject>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
      if (saved) {
        const parsed = parseProjectJson(saved);
        if (parsed) return parsed;
      }
    } catch {
      // Ignore storage failures
    }
    return cloneProject(templates[0], true);
  });

  const [savedProjects, setSavedProjects] = useState<StudioProject[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LIBRARY_KEY);
      if (raw) {
        const list = JSON.parse(raw) as unknown[];
        if (Array.isArray(list)) {
          return list
            .map((item) => parseProjectJson(JSON.stringify(item)))
            .filter((p): p is StudioProject => p !== null);
        }
      }
    } catch {
      // Ignore storage failures
    }
    return [];
  });

  const [saveNotice, setSaveNotice] = useState('');

  const [session, setSession] = useState<AuthSession | null>(() => activeSession());

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
  const [aiSketchRequest, setAiSketchRequest] = useState(0);

  // Honor query params (?mode=studio|projects)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqMode = params.get('mode');
    if (reqMode === 'studio' || reqMode === 'projects') setMode(reqMode);
  }, []);

  // Persist active studio project
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(studioProject));
    } catch {
      // Ignore quota errors
    }
  }, [studioProject]);

  // Persist saved project library
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(savedProjects));
    } catch {
      // Ignore quota errors
    }
  }, [savedProjects]);

  // Saat server menolak sesi (401), authFetch menaikkan event ini.
  useEffect(() => {
    const handleUnauthorized = () => setSession(null);
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const handleLogout = () => {
    const token = session?.token;
    if (token) {
      void authFetch('/api/logout', { method: 'POST' })
        .catch(() => undefined);
    }
    clearSession();
    setSession(null);
  };

  const handleSaveToLibrary = () => {
    const copy = cloneProject(studioProject, true);
    copy.title = studioProject.title.trim() || 'Animasi Sketsa';
    setSavedProjects((prev) => [copy, ...prev]);
    setSaveNotice('Tersimpan ke Proyek');
    window.setTimeout(() => setSaveNotice(''), 2500);
  };

  const handleToggleOnionSkin = () => {
    setStudioProject((prev) => ({
      ...prev,
      onionSkin: !(prev.onionSkin ?? true),
      updatedAt: Date.now(),
    }));
  };

  const handleOpenAiSketch = () => {
    setMode('studio');
    setAiSketchRequest((request) => request + 1);
  };

  const handleCreateBlankProject = () => {
    const blankTpl = templates.find((t) => t.category === 'kosong') ?? templates[templates.length - 1];
    const blank = cloneProject(blankTpl, true);
    setStudioProject(blank);
    setSaveNotice('Kanvas baru siap');
    window.setTimeout(() => setSaveNotice(''), 2200);
  };

  const handleOpenProjectFromLibrary = (proj: StudioProject, asCopy = false) => {
    setStudioProject(cloneProject(proj, asCopy));
    setMode('studio');
  };

  const handleImportProject = (proj: StudioProject) => {
    const imported = cloneProject(proj, true);
    setSavedProjects((prev) => [imported, ...prev]);
    setStudioProject(imported);
    setMode('studio');
  };

  if (!session || session.expiresAt <= Date.now()) {
    return <LoginPanel onLogin={setSession} />;
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#181715]">
      {/* Strict 3-Zone Top Bar Contract on Desktop; unclipped compact nav on mobile */}
      <header className="border-b border-[#E3DDD2] bg-[#FAF8F5]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setMode('studio')}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#181715] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jejak Sayap
          </button>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C564E]"
          >
            <button
              type="button"
              onClick={() => setMode('studio')}
              aria-current={mode === 'studio' ? 'page' : undefined}
              className={`pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'studio'
                  ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                  : 'hover:text-[#181715]'
              }`}
            >
              Studio Gambar
            </button>
            <button
              type="button"
              onClick={handleToggleOnionSkin}
              aria-pressed={studioProject.onionSkin ?? true}
              className={`inline-flex items-center gap-1.5 pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                (studioProject.onionSkin ?? true)
                  ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                  : 'hover:text-[#181715]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Kulit Bawang
            </button>
            <button
              type="button"
              onClick={handleOpenAiSketch}
              className="inline-flex items-center gap-1.5 pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#5C564E] hover:text-[#181715]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Sketch
            </button>
            <button
              type="button"
              onClick={() => setMode('projects')}
              aria-current={mode === 'projects' ? 'page' : undefined}
              className={`pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'projects'
                  ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                  : 'hover:text-[#181715]'
              }`}
            >
              Proyek Tersimpan
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5C564E]">
              <LockKeyhole className="w-3.5 h-3.5 text-[#2C5282]" />
              {session.username}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#D8D1C4] text-[#5C564E] text-xs font-medium hover:bg-[#EBE6DC] hover:text-[#181715] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Keluar</span>
            </button>
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs sm:text-sm font-medium hover:bg-[#2E2C28] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C5282] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Video</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row (< md) so no label ever clips */}
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-[#EAE4D9] px-4 py-2 flex items-center justify-between gap-2 text-xs font-medium text-[#5C564E]"
        >
          <button
            type="button"
            onClick={() => setMode('studio')}
            aria-current={mode === 'studio' ? 'page' : undefined}
            className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'studio'
                ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                : 'hover:text-[#181715]'
            }`}
          >
            Studio Gambar
          </button>
          <button
            type="button"
            onClick={handleToggleOnionSkin}
            aria-pressed={studioProject.onionSkin ?? true}
            className={`inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              (studioProject.onionSkin ?? true)
                ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                : 'hover:text-[#181715]'
            }`}
          >
            <Layers className="w-3 h-3" />
            Kulit Bawang
          </button>
          <button
            type="button"
            onClick={handleOpenAiSketch}
            className="inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer hover:text-[#181715]"
          >
            <Sparkles className="w-3 h-3" />
            AI Sketch
          </button>
          <button
            type="button"
            onClick={() => setMode('projects')}
            aria-current={mode === 'projects' ? 'page' : undefined}
            className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'projects'
                ? 'text-[#181715] underline underline-offset-4 decoration-[#2C5282] decoration-2'
                : 'hover:text-[#181715]'
            }`}
          >
            Proyek Tersimpan
          </button>
        </nav>
      </header>

      <main
        data-mode={mode}
        className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8"
      >
        {mode === 'studio' && (
          <StudioWorkspace
            project={studioProject}
            onChangeProject={setStudioProject}
            onSaveToLibrary={handleSaveToLibrary}
            onCreateBlankProject={handleCreateBlankProject}
            onOpenTemplates={() => setIsTemplatePickerOpen(true)}
            saveNotice={saveNotice}
            aiSketchRequest={aiSketchRequest}
          />
        )}

        {mode === 'projects' && (
          <ProjectsView
            savedProjects={savedProjects}
            templates={templates}
            activeProjectId={studioProject.id}
            onOpenProject={handleOpenProjectFromLibrary}
            onDeleteSaved={(id) =>
              setSavedProjects((prev) => prev.filter((p) => p.id !== id))
            }
            onImportProject={handleImportProject}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E3DDD2]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B655D]">
          <span>Jejak Sayap · Studio Pembuat Animasi Sketsa 2D</span>
          <span>1280×720 Kanvas Sketsa · Ekspor Video MP4 & JSON</span>
        </div>
      </footer>

      <VideoExportModal
        isOpen={isExportOpen}
        studioProject={studioProject}
        onClose={() => setIsExportOpen(false)}
      />

      <TemplatePickerModal
        isOpen={isTemplatePickerOpen}
        templates={templates}
        onSelectTemplate={(tpl) => {
          setStudioProject(cloneProject(tpl, true));
          setSaveNotice(`Templat "${tpl.title}" dimuat`);
          window.setTimeout(() => setSaveNotice(''), 2600);
        }}
        onClose={() => setIsTemplatePickerOpen(false)}
      />
    </div>
  );
}
