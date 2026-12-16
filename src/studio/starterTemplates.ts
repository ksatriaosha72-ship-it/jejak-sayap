import { makeId } from './projectLogic';
import { StrokePoint, StudioFrame, StudioProject, StudioStroke } from './types';

export type BirdStampId =
  | 'nest_egg'
  | 'bird_perched'
  | 'bird_flying'
  | 'branch_leaves'
  | 'cloud_sun';

export type HumanStampId =
  | 'human_standing'
  | 'human_walking'
  | 'human_jumping'
  | 'human_waving'
  | 'human_portrait';

export type SketchStampId = BirdStampId | HumanStampId;

export type TemplateCategory = 'manusia' | 'burung' | 'kosong';

export interface CategorizedTemplate extends StudioProject {
  category: TemplateCategory;
  description: string;
}

function pts(pairs: Array<[number, number]>): StrokePoint[] {
  return pairs.map(([x, y]) => ({ x, y }));
}

function stroke(
  tool: StudioStroke['tool'],
  color: string,
  size: number,
  opacity: number,
  points: StrokePoint[],
): StudioStroke {
  return {
    id: makeId('stk'),
    tool,
    color,
    size,
    opacity,
    points,
  };
}

function makeBranchBaseStrokes(): StudioStroke[] {
  return [
    stroke('watercolor', '#D48B3A', 12, 0.6, pts([[90, 525], [340, 495], [610, 470]])),
    stroke('ink', '#181715', 4.5, 1, pts([[70, 515], [330, 485], [625, 458]])),
    stroke('ink', '#181715', 4, 1, pts([[75, 536], [340, 505], [625, 470]])),
    stroke('watercolor', '#5A7D56', 9, 0.75, pts([[210, 486], [235, 455], [262, 466], [225, 492]])),
    stroke('ink', '#181715', 2.8, 1, pts([[210, 488], [235, 452], [268, 464], [242, 488], [210, 488]])),
    stroke('ink', '#181715', 2.8, 1, pts([[470, 468], [492, 434], [524, 444], [500, 468], [470, 468]])),
  ];
}

function makeFlyingBirdStrokes(
  cx: number,
  cy: number,
  wingTipDy: number,
  scale = 1,
): StudioStroke[] {
  const s = (x: number, y: number): [number, number] => [cx + x * scale, cy + y * scale];
  return [
    stroke('watercolor', '#D48B3A', 10 * scale, 0.65, pts([s(-10, 4), s(14, 6)])),
    stroke(
      'ink',
      '#181715',
      4,
      1,
      pts([
        s(-36, 4),
        s(-14, -14),
        s(18, -14),
        s(38, -2),
        s(16, 16),
        s(-16, 15),
        s(-36, 4),
      ]),
    ),
    stroke('ink', '#181715', 3.6, 1, pts([s(30, -14), s(44, -18), s(52, -8), s(38, 0)])),
    stroke('ink', '#181715', 3.2, 1, pts([s(50, -12), s(68, -8), s(48, -4)])),
    stroke('ink', '#181715', 4.5, 1, pts([s(44, -12)])),
    stroke('ink', '#181715', 3.5, 1, pts([s(-34, 4), s(-72, -10), s(-66, 12), s(-34, 8)])),
    stroke(
      'ink',
      '#181715',
      4.2,
      1,
      pts([
        s(10, -8),
        s(-10, wingTipDy * 0.55),
        s(-36, wingTipDy),
        s(-44, wingTipDy + 14),
        s(-18, 4),
      ]),
    ),
  ];
}

/**
 * Generates expressive hand-sketched human figure strokes around anchor (cx, cy = hip/center).
 */
