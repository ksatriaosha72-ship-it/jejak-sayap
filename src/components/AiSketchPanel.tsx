import React, { useState } from 'react';
import { ImagePlus, Sparkles } from 'lucide-react';
import { authFetch } from '../auth/session';

export interface AiSketchResult {
  dataUrl: string;
  mimeType: string;
  name: string;
  prompt?: string;
  style?: string;
}

interface AiSketchPanelProps {
  onInsert: (result: AiSketchResult) => Promise<void>;
}

const STYLE_OPTIONS = [
  { id: 'pencil', label: 'Pensil Arang' },
  { id: 'ink', label: 'Tinta & Cat Air' },
  { id: 'line', label: 'Sketsa Garis Bersih' },
  { id: 'watercolor', label: 'Cat Air Lembut' },
] as const;

const PROMPT_EXAMPLES = [
  'Burung kecil di ranting pagi',
  'Sarang burung di dahan dengan daun',
  'Manusia melambai di pinggir jalan',
  'Burung terbang di antara awan',
];

export function AiSketchPanel({ onInsert }: AiSketchPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<(typeof STYLE_OPTIONS)[number]['id']>('pencil');
  const [result, setResult] = useState<AiSketchResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInserting, setIsInserting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGenerate = async () => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setError('Tulis dulu apa yang ingin digambar.');
      return;
    }
    if (cleanPrompt.length > 1200) {
      setError('Prompt maksimal 1200 karakter.');
      return;
    }

    setIsGenerating(true);
    setError('');
    setNotice('');
    try {
      const response = await authFetch('/api/ai-sketch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleanPrompt, style }),
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<AiSketchResult> & {
        error?: string;
        message?: string;
        detail?: string;
        providerReason?: string;
        providerStatus?: number | null;
        keyStatus?: string;
        interactionStatus?: string;
      };
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Sesi berakhir. Silakan masuk kembali.');
        }
        throw new Error(
          payload.error ||
            payload.message ||
            payload.detail ||
            payload.providerReason ||
            `Gagal membuat gambar sketsa AI (HTTP ${response.status}). Cek /api/ai-sketch, GEMINI_API_KEY, dan log server.`,
        );
      }
      if (!payload.dataUrl || !payload.mimeType) throw new Error('Output gambar AI tidak valid.');

      setResult({
        dataUrl: payload.dataUrl,
        mimeType: payload.mimeType,
        name: payload.name || 'ai-sketsa.png',
        prompt: payload.prompt,
        style: payload.style,
      });
      setNotice('Sketsa AI siap. Periksa preview, lalu masukkan ke frame aktif.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat gambar sketsa AI.';
      setError(
        /failed to fetch|networkerror/i.test(message)
          ? 'Gagal membuat gambar sketsa AI. Endpoint /api/ai-sketch tidak dapat dihubungi; cek server API dan koneksi.'
          : message,
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInsert = async () => {
    if (!result) return;
    setIsInserting(true);
    setError('');
    try {
      await onInsert(result);
      setNotice('Sketsa AI dimasukkan ke gambar latar frame aktif.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memasukkan gambar AI.');
    } finally {
      setIsInserting(false);
    }
  };

  return (
    <div id="ai-sketch-panel" className="mt-3 rounded-xl border border-[#2C5282]/30 bg-[#2C5282]/5 p-3 space-y-3">
      <div className="flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-[#2C5282]" />
        <h3 className="text-xs font-semibold text-[#181715]">Buat Sketsa dengan AI</h3>
      </div>
      <p className="text-[11px] text-[#5C564E] leading-relaxed">
        Deskripsikan gambar; AI membuatkan sketsa bergaya seperti frame di website ini, lalu hasilnya
        bisa disisipkan, diatur posisi, disalin, diekspor, dan diberi goresan di atasnya.
      </p>

      <label className="block space-y-1">
        <span className="block text-[11px] font-medium text-[#4A453E]">Prompt gambar</span>
        <textarea
          value={prompt}
          onChange={(ev) => setPrompt(ev.target.value)}
          maxLength={1200}
          rows={3}
          placeholder="Contoh: Burung kecil di ranting pagi..."
          className="w-full px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs text-[#181715] focus:outline-none focus:border-[#2C5282] resize-y"
        />
      </label>

      <div className="flex flex-wrap gap-1.5">
        {PROMPT_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setPrompt(example)}
            className="px-2 py-1 rounded-md border border-[#D8D1C4] bg-[#FAF8F5] text-[10px] text-[#4A453E] hover:bg-[#EBE6DC] cursor-pointer"
          >
            {example}
          </button>
        ))}
      </div>

      <label className="block space-y-1">
        <span className="block text-[11px] font-medium text-[#4A453E]">Style sketsa</span>
        <select
          value={style}
          onChange={(ev) => setStyle(ev.target.value as (typeof STYLE_OPTIONS)[number]['id'])}
          className="w-full px-3 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs text-[#181715] focus:outline-none focus:border-[#2C5282]"
        >
          {STYLE_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={() => void handleGenerate()}
        disabled={isGenerating || !prompt.trim()}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2C5282] text-[#FAF8F5] text-xs font-medium hover:bg-[#1E3A5F] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>{isGenerating ? 'Membuat sketsa...' : 'Buat Gambar Sketsa AI'}</span>
      </button>

      {result && (
        <div className="rounded-lg border border-[#DFD9CE] bg-[#FAF8F5] p-2 space-y-2">
          <img
            src={result.dataUrl}
            alt="Preview sketsa AI"
            className="w-full aspect-video object-contain rounded border border-[#E3DDD2] bg-[#FAF6EC]"
          />
          <button
            type="button"
            onClick={() => void handleInsert()}
            disabled={isInserting}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C5282]/40 bg-[#FAF8F5] text-[11px] font-medium text-[#1E3A5F] hover:bg-[#EBE6DC] disabled:opacity-50 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{isInserting ? 'Memasukkan...' : 'Masukkan ke Frame Aktif'}</span>
          </button>
        </div>
      )}

      {notice && (
        <p role="status" className="text-[11px] font-medium text-[#2C5282]">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[11px] font-medium text-[#9B2C2C]">
          {error}
        </p>
      )}
    </div>
  );
}
