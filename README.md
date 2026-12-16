<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/e3cc20b7-7730-4311-bea7-2125668dcf3a

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Autentikasi dengan Kriptografi (Caesar + Vigenère)

Website dilengkapi gerbang login. Dua metode kriptografi klasik dipakai berlapis:

1. **Caesar cipher** — menggeser setiap huruf sejauh `k` (default `7`).
2. **Vigenère cipher** — menggeser huruf memakai kunci berulang (default `JEJAKSAYAP`).

Alurnya:

```
Klien:  kata sandi --Caesar--> --Vigenère--> /api/login
Server: ciphertext --Vigenère⁻¹--> --Caesar⁻¹--> kata sandi --> dibandingkan
```

Setelah login berhasil, server membuat token sesi acak, mengenkripsinya dengan
rangkaian yang sama, lalu mengembalikannya. Token dikirim kembali lewat header
`x-session-token` (atau cookie `js_session`) untuk mengakses `/api/ai-sketch`.

### Kredensial demo

| Username | Password |
|----------|----------|
| `admin`  | `jejaksayap2026` |

### Konfigurasi

Salin variabel dari `.env.example` ke `.env.local`:

```
VITE_AUTH_CAESAR_SHIFT="7"
VITE_AUTH_VIGENERE_KEY="JEJAKSAYAP"
AUTH_USERNAME="admin"
AUTH_PASSWORD="jejaksayap2026"
```

Nilai `VITE_AUTH_*` harus sama di frontend dan backend. `AUTH_USERNAME` /
`AUTH_PASSWORD` hanya dibaca server.

Endpoint: `POST /api/login`, `GET /api/session`, `POST /api/logout`.
Sesi berlaku 2 jam dan disimpan di memori server (hilang saat server restart).

### Uji algoritma

```bash
node --test server/authCore.test.mjs
```

### Deploy ke Vercel

Folder `api/` berisi serverless functions (`login`, `session`, `logout`,
`ai-sketch`) sehingga aplikasi bisa di-deploy sebagai Vite app di Vercel:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `GEMINI_API_KEY`, `VITE_AUTH_CAESAR_SHIFT`,
  `VITE_AUTH_VIGENERE_KEY`, `AUTH_USERNAME`, `AUTH_PASSWORD`

Di Vercel token sesi bersifat mandiri (data sesi ikut dienkripsi Caesar +
Vigenère) karena serverless tidak bisa menyimpan sesi di memori antar-request;
`logout` cukup menghapus cookie di klien.

> **Catatan keamanan:** Caesar dan Vigenère adalah cipher edukatif dan mudah
> dipecahkan. Skema ini menunjukkan penerapan kriptografi, bukan pengganti
> TLS/HTTPS. Untuk produksi gunakan HTTPS, Argon2id/bcrypt untuk kata sandi,
> serta token acak dengan HMAC atau JWT yang diaudit.