function makeHumanPoseStrokes(
  cx: number,
  cy: number,
  pose: {
    headTilt?: number;
    leftArm: Array<[number, number]>;
    rightArm: Array<[number, number]>;
    leftLeg: Array<[number, number]>;
    rightLeg: Array<[number, number]>;
    torsoTilt?: number;
    coatColor?: string;
    waveLines?: boolean;
    facing?: 1 | -1;
    scale?: number;
  },
  color = '#181715',
): StudioStroke[] {
  const sc = pose.scale ?? 1;
  const f = pose.facing ?? 1;
  const tilt = pose.torsoTilt ?? 0;
  const p = (dx: number, dy: number): [number, number] => [
    cx + dx * f * sc,
    cy + dy * sc,
  ];

  const coat = pose.coatColor ?? '#2C5282';
  const headX = tilt * 14;

  const result: StudioStroke[] = [
    // Subtle construction / ground shadow
    stroke('pencil', '#64748B', 3, 0.35, pts([p(-42, 152), p(46, 152)])),
    // Watercolor coat wash
    stroke('watercolor', coat, 16 * sc, 0.45, pts([p(headX * 0.3, -44), p(0, 22), p(-6, 52)])),
    // Head ellipse + hair tuft
    stroke('ellipse', color, 3.6, 1, pts([p(headX - 20, -112), p(headX + 20, -68)])),
    stroke('ink', color, 3.2, 1, pts([p(headX - 18, -96), p(headX - 10, -116), p(headX + 12, -114), p(headX + 18, -96)])),
    // Minimal face profile eye + smile
    stroke('ink', color, 3.8, 1, pts([p(headX + 8, -92)])),
    stroke('ink', color, 2.4, 1, pts([p(headX + 5, -79), p(headX + 14, -80)])),
    // Torso coat silhouette
    stroke(
      'ink',
      color,
      3.8,
      1,
      pts([
        p(headX - 16, -60),
        p(headX + 18, -60),
        p(22, 34),
        p(-24, 34),
        p(headX - 16, -60),
      ]),
    ),
    // Back arm
    stroke('ink', color, 3.4, 0.9, pts(pose.leftArm.map(([x, y]) => p(x, y)))),
    // Front arm
    stroke('ink', color, 3.6, 1, pts(pose.rightArm.map(([x, y]) => p(x, y)))),
    // Back leg
    stroke('ink', color, 3.8, 0.9, pts(pose.leftLeg.map(([x, y]) => p(x, y)))),
    // Front leg
    stroke('ink', color, 4.0, 1, pts(pose.rightLeg.map(([x, y]) => p(x, y)))),
  ];

  if (pose.waveLines) {
    const tip = pose.rightArm[pose.rightArm.length - 1];
    result.push(
      stroke('pencil', '#2C5282', 2.2, 0.65, pts([p(tip[0] + 14, tip[1] - 12), p(tip[0] + 24, tip[1] - 24)])),
      stroke('pencil', '#2C5282', 2.2, 0.65, pts([p(tip[0] + 18, tip[1] + 4), p(tip[0] + 30, tip[1] - 2)])),
    );
  }

  return result;
}

function makeHumanPortraitStrokes(cx: number, cy: number, color = '#181715'): StudioStroke[] {
  const p = (dx: number, dy: number): [number, number] => [cx + dx, cy + dy];
  return [
    // Soft cheek/warm portrait wash
    stroke('watercolor', '#D48B3A', 18, 0.35, pts([p(-36, 10), p(0, 34), p(36, 10)])),
    // Artist construction guidelines (light graphite)
    stroke('pencil', '#64748B', 1.8, 0.4, pts([p(0, -145), p(0, 130)])),
    stroke('pencil', '#64748B', 1.8, 0.4, pts([p(-90, -10), p(90, -10)])),
    // Head contour
    stroke('ellipse', color, 4.0, 1, pts([p(-72, -110), p(72, 85)])),
    // Flowing sketched hair
    stroke('ink', color, 4.2, 1, pts([p(-74, -22), p(-76, -86), p(-28, -124), p(32, -122), p(74, -84), p(72, -20)])),
    stroke('pencil', color, 2.8, 0.8, pts([p(-56, -88), p(-10, -110), p(48, -92)])),
    // Eyebrows & eyes
    stroke('ink', color, 3.0, 1, pts([p(-46, -28), p(-28, -33), p(-12, -28)])),
    stroke('ink', color, 3.0, 1, pts([p(12, -28), p(28, -33), p(46, -28)])),
    stroke('ink', color, 3.2, 1, pts([p(-42, -12), p(-28, -18), p(-14, -12), p(-28, -8), p(-42, -12)])),
    stroke('ink', color, 3.2, 1, pts([p(14, -12), p(28, -18), p(42, -12), p(28, -8), p(14, -12)])),
    stroke('ink', color, 5.2, 1, pts([p(-28, -13)])),
    stroke('ink', color, 5.2, 1, pts([p(28, -13)])),
    // Nose bridge & tip
    stroke('ink', color, 2.8, 1, pts([p(-2, -14), p(-5, 18), p(8, 22)])),
    // Gentle smile
    stroke('ink', color, 3.0, 1, pts([p(-22, 44), p(0, 54), p(24, 44)])),
    // Neck & collar
    stroke('ink', color, 3.6, 1, pts([p(-28, 76), p(-32, 128)])),
    stroke('ink', color, 3.6, 1, pts([p(28, 76), p(32, 128)])),
    stroke('ink', color, 3.8, 1, pts([p(-95, 165), p(-32, 126), p(0, 142), p(32, 126), p(95, 165)])),
  ];
}

