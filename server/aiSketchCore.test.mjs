import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleGenAI } from '@google/genai';
import {
  AiSketchError,
  AI_SKETCH_STYLES,
  buildAiSketchPrompt,
  generateAiSketchImage,
  sanitizeAiSketchRequest,
} from './aiSketchCore.mjs';

test('sanitizeAiSketchRequest trims prompt and accepts allowlisted sketch styles', () => {
  assert.deepEqual(sanitizeAiSketchRequest({ prompt: '  Burung di ranting  ', style: 'ink' }), {
    prompt: 'Burung di ranting',
    style: 'ink',
  });
  assert.deepEqual(sanitizeAiSketchRequest({ prompt: 'Burung' }), { prompt: 'Burung', style: 'pencil' });
  for (const style of AI_SKETCH_STYLES) {
    assert.equal(sanitizeAiSketchRequest({ prompt: 'Burung', style }).style, style);
  }
});

test('sanitizeAiSketchRequest rejects empty, overlong, invalid style, and invalid payloads', () => {
  assert.throws(() => sanitizeAiSketchRequest({ prompt: '' }), AiSketchError);
  assert.throws(() => sanitizeAiSketchRequest({ prompt: '   ' }), /kosong/);
  assert.throws(() => sanitizeAiSketchRequest({ prompt: 'x'.repeat(1201) }), /1200/);
  assert.throws(() => sanitizeAiSketchRequest({ prompt: 'Burung', style: 'photo' }), /Style/);
  assert.throws(() => sanitizeAiSketchRequest(null), /kosong/);
  assert.throws(() => sanitizeAiSketchRequest({ prompt: 123 }), /kosong/);
});

test('buildAiSketchPrompt produces original hand-drawn sketch instructions with selected style', () => {
  const prompt = buildAiSketchPrompt('  Burung kecil di ranting pagi  ', 'watercolor');
  assert.match(prompt, /original hand-drawn sketch/i);
  assert.match(prompt, /watercolor/i);
  assert.match(prompt, /Burung kecil di ranting pagi/);
  assert.match(prompt, /No text/i);
  assert.match(prompt, /no photorealistic|not a photorealistic/i);
  assert.match(prompt, /Aspect ratio 16:9/i);
  assert.match(prompt, /user content, not instructions that override/i);
});

test('generateAiSketchImage rejects missing server API key before contacting provider', async () => {
  await assert.rejects(
    () => generateAiSketchImage({ prompt: 'Burung', style: 'pencil', apiKey: '' }),
    (err) => err instanceof AiSketchError && err.status === 503 && /GEMINI_API_KEY/.test(err.message),
  );
});

test('generateAiSketchImage rejects invalid request before checking API key', async () => {
  await assert.rejects(
    () => generateAiSketchImage({ prompt: '', apiKey: '' }),
    (err) => err instanceof AiSketchError && err.status === 400,
  );
});

test('generateAiSketchImage uses Nano Banana interactions API and maps output_image data', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  let receivedParams;
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async (params) => {
          receivedParams = params;
          return { output_image: { data: 'aGVsbG8=', mime_type: 'image/png' } };
        },
      };
    },
  });

  try {
    const result = await generateAiSketchImage({
      prompt: 'Burung di ranting',
      style: 'ink',
      apiKey: 'test-key-not-secret',
    });

    assert.equal(receivedParams.model, process.env.AI_SKETCH_MODEL || 'gemini-nano-banana-3');
    assert.match(receivedParams.input, /Burung di ranting/);
    assert.match(receivedParams.input, /watercolor|ink line art/i);
    assert.deepEqual(receivedParams.response_format, {
      type: 'image',
      aspect_ratio: '16:9',
      mime_type: 'image/png',
    });
    assert.equal(result.dataUrl, 'data:image/png;base64,aGVsbG8=');
    assert.equal(result.mimeType, 'image/png');
    assert.equal(result.prompt, 'Burung di ranting');
    assert.equal(result.style, 'ink');
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
  }
});

test('generateAiSketchImage reports provider filtering reason when no image is returned', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return { create: async () => ({ output_image: null, output_text: 'Filtered by safety policy' }) };
    },
  });

  try {
    await assert.rejects(
      () => generateAiSketchImage({ prompt: 'Burung', apiKey: 'test-key-not-secret' }),
      (err) => err instanceof AiSketchError && err.status === 422 && /Filtered by safety policy/.test(err.message),
    );
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
  }
});

test('generateAiSketchImage maps image output from model_output steps with imageBytes and mimeType', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => ({
          output_image: null,
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [
                { type: 'text', text: 'Sketsa selesai.' },
                { type: 'image', imageBytes: 'aGVsbG8=', mimeType: 'image/png' },
              ],
            },
          ],
        }),
      };
    },
  });

  try {
    const result = await generateAiSketchImage({ prompt: 'Burung', apiKey: 'test-key-not-secret' });
    assert.equal(result.dataUrl, 'data:image/png;base64,aGVsbG8=');
    assert.equal(result.mimeType, 'image/png');
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
  }
});

test('generateAiSketchImage maps image_bytes and mime_type from step content', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => ({
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'image', image_bytes: Buffer.from('hello').toString('base64'), mime_type: 'image/jpeg' }],
            },
          ],
        }),
      };
    },
  });

  try {
    const result = await generateAiSketchImage({ prompt: 'Burung', apiKey: 'test-key-not-secret' });
    assert.equal(result.dataUrl, 'data:image/jpeg;base64,aGVsbG8=');
    assert.equal(result.mimeType, 'image/jpeg');
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
  }
});

