import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStampStrokes,
  createStarterTemplates,
  SketchStampId,
} from './starterTemplates';

test('starter templates include both human and bird sketch categories with valid frames', () => {
  const templates = createStarterTemplates();
  const humanTemplates = templates.filter((t) => t.category === 'manusia');
  const birdTemplates = templates.filter((t) => t.category === 'burung');
  const blankTemplates = templates.filter((t) => t.category === 'kosong');

  assert.ok(humanTemplates.length >= 3, 'should include at least 3 human sketch templates');
  assert.ok(birdTemplates.length >= 2, 'should include at least 2 bird sketch templates');
  assert.equal(blankTemplates.length, 1);

  for (const tpl of templates) {
    assert.ok(tpl.frames.length >= 1);
    if (tpl.category !== 'kosong') {
      assert.ok(tpl.frames[0].strokes.length > 0);
    }
  }
});

test('createStampStrokes builds non-empty vector strokes for all human and bird stamps', () => {
  const allStamps: SketchStampId[] = [
    'human_standing',
    'human_walking',
    'human_jumping',
    'human_waving',
    'human_portrait',
    'bird_perched',
    'bird_flying',
    'nest_egg',
    'branch_leaves',
    'cloud_sun',
  ];

  for (const id of allStamps) {
    const strokes = createStampStrokes(id, 640, 360, '#181715');
    assert.ok(strokes.length >= 3, `stamp ${id} should produce >= 3 strokes`);
    for (const s of strokes) {
      assert.ok(s.points.length >= 1);
    }
  }
});
