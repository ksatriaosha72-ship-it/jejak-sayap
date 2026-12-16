import { clearSessionCookieHeader } from '../server/authCore.mjs';

/** Versi serverless dari POST /api/logout (Vercel). Token bersifat mandiri, cukup hapus cookie. */
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method harus POST.' });
  }
  res.setHeader('Set-Cookie', clearSessionCookieHeader());
  return res.status(200).json({ ok: true });
}
