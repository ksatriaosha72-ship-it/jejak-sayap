import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFrameAfter,
  bakeOnionSkinToFrame,
  clearFrameStrokes,
  copyFrameContentToFrame,
  createBlankFrame,
  deleteFrameAt,
  duplicateFrameAt,
  getStrokesBounds,
  getStudioFrameBlendAtTime,
  getStudioFrameIndexAtTime,
  getTotalStudioDuration,
  hitTestStrokes,
  mirrorFrameStrokes,
  mirrorStrokeById,
  moveFrame,
  moveFrameTo,
  parseProjectJson,
  pushStrokeToFrame,
  redoFrameStroke,
  findStrokeAtPoint,
  translateFrameStrokes,
  translateOnionSkinOffset,
  translateStrokeById,
  undoFrameStroke,
} from './projectLogic';
import { StudioFrame, StudioStroke } from './types';

function makeStroke(id: string): StudioStroke {
  return {
    id,
    tool: 'ink',
    color: '#181715',
    size: 4,
    opacity: 1,
    points: [
      { x: 10, y: 10 },
      { x: 50, y: 50 },
    ],
  };
}

test('add, duplicate, move, and delete frames keep labels sequential and guard >= 1 frame', () => {
  const f1 = createBlankFrame(1, 'Awal');
  const added = addFrameAfter([f1], 0, 'Tengah');
  assert.equal(added.frames.length, 2);
  assert.equal(added.nextIndex, 1);
  assert.equal(added.frames[1].label, 'Frame 2');

  const withStroke = pushStrokeToFrame(added.frames[0], makeStroke('s1'));
  const dup = duplicateFrameAt([withStroke, added.frames[1]], 0);
  assert.equal(dup.frames.length, 3);
  assert.equal(dup.frames[1].strokes.length, 1);
  assert.notEqual(dup.frames[1].id, dup.frames[0].id);

  const moved = moveFrame(dup.frames, 1, 1);
  assert.equal(moved.nextIndex, 2);
  assert.equal(moved.frames[2].label, 'Frame 3');

  const del1 = deleteFrameAt(moved.frames, 2);
  assert.equal(del1.frames.length, 2);
  const del2 = deleteFrameAt(del1.frames, 0);
  assert.equal(del2.frames.length, 1);
  const delGuard = deleteFrameAt(del2.frames, 0);
  assert.equal(delGuard.frames.length, 1);
});

test('copyFrameContentToFrame copies drawing and image to an existing target without sharing mutable data', () => {
  const source = {
    ...createBlankFrame(1, 'Sumber'),
    strokes: [makeStroke('source-stroke')],
    backgroundImage: {
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      name: 'kicauan.png',
      width: 400,
      height: 300,
      opacity: 0.8,
      scale: 1.1,
      offsetX: 12,
      offsetY: -8,
      rotationDeg: 5,
      sketchMode: 'sketch' as const,
    },
  };
  const target = {
    ...createBlankFrame(2, 'Target'),
    caption: 'Caption target tetap',
    hold: 3,
    strokes: [makeStroke('target-stroke')],
    redoStack: [makeStroke('target-redo')],
    backgroundImage: null,
  };
  const other = { ...createBlankFrame(3), strokes: [makeStroke('other-stroke')] };

  const copied = copyFrameContentToFrame([source, target, other], 0, 1);
  const copiedTarget = copied[1];

  assert.equal(copiedTarget.id, target.id);
  assert.equal(copiedTarget.label, target.label);
  assert.equal(copiedTarget.caption, 'Caption target tetap');
  assert.equal(copiedTarget.hold, 3);
  assert.equal(copiedTarget.strokes.length, 1);
  assert.notEqual(copiedTarget.strokes[0].id, source.strokes[0].id);
  assert.deepEqual(copiedTarget.strokes[0].points, source.strokes[0].points);
  assert.notEqual(copiedTarget.strokes[0].points, source.strokes[0].points);
  assert.deepEqual(copiedTarget.backgroundImage, source.backgroundImage);
  assert.notEqual(copiedTarget.backgroundImage, source.backgroundImage);
  assert.deepEqual(copiedTarget.redoStack, []);
  assert.equal(copied[2], other);
  assert.equal(copied[0], source);

  // Source and target no longer share mutable stroke point arrays.
  copiedTarget.strokes[0].points[0].x = 999;
  assert.equal(source.strokes[0].points[0].x, 10);
});

