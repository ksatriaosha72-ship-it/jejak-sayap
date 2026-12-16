import React, { useEffect, useRef, useState } from 'react';
import { Mic, Music, Square, Trash2, Upload, Volume2, X } from 'lucide-react';
import {
  audioExtensionFromMimeType,
  clampStartTimeSec,
  clampVolume,
  fileToDataUrl,
  inferAudioMimeType,
  isAcceptedAudioFile,
  makeSoundFxId,
  pickRecorderMimeType,
  readAudioDurationSec,
  SoundFxClipPatch,
} from '../audio/soundFx';
import { SoundFxClip } from '../studio/types';

interface SoundFxPanelProps {
  clips: SoundFxClip[];
  totalDuration: number;
  currentTimeSec: number;
  onAdd: (clip: SoundFxClip) => void;
  onUpdate: (id: string, patch: SoundFxClipPatch) => void;
  onRemove: (id: string) => void;
}

const AUDIO_ACCEPT =
  'audio/*,.mp3,.wav,.wave,.ogg,.oga,.webm,.m4a,.mp4,.aac,.flac';

function formatSeconds(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(value < 10 ? 1 : 0)} dtk`;
}

function normalizeInsertionTime(value: unknown): number {
  return clampStartTimeSec(typeof value === 'number' ? value : Number(value), 0);
}

export function SoundFxPanel({
  clips,
  totalDuration,
  currentTimeSec,
  onAdd,
  onUpdate,
  onRemove,
}: SoundFxPanelProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [insertionTimeSec, setInsertionTimeSec] = useState(0);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartedAtRef = useRef(0);
  const recordingInsertionTimeRef = useRef(0);
  const discardRecordingRef = useRef(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const clearRecordingTimer = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const stopRecordingStream = () => {
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    recordingStreamRef.current = null;
  };

  const handleRecordingStop = async (recorder: MediaRecorder) => {
    clearRecordingTimer();
    stopRecordingStream();

    if (discardRecordingRef.current) {
      recordingChunksRef.current = [];
      discardRecordingRef.current = false;
      return;
    }

    setIsProcessing(true);
    setError('');
    try {
      const rawMimeType = recorder.mimeType || recordingChunksRef.current[0]?.type || 'audio/webm';
      const mimeType = rawMimeType.split(';')[0] || 'audio/webm';
      const blob = new Blob(recordingChunksRef.current, { type: mimeType });
      recordingChunksRef.current = [];

      if (blob.size === 0) {
        throw new Error('Rekaman kosong. Coba rekam ulang dengan mikrofon yang aktif.');
      }

      const [dataUrl, durationSec] = await Promise.all([
        fileToDataUrl(blob, mimeType),
        readAudioDurationSec(blob),
      ]);

      if (!dataUrl.startsWith('data:audio/')) {
        throw new Error('Format rekaman audio tidak dapat dibaca.');
      }

      const extension = audioExtensionFromMimeType(mimeType);
      onAdd({
        id: makeSoundFxId('sfx'),
        name: `rekaman-kicauan-burung.${extension}`,
        dataUrl,
        mimeType,
        source: 'recorded',
        startTimeSec: recordingInsertionTimeRef.current,
        durationSec: durationSec || undefined,
        volume: 1,
        createdAt: Date.now(),
      });
      setNotice('Rekaman suara ditambahkan ke proyek. Anda dapat mengganti nama dan mengatur volume.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan rekaman suara.');
    } finally {
      recorderRef.current = null;
      setIsProcessing(false);
      setIsRecording(false);
    }
  };

  const startRecording = async () => {
    setError('');
    setNotice('');

    if (isRecording || isProcessing) return;
    if (typeof MediaRecorder === 'undefined') {
      setError('Peramban ini tidak mendukung perekaman audio MediaRecorder.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Mikrofon tidak tersedia. Buka aplikasi di peramban yang mendukung akses audio.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      recordingChunksRef.current = [];
      discardRecordingRef.current = false;
      recordingInsertionTimeRef.current = insertionTimeSec;

      const preferredMimeType = pickRecorderMimeType();
      const recorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordingChunksRef.current.push(ev.data);
      };
      recorder.onerror = () => {
        setError('Terjadi kesalahan saat merekam suara.');
        stopRecording(true);
      };
      recorder.onstop = () => {
        void handleRecordingStop(recorder);
      };

      recorder.start(250);
      recordingStartedAtRef.current = performance.now();
      setRecordingElapsedSec(0);
      setIsRecording(true);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingElapsedSec((performance.now() - recordingStartedAtRef.current) / 1000);
      }, 100);
    } catch (err) {
      stopRecordingStream();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Akses mikrofon ditolak. Izinkan mikrofon di peramban, lalu coba lagi.');
      } else if (name === 'NotFoundError') {
        setError('Mikrofon tidak ditemukan. Sambungkan mikrofon atau gunakan unggah audio.');
      } else {
        setError(err instanceof Error ? err.message : 'Gagal memulai perekaman suara.');
      }
    }
  };

  const stopRecording = (discard = false) => {
    discardRecordingRef.current = discard;
    clearRecordingTimer();

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopRecordingStream();
      }
    } else {
      stopRecordingStream();
      recordingChunksRef.current = [];
      discardRecordingRef.current = false;
    }

    setIsRecording(false);
    if (discard) {
      setRecordingElapsedSec(0);
      setIsProcessing(false);
    }
  };

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setError('');
    setNotice('');
    setIsProcessing(true);

    let addedCount = 0;
    const errors: string[] = [];

    for (const file of files) {
      if (!isAcceptedAudioFile(file)) {
        errors.push(`"${file.name}" bukan berkas audio yang didukung.`);
        continue;
      }

      try {
        const mimeType = file.type.split(';')[0] || inferAudioMimeType(file.name);
        const dataUrl = await fileToDataUrl(file, mimeType);
        const durationSec = await readAudioDurationSec(file);

        if (!dataUrl.startsWith('data:audio/')) {
          throw new Error(`Format audio "${file.name}" tidak dapat dibaca.`);
        }

        onAdd({
          id: makeSoundFxId('sfx'),
          name: file.name || 'audio-sound-fx',
          dataUrl,
          mimeType,
          source: 'upload',
          startTimeSec: insertionTimeSec,
          durationSec: durationSec || undefined,
          volume: 1,
          createdAt: Date.now(),
        });
        addedCount++;
      } catch (err) {
        errors.push(
          err instanceof Error ? `${file.name}: ${err.message}` : `Gagal memproses "${file.name}".`,
        );
      }
    }

    setIsProcessing(false);
    if (addedCount > 0) {
      setNotice(`${addedCount} efek suara berhasil ditambahkan ke proyek.`);
    }
    if (errors.length > 0) setError(errors.join(' '));
  };

  const handleUploadInputChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(ev.target.files ?? []);
    ev.target.value = '';
    void handleUploadFiles(files);
  };

  useEffect(() => {
    return () => {
      discardRecordingRef.current = true;
      clearRecordingTimer();
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.ondataavailable = null;
        recorder.onerror = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // Ignore cleanup failures.
          }
        }
      }
      stopRecordingStream();
    };
  }, []);

  const currentPlayheadSec = Number.isFinite(currentTimeSec) ? Math.max(0, currentTimeSec) : 0;
  const safeTotalDuration = Number.isFinite(totalDuration) ? Math.max(0, totalDuration) : 0;

  return (
    <section
      data-testid="sound-fx-panel"
      aria-labelledby="sound-fx-title"
      className="bg-[#F2EFE9] border border-[#DFD9CE] rounded-2xl p-4 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Music className="w-4 h-4 text-[#2C5282]" />
            <h2 id="sound-fx-title" className="text-sm font-semibold text-[#181715]">
              Sound FX
            </h2>
            <span className="text-[11px] font-medium text-[#6B655D] bg-[#E6E0D5] px-2 py-0.5 rounded-full">
              {clips.length} klip
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5C564E] leading-relaxed max-w-2xl">
            Tambahkan suara latar atau efek. Contoh: rekam <strong>kicauan burung</strong> secara
            manual dari mikrofon, atau unggah audio ke proyek animasi. Klip dicampur saat Putar
            dan ikut disimpan pada ekspor video.
          </p>
        </div>
        <span className="text-[11px] text-[#6B655D] shrink-0">
          Durasi animasi {formatSeconds(safeTotalDuration)}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-3 space-y-3 lg:col-span-2">
          <div>
            <h3 className="text-xs font-semibold text-[#181715]">Rekam Sound FX secara manual</h3>
            <p className="mt-1 text-[11px] text-[#6B655D] leading-relaxed">
              Rekam kicauan, suara lingkungan, atau efek lain dari mikrofon. Setelah berhenti,
              rekaman otomatis masuk ke proyek.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isRecording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#9B2C2C] text-[#FAF8F5] text-xs font-medium hover:bg-[#7F2424] disabled:opacity-50 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Mulai Rekam</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs font-medium hover:bg-[#2E2C28] cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Berhenti &amp; Masukkan</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopRecording(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#9B2C2C]">
                  <span className="w-2 h-2 rounded-full bg-[#9B2C2C] animate-pulse" />
                  {formatSeconds(recordingElapsedSec)}
                </span>
              </>
            )}
            {isProcessing && <span className="text-xs text-[#5C564E]">Memproses audio...</span>}
          </div>
        </div>

        <div className="rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-3 space-y-3">
          <div>
            <h3 className="text-xs font-semibold text-[#181715]">Unggah audio</h3>
            <p className="mt-1 text-[11px] text-[#6B655D] leading-relaxed">
              MP3, WAV, OGG, WebM, M4A, AAC, FLAC. Bisa pilih lebih dari satu.
            </p>
          </div>
          <input
            ref={uploadInputRef}
            type="file"
            accept={AUDIO_ACCEPT}
            multiple
            onChange={handleUploadInputChange}
            className="sr-only"
            aria-label="Pilih berkas efek suara"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={isProcessing}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C5282]/40 bg-[#2C5282]/10 text-xs font-medium text-[#1E3A5F] hover:bg-[#2C5282]/18 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Unggah Sound FX</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end gap-3 rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-3">
        <label className="flex-1 min-w-[180px] space-y-1">
          <span className="block text-[11px] font-medium text-[#4A453E]">
            Masukkan di detik
          </span>
          <input
            type="number"
            min={0}
            step={0.1}
            value={insertionTimeSec}
            onChange={(ev) => setInsertionTimeSec(normalizeInsertionTime(ev.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm text-[#181715] focus:outline-none focus:border-[#2C5282]"
          />
        </label>
        <button
          type="button"
          onClick={() => setInsertionTimeSec(Math.min(currentPlayheadSec, safeTotalDuration || currentPlayheadSec))}
          className="px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
        >
          Di posisi Putar
        </button>
        <p className="text-[11px] text-[#6B655D] leading-relaxed sm:max-w-xs">
          Posisi awal klip pada linimasa proyek. Klip suara dapat dipreview dan diedit nama,
          volume, serta waktu.
        </p>
      </div>

      {(notice || error) && (
        <div className="space-y-1">
          {notice && (
            <p role="status" className="text-xs font-medium text-[#2C5282]">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs font-medium text-[#9B2C2C]">
              {error}
            </p>
          )}
        </div>
      )}

      {clips.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D8D1C4] bg-[#FAF8F5] p-4 text-center">
          <p className="text-xs text-[#6B655D]">
            Belum ada Sound FX. Rekam kicauan burung atau unggah suara latar untuk proyek ini.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[#181715]">Klip suara dalam proyek</h3>
          {clips.map((clip) => (
            <article
              key={clip.id}
              className="rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-3 space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#2C5282] bg-[#2C5282]/10 px-1.5 py-0.5 rounded">
                      {clip.source === 'recorded' ? 'Rekaman' : 'Unggahan'}
                    </span>
                    {clip.durationSec ? (
                      <span className="text-[11px] text-[#6B655D]">{formatSeconds(clip.durationSec)}</span>
                    ) : null}
                  </div>
                  <label className="block">
                    <span className="sr-only">Nama efek suara</span>
                    <input
                      type="text"
                      value={clip.name}
                      onChange={(ev) => onUpdate(clip.id, { name: ev.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] focus:outline-none focus:border-[#2C5282]"
                    />
                  </label>
                  <audio
                    controls
                    preload="metadata"
                    src={clip.dataUrl}
                    className="w-full h-9"
                    aria-label={`Preview ${clip.name}`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(clip.id)}
                  aria-label={`Hapus efek suara ${clip.name}`}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#9B2C2C] hover:bg-[#EBE6DC] self-start md:self-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr] gap-3">
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-[#4A453E]">
                    Posisi di detik
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={clip.startTimeSec}
                    onChange={(ev) =>
                      onUpdate(clip.id, {
                        startTimeSec: normalizeInsertionTime(ev.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm text-[#181715] focus:outline-none focus:border-[#2C5282]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="flex items-center justify-between text-[11px] font-medium text-[#4A453E]">
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="w-3 h-3" /> Volume
                    </span>
                    <span className="font-mono tabular-nums">{Math.round(clip.volume * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={clip.volume}
                    onChange={(ev) =>
                      onUpdate(clip.id, { volume: clampVolume(Number(ev.target.value), clip.volume) })
                    }
                    className="w-full accent-[#2C5282] cursor-pointer mt-2"
                  />
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
