import crypto from 'node:crypto';

/**
 * Autentikasi Jejak Sayap dengan dua metode kriptografi klasik:
 *   1. Caesar cipher  -> substitusi monoalfabetik (pergeseran huruf)
 *   2. Vigenere cipher -> substitusi polialfabetik (kunci berulang)
 *
 * Keduanya diterapkan berlapis: Caesar dulu, lalu Vigenere.
 * Dekripsi membalik urutan: Vigenere dulu, lalu Caesar.
 *
 * PERINGATAN: Caesar dan Vigenere adalah cipher EDUKATIF, bukan keamanan
 * produksi. Untuk aplikasi nyata gunakan TLS + Argon2id + token acak
 * (lihat catatan di README). Modul ini sengaja dibuat transparan agar
 * alur enkripsi/dekripsinya bisa dipelajari.
 */

const DEFAULT_SHIFT = 7;
const DEFAULT_KEY = 'JEJAKSAYAP';
const DEFAULT_USERNAME = 'admin';
const DEFAULT_PASSWORD = 'jejaksayap2026';

export const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
export const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
export const SESSION_COOKIE_NAME = 'js_session';

/** Sesi disimpan in-memory: token mentah -> metadata. */
const sessions = new Map();

export class AuthError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

function normalizedShift(value) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? ((parsed % 26) + 26) % 26 : DEFAULT_SHIFT;
}

function normalizedKey(value) {
  const cleaned = String(value ?? '').trim().replace(/[^A-Za-z]/g, '').toUpperCase();
  return cleaned || DEFAULT_KEY;
}

/**
 * Menggabungkan environment variable dengan override (dipakai vite.config.ts
 * karena loadEnv tidak selalu menulis nilai ke process.env).
 */
export function getAuthConfig(overrides = {}) {
  const read = (name) => {
    if (Object.prototype.hasOwnProperty.call(overrides, name) && overrides[name] !== undefined && overrides[name] !== '') {
      return overrides[name];
    }
    return process.env[name];
  };
  return {
    shift: normalizedShift(read('VITE_AUTH_CAESAR_SHIFT')),
    key: normalizedKey(read('VITE_AUTH_VIGENERE_KEY')),
    username: String(read('AUTH_USERNAME') ?? DEFAULT_USERNAME).trim() || DEFAULT_USERNAME,
    password: String(read('AUTH_PASSWORD') ?? DEFAULT_PASSWORD),
  };
}

function shiftLetter(ch, amount) {
  const code = ch.charCodeAt(0);
  const upper = code >= 65 && code <= 90;
  const lower = code >= 97 && code <= 122;
  if (!upper && !lower) return ch;
  const base = upper ? 65 : 97;
  return String.fromCharCode(((code - base + amount) % 26 + 26) % 26 + base);
}

/** Caesar: geser setiap huruf sejauh `shift` (0..25). */
export function caesar(text, shift, decrypt = false) {
  const k = normalizedShift(shift) * (decrypt ? -1 : 1);
  return String(text ?? '')
    .split('')
    .map((ch) => shiftLetter(ch, k))
    .join('');
}

/** Vigenere: geser huruf memakai kunci yang diulang (polyalfabetik). */
export function vigenere(text, key, decrypt = false) {
  const cleanKey = normalizedKey(key);
  let keyIndex = 0;
  return String(text ?? '')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (!((code >= 65 && code <= 90) || (code >= 97 && code <= 122))) return ch;
      const k = cleanKey.charCodeAt(keyIndex % cleanKey.length) - 65;
      keyIndex += 1;
      return shiftLetter(ch, decrypt ? -k : k);
    })
    .join('');
}

/** Enkripsi berlapis: Caesar -> Vigenere. */
export function encryptText(text, config) {
  return vigenere(caesar(text, config.shift), config.key);
}

