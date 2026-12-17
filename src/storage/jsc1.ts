/**
 * JSC-1 (Jejak Sayap Cipher v1)
 * ------------------------------
 * Algoritma enkripsi BARU untuk melindungi data proyek di localStorage.
 * Bukan gabungan Caesar/Vigenere, melainkan stream cipher dengan tiga
 * mekanisme tambahan:
 *
 *   1. NONCE acak 12 byte per enkripsi -> plaintext sama menghasilkan
 *      ciphertext berbeda setiap kali (tanpa pengulangan pola).
 *   2. STATE MIXER 4 word 32-bit yang terus berubah tiap byte -> huruf
 *      yang berulang tidak menghasilkan byte ciphertext yang sama.
 *   3. FEEDBACK ciphertext: byte ciphertext sebelumnya ikut membentuk
 *      keystream byte berikutnya -> penyebaran (diffusion) kesalahan &
 *      penghapus pola berulang.
 *
 * Sifat: reversible. Enkripsi C_i = (P_i + K_i) mod 256,
 *        dekripsi P_i = (C_i - K_i) mod 256 dengan K_i yang sama.
 *
 * hasiL akhir dikodekan base64url agar aman disimpan sebagai string JSON.
 * Base64url adalah encoding, BUKAN enkripsi tambahan.
 */

const MASK = 0xffffffff;
const NONCE_BYTES = 12;
const DEFAULT_KEY = 'JejakSayap-Local-2026';

// Konstanta inisialisasi unik JSC-1 ("JEK1", "SAP ", "CIPH", "R10!").
const INIT = [0x4a454b31, 0x53415020, 0x43495048, 0x52313021];
// Konstanta pengaduk tambahan setelah key+nonce.
const FINALIZERS = [0x9e, 0x37, 0x79, 0xbe, 0xad, 0x10, 0xce, 0xfa];

function rotl(x: number, n: number): number {
  const v = x >>> 0;
  return ((v << n) | (v >>> (32 - n))) >>> 0;
}

/** Fungsi pencampur state 4 word -> 4 word baru. */
function step(w: number[], x: number): number[] {
  const [a, b, c, d] = w;
  const t = (rotl(a ^ d, 3) ^ (x & 0xff)) >>> 0;
  const na = (b + rotl(c, 7)) >>> 0;
  const nb = (c ^ rotl(t, 11)) >>> 0;
  const nc = (d + rotl(t ^ na, 13)) >>> 0;
  const nd = (t + rotl(na, 17)) >>> 0;
  return [na, nb, nc, nd];
}

function initState(key: Uint8Array, nonce: Uint8Array): number[] {
  let w = INIT.slice();
  const seed = [...key, ...nonce, key.length & 0xff];
  for (const b of seed) w = step(w, b);
  for (const b of FINALIZERS) w = step(w, b);
  return w;
}

/** Menghasilkan satu byte keystream sekaligus state berikutnya. */
function nextKeyByte(w: number[], key: Uint8Array, i: number, prev: number): [number, number[]] {
  const nextW = step(w, (prev ^ (i & 0xff)) & 0xff);
  const [a, b, c, d] = nextW;
  const ks =
    (a ^ (b >>> 7) ^ (c >>> 13) ^ d ^ key[i % key.length] ^ (i & 0xff) ^ prev) &
    0xff;
  return [ks, nextW];
}

function getKey(): Uint8Array {
  const raw = String(import.meta.env.VITE_STORAGE_CIPHER_KEY ?? DEFAULT_KEY);
  const key = new TextEncoder().encode(raw || DEFAULT_KEY);
  return key.length > 0 ? key : new TextEncoder().encode(DEFAULT_KEY);
}

function encryptBytes(plain: Uint8Array, key: Uint8Array): Uint8Array {
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  let w = initState(key, nonce);
  let prev = nonce[0];
  const body = new Uint8Array(plain.length);
  for (let i = 0; i < plain.length; i += 1) {
    const [ks, nextW] = nextKeyByte(w, key, i, prev);
    w = nextW;
    const c = (plain[i] + ks) & 0xff;
    body[i] = c;
    prev = c;
  }
  const blob = new Uint8Array(nonce.length + body.length);
  blob.set(nonce, 0);
  blob.set(body, nonce.length);
  return blob;
}

function decryptBytes(blob: Uint8Array, key: Uint8Array): Uint8Array {
  if (blob.length <= NONCE_BYTES) throw new Error('Data JSC-1 terlalu pendek.');
  const nonce = blob.slice(0, NONCE_BYTES);
  const body = blob.slice(NONCE_BYTES);
  let w = initState(key, nonce);
  let prev = nonce[0];
  const out = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i += 1) {
    const [ks, nextW] = nextKeyByte(w, key, i, prev);
    w = nextW;
    out[i] = (body[i] - ks) & 0xff;
    prev = body[i];
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Enkripsi teks JSC-1 -> token base64url. */
export function jscEncryptText(text: string): string {
  return bytesToBase64Url(encryptBytes(new TextEncoder().encode(text), getKey()));
}

/** Dekripsi token JSC-1 -> teks. */
export function jscDecryptText(token: string): string {
  const bytes = decryptBytes(base64UrlToBytes(token), getKey());
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Simpan objek proyek ke localStorage dalam bentuk terenkripsi. */
export function encryptForStorage(value: unknown): string {
  return jscEncryptText(JSON.stringify(value));
}

/**
 * Baca data terenkripsi dari localStorage.
 * Mengembalikan null jika bukan token JSC-1 yang valid (mis. data lama
 * plaintext atau sudah rusak) agar pemanggil bisa memakai fallback.
 */
export function decryptFromStorage(payload: string): string | null {
  try {
    const text = jscDecryptText(payload);
    const trimmed = text.trimStart();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
    return text;
  } catch {
    return null;
  }
}