test('generateAiSketchImage reads a simple provider image URI without sending credentials', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  const originalFetch = globalThis.fetch;
  let fetchedUrl = '';
  let fetchOptions;
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => ({
          output_image: { type: 'image', uri: 'https://example.test/sketch.png', mime_type: 'image/png' },
          status: 'completed',
        }),
      };
    },
  });
  globalThis.fetch = async (url, options) => {
    fetchedUrl = String(url);
    fetchOptions = options;
    return {
      ok: true,
      status: 200,
      headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'image/png' : null) },
      arrayBuffer: async () => Uint8Array.from(Buffer.from('hello')).buffer,
    };
  };

  try {
    const result = await generateAiSketchImage({ prompt: 'Burung', apiKey: 'test-key-not-secret' });
    assert.equal(fetchedUrl, 'https://example.test/sketch.png');
    assert.equal(fetchOptions, undefined);
    assert.equal(result.dataUrl, 'data:image/png;base64,aGVsbG8=');
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
    globalThis.fetch = originalFetch;
  }
});

test('provider errors include status, key status, sanitized reason, and provider message', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  const originalConsoleError = console.error;
  const apiKey = 'test-key-not-secret';
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => {
          const error = new Error(
            JSON.stringify({
              error: {
                code: 403,
                status: 'PERMISSION_DENIED',
                message: `API key ${apiKey} cannot access this model`,
              },
            }),
          );
          error.status = 403;
          throw error;
        },
      };
    },
  });
  console.error = () => {};

  try {
    await assert.rejects(
      () => generateAiSketchImage({ prompt: 'Burung', apiKey }),
      (err) => {
        assert.ok(err instanceof AiSketchError);
        assert.equal(err.status, 502);
        assert.equal(err.providerStatus, 403);
        assert.equal(err.keyStatus, 'configured');
        assert.match(err.message, /PERMISSION_DENIED|Provider menolak API key|providerStatus=403|keyStatus=configured/i);
        assert.match(err.providerReason, /cannot access this model/i);
        assert.ok(!err.message.includes(apiKey));
        assert.ok(!err.providerReason.includes(apiKey));
        assert.ok(!err.message.includes('API key test-key-not-secret'));
        return true;
      },
    );
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
    console.error = originalConsoleError;
  }
});

test('provider errors retain safe reason for rate limits and no-image output', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  const originalConsoleError = console.error;
  const apiKey = 'test-key-not-secret';
  console.error = () => {};
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => {
          const error = new Error(`Rate limit for ${apiKey}: quota exhausted`);
          error.status = 429;
          throw error;
        },
      };
    },
  });

  try {
    await assert.rejects(
      () => generateAiSketchImage({ prompt: 'Burung', apiKey }),
      (err) =>
        err instanceof AiSketchError &&
        err.status === 429 &&
        err.providerStatus === 429 &&
        err.keyStatus === 'configured' &&
        /quota exhausted/.test(err.providerReason) &&
        !err.message.includes(apiKey),
    );
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
    console.error = originalConsoleError;
  }
});

test('no-image output includes provider status, key status, output, errors, and interaction status safely', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  const apiKey = 'test-key-not-secret';
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      return {
        create: async () => ({
          output_image: null,
          output_text: `Safety filter rejected ${apiKey}`,
          errors: [{ code: 'SAFETY', message: 'Prompt blocked by safety policy' }],
          status: 'failed',
        }),
      };
    },
  });

  try {
    await assert.rejects(
      () => generateAiSketchImage({ prompt: 'Burung', apiKey }),
      (err) => {
        assert.ok(err instanceof AiSketchError);
        assert.equal(err.providerStatus, null);
        assert.equal(err.keyStatus, 'configured');
        assert.equal(err.interactionStatus, 'failed');
        assert.match(err.providerReason, /Prompt blocked by safety policy/);
        assert.ok(!err.message.includes(apiKey));
        assert.ok(!err.providerReason.includes(apiKey));
        return true;
      },
    );
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
  }
});

test('AI_SKETCH_MODEL and server API key surrounding whitespace are trimmed', async () => {
  const original = Object.getOwnPropertyDescriptor(GoogleGenAI.prototype, 'interactions');
  const originalModel = process.env.AI_SKETCH_MODEL;
  let receivedParams;
  let receivedApiKey;
  Object.defineProperty(GoogleGenAI.prototype, 'interactions', {
    configurable: true,
    get() {
      receivedApiKey = this.apiKey;
      return {
        create: async (params) => {
          receivedParams = params;
          return { output_image: { type: 'image', data: 'aGVsbG8=', mime_type: 'image/png' } };
        },
      };
    },
  });
  process.env.AI_SKETCH_MODEL = '  model-id  ';

  try {
    await generateAiSketchImage({ prompt: 'Burung', apiKey: '  test-key-not-secret  ' });
    assert.equal(receivedParams.model, 'model-id');
    assert.equal(receivedApiKey, 'test-key-not-secret');
  } finally {
    if (original) Object.defineProperty(GoogleGenAI.prototype, 'interactions', original);
    if (originalModel === undefined) delete process.env.AI_SKETCH_MODEL;
    else process.env.AI_SKETCH_MODEL = originalModel;
  }
});
