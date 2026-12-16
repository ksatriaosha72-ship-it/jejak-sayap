import {
  authError,
  getAuthConfig,
  readTokenFromHeaders,
  verifyStatelessToken,
} from '../server/authCore.mjs';

/** Versi serverless dari GET /api/session (Vercel). */
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method harus GET.' });
  }

  try {
    return res.status(200).json(verifyStatelessToken(readTokenFromHeaders(req.headers), getAuthConfig()));
  } catch (err) {
    const { status, message } = authError(500, err);
    return res.status(status).json({ error: message });
  }
}