test('copyFrameContentToFrame rejects invalid indices and same-frame copies', () => {
  const frames = [createBlankFrame(1), createBlankFrame(2)];
  assert.equal(copyFrameContentToFrame(frames, -1, 1), frames);
  assert.equal(copyFrameContentToFrame(frames, 0, 99), frames);
  assert.equal(copyFrameContentToFrame(frames, 0.5, 1), frames);
  assert.equal(copyFrameContentToFrame(frames, 0, 0), frames);
  const empty: StudioFrame[] = [];
  assert.equal(copyFrameContentToFrame(empty, 0, 0), empty);
});

test('moveFrameTo reorders to any destination without changing frame content, hold, ids, or source project', () => {
  const first = { ...createBlankFrame(1), hold: 2, caption: 'A', strokes: [makeStroke('a')] };
  const second = { ...createBlankFrame(2), hold: 3, caption: 'B' };
  const third = { ...createBlankFrame(3), hold: 4, caption: 'C' };
  const fourth = { ...createBlankFrame(4), hold: 1, caption: 'D' };
  const frames = [first, second, third, fourth];
  const originalSnapshot = JSON.parse(JSON.stringify(frames)) as StudioFrame[];

  const moved = moveFrameTo(frames, 0, 2);
  assert.deepEqual(moved.frames.map((f) => f.caption), ['B', 'C', 'A', 'D']);
  assert.equal(moved.nextIndex, 2);
  assert.deepEqual(moved.frames.map((f) => f.label), ['Frame 1', 'Frame 2', 'Frame 3', 'Frame 4']);
  assert.equal(moved.frames[2].id, first.id);
  assert.equal(moved.frames[2].hold, first.hold);
  assert.deepEqual(moved.frames[2].strokes, first.strokes);
  assert.deepEqual(frames, originalSnapshot);

  assert.equal(moveFrameTo(frames, 1, 1).frames, frames);
  assert.equal(moveFrameTo(frames, -1, 2).frames, frames);
  assert.equal(moveFrameTo(frames, 0, 99).frames, frames);
});

test('mirrorStrokeById flips only selected stroke in place without mutating other content', () => {
  const selected = makeStroke('selected');
  const other = makeStroke('other');
  const snapshot = JSON.parse(JSON.stringify([selected, other])) as StudioStroke[];

  const mirrored = mirrorStrokeById([selected, other], selected.id, 'horizontal');
  assert.deepEqual(mirrored[0].points, [
    { x: 50, y: 10 },
    { x: 10, y: 50 },
  ]);
  assert.equal(mirrored[1], other);
  assert.deepEqual([selected, other], snapshot);

  const vertical = mirrorStrokeById([selected], selected.id, 'vertical');
  assert.deepEqual(vertical[0].points, [
    { x: 10, y: 50 },
    { x: 50, y: 10 },
  ]);
  assert.equal(mirrorStrokeById([selected], 'missing', 'horizontal')[0], selected);
});

test('mirrorFrameStrokes mirrors all stroke points across frame bounds', () => {
  const stroke = makeStroke('stroke');
  const horizontal = mirrorFrameStrokes([stroke], 'horizontal', 100, 80);
  const vertical = mirrorFrameStrokes([stroke], 'vertical', 100, 80);
  assert.deepEqual(horizontal[0].points, [
    { x: 90, y: 10 },
    { x: 50, y: 50 },
  ]);
  assert.deepEqual(vertical[0].points, [
    { x: 10, y: 70 },
    { x: 50, y: 30 },
  ]);
});

