import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthError,
  caesar,
  vigenere,
  encryptText,
  decryptText,
  getAuthConfig,
  login,
  verifyToken,
  logout,
  verifyCredentials,
  createStatelessSession,
  verifyStatelessToken,
} from './authCore.mjs';

const config = { shift: 3, key: 'LEMON', username: 'uji', password: 'rahasia123' };

test('Caesar memakai vektor klasik k=3', () => {
  assert.equal(caesar('ATTACK AT DAWN', 3), 'DWWDFN DW GDZQ');
  assert.equal(caesar('DWWDFN DW GDZQ', 3, true), 'ATTACK AT DAWN');
  assert.equal(caesar('Hello, 123!', 3), 'Khoor, 123!');
});

test('Vigenere memakai vektor klasik kunci LEMON', () => {
  assert.equal(vigenere('ATTACKATDAWN', 'LEMON'), 'LXFOPVEFRNHR');
  assert.equal(vigenere('LXFOPVEFRNHR', 'LEMON', true), 'ATTACKATDAWN');
});

test('rangkaian Caesar -> Vigenere dapat dibalik', () => {
  const plain = 'JejakSayap_2026!';
  const cipher = encryptText(plain, config);
  assert.notEqual(cipher, plain);
  assert.equal(decryptText(cipher, config), plain);
});

test('login menghasilkan token terenkripsi yang terverifikasi', () => {
  const encryptedPassword = encryptText(config.password, config);
  const session = login(config.username, encryptedPassword, config);
  assert.equal(session.username, config.username);
  assert.notEqual(session.token, decryptText(session.token, config));
  assert.deepEqual(verifyToken(session.token, config), {
    username: config.username,
    expiresAt: session.expiresAt,
  });
  logout(session.token, config);
  assert.throws(() => verifyToken(session.token, config), AuthError);
});

test('login menolak kata sandi atau username salah', () => {
  assert.throws(
    () => login(config.username, encryptText('salah', config), config),
    /kata sandi salah/,
  );
  assert.throws(
    () => login('lain', encryptText(config.password, config), config),
    /kata sandi salah/,
  );
});

test('token serverless mandiri dapat diverifikasi tanpa penyimpanan sesi', () => {
  const session = createStatelessSession(config);
  assert.deepEqual(verifyStatelessToken(session.token, config), {
    username: config.username,
    expiresAt: session.expiresAt,
  });
  assert.throws(() => verifyStatelessToken('token-rusak', config), AuthError);
});

test('verifyCredentials menolak kata sandi yang salah', () => {
  assert.throws(
    () => verifyCredentials(config.username, encryptText('salah', config), config),
    /kata sandi salah/,
  );
});

test('getAuthConfig memakai default dan mengabaikan kunci bukan huruf', () => {
  const cfg = getAuthConfig({ VITE_AUTH_CAESAR_SHIFT: 'abc', VITE_AUTH_VIGENERE_KEY: '123!' });
  assert.equal(cfg.shift, 7);
  assert.equal(cfg.key, 'JEJAKSAYAP');
});
