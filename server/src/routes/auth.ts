import { randomBytes } from 'node:crypto';
import express from 'express';
import { getDatabasePool } from '../config/database.js';
import { requireAdmin, requireRequestHeader } from '../auth/require-admin.js';
import {
  adminSessionCookieName,
  adminSessionLifetimeSeconds,
  createSessionToken,
  hashPassword,
  verifyPassword,
} from '../auth/security.js';

const router = express.Router();
const loginWindowMilliseconds = 15 * 60 * 1000;
const maxLoginAttempts = 10;
const loginAttempts = new Map<string, { count: number; startedAt: number }>();
const dummyPasswordHash = hashPassword(randomBytes(32).toString('hex'));

function setSessionCookie(response: express.Response, token: string): void {
  const parts = [
    `${adminSessionCookieName}=${encodeURIComponent(token)}`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${adminSessionLifetimeSeconds}`,
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  response.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(response: express.Response): void {
  const parts = [
    `${adminSessionCookieName}=`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  response.setHeader('Set-Cookie', parts.join('; '));
}

function loginRateLimit(request: express.Request, response: express.Response, next: express.NextFunction): void {
  const now = Date.now();
  const key = request.socket.remoteAddress ?? 'unknown';
  for (const [address, entry] of loginAttempts) {
    if (now - entry.startedAt >= loginWindowMilliseconds) loginAttempts.delete(address);
  }
  const entry = loginAttempts.get(key);
  if (entry && now - entry.startedAt < loginWindowMilliseconds && entry.count >= maxLoginAttempts) {
    response.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
    return;
  }
  next();
}

function recordFailedLogin(request: express.Request): void {
  const key = request.socket.remoteAddress ?? 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.startedAt >= loginWindowMilliseconds) {
    loginAttempts.set(key, { count: 1, startedAt: now });
  } else {
    entry.count += 1;
  }
}

router.post('/login', requireRequestHeader, loginRateLimit, async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  const password = typeof request.body?.password === 'string' ? request.body.password : '';
  if (!email || email.length > 254 || !password || Buffer.byteLength(password, 'utf8') > 1024) {
    recordFailedLogin(request);
    response.status(401).json({ error: 'The email or password is incorrect.' });
    return;
  }

  try {
    const result = await getDatabasePool().query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      role: string;
      is_active: boolean;
    }>(
      `SELECT id, full_name, email, password_hash, role::text AS role, is_active
       FROM users
       WHERE email = $1`,
      [email],
    );
    const user = result.rows[0];
    const hashToCheck = user?.password_hash ?? await dummyPasswordHash;
    const passwordMatches = await verifyPassword(password, hashToCheck);

    if (!user || user.role !== 'administrator' || !user.is_active || !passwordMatches) {
      recordFailedLogin(request);
      response.status(401).json({ error: 'The email or password is incorrect.' });
      return;
    }

    loginAttempts.delete(request.socket.remoteAddress ?? 'unknown');
    setSessionCookie(response, createSessionToken(user.id));
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('Administrator sign-in failed:', error);
    response.status(503).json({ error: 'Sign-in is temporarily unavailable. Please try again later.' });
  }
});

router.get('/me', requireAdmin, (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.json({ user: request.adminUser });
});

router.post('/logout', requireRequestHeader, (_request, response) => {
  clearSessionCookie(response);
  response.setHeader('Cache-Control', 'no-store');
  response.status(204).end();
});

export default router;