test('undo, redo, and clear work cleanly per frame', () => {
  let frame = createBlankFrame(1);
  frame = pushStrokeToFrame(frame, makeStroke('s1'));
  frame = pushStrokeToFrame(frame, makeStroke('s2'));
  assert.equal(frame.strokes.length, 2);

  frame = undoFrameStroke(frame);
  assert.equal(frame.strokes.length, 1);
  assert.equal(frame.redoStack.length, 1);

  frame = redoFrameStroke(frame);
  assert.equal(frame.strokes.length, 2);
  assert.equal(frame.redoStack.length, 0);

  // Pushing new stroke clears redoStack
  frame = undoFrameStroke(frame);
  frame = pushStrokeToFrame(frame, makeStroke('s3'));
  assert.equal(frame.redoStack.length, 0);

  frame = clearFrameStrokes(frame);
  assert.equal(frame.strokes.length, 0);
});

test('getStudioFrameBlendAtTime provides eased crossfades while preserving holds and frame order', () => {
  const frames = [createBlankFrame(1), createBlankFrame(2), createBlankFrame(3)];
  frames[0].hold = 2;
  frames[1].hold = 1;
  frames[2].hold = 1;

  assert.deepEqual(getStudioFrameBlendAtTime(frames, 10, 0), {
    currentIndex: 0,
    nextIndex: 1,
    blend: 0,
  });
  assert.deepEqual(getStudioFrameBlendAtTime(frames, 10, 0.1), {
    currentIndex: 0,
    nextIndex: 1,
    blend: 0,
  });

  // Frame 1 lasts 0.2s. The final 35% can crossfade into Frame 2.
  const fading = getStudioFrameBlendAtTime(frames, 10, 0.18);
  assert.equal(fading.currentIndex, 0);
  assert.equal(fading.nextIndex, 1);
  assert.ok(fading.blend > 0 && fading.blend < 1);

  // Frame 1 has hold=2; Frame 2 begins at 0.2s.
  const frameTwo = getStudioFrameBlendAtTime(frames, 10, 0.2);
  assert.equal(frameTwo.currentIndex, 1);
  assert.equal(frameTwo.nextIndex, 2);

  // Last frame can crossfade back to first frame when looping.
  const loopFade = getStudioFrameBlendAtTime(frames, 10, 0.38, 0.5);
  assert.equal(loopFade.currentIndex, frames.length - 1);
  assert.equal(loopFade.nextIndex, 0);
  assert.ok(loopFade.blend > 0);

  assert.deepEqual(getStudioFrameBlendAtTime([createBlankFrame(1)], 12, 0.2), {
    currentIndex: 0,
    nextIndex: 0,
    blend: 0,
  });
  assert.deepEqual(getStudioFrameBlendAtTime([], 12, 0.2), {
    currentIndex: 0,
    nextIndex: 0,
    blend: 0,
  });
});

test('studio timeline duration and index lookup honor frame hold multipliers', () => {
  const f1 = { ...createBlankFrame(1), hold: 2 };
  const f2 = { ...createBlankFrame(2), hold: 1 };
  const frames = [f1, f2];

  // 3 total units at 6 fps = 0.5 seconds
  assert.equal(getTotalStudioDuration(frames, 6), 0.5);
  assert.equal(getStudioFrameIndexAtTime(frames, 6, 0.0), 0);
  assert.equal(getStudioFrameIndexAtTime(frames, 6, 0.2), 0); // unit 1 still f1
  assert.equal(getStudioFrameIndexAtTime(frames, 6, 0.35), 1); // unit 2 is f2
});

test('parseProjectJson validates valid and invalid project JSON', () => {
  assert.equal(parseProjectJson('not json'), null);
  assert.equal(parseProjectJson('{}'), null);

  const valid = parseProjectJson(
    JSON.stringify({
      title: 'Sketsa Pagi',
      fps: 12,
      paperStyle: 'ruled',
      lineBoil: true,
      frames: [{ caption: 'Satu', hold: 2, strokes: [] }],
    }),
  );
  assert.ok(valid);
  assert.equal(valid.title, 'Sketsa Pagi');
  assert.equal(valid.fps, 12);
  assert.equal(valid.paperStyle, 'ruled');
  assert.equal(valid.frames[0].hold, 2);
});

