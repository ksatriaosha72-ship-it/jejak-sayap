#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
JSC-1 (Jejak Sayap Cipher v1)
=============================
Algoritma enkripsi baru untuk melindungi data localStorage.
Bukan gabungan Caesar/Vigenere, melainkan stream cipher dengan:

  1. NONCE acak 12 byte per enkripsi -> plaintext sama menghasilkan
     ciphertext berbeda setiap kali.
  2. STATE MIXER 4 word 32-bit yang berubah tiap byte -> karakter
     berulang tidak menghasilkan byte ciphertext yang sama.
  3. FEEDBACK ciphertext -> byte ciphertext sebelumnya ikut membentuk
     keystream berikutnya (difusi, menghilangkan pola berulang).

Reversible:
     Enkripsi: C_i = (P_i + K_i) mod 256
     Dekripsi: P_i = (C_i - K_i) mod 256

Jalankan:
    python jejak_sayap_cipher.py --selftest   (tes mandiri)
    python jejak_sayap_cipher.py              (menu CLI)
"""

import base64
import os
import secrets
import sys

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stdin.reconfigure(encoding="utf-8")
    except Exception:
        pass

MASK = 0xFFFFFFFF
NONCE_BYTES = 12
DEFAULT_KEY = "JejakSayap-Local-2026"

# Kata-kata untuk fitur "Kata Acak" di GUI. Bisa diganti/bebas ditambah.
KATA_ACAK = [
    "burung", "sarang", "fajar", "kanvas", "tinta", "goresan", "animasi",
    "sketsa", "sayap", "terbang", "hutan", "langit", "daun", "ranting",
    "awan", "pelangi", "sungai", "gunung", "laut", "embun", "cahaya",
    "warna", "kertas", "pensil", "kuas", "pigmen", "garis", "bayang",
    "gerak", "frame", "adegan", "cerita", "tokoh", "latar", "suara",
    "ritme", "jeda", "video", "proyek", "pustaka", "templat", "kulit",
]

# Konstanta unik JSC-1 ("JEK1", "SAP ", "CIPH", "R10!").
INIT = [0x4A454B31, 0x53415020, 0x43495048, 0x52313021]
FINALIZERS = [0x9E, 0x37, 0x79, 0xBE, 0xAD, 0x10, 0xCE, 0xFA]


def rotl(x, n):
    """Rotate-left 32 bit."""
    x &= MASK
    return ((x << n) | (x >> (32 - n))) & MASK


def step(w, x):
    """Mixer state 4 word -> 4 word baru."""
    a, b, c, d = w
    t = rotl(a ^ d, 3) ^ (x & 0xFF)
    na = (b + rotl(c, 7)) & MASK
    nb = (c ^ rotl(t, 11)) & MASK
    nc = (d + rotl(t ^ na, 13)) & MASK
    nd = (t + rotl(na, 17)) & MASK
    return [na, nb, nc, nd]


def init_state(key, nonce):
    """Inisialisasi state dari kunci + nonce + panjang kunci."""
    w = INIT[:]
    for b in list(key) + list(nonce) + [len(key) & 0xFF]:
        w = step(w, b)
    for b in FINALIZERS:
        w = step(w, b)
    return w


def next_key_byte(w, key, i, prev_cipher):
    """Satu byte keystream + state berikutnya."""
    w = step(w, (prev_cipher ^ (i & 0xFF)) & 0xFF)
    a, b, c, d = w
    ks = (
        a ^ (b >> 7) ^ (c >> 13) ^ d
        ^ key[i % len(key)] ^ (i & 0xFF) ^ prev_cipher
    ) & 0xFF
    return ks, w


def encrypt_bytes(plain, key, nonce=None):
    """Enkripsi bytes -> nonce(12) + ciphertext."""
    if not key:
        raise ValueError("Kunci tidak boleh kosong.")
    nonce = nonce if nonce is not None else os.urandom(NONCE_BYTES)
    if len(nonce) != NONCE_BYTES:
        raise ValueError("Nonce harus tepat 12 byte.")
    w = init_state(key, nonce)
    prev = nonce[0]
    out = bytearray()
    for i, p in enumerate(plain):
        ks, w = next_key_byte(w, key, i, prev)
        c = (p + ks) & 0xFF
        out.append(c)
        prev = c
    return nonce + bytes(out)


def decrypt_bytes(blob, key):
    """Dekripsi nonce(12) + ciphertext -> plaintext bytes."""
    if not key:
        raise ValueError("Kunci tidak boleh kosong.")
    if len(blob) <= NONCE_BYTES:
        raise ValueError("Data JSC-1 terlalu pendek.")
    nonce, body = blob[:NONCE_BYTES], blob[NONCE_BYTES:]
    w = init_state(key, nonce)
    prev = nonce[0]
    out = bytearray()
    for i, c in enumerate(body):
        ks, w = next_key_byte(w, key, i, prev)
        out.append((c - ks) & 0xFF)
        prev = c
    return bytes(out)


def b64url_encode(data):
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def b64url_decode(text):
    padding = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + padding)


def encrypt_text(text, key=DEFAULT_KEY):
    """Teks (unicode) -> token base64url."""
    if isinstance(key, str):
        key = key.encode("utf-8")
    blob = encrypt_bytes(text.encode("utf-8"), key)
    return b64url_encode(blob)


def decrypt_text(token, key=DEFAULT_KEY):
    """Token base64url -> teks (unicode)."""
    if isinstance(key, str):
        key = key.encode("utf-8")
    return decrypt_bytes(b64url_decode(token), key).decode("utf-8")


def max_run(text):
    """Panjang barisan karakter identik terpanjang."""
    if not text:
        return 0
    best = current = 1
    for i in range(1, len(text)):
        current = current + 1 if text[i] == text[i - 1] else 1
        best = max(best, current)
    return best


def unique_ratio(text):
    """Rasio kemunyikan karakter unik (1.0 = semua berbeda)."""
    return len(set(text)) / len(text) if text else 0.0


def self_test():
    print("=" * 60)
    print("JSC-1 SELF-TEST".center(60))
    print("=" * 60)
    key = "Kunci Rahasia!"

    samples = [
        "AAAAAAAAAAAAAAAA",
        "jejak sayap jejak sayap jejak sayap",
        "Halo, dunia! 123",
        "🕊️ Burung terbang di pagi hari",
    ]
    for sample in samples:
        cipher = encrypt_text(sample, key)
        assert cipher != sample, "ciphertext tidak boleh sama dengan plaintext"
        assert decrypt_text(cipher, key) == sample, "dekripsi harus mengembalikan plaintext"
        print(f"[PASS] {sample[:28]!r:<32} -> {cipher[:24]}...")

    first = encrypt_text("AAAAAAAA", key)
    second = encrypt_text("AAAAAAAA", key)
    assert first != second, "nonce acak harus menghasilkan ciphertext berbeda"
    print("[PASS] nonce acak: plaintext sama -> ciphertext berbeda")

    plain = "A" * 40
    cipher = encrypt_text(plain, key)
    ruas_plain, ruas_cipher = max_run(plain), max_run(cipher)
    unik_plain, unik_cipher = unique_ratio(plain), unique_ratio(cipher)
    print(f"       plaintext : max run={ruas_plain:>2}, unik={unik_plain:.2f}")
    print(f"       ciphertext: max run={ruas_cipher:>2}, unik={unik_cipher:.2f}")
    assert unik_cipher > unik_plain, "ciphertext harus jauh lebih beragam"
    assert ruas_cipher < ruas_plain, "pengulangan harus berkurang"
    print("[PASS] perulangan karakter berhasil ditekan")

    for _ in range(12):
        kata = secrets.choice(KATA_ACAK)
        token = encrypt_text(kata, key)
        assert decrypt_text(token, key) == kata, "kata acak harus kembali utuh"
    print("[PASS] 12 kata acak berhasil dienkripsi lalu didekripsi")

    print("\nHasil: semua pengujian JSC-1 berhasil.")
    return True


def main():
    print("JSC-1 (Jejak Sayap Cipher) - CLI")
    key = input(f"Kunci [{DEFAULT_KEY}]: ").strip() or DEFAULT_KEY
    while True:
        print("\n1. Enkripsi teks\n2. Dekripsi teks\n3. Enkripsi file\n4. Dekripsi file\n5. Self-test\n0. Keluar")
        choice = input("Pilihan: ").strip()
        try:
            if choice == "1":
                print("Ciphertext:", encrypt_text(input("Teks: "), key))
            elif choice == "2":
                print("Plaintext :", decrypt_text(input("Token: ").strip(), key))
            elif choice == "3":
                src = input("File plaintext: ").strip()
                dst = input("File ciphertext: ").strip()
                data = open(src, "rb").read()
                open(dst, "w", encoding="ascii").write(
                    b64url_encode(encrypt_bytes(data, key.encode("utf-8")))
                )
                print("Tersimpan:", dst)
            elif choice == "4":
                src = input("File ciphertext: ").strip()
                dst = input("File plaintext: ").strip()
                data = b64url_decode(open(src, encoding="ascii").read().strip())
                open(dst, "wb").write(decrypt_bytes(data, key.encode("utf-8")))
                print("Tersimpan:", dst)
            elif choice == "5":
                self_test()
            elif choice == "0":
                print("Sampai jumpa.")
                break
            else:
                print("Pilihan tidak valid.")
        except Exception as exc:
            print("Error:", exc)


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        self_test()
    else:
        main()
