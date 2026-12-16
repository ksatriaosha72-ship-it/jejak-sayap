import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { getTotalStudioDuration } from '../studio/projectLogic';
import { CategorizedTemplate } from '../studio/starterTemplates';
import { StudioFrameThumb } from './StudioFrameThumb';

interface TemplatePickerModalProps {
  isOpen: boolean;
  templates: CategorizedTemplate[];
  onSelectTemplate: (template: CategorizedTemplate) => void;
  onClose: () => void;
}

type FilterKey = 'all' | 'manusia' | 'burung';

export function TemplatePickerModal({
  isOpen,
  templates,
  onSelectTemplate,
  onClose,
}: TemplatePickerModalProps) {
  const [filter, setFilter] = useState<FilterKey>('all');

  if (!isOpen) return null;

  const filtered = templates.filter((t) => {
    if (filter === 'all') return true;
    return t.category === filter;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/55 p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#FAF8F5] border border-[#D8D1C4] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3DDD2] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="template-modal-title"
              className="font-serif text-2xl font-semibold text-[#181715]"
            >
              Pilih Templat Animasi Sketsa
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#5C564E]">
              Mulai dari templat animasi manusia, burung, atau kanvas kosong lalu ubah tiap frame sesuka Anda.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih templat"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C564E] hover:bg-[#EBE6DC] hover:text-[#181715] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4 pb-2 flex items-center gap-2">
          <div role="group" aria-label="Filter kategori templat" className="flex items-center p-1 rounded-lg bg-[#E6E0D5]">
            {(
              [
                { id: 'all', label: 'Semua Templat' },
                { id: 'manusia', label: 'Sketsa Manusia' },
                { id: 'burung', label: 'Burung & Alam' },
              ] as Array<{ id: FilterKey; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                    : 'text-[#5C564E] hover:text-[#181715]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((tpl) => (
            <article
              key={tpl.id}
              className="flex flex-col rounded-xl border border-[#DFD9CE] bg-[#F2EFE9] p-3"
            >
              <div className="rounded-lg overflow-hidden border border-[#D8D1C4]">
                <StudioFrameThumb frame={tpl.frames[0]} paperStyle={tpl.paperStyle} />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#6B655D]">
                <span>
                  {tpl.category === 'manusia'
                    ? 'Sketsa Manusia'
                    : tpl.category === 'burung'
                      ? 'Burung & Alam'
                      : 'Kosong'}
                </span>
                <span className="font-mono tabular-nums">
                  {tpl.frames.length} frame · {getTotalStudioDuration(tpl.frames, tpl.fps).toFixed(1)}s
                </span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-semibold text-[#181715]">
                {tpl.title}
              </h3>
              <p className="mt-1 text-xs text-[#5C564E] leading-relaxed flex-1">
                {tpl.description}
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectTemplate(tpl);
                  onClose();
                }}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs font-medium hover:bg-[#2E2C28] transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Pakai Templat Ini</span>
              </button>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
