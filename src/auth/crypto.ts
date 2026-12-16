/**
 * Sisi klien dari skema autentikasi Jejak Sayap.
 * Kata sandi dienkripsi dua lapis sebelum dikirim: Caesar -> Vigenere.
 * Server membalik urutannya: Vigenere -> Caesar.
 *
 * Ini adalah implementasi edukatif (bukan pengganti TLS / Argon2id).
 */

const DEFAULT_SHIFT = 7;
const DEFAULT_KEY = 'JEJAKSAYAP';

function readShift(): number {
  const parsed = Number.parseInt(String(import.meta.env.VITE_AUTH_CAESAR_SHIFT ?? ''), 10);
  return Number.isFinite(parsed) ? ((parsed % 26) + 26) % 26 : DEFAULT_SHIFT;
}

function readKey(): string {
  const raw = String(import.meta.env.VITE_AUTH_VIGENERE_KEY ?? '').trim();
  return /^[A-Za-z]+$/.test(raw) ? raw.toUpperCase() : DEFAULT_KEY;
}

export const AUTH_SHIFT = readShift();
export const AUTH_KEY = readKey();

function shiftLetter(ch: string, amount: number): string {
  const code = ch.charCodeAt(0);
  const upper = code >= 65 && code <= 90;
  const lower = code >= 97 && code <= 122;
  if (!upper && !lower) return ch;
  const base = upper ? 65 : 97;
  return String.fromCharCode(((code - base + amount) % 26 + 26) % 26 + base);
}

/** Caesar cipher: geser huruf sejauh `shift` (0..25). */
export function caesar(text: string, shift: number, decrypt = false): string {
  const k = (((shift % 26) + 26) % 26) * (decrypt ? -1 : 1);
  return text
    .split('')
    .map((ch) => shiftLetter(ch, k))
    .join('');
}

/** Vigenere cipher: geser huruf dengan kunci yang diulang. */
export function vigenere(text: string, key: string, decrypt = false): string {
  const cleanKey = /^[A-Za-z]+$/.test(key) ? key.toUpperCase() : DEFAULT_KEY;
  let keyIndex = 0;
  return text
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

/** Enkripsi berlapis untuk dikirim ke `/api/login`. */
export function encryptPasswordForLogin(password: string): string {
  return vigenere(caesar(password, AUTH_SHIFT), AUTH_KEY);
}
