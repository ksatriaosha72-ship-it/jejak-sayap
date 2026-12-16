export type SketchMedium = 'ink_wash' | 'graphite';

export interface NarrationBeat {
  startRatio: number; // 0..1 within chapter
  endRatio: number;
  text: string;
}

export interface BirdChapter {
  id: string;
  numberLabel: string;
  title: string;
  phaseNote: string;
  startSec: number;
  durationSec: number;
  sketchObservation: string;
  paletteHint: string;
  beats: NarrationBeat[];
}

export interface ActiveChapterState {
  chapter: BirdChapter;
  chapterIndex: number;
  localTimeSec: number;
  localProgress: number; // 0..1
  subtitle: string;
  totalDurationSec: number;
}

export const BIRD_CHAPTERS: BirdChapter[] = [
  {
    id: 'sarang-dan-telur',
    numberLabel: '01',
    title: 'Sarang & Telur',
    phaseNote: 'Fajar Pertama',
    startSec: 0,
    durationSec: 8,
    sketchObservation:
      'Goresan ranting yang saling mengunci membentuk mangkuk hangat; retakan kecil menandai napas kehidupan pertama.',
    paletteHint: 'Kertas fajar hangat, sepia lembut, dan arsiran tinta halus',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.45,
        text: 'Di atas dahan tua, sepasang telur diam menanti cahaya fajar pertama.',
      },
      {
        startRatio: 0.45,
        endRatio: 1,
        text: 'Retakan tipis merambat pelan—seekor anak burung mengetuk dunia luar.',
      },
    ],
  },
  {
    id: 'suapan-pertama',
    numberLabel: '02',
    title: 'Suapan Pertama',
    phaseNote: 'Asuhan Induk',
    startSec: 8,
    durationSec: 8,
    sketchObservation:
      'Kontras gerak antara sayap induk yang mendarat cepat dan paruh kecil yang menengadah penuh harap.',
    paletteHint: 'Sapuan hijau daun pagi dan tinta arang kontras',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.5,
        text: 'Setiap pagi, induknya menembus embun membawa makanan ke tepi sarang.',
      },
      {
        startRatio: 0.5,
        endRatio: 1,
        text: 'Bulu halusnya tumbuh hari demi hari bersama nyanyian angin dan dedaunan.',
      },
    ],
  },
  {
    id: 'belajar-terbang',
    numberLabel: '03',
    title: 'Belajar Terbang',
    phaseNote: 'Kepakan Pertama',
    startSec: 16,
    durationSec: 8,
    sketchObservation:
      'Garis lintasan lengkung menunjukkan keraguan di tepi dahan, jatuh sejenak, lalu terangkat arus udara.',
    paletteHint: 'Sapuan biru langit cerah dengan garis angin ekspresif',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.48,
        text: 'Di ujung ranting tertinggi, ia menatap jurang angin dengan ragu.',
      },
      {
        startRatio: 0.48,
        endRatio: 1,
        text: 'Sempat goyah dan meluncur jatuh—hingga kepakannya menangkap arus udara.',
      },
    ],
  },
  {
    id: 'hujan-dan-bukit',
    numberLabel: '04',
    title: 'Menjelajah Hujan',
    phaseNote: 'Ketangguhan',
    startSec: 24,
    durationSec: 8,
    sketchObservation:
      'Arsiran miring berulang membentuk tirai hujan di atas siluet pegunungan berkabut.',
    paletteHint: 'Abu-abu hujan slate dan garis tinta basah',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.52,
        text: 'Ia melintasi lembah berkabut saat hujan turun menyapu punggung bukit.',
      },
      {
        startRatio: 0.52,
        endRatio: 1,
        text: 'Berteduh sejenak di ranting pinus, mengibaskan air dari ujung sayapnya.',
      },
    ],
  },
  {
    id: 'tarian-langit',
    numberLabel: '05',
    title: 'Membangun Rumah',
    phaseNote: 'Tarian Senja',
    startSec: 32,
    durationSec: 8,
    sketchObservation:
      'Dua garis terbang berpilin simetris di langit senja, lalu bergantian menganyam ranting baru.',
    paletteHint: 'Sapuan keemasan senja dan cokelat ranting hangat',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.5,
        text: 'Di langit senja keemasan, ia menari berpasangan menembus angin sore.',
      },
      {
        startRatio: 0.5,
        endRatio: 1,
        text: 'Ranting demi ranting dikumpulkan kembali untuk merangkai rumah baru.',
      },
    ],
  },
  {
    id: 'lingkaran-kehidupan',
    numberLabel: '06',
    title: 'Lingkaran Kehidupan',
    phaseNote: 'Malam Tenang',
    startSec: 40,
    durationSec: 8,
    sketchObservation:
      'Komposisi tenang di bawah taburan bintang tipis; sarang baru mengulang kisah awal.',
    paletteHint: 'Indigo malam puitis dan kilau cahaya hangat sarang',
    beats: [
      {
        startRatio: 0,
        endRatio: 0.5,
        text: 'Malam turun menyelimuti dahan, menjaga dua telur baru di dalam anyaman.',
      },
      {
        startRatio: 0.5,
        endRatio: 1,
        text: 'Di bawah bintang, kisah sayap yang sama bersiap terulang kembali.',
      },
    ],
  },
];

export function getTotalDuration(chapters: BirdChapter[] = BIRD_CHAPTERS): number {
  if (chapters.length === 0) return 0;
  const last = chapters[chapters.length - 1];
  return last.startSec + last.durationSec;
}

export function clampTime(timeSec: number, chapters: BirdChapter[] = BIRD_CHAPTERS): number {
  const total = getTotalDuration(chapters);
  if (!Number.isFinite(timeSec) || timeSec <= 0) return 0;
  if (timeSec >= total) return total;
  return timeSec;
}

export function getChapterAtTime(
  timeSec: number,
  chapters: BirdChapter[] = BIRD_CHAPTERS,
): ActiveChapterState {
  const total = getTotalDuration(chapters);
  const clamped = clampTime(timeSec, chapters);

  let foundIndex = chapters.length - 1;
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    if (clamped < ch.startSec + ch.durationSec || i === chapters.length - 1) {
      foundIndex = i;
      break;
    }
  }

  const chapter = chapters[foundIndex];
  const localTimeSec = Math.max(0, Math.min(chapter.durationSec, clamped - chapter.startSec));
  const localProgress = chapter.durationSec > 0 ? localTimeSec / chapter.durationSec : 0;

  let subtitle = '';
  for (const beat of chapter.beats) {
    if (localProgress >= beat.startRatio && localProgress <= beat.endRatio) {
      subtitle = beat.text;
      break;
    }
  }
  if (!subtitle && chapter.beats.length > 0) {
    subtitle = chapter.beats[chapter.beats.length - 1].text;
  }

  return {
    chapter,
    chapterIndex: foundIndex,
    localTimeSec,
    localProgress,
    subtitle,
    totalDurationSec: total,
  };
}

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