test('Sound FX clips round-trip, sanitize, preserve legacy projects, and reject non-audio payloads', () => {
  const soundFx = [
    {
      id: 'sfx-bird-1',
      name: 'kicauan-burung.webm',
      dataUrl: 'data:audio/webm;base64,GkXfo59ChoEB',
      mimeType: 'audio/webm',
      source: 'recorded' as const,
      startTimeSec: 1.25,
      durationSec: 3.4,
      volume: 0.65,
      createdAt: 1234,
    },
    {
      id: 'bad-1',
      name: 'not-audio.png',
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      mimeType: 'image/png',
      source: 'upload' as const,
      startTimeSec: 0,
      volume: 1,
    },
  ];

  const parsed = parseProjectJson(
    JSON.stringify({ title: 'Sound FX', frames: [{ strokes: [] }], soundFx }),
  );
  assert.ok(parsed);
  assert.equal(parsed.soundFx?.length, 1);
  assert.equal(parsed.soundFx?.[0].name, 'kicauan-burung.webm');
  assert.equal(parsed.soundFx?.[0].source, 'recorded');
  assert.equal(parsed.soundFx?.[0].startTimeSec, 1.25);
  assert.equal(parsed.soundFx?.[0].durationSec, 3.4);
  assert.equal(parsed.soundFx?.[0].volume, 0.65);

  const legacy = parseProjectJson(JSON.stringify({ title: 'Legacy', frames: [{ strokes: [] }] }));
  assert.ok(legacy);
  assert.deepEqual(legacy.soundFx, []);
});

test('backgroundImage layers copy cleanly on duplicate, apply-all, and JSON round-trip', () => {
  const f1 = {
    ...createBlankFrame(1),
    backgroundImage: {
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      name: 'foto.png',
      width: 400,
      height: 300,
      opacity: 0.8,
      scale: 1.2,
      offsetX: 15,
      offsetY: -10,
      rotationDeg: 10,
      sketchMode: 'sketch' as const,
    },
  };
  const f2 = createBlankFrame(2);

  const dup = duplicateFrameAt([f1, f2], 0);
  assert.equal(dup.frames[1].backgroundImage?.name, 'foto.png');
  assert.equal(dup.frames[1].backgroundImage?.sketchMode, 'sketch');

  const json = parseProjectJson(
    JSON.stringify({
      title: 'Edit Foto',
      fps: 8,
      paperStyle: 'cotton',
      lineBoil: false,
      frames: dup.frames,
    }),
  );
  assert.ok(json);
  assert.equal(json.frames[0].backgroundImage?.opacity, 0.8);
  assert.equal(json.frames[2].backgroundImage, null);

  // Reject unsafe/non-image URLs cleanly
  const badImg = parseProjectJson(
    JSON.stringify({
      title: 'Test',
      frames: [{ backgroundImage: { dataUrl: 'https://evil.test/x.png' }, strokes: [] }],
    }),
  );
  assert.ok(badImg);
  assert.equal(badImg.frames[0].backgroundImage, null);
});

test('translateStrokeById shifts only the selected stroke and leaves every other value untouched', () => {
  const selected = { ...makeStroke('selected'), color: '#9B2C2C', size: 9, opacity: 0.7 };
  const other = { ...makeStroke('other'), color: '#2C5282' };
  const original = [selected, other];
  const originalSnapshot = JSON.parse(JSON.stringify(original)) as StudioStroke[];

  const moved = translateStrokeById(original, 'selected', 25, -15);

  assert.equal(moved.length, original.length);
  assert.deepEqual(moved[0].points, [
    { x: 35, y: -5 },
    { x: 75, y: 35 },
  ]);
  assert.equal(moved[0].color, selected.color);
  assert.equal(moved[0].size, selected.size);
  assert.equal(moved[0].opacity, selected.opacity);
  assert.equal(moved[0].tool, selected.tool);
  assert.equal(moved[1], other); // Other strokes are not even cloned.
  assert.deepEqual(original, originalSnapshot); // No in-place mutation.
  assert.equal(translateStrokeById(original, 'missing', 5, 5), original);
  assert.equal(translateStrokeById(original, 'selected', 0, 0), original);
});