/** Dekripsi berlapis: Vigenere -> Caesar. */
export function decryptText(text, config) {
  return caesar(vigenere(text, config.key, true), config.shift, true);
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a), 'utf8');
  const right = Buffer.from(String(b), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/** Memeriksa kredensial. Dipakai oleh server stateful maupun serverless. */
export function verifyCredentials(usernameInput, encryptedPassword, config) {
  const username = typeof usernameInput === 'string' ? usernameInput.trim() : '';
  if (!username || typeof encryptedPassword !== 'string' || !encryptedPassword) {
    throw new AuthError(400, 'Username dan kata sandi wajib diisi.');
  }

  const plainPassword = decryptText(encryptedPassword, config);
  if (!safeEqual(username, config.username) || !safeEqual(plainPassword, config.password)) {
    throw new AuthError(401, 'Username atau kata sandi salah.');
  }
  return username;
}

/** Membuat sesi baru setelah kredensial terverifikasi. */
export function login(usernameInput, encryptedPassword, config) {
  verifyCredentials(usernameInput, encryptedPassword, config);

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(token, { username: config.username, expiresAt });

  return {
    token: encryptText(token, config),
    username: config.username,
    expiresAt,
  };
}

/**
 * Token mandiri untuk lingkungan serverless (Vercel), yang tidak bisa
 * menyimpan sesi di memori antar-invocation. Isi token = data sesi yang
 * dienkripsi dengan Caesar + Vigenere yang sama.
 */
export function createStatelessSession(config) {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = JSON.stringify({
    u: config.username,
    exp: expiresAt,
    n: crypto.randomBytes(8).toString('hex'),
  });
  return {
    token: encryptText(Buffer.from(payload, 'utf8').toString('base64url'), config),
    username: config.username,
    expiresAt,
  };
}

export function verifyStatelessToken(encryptedToken, config) {
  if (typeof encryptedToken !== 'string' || !encryptedToken) {
    throw new AuthError(401, 'Sesi tidak ditemukan. Silakan masuk.');
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(decryptText(encryptedToken, config), 'base64url').toString('utf8'));
  } catch {
    throw new AuthError(401, 'Sesi tidak valid. Silakan masuk kembali.');
  }
  if (!payload || typeof payload.u !== 'string' || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    throw new AuthError(401, 'Sesi tidak valid. Silakan masuk kembali.');
  }
  if (payload.exp <= Date.now()) {
    throw new AuthError(401, 'Sesi berakhir. Silakan masuk kembali.');
  }
  return { username: payload.u, expiresAt: payload.exp };
}

/** Memverifikasi token yang dikirim klien (masih dalam bentuk terenkripsi). */
export function verifyToken(encryptedToken, config) {
  if (typeof encryptedToken !== 'string' || !encryptedToken) {
    throw new AuthError(401, 'Sesi tidak ditemukan. Silakan masuk.');
  }
  const token = decryptText(encryptedToken, config);
  const session = sessions.get(token);
  if (!session) throw new AuthError(401, 'Sesi tidak valid. Silakan masuk kembali.');
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    throw new AuthError(401, 'Sesi berakhir. Silakan masuk kembali.');
  }
  return { username: session.username, expiresAt: session.expiresAt };
}

export function logout(encryptedToken, config) {
  if (typeof encryptedToken === 'string' && encryptedToken) {
    sessions.delete(decryptText(encryptedToken, config));
  }
}

/** Token bisa dikirim lewat header, Bearer, atau cookie HttpOnly. */
export function readTokenFromHeaders(headers = {}) {
  const direct = headers['x-session-token'];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();

  const authorization = headers.authorization;
  if (typeof authorization === 'string' && /^Bearer\s+/i.test(authorization)) {
    return authorization.replace(/^Bearer\s+/i, '').trim();
  }

  const cookie = headers.cookie;
  if (typeof cookie === 'string') {
    const entry = cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
    if (entry) return decodeURIComponent(entry.slice(SESSION_COOKIE_NAME.length + 1));
  }
  return null;
}

export function sessionCookieHeader(token) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookieHeader() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function authError(status, err) {
  if (err instanceof AuthError) return { status: err.status, message: err.message };
  return {
    status: status ?? 500,
    message: status === 400 ? 'Permintaan tidak valid.' : 'Gagal memproses autentikasi.',
  };
}
