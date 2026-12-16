import fs from 'fs';
import path from 'path';
import express from 'express';
import dotenv from 'dotenv';
import {
  AiSketchError,
  generateAiSketchImage,
  safeAiSketchErrorMessage,
  sanitizeAiSketchRequest,
} from './server/aiSketchCore.mjs';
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
} from './server/authCore.mjs';

// Local development convenience. Real deployments inject secrets into the server environment.
dotenv.config({ path: '.env.local' });
dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);
const distDir = path.resolve(process.cwd(), 'dist');
const apiKey = (process.env.GEMINI_API_KEY || '').trim();
const requestBuckets = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const authConfig = getAuthConfig();

function sendAuthError(res, err) {
  const { status, message } = authError(500, err);
  return res.status(status).json({ error: message });
}

app.use(express.json({ limit: '16kb' }));

// --- Autentikasi: login memakai kata sandi yang dienkripsi Caesar + Vigenere di klien.
app.post('/api/login', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const body = req.body || {};
    const result = login(body.username, body.encryptedPassword, authConfig);
    res.setHeader('Set-Cookie', sessionCookieHeader(result.token));
    return res.json(result);
  } catch (err) {
    return sendAuthError(res, err);
  }
});

app.post('/api/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  logout(readTokenFromHeaders(req.headers), authConfig);
  res.setHeader('Set-Cookie', clearSessionCookieHeader());
  return res.json({ ok: true });
});

app.get('/api/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    return res.json(verifyToken(readTokenFromHeaders(req.headers), authConfig));
  } catch (err) {
    return sendAuthError(res, err);
  }
});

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

app.post('/api/ai-sketch', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    verifyToken(readTokenFromHeaders(req.headers), authConfig);
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) throw new AiSketchError(429, 'Terlalu banyak request. Coba lagi nanti.');
    const body = sanitizeAiSketchRequest(req.body);
    const result = await generateAiSketchImage({ ...body, apiKey });
    return res.json(result);
  } catch (err) {
    if (err instanceof AuthError) return sendAuthError(res, err);
    const knownError = err instanceof AiSketchError;
    const status = knownError ? err.status : 500;
    const message = knownError ? safeAiSketchErrorMessage(err.message, apiKey) : 'Gagal memproses permintaan AI Sketch.';
    if (!knownError) {
      console.error('AI Sketch API error', {
        name: err?.name || 'Error',
        message: safeAiSketchErrorMessage(err, apiKey),
      });
    } else if (status >= 500) {
      console.error('AI Sketch API error', status, message);
    }
    return res.status(status).json({
      error: message,
      providerStatus: knownError ? err.providerStatus : null,
      keyStatus: knownError && err.keyStatus && err.keyStatus !== 'unknown' ? err.keyStatus : apiKey ? 'configured' : 'missing',
      providerReason: knownError ? safeAiSketchErrorMessage(err.providerReason, apiKey) : '',
      interactionStatus: knownError ? safeAiSketchErrorMessage(err.interactionStatus, apiKey) : '',
    });
  }
});

app.use(express.static(distDir));

if (fs.existsSync(distDir)) {
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  if (res.headersSent) return;
  const status = err?.type === 'entity.too_large' ? 413 : err?.type === 'entity.parse.failed' ? 400 : 500;
  const message =
    status === 413 ? 'Payload terlalu besar.' : status === 400 ? 'JSON request tidak valid.' : 'Server error.';
  res.status(status).json({ error: message });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Jejak Sayap server listening on http://localhost:${port}`);
});
