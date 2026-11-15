import crypto from 'crypto';

const secret = () => process.env.JWT_SECRET || 'change-this-secret-in-production';

export function createToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({
    ...payload, exp: Math.floor(Date.now() / 1000) + 3600
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret()).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token');
  const [header, body, signature] = parts;
  const expected = crypto.createHmac('sha256', secret()).update(`${header}.${body}`).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error('Invalid signature');
  const metadata = JSON.parse(Buffer.from(header, 'base64url').toString());
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (metadata.alg !== 'HS256' || !Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000 ||
      !/^(1|[a-fA-F0-9]{24})$/.test(String(payload.id))) throw new Error('Invalid claims');
  return { ...payload, id: String(payload.id) };
}

export function requireAuth(req, res, next) {
  try {
    const authorization = req.get('authorization') || '';
    if (!authorization.startsWith('Bearer ')) throw new Error('Missing token');
    req.userId = verifyToken(authorization.slice(7)).id;
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Please log in again to use chat.' });
  }
}
