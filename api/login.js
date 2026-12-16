import {
  authError,
  createStatelessSession,
  getAuthConfig,
  sessionCookieHeader,
  verifyCredentials,
} from '../server/authCore.mjs';

/** Versi serverless dari POST /api/login (Vercel). */
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method harus POST.' });
  }

  try {
    const config = getAuthConfig();
    const body = req.body || {};
    verifyCredentials(body.username, body.encryptedPassword, config);
    const session = createStatelessSession(config);
    res.setHeader('Set-Cookie', sessionCookieHeader(session.token));
    return res.status(200).json(session);
  } catch (err) {
    const { status, message } = authError(500, err);
    return res.status(status).json({ error: message });
  }
}
