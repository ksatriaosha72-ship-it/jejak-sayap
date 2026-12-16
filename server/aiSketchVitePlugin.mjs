import {
  AiSketchError,
  generateAiSketchImage,
  safeAiSketchErrorMessage,
  sanitizeAiSketchRequest,
} from './aiSketchCore.mjs';
import {
  AuthError,
  authError,
  clearSessionCookieHeader,
  getAuthConfig,
  login,
  logout,
  readTokenFromHeaders,
  sessionCookieHeader,
  verifyToken,
} from './authCore.mjs';

const requestBuckets = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 5;

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function isRateLimited(key) {
  const now = Date.now();
  const recent = (requestBuckets.get(key) || []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  requestBuckets.set(key, recent);
  return false;
}

async function readJsonBody(req, maxBytes = 16_384) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk.toString('utf8');
    if (raw.length > maxBytes) throw new AiSketchError(413, 'Payload terlalu besar.');
  }
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new AiSketchError(400, 'JSON request tidak valid.');
  }
}

function sendAuthError(res, err) {
  const { status, message } = authError(500, err);
  json(res, status, { error: message });
}

/** Menangani endpoint autentikasi. Returns true jika request sudah ditangani. */
async function handleAuthRequest(req, res, pathname, config) {
  if (!['/api/login', '/api/logout', '/api/session'].includes(pathname)) return false;

  const expectedMethod = pathname === '/api/session' ? 'GET' : 'POST';
  if (req.method !== expectedMethod) {
    res.setHeader('Allow', expectedMethod);
    json(res, 405, { error: `Method harus ${expectedMethod}.` });
    return true;
  }

  try {
    if (pathname === '/api/login') {
      const body = await readJsonBody(req);
      const result = login(body.username, body.encryptedPassword, config);
      res.setHeader('Set-Cookie', sessionCookieHeader(result.token));
      json(res, 200, result);
      return true;
    }
    if (pathname === '/api/logout') {
      logout(readTokenFromHeaders(req.headers), config);
      res.setHeader('Set-Cookie', clearSessionCookieHeader());
      json(res, 200, { ok: true });
      return true;
    }
    json(res, 200, verifyToken(readTokenFromHeaders(req.headers), config));
    return true;
  } catch (err) {
    sendAuthError(res, err);
    return true;
  }
}

async function handleAiSketchRequest(req, res, next, apiKey, authConfig) {
  const pathname = req.url?.split('?')[0] || '';
  if (await handleAuthRequest(req, res, pathname, authConfig)) return;
  if (pathname !== '/api/ai-sketch') return next();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method harus POST.' });
  }

  const cleanApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  try {
    verifyToken(readTokenFromHeaders(req.headers), authConfig);
    const ip = req.socket?.remoteAddress || 'local';
    if (isRateLimited(ip)) throw new AiSketchError(429, 'Terlalu banyak request. Coba lagi nanti.');
    const body = await readJsonBody(req);
    sanitizeAiSketchRequest(body);
    const result = await generateAiSketchImage({ ...body, apiKey: cleanApiKey });
    return json(res, 200, result);
  } catch (err) {
    if (err instanceof AuthError) return sendAuthError(res, err);
    const knownError = err instanceof AiSketchError;
    const status = knownError ? err.status : 500;
    const message = knownError ? safeAiSketchErrorMessage(err.message, cleanApiKey) : 'Gagal memproses permintaan AI Sketch.';
    if (!knownError) {
      console.error('AI Sketch API error', {
        name: err?.name || 'Error',
        message: safeAiSketchErrorMessage(err, cleanApiKey),
      });
    } else if (status >= 500) {
      console.error('AI Sketch API error', status, message);
    }
    return json(res, status, {
      error: message,
      providerStatus: knownError ? err.providerStatus : null,
      keyStatus: knownError && err.keyStatus && err.keyStatus !== 'unknown' ? err.keyStatus : cleanApiKey ? 'configured' : 'missing',
      providerReason: knownError ? safeAiSketchErrorMessage(err.providerReason, cleanApiKey) : '',
      interactionStatus: knownError ? safeAiSketchErrorMessage(err.interactionStatus, cleanApiKey) : '',
    });
  }
}

export function aiSketchApiPlugin(apiKey = '', authOverrides = {}) {
  const authConfig = getAuthConfig(authOverrides);
  return {
    name: 'ai-sketch-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handleAiSketchRequest(req, res, next, apiKey, authConfig));
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handleAiSketchRequest(req, res, next, apiKey, authConfig));
    },
  };
}
