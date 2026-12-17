<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Jejak Sayap — Studio Animasi Sketsa 2D

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set `GEMINI_API_KEY` di [.env.local](.env.local) untuk fitur AI Sketch (opsional).
3. Run the app:
   `npm run dev`

Buka `http://localhost:3000`. Tidak ada login: aplikasi langsung dapat dipakai.

## Enkripsi localStorage dengan JSC-1

Data proyek (`jejak-sayap-active-project-v1` dan
`jejak-sayap-saved-library-v1`) **tidak lagi disimpan sebagai JSON plaintext**.
Sebelum masuk `localStorage`, data dienkripsi dengan algoritma baru
**JSC-1 (Jejak Sayap Cipher v1)**.

### Kenapa algoritma baru?

JSC-1 bukan sekadar gabungan Caesar + Vigenère. Ia adalah stream cipher
dengan tiga mekanisme tambahan:

| Mekanisme | Fungsi |
|-----------|--------|
| **Nonce acak 12 byte** | Plaintext yang sama menghasilkan ciphertext berbeda setiap enkripsi |
| **State mixer 4 word (32-bit)** | State berubah setiap byte, sehingga huruf berulang tidak menghasilkan byte ciphertext sama |
| **Feedback ciphertext** | Byte ciphertext sebelumnya ikut membentuk keystream berikutnya (difusi) |

Sifat dasar:

```
Enkripsi : C_i = (P_i + K_i) mod 256
Dekripsi : P_i = (C_i - K_i) mod 256
```

Jadi prosesnya **dapat dikembalikan ke bentuk semula** (plaintext → ciphertext
→ plaintext). Hasil enkripsi dikodekan base64url agar aman disimpan sebagai
string (base64url adalah *encoding*, bukan enkripsi tambahan).

Contoh pengujian pengulangan karakter pada 40 huruf `A`:

```
plaintext : panjang barisan identik = 40, karakter unik = 3%
ciphertext: panjang barisan identik =  2, karakter unik = 59%
```

### Kunci

Kunci diambil dari environment variable `VITE_STORAGE_CIPHER_KEY`
(default: `JejakSayap-Local-2026`). Nilainya harus sama dengan kunci di
aplikasi Python jika ingin bertukar data.

Data lama yang masih berupa JSON plaintext tetap bisa dibaca (fallback),
lalu akan ditulis ulang dalam bentuk terenkripsi saat aplikasi menyimpan.

### Aplikasi Python (GUI Tkinter)

Folder `python-app/` berisi implementasi JSC-1 dalam Python + aplikasi GUI:

```bash
cd python-app
python jejak_sayap_app.py        # GUI: enkripsi/dekripsi teks & file
python jejak_sayap_cipher.py --selftest   # uji otomatis
python jejak_sayap_cipher.py              # versi CLI
```

GUI menyediakan kolom plaintext/ciphertext, tombol **Kata Acak** (mengambil
kata acak dari daftar, lalu langsung dienkripsi & didekripsi untuk membuktikan
hasilnya kembali utuh), Enkripsi, Dekripsi, Tukar, Salin, Bersihkan, serta
Enkripsi/Dekripsi File. Tombol Dekripsi menerima token hasil copy-paste yang
mengandung spasi, baris baru, tanda kutip, maupun padding `=`. Status
menampilkan rasio karakter unik dan panjang barisan identik terpanjang.

## Presentasi

`JSC-1-Penjelasan.pptx` berisi 31 slide penjelasan detail (glosarium
bit/byte/nonce/state/mod 256/0xFF, contoh sintaks, rumus keystream, latar
belakang, model ancaman, parameter, kunci, inisialisasi state, state
mixer, feedback, contoh perhitungan nyata, alur enkripsi/dekripsi,
base64url, implementasi, GUI, hasil uji, analisis keamanan, dan
perbandingan standar). File ini bisa dibuat ulang dengan:

```bash
python python-app/buat_pptx.py
```

> **Catatan keamanan:** JSC-1 dibuat untuk tujuan pembelajaran dan
> melindungi data lokal dari penglihatan kasual. Kunci yang disimpan di
> browser tidak bisa disembunyikan dari pemilik perangkat. Untuk data
> sungguhan tetap gunakan HTTPS dan library kriptografi teruji
> (AES-GCM / Argon2id).

## Deploy

Repo ini juga menyertakan serverless function `api/ai-sketch.js` untuk Vercel:

- Build command: `npm run build`
- Output directory: `dist`
- Environment: `GEMINI_API_KEY`, `VITE_STORAGE_CIPHER_KEY`
