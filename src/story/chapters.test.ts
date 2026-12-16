import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIRD_CHAPTERS,
  clampTime,
  formatTimecode,
  getChapterAtTime,
  getTotalDuration,
} from './chapters';

test('total duration equals sum of 6 chapters (48 seconds)', () => {
  assert.equal(BIRD_CHAPTERS.length, 6);
  assert.equal(getTotalDuration(), 48);
});

test('clampTime bounds negative, NaN, and overflowing times safely', () => {
  assert.equal(clampTime(-5), 0);
  assert.equal(clampTime(Number.NaN), 0);
  assert.equal(clampTime(100), 48);
  assert.equal(clampTime(19.5), 19.5);
});

test('getChapterAtTime resolves chapter boundaries and subtitles accurately', () => {
  const ch1 = getChapterAtTime(1.2);
  assert.equal(ch1.chapterIndex, 0);
  assert.equal(ch1.chapter.id, 'sarang-dan-telur');
  assert.ok(ch1.subtitle.includes('telur'));

  const ch3 = getChapterAtTime(16.0);
  assert.equal(ch3.chapterIndex, 2);
  assert.equal(ch3.chapter.id, 'belajar-terbang');
  assert.equal(ch3.localTimeSec, 0);

  const ch6End = getChapterAtTime(48);
  assert.equal(ch6End.chapterIndex, 5);
  assert.equal(ch6End.localProgress, 1);
  assert.ok(ch6End.subtitle.includes('bintang'));
});

test('formatTimecode formats mm:ss cleanly', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(8.9), '00:08');
  assert.equal(formatTimecode(48), '00:48');
  assert.equal(formatTimecode(65), '01:05');
});
