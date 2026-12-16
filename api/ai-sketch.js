import {
  AiSketchError,
  generateAiSketchImage,
  safeAiSketchErrorMessage,
  sanitizeAiSketchRequest,
} from '../server/aiSketchCore.mjs';
import {
  AuthError,
  authError,
  getAuthConfig,
  readTokenFromHeaders,
  verifyStatelessToken,
} from '../server/authCore.mjs';

function setHeaders(res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(res, status, payload) {
  setHeaders(res);
  return res.status(status).json(payload);
}

function parseRequestBody(rawBody) {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody);
    } catch {
      throw new AiSketchError(400, 'JSON request tidak valid.');
    }
  }
  return rawBody;
}

export default async function handler(req, res) {
  setHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method harus POST.' });
  }

  try {
    verifyStatelessToken(readTokenFromHeaders(req.headers), getAuthConfig());
    const body = sanitizeAiSketchRequest(parseRequestBody(req.body));
    const result = await generateAiSketchImage({
      ...body,
      apiKey: (process.env.GEMINI_API_KEY || '').trim(),
    });
    return sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof AuthError) {
      const { status, message } = authError(500, err);
      return sendJson(res, status, { error: message });
    }
    const knownError = err instanceof AiSketchError;
    const status = knownError ? err.status : 500;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const message = knownError
      ? safeAiSketchErrorMessage(err.message, apiKey)
      : 'Gagal memproses permintaan AI Sketch.';
    if (!knownError) {
      console.error('AI Sketch Vercel API error', {
        name: err?.name || 'Error',
        message: safeAiSketchErrorMessage(err, apiKey),
      });
    } else if (status >= 500) {
      console.error('AI Sketch Vercel API error', status, message);
    }
    return sendJson(res, status, {
      error: message,
      providerStatus: knownError ? err.providerStatus : null,
      keyStatus:
        knownError && err.keyStatus && err.keyStatus !== 'unknown'
          ? err.keyStatus
          : apiKey
            ? 'configured'
            : 'missing',
      providerReason: knownError ? safeAiSketchErrorMessage(err.providerReason, apiKey) : '',
      interactionStatus: knownError ? safeAiSketchErrorMessage(err.interactionStatus, apiKey) : '',
    });
  }
}
