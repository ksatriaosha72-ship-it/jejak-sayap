import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/ai-sketch.js';

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('Vercel AI Sketch handler returns clear 503 when GEMINI_API_KEY is missing', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const res = createResponse();
    await handler(
      { method: 'POST', body: { prompt: 'Burung di ranting', style: 'pencil' } },
      res,
    );
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /GEMINI_API_KEY/);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.match(res.headers['content-type'], /application\/json/);
  } finally {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

test('Vercel AI Sketch handler rejects invalid prompt, invalid JSON string, and non-POST', async () => {
  const invalidPrompt = createResponse();
  await handler({ method: 'POST', body: { prompt: '' } }, invalidPrompt);
  assert.equal(invalidPrompt.statusCode, 400);
  assert.match(invalidPrompt.body.error, /kosong/);

  const invalidJson = createResponse();
  await handler({ method: 'POST', body: '{bad-json' }, invalidJson);
  assert.equal(invalidJson.statusCode, 400);
  assert.match(invalidJson.body.error, /JSON/);

  const wrongMethod = createResponse();
  await handler({ method: 'GET' }, wrongMethod);
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.allow, 'POST');
});