test('findStrokeAtPoint finds the topmost matching stroke, including erasers, and ignores blank space', () => {
  const lower = { ...makeStroke('lower'), size: 8 };
  const upper = { ...makeStroke('upper'), size: 8 };
  const eraser = {
    id: 'eraser-top',
    tool: 'eraser' as const,
    color: '#000000',
    size: 8,
    opacity: 1,
    points: [{ x: 10, y: 10 }, { x: 50, y: 50 }],
  };
  const strokes = [lower, upper, eraser];

  assert.equal(findStrokeAtPoint(strokes, { x: 30, y: 30 })?.id, 'eraser-top');
  assert.equal(findStrokeAtPoint(strokes.slice(0, 2), { x: 30, y: 30 })?.id, 'upper');
  assert.equal(findStrokeAtPoint(strokes, { x: 450, y: 450 }), null);
});

test('translateFrameStrokes shifts stroke coordinates without mutating original array', () => {
  const original = [makeStroke('s1')];
  const moved = translateFrameStrokes(original, 25, -15);
  assert.equal(moved[0].points[0].x, 35);
  assert.equal(moved[0].points[0].y, -5);
  assert.equal(moved[0].points[1].x, 75);
  assert.equal(moved[0].points[1].y, 35);
  assert.equal(original[0].points[0].x, 10);
});

test('bakeOnionSkinToFrame attaches reduced-opacity ghost strokes behind target frame without erasers', () => {
  const src = {
    ...createBlankFrame(1),
    strokes: [
      makeStroke('ink1'),
      {
        id: 'er1',
        tool: 'eraser' as const,
        color: '#000000',
        size: 10,
        opacity: 1,
        points: [{ x: 0, y: 0 }],
      },
    ],
  };
  const target = {
    ...createBlankFrame(2),
    strokes: [makeStroke('ink2')],
  };
  const baked = bakeOnionSkinToFrame(target, src, '#2C5282');
  assert.equal(baked.strokes.length, 2);
  assert.equal(baked.strokes[0].color, '#2C5282');
  assert.ok(baked.strokes[0].opacity <= 0.45);
  assert.equal(baked.strokes[1].id, 'ink2');
  assert.notEqual(baked.strokes[0].id, 'ink1');
});

test('parseProjectJson preserves explicit onionSkin boolean and defaults true when omitted', () => {
  const off = parseProjectJson(
    JSON.stringify({
      title: 'Off Test',
      onionSkin: false,
      frames: [{ strokes: [] }],
    }),
  );
  assert.ok(off);
  assert.equal(off.onionSkin, false);

  const omitted = parseProjectJson(
    JSON.stringify({
      title: 'Default Test',
      frames: [{ strokes: [] }],
    }),
  );
  assert.ok(omitted);
  assert.equal(omitted.onionSkin, true);
  assert.equal(omitted.frames[0].onionSkinOffsetX, 0);
  assert.equal(omitted.frames[0].onionSkinOffsetY, 0);
});

test('translateOnionSkinOffset clamps bounds, hitTestStrokes respects offset, and bakeOnionSkinToFrame shifts baked strokes', () => {
  const shifted = translateOnionSkinOffset(100, -50, 900, -500);
  assert.equal(shifted.offsetX, 640);
  assert.equal(shifted.offsetY, -360);

  const src = {
    ...createBlankFrame(1),
    strokes: [makeStroke('s1')], // points (10,10) -> (50,50)
  };
  assert.equal(hitTestStrokes(src.strokes, { x: 130, y: 80 }, 24, 100, 50), true);
  assert.equal(hitTestStrokes(src.strokes, { x: 25, y: 25 }, 24, 100, 50), false);

  const bounds = getStrokesBounds(src.strokes, 100, -20);
  assert.ok(bounds);
  assert.ok(bounds.minX < 110 && bounds.maxX > 150);

  const baked = bakeOnionSkinToFrame(createBlankFrame(2), src, '#2C5282', 80, -30);
  assert.equal(baked.strokes.length, 1);
  assert.equal(baked.strokes[0].points[0].x, 90);
  assert.equal(baked.strokes[0].points[0].y, -20);

  const roundTrip = parseProjectJson(
    JSON.stringify({
      title: 'Onion Offset Test',
      frames: [{ strokes: [], onionSkinOffsetX: 120, onionSkinOffsetY: -45 }],
    }),
  );
  assert.ok(roundTrip);
  assert.equal(roundTrip.frames[0].onionSkinOffsetX, 120);
  assert.equal(roundTrip.frames[0].onionSkinOffsetY, -45);
});