export function createStampStrokes(
  stamp: SketchStampId,
  cx: number,
  cy: number,
  color = '#181715',
): StudioStroke[] {
  if (stamp === 'human_standing') {
    return makeHumanPoseStrokes(
      cx,
      cy,
      {
        leftArm: [[-16, -54], [-34, -8], [-28, 36]],
        rightArm: [[18, -54], [34, -6], [28, 38]],
        leftLeg: [[-14, 34], [-18, 92], [-20, 146], [-32, 148]],
        rightLeg: [[12, 34], [18, 92], [22, 146], [36, 148]],
        coatColor: '#2C5282',
      },
      color,
    );
  }

  if (stamp === 'human_walking') {
    return makeHumanPoseStrokes(
      cx,
      cy,
      {
        torsoTilt: 0.45,
        leftArm: [[-10, -54], [-40, -16], [-56, 18]],
        rightArm: [[18, -54], [48, -18], [62, 8]],
        leftLeg: [[-10, 34], [-34, 88], [-58, 142], [-72, 144]],
        rightLeg: [[14, 34], [40, 86], [52, 144], [68, 144]],
        coatColor: '#6B4C35',
      },
      color,
    );
  }

  if (stamp === 'human_jumping') {
    return makeHumanPoseStrokes(
      cx,
      cy - 34,
      {
        torsoTilt: 0.3,
        leftArm: [[-14, -56], [-48, -94], [-64, -126]],
        rightArm: [[18, -56], [52, -98], [66, -130]],
        leftLeg: [[-12, 34], [-38, 78], [-22, 118]],
        rightLeg: [[14, 34], [44, 72], [24, 112]],
        coatColor: '#D48B3A',
        waveLines: true,
      },
      color,
    );
  }

  if (stamp === 'human_waving') {
    return makeHumanPoseStrokes(
      cx,
      cy,
      {
        leftArm: [[-16, -54], [-32, -8], [-24, 36]],
        rightArm: [[18, -54], [46, -86], [60, -124]],
        leftLeg: [[-14, 34], [-18, 92], [-22, 146], [-34, 148]],
        rightLeg: [[12, 34], [18, 92], [22, 146], [36, 148]],
        coatColor: '#5A7D56',
        waveLines: true,
      },
      color,
    );
  }

  if (stamp === 'human_portrait') {
    return makeHumanPortraitStrokes(cx, cy - 10, color);
  }

  if (stamp === 'bird_flying') {
    return makeFlyingBirdStrokes(cx, cy, -64, 1.05).map((st) => ({
      ...st,
      color: st.tool === 'watercolor' ? st.color : color,
    }));
  }

  if (stamp === 'bird_perched') {
    const p = (dx: number, dy: number): [number, number] => [cx + dx, cy + dy];
    return [
      stroke('watercolor', '#D48B3A', 10, 0.65, pts([p(8, -14), p(20, -6)])),
      stroke('ink', color, 4, 1, pts([p(-28, -4), p(-12, -28), p(18, -28), p(30, -8), p(14, 12), p(-16, 10), p(-28, -4)])),
      stroke('ink', color, 3.8, 1, pts([p(14, -26), p(26, -42), p(42, -32), p(30, -16)])),
      stroke('ink', color, 3.2, 1, pts([p(40, -34), p(56, -30), p(39, -24)])),
      stroke('ink', color, 4.5, 1, pts([p(33, -34)])),
      stroke('ink', color, 3.5, 1, pts([p(-26, -2), p(-62, 14), p(-54, 22), p(-22, 6)])),
      stroke('ink', color, 3.2, 1, pts([p(-4, 10), p(-6, 30), p(-14, 30), p(2, 30)])),
      stroke('ink', color, 3.2, 1, pts([p(10, 10), p(8, 30), p(16, 30)])),
    ];
  }

  if (stamp === 'nest_egg') {
    const p = (dx: number, dy: number): [number, number] => [cx + dx, cy + dy];
    return [
      stroke('watercolor', '#D48B3A', 12, 0.55, pts([p(-80, 18), p(0, 32), p(80, 18)])),
      stroke('ink', color, 3.5, 1, pts([p(-28, 0), p(-26, -34), p(-6, -38), p(2, -4), p(-28, 0)])),
      stroke('ink', color, 3.5, 1, pts([p(10, 0), p(16, -28), p(34, -26), p(36, 2), p(10, 0)])),
      stroke('ink', color, 4.2, 1, pts([p(-95, 0), p(-72, 36), p(0, 48), p(72, 36), p(95, 0)])),
      stroke('pencil', color, 2.5, 0.85, pts([p(-84, 12), p(84, 10)])),
      stroke('pencil', color, 2.5, 0.85, pts([p(-68, 26), p(66, 22)])),
    ];
  }

  if (stamp === 'cloud_sun') {
    const p = (dx: number, dy: number): [number, number] => [cx + dx, cy + dy];
    return [
      stroke('watercolor', '#D48B3A', 20, 0.55, pts([p(70, -45), p(95, -45)])),
      stroke('ellipse', color, 3.2, 1, pts([p(48, -75), p(114, -12)])),
      stroke('watercolor', '#64748B', 14, 0.25, pts([p(-80, 10), p(0, 6), p(45, 14)])),
      stroke('ink', color, 3.4, 1, pts([p(-96, 20), p(-104, -4), p(-72, -24), p(-34, -38), p(12, -26), p(44, -8), p(46, 20), p(-96, 20)])),
    ];
  }

  // branch_leaves
  const p = (dx: number, dy: number): [number, number] => [cx + dx, cy + dy];
  return [
    stroke('watercolor', '#D48B3A', 11, 0.5, pts([p(-160, 16), p(0, 4), p(160, -10)])),
    stroke('ink', color, 4.2, 1, pts([p(-170, 10), p(0, -2), p(170, -16)])),
    stroke('ink', color, 3.8, 1, pts([p(-168, 28), p(0, 14), p(170, -4)])),
    stroke('watercolor', '#5A7D56', 8, 0.65, pts([p(-50, -6), p(-34, -34), p(-10, -24)])),
    stroke('ink', color, 2.8, 1, pts([p(-50, -4), p(-34, -36), p(-6, -24), p(-28, -4), p(-50, -4)])),
    stroke('ink', color, 2.8, 1, pts([p(55, -14), p(72, -44), p(100, -34), p(76, -14), p(55, -14)])),
  ];
}

