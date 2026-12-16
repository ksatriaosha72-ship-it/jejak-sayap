import { useEffect, useRef, useState } from 'react';
import { Download, Film, X } from 'lucide-react';
import { getTotalStudioDuration } from '../studio/projectLogic';
import { StudioProject } from '../studio/types';
import { ExportProgress, exportStudioVideo } from '../video/webmExporter';

interface VideoExportModalProps {
  isOpen: boolean;
  studioProject: StudioProject;
  onClose: () => void;
}

export function VideoExportModal({ isOpen, studioProject, onClose }: VideoExportModalProps) {
  const [studioLoops, setStudioLoops] = useState<1 | 3>(3);
  const [status, setStatus] = useState<'idle' | 'recording' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<ExportProgress>({
    progress: 0,
    elapsedSec: 0,
    totalSec: 8,
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadFilename, setDownloadFilename] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  if (!isOpen) return null;

  const studioSingleSec = Math.max(
    0.5,
    getTotalStudioDuration(studioProject.frames, studioProject.fps),
  );
  const targetDuration = studioSingleSec * studioLoops;

  const handleStartExport = async () => {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl('');
    }
    setErrorMsg('');
    setStatus('recording');
    setProgress({ progress: 0, elapsedSec: 0, totalSec: targetDuration });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await exportStudioVideo({
        project: studioProject,
        loops: studioLoops,
        onProgress: (info) => setProgress(info),
        signal: controller.signal,
      });

      const url = URL.createObjectURL(result.blob);
      setDownloadUrl(url);
      setDownloadFilename(result.filename);
      setStatus('done');

      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      if (controller.signal.aborted) {
        setStatus('idle');
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekspor video sketsa.');
      setStatus('error');
    }
  };

  const handleCancelOrClose = () => {
    if (status === 'recording') {
      abortRef.current?.abort();
      setStatus('idle');
      return;
    }
    onClose();
  };

  const pct = Math.round(progress.progress * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/55 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FAF8F5] border border-[#D8D1C4] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="export-modal-title"
              className="font-serif text-2xl font-semibold text-[#181715]"
            >
              Unduh Animasi Studio
            </h2>
            <p className="mt-1 text-sm text-[#5C564E]">
              Simpan animasi beresolusi 1280×720 (.mp4) lengkap dengan takarir.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancelOrClose}
            aria-label="Tutup dialog unduh video"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C564E] hover:bg-[#EBE6DC] hover:text-[#181715] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div className="text-xs font-medium text-[#5C564E]">Cakupan Film</div>

          <div className="p-3.5 rounded-xl border border-[#2C5282] bg-[#2C5282]/8">
            <span className="block text-sm font-semibold text-[#181715]">Studio Gambar</span>
            <span className="block mt-1 text-xs text-[#5C564E]">
              Proyek aktif · {studioProject.title || 'Animasi Sketsa'}, {studioProject.frames.length} frame.
            </span>
          </div>

          <div className="text-xs font-medium text-[#5C564E]">
            Proyek: {studioProject.title}
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={status === 'recording'}
              onClick={() => setStudioLoops(1)}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-60 ${
                studioLoops === 1
                  ? 'border-[#2C5282] bg-[#2C5282]/8'
                  : 'border-[#DFD9CE] bg-[#F2EFE9] hover:border-[#C9C1B4]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#181715]">
                  1× Putaran ({studioProject.frames.length} Frame)
                </span>
                <span className="font-mono text-xs text-[#5C564E] tabular-nums">
                  {studioSingleSec.toFixed(1)} detik
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5C564E]">
                Mengekspor satu siklus penuh sesuai FPS &amp; tahan frame Anda.
              </p>
            </button>

            <button
              type="button"
              disabled={status === 'recording'}
              onClick={() => setStudioLoops(3)}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-60 ${
                studioLoops === 3
                  ? 'border-[#2C5282] bg-[#2C5282]/8'
                  : 'border-[#DFD9CE] bg-[#F2EFE9] hover:border-[#C9C1B4]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#181715]">Putar Berulang (3× Siklus)</span>
                <span className="font-mono text-xs text-[#5C564E] tabular-nums">
                  {(studioSingleSec * 3).toFixed(1)} detik
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5C564E]">
                Ideal untuk dibagikan sebagai klip animasi berulang.
              </p>
            </button>
          </div>
        </div>

        {status === 'recording' && (
          <div className="mt-5 p-4 rounded-xl bg-[#F2EFE9] border border-[#DFD9CE]">
            <div className="flex items-center justify-between text-xs font-medium text-[#181715]">
              <span>Merekam kanvas animasi...</span>
              <span className="font-mono tabular-nums">{pct}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[#DFD9CE] overflow-hidden">
              <div
                className="h-full bg-[#2C5282] transition-all duration-150"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#5C564E] font-mono tabular-nums">
              {progress.elapsedSec.toFixed(1)}s / {progress.totalSec.toFixed(1)}s
            </p>
          </div>
        )}

        {status === 'done' && downloadUrl && (
          <div className="mt-5 p-4 rounded-xl bg-[#F2EFE9] border border-[#2C5282]/40">
            <p className="text-sm font-medium text-[#181715]">Video selesai direkam.</p>
            <a
              href={downloadUrl}
              download={downloadFilename}
              className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-[#2C5282] hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Simpan ulang {downloadFilename}</span>
            </a>
          </div>
        )}

        {status === 'error' && errorMsg && (
          <p className="mt-4 text-xs text-[#9B2C2C] font-medium">{errorMsg}</p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="px-4 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm font-medium text-[#181715] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {status === 'recording' ? 'Batalkan' : 'Tutup'}
          </button>

          {status !== 'recording' && (
            <button
              type="button"
              onClick={handleStartExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#181715] text-[#FAF8F5] text-sm font-medium hover:bg-[#2E2C28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>{status === 'done' ? 'Rekam Ulang' : 'Mulai Rekam Video'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