export function createStarterTemplates(): CategorizedTemplate[] {
  const now = Date.now();

  // 1. Bird: Kepakan Sayap Pertama
  const wingFlipbookFrames: StudioFrame[] = [
    {
      id: makeId('frm'),
      label: 'Frame 1',
      caption: 'Di tepi ranting pagi, seekor burung bersiap mengepakkan sayap.',
      hold: 2,
      strokes: [...makeBranchBaseStrokes(), ...createStampStrokes('bird_perched', 525, 434)],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 2',
      caption: 'Ia melompat ringan meninggalkan ranting.',
      hold: 1,
      strokes: [...makeBranchBaseStrokes(), ...makeFlyingBirdStrokes(610, 390, -72, 1.0)],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 3',
      caption: 'Kepakan kuat mendorong tubuhnya menembus angin.',
      hold: 1,
      strokes: [
        ...makeBranchBaseStrokes(),
        ...makeFlyingBirdStrokes(725, 345, 58, 1.0),
        stroke('pencil', '#2C5282', 2.4, 0.65, pts([[580, 375], [645, 360]])),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 4',
      caption: 'Melayang tinggi di antara awan tipis.',
      hold: 1,
      strokes: [...makeBranchBaseStrokes(), ...makeFlyingBirdStrokes(855, 290, -68, 0.96)],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 5',
      caption: 'Menangkap arus udara hangat di langit pagi.',
      hold: 1,
      strokes: [...makeBranchBaseStrokes(), ...makeFlyingBirdStrokes(985, 235, 44, 0.92)],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 6',
      caption: 'Terbang bebas menuju cakrawala.',
      hold: 2,
      strokes: [
        ...makeBranchBaseStrokes(),
        ...makeFlyingBirdStrokes(1110, 185, -40, 0.88),
        stroke('pencil', '#2C5282', 2.2, 0.6, pts([[960, 225], [1035, 204]])),
      ],
      redoStack: [],
    },
  ];

  // 2. Human: Siklus Langkah Manusia (6-frame classic walk cycle)
  const walkPoses: Array<{ x: number; y: number; caption: string; leftArm: Array<[number, number]>; rightArm: Array<[number, number]>; leftLeg: Array<[number, number]>; rightLeg: Array<[number, number]>; tilt: number }> = [
    {
      x: 340,
      y: 430,
      caption: 'Langkah pertama dimulai dengan tumpuan tumit ke depan.',
      tilt: 0.4,
      leftArm: [[-10, -54], [-34, -14], [-48, 18]],
      rightArm: [[18, -54], [44, -16], [58, 12]],
      leftLeg: [[-10, 34], [-30, 88], [-52, 142], [-64, 144]],
      rightLeg: [[14, 34], [38, 86], [52, 142], [68, 142]],
    },
    {
      x: 450,
      y: 436,
      caption: 'Lutut depan menekuk lembut menahan bobot tubuh.',
      tilt: 0.45,
      leftArm: [[-10, -54], [-22, -12], [-26, 26]],
      rightArm: [[18, -54], [28, -10], [34, 24]],
      leftLeg: [[-10, 34], [-18, 92], [-34, 142], [-46, 146]],
      rightLeg: [[14, 34], [28, 88], [26, 142], [42, 142]],
    },
    {
      x: 560,
      y: 424,
      caption: 'Kaki belakang melintas sejajar di titik tengah langkah.',
      tilt: 0.25,
      leftArm: [[-10, -54], [6, -12], [18, 22]],
      rightArm: [[18, -54], [-8, -10], [-14, 24]],
      leftLeg: [[-10, 34], [14, 82], [2, 134], [16, 136]],
      rightLeg: [[14, 34], [14, 88], [14, 144], [28, 144]],
    },
    {
      x: 680,
      y: 416,
      caption: 'Tumit mendorong tubuh naik menuju titik tertinggi.',
      tilt: 0.4,
      leftArm: [[-10, -54], [36, -18], [52, 10]],
      rightArm: [[18, -54], [-24, -14], [-36, 18]],
      leftLeg: [[-10, 34], [32, 84], [46, 138], [60, 140]],
      rightLeg: [[14, 34], [-14, 92], [-36, 142], [-48, 146]],
    },
    {
      x: 800,
      y: 432,
      caption: 'Ayunan tangan menjaga keseimbangan irama berjalan.',
      tilt: 0.42,
      leftArm: [[-10, -54], [42, -16], [56, 14]],
      rightArm: [[18, -54], [-34, -14], [-48, 20]],
      leftLeg: [[-10, 34], [26, 86], [24, 142], [38, 142]],
      rightLeg: [[14, 34], [-16, 90], [-30, 142], [-44, 146]],
    },
    {
      x: 920,
      y: 424,
      caption: 'Siklus langkah berlanjut mantap menyusuri jalan pagi.',
      tilt: 0.3,
      leftArm: [[-10, -54], [10, -10], [-4, 24]],
      rightArm: [[18, -54], [22, -10], [28, 22]],
      leftLeg: [[-10, 34], [-8, 88], [-10, 144], [4, 144]],
      rightLeg: [[14, 34], [26, 82], [18, 132], [32, 134]],
    },
  ];

  const humanWalkFrames: StudioFrame[] = walkPoses.map((wp, idx) => ({
    id: makeId('frm'),
    label: `Frame ${idx + 1}`,
    caption: wp.caption,
    hold: 1,
    strokes: [
      stroke('ink', '#64748B', 2.2, 0.45, pts([[120, 582], [1140, 582]])),
      ...makeHumanPoseStrokes(
        wp.x,
        wp.y,
        {
          torsoTilt: wp.tilt,
          leftArm: wp.leftArm,
          rightArm: wp.rightArm,
          leftLeg: wp.leftLeg,
          rightLeg: wp.rightLeg,
          coatColor: '#2C5282',
        },
        '#181715',
      ),
    ],
    redoStack: [],
  }));

  // 3. Human: Lompatan Gembira (5 frames)
  const humanJumpFrames: StudioFrame[] = [
    {
      id: makeId('frm'),
      label: 'Frame 1',
      caption: 'Berdiri tenang mengumpulkan tenaga sebelum melompat.',
      hold: 2,
      strokes: [
        stroke('ink', '#64748B', 2.2, 0.45, pts([[260, 576], [1020, 576]])),
        ...createStampStrokes('human_standing', 640, 424),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 2',
      caption: 'Lutut menekuk rendah bersiap menolak tanah.',
      hold: 1,
      strokes: [
        stroke('ink', '#64748B', 2.2, 0.45, pts([[260, 576], [1020, 576]])),
        ...makeHumanPoseStrokes(640, 456, {
          torsoTilt: 0.55,
          leftArm: [[-12, -52], [-42, -16], [-56, 6]],
          rightArm: [[18, -52], [-18, -10], [-36, 12]],
          leftLeg: [[-12, 30], [26, 68], [-12, 114], [-26, 118]],
          rightLeg: [[14, 30], [42, 66], [14, 116], [28, 118]],
          coatColor: '#D48B3A',
        }),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 3',
      caption: 'Tubuh melenting ke atas dengan kedua tangan terangkat!',
      hold: 2,
      strokes: [
        stroke('ink', '#64748B', 2.2, 0.45, pts([[260, 576], [1020, 576]])),
        ...createStampStrokes('human_jumping', 640, 360),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 4',
      caption: 'Mendarat kembali dengan lutut lentur meredam hentakan.',
      hold: 1,
      strokes: [
        stroke('ink', '#64748B', 2.2, 0.45, pts([[260, 576], [1020, 576]])),
        ...makeHumanPoseStrokes(640, 448, {
          torsoTilt: 0.4,
          leftArm: [[-12, -52], [-38, -22], [-48, 4]],
          rightArm: [[18, -52], [44, -24], [52, 4]],
          leftLeg: [[-12, 32], [-26, 76], [-18, 124], [-32, 126]],
          rightLeg: [[14, 32], [30, 74], [20, 124], [36, 126]],
          coatColor: '#D48B3A',
        }),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 5',
      caption: 'Kembali berdiri tegak sambil melambai gembira.',
      hold: 2,
      strokes: [
        stroke('ink', '#64748B', 2.2, 0.45, pts([[260, 576], [1020, 576]])),
        ...createStampStrokes('human_waving', 640, 424),
      ],
      redoStack: [],
    },
  ];

  // 4. Human + Bird: Sahabat di Taman (5 frames)
  const humanAndBirdFrames: StudioFrame[] = [
    {
      id: makeId('frm'),
      label: 'Frame 1',
      caption: 'Seorang sahabat berdiri di taman pagi memandang langit.',
      hold: 2,
      strokes: [
        ...createStampStrokes('cloud_sun', 880, 145),
        ...createStampStrokes('branch_leaves', 220, 230),
        ...createStampStrokes('human_standing', 460, 430),
        ...createStampStrokes('bird_perched', 290, 198),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 2',
      caption: 'Burung kecil mengepakkan sayap menyapa dari dahan.',
      hold: 1,
      strokes: [
        ...createStampStrokes('cloud_sun', 880, 145),
        ...createStampStrokes('branch_leaves', 220, 230),
        ...createStampStrokes('human_waving', 460, 430),
        ...makeFlyingBirdStrokes(420, 200, -56, 0.9),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 3',
      caption: 'Tangan melambai hangat saat burung meluncur melintasi langit.',
      hold: 1,
      strokes: [
        ...createStampStrokes('cloud_sun', 880, 145),
        ...createStampStrokes('branch_leaves', 220, 230),
        ...createStampStrokes('human_waving', 460, 430),
        ...makeFlyingBirdStrokes(610, 185, 42, 0.95),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 4',
      caption: 'Langkah manusia mengikuti arah terbang menuju bukit.',
      hold: 2,
      strokes: [
        ...createStampStrokes('cloud_sun', 880, 145),
        ...createStampStrokes('branch_leaves', 220, 230),
        ...createStampStrokes('human_walking', 580, 430),
        ...makeFlyingBirdStrokes(840, 165, -48, 0.9),
      ],
      redoStack: [],
    },
  ];

  // 5. Human Portrait Expression (4 frames)
  const portraitFrames: StudioFrame[] = [
    {
      id: makeId('frm'),
      label: 'Frame 1',
      caption: 'Sketsa potret wajah dengan garis bantu proporsi klasik.',
      hold: 2,
      strokes: createStampStrokes('human_portrait', 640, 350),
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 2',
      caption: 'Kedipan mata lembut memberi kesan hidup pada potret pensil.',
      hold: 1,
      strokes: [
        ...createStampStrokes('human_portrait', 640, 350).slice(0, 8),
        stroke('ink', '#181715', 3.4, 1, pts([[598, 328], [626, 328]])),
        stroke('ink', '#181715', 3.4, 1, pts([[654, 328], [682, 328]])),
        ...createStampStrokes('human_portrait', 640, 350).slice(13),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 3',
      caption: 'Mata kembali terbuka dengan senyum lebih hangat.',
      hold: 2,
      strokes: [
        ...createStampStrokes('human_portrait', 640, 350),
        stroke('watercolor', '#9B2C2C', 10, 0.25, pts([[592, 356], [608, 358]])),
        stroke('watercolor', '#9B2C2C', 10, 0.25, pts([[672, 356], [688, 358]])),
      ],
      redoStack: [],
    },
  ];

  // 6. Bird: Anak Burung Menetas (4 frames)
  const hatchFrames: StudioFrame[] = [
    {
      id: makeId('frm'),
      label: 'Frame 1',
      caption: 'Telur berbintik diam di dalam sarang hangat.',
      hold: 2,
      strokes: createStampStrokes('nest_egg', 640, 420),
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 2',
      caption: 'Retakan kecil mulai muncul di kulit telur.',
      hold: 1,
      strokes: [
        ...createStampStrokes('nest_egg', 640, 420),
        stroke('ink', '#181715', 2.8, 1, pts([[622, 392], [630, 400], [620, 410]])),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 3',
      caption: 'Anak burung mulai menengok keluar.',
      hold: 2,
      strokes: [
        ...createStampStrokes('nest_egg', 640, 420),
        stroke('watercolor', '#D48B3A', 10, 0.7, pts([[628, 372], [632, 360]])),
        stroke('ink', '#181715', 3.4, 1, pts([[614, 384], [622, 358], [642, 362], [646, 384]])),
        stroke('ink', '#181715', 3, 1, pts([[642, 366], [658, 360], [642, 374]])),
      ],
      redoStack: [],
    },
    {
      id: makeId('frm'),
      label: 'Frame 4',
      caption: 'Kicauan pertamanya menyambut pagi.',
      hold: 2,
      strokes: [
        ...createStampStrokes('nest_egg', 640, 420),
        stroke('watercolor', '#D48B3A', 10, 0.7, pts([[628, 368], [632, 356]])),
        stroke('ink', '#181715', 3.4, 1, pts([[614, 384], [622, 354], [642, 358], [646, 384]])),
        stroke('ink', '#181715', 3, 1, pts([[642, 360], [662, 350], [644, 368], [660, 376], [640, 372]])),
        stroke('pencil', '#2C5282', 2.2, 0.7, pts([[668, 344], [682, 336]])),
        stroke('pencil', '#2C5282', 2.2, 0.7, pts([[672, 358], [688, 356]])),
      ],
      redoStack: [],
    },
  ];

  // 7. Blank studio
  const blankProject: CategorizedTemplate = {
    id: 'template-kanvas-kosong',
    title: 'Kanvas Sketsa Baru',
    category: 'kosong',
    description: 'Satu frame kertas kosong siap untuk menggambar animasi dari awal.',
    fps: 8,
    paperStyle: 'cotton',
    lineBoil: true,
    frames: [
      {
        id: makeId('frm'),
        label: 'Frame 1',
        caption: 'Adegan pembuka sketsa Anda.',
        hold: 1,
        strokes: [],
        redoStack: [],
      },
    ],
    updatedAt: now,
  };

  return [
    {
      id: 'template-kepakan-sayap',
      title: 'Kepakan Sayap Pertama',
      category: 'burung',
      description: 'Seekor burung bertengger lalu mengepakkan sayap terbang menuju langit pagi.',
      fps: 6,
      paperStyle: 'cotton',
      lineBoil: true,
      frames: wingFlipbookFrames,
      updatedAt: now,
    },
    {
      id: 'template-langkah-manusia',
      title: 'Langkah Manusia (Siklus Jalan)',
      category: 'manusia',
      description: 'Siklus berjalan 6 frame lengkap dengan ayunan tangan dan tumpuan kaki.',
      fps: 8,
      paperStyle: 'ruled',
      lineBoil: true,
      frames: humanWalkFrames,
      updatedAt: now,
    },
    {
      id: 'template-lompatan-gembira',
      title: 'Lompatan Manusia Gembira',
      category: 'manusia',
      description: 'Pose jongkok ancang-ancang, melompat ke udara, mendarat, dan melambai.',
      fps: 6,
      paperStyle: 'cotton',
      lineBoil: true,
      frames: humanJumpFrames,
      updatedAt: now,
    },
    {
      id: 'template-sahabat-taman',
      title: 'Manusia & Burung di Taman',
      category: 'manusia',
      description: 'Sketsa cerita manusia melambai saat burung terbang melintasi dahan.',
      fps: 4,
      paperStyle: 'cotton',
      lineBoil: true,
      frames: humanAndBirdFrames,
      updatedAt: now,
    },
    {
      id: 'template-potret-wajah',
      title: 'Potret Wajah & Kedipan',
      category: 'manusia',
      description: 'Sketsa potret wajah dengan garis proporsi klasik dan animasi kedipan.',
      fps: 4,
      paperStyle: 'cotton',
      lineBoil: true,
      frames: portraitFrames,
      updatedAt: now,
    },
    {
      id: 'template-telur-menetas',
      title: 'Anak Burung Menetas',
      category: 'burung',
      description: 'Telur berbintik retak perlahan dan anak burung menyapa pagi.',
      fps: 4,
      paperStyle: 'cotton',
      lineBoil: true,
      frames: hatchFrames,
      updatedAt: now,
    },
    blankProject,
  ];
}
