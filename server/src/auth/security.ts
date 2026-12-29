import { randomBytes, scrypt as callbackScrypt, timingSafeEqual, createHmac, type ScryptOptions } from 'node:crypto';
const keyLength = 64;
const saltLength = 16;
const scryptCost = 32_768;
const scryptBlockSize = 8;
const scryptParallelization = 1;
const issuer = 'civicfix-api';
const audience = 'civicfix-admin';
const sessionLifetimeSeconds = 15 * 60;

function deriveKey(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    callbackScrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export interface SessionClaims {
  sub: string;
  iat: number;
  exp: number;
  iss: typeof issuer;
  aud: typeof audience;
}

function base64Url(value: Buffer | string): string {
  return Buffer.from(value).toString('base64url');
}

function signingKey(): Buffer {
  const secret = process.env.JWT_SECRET;
  if (
    !secret ||
    Buffer.byteLength(secret, 'utf8') < 32 ||
    secret.includes('replace-with-a-long-random-secret-before-authentication-is-added')
  ) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return Buffer.from(secret, 'utf8');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const derivedKey = await deriveKey(password, salt, {
    N: scryptCost,
    r: scryptBlockSize,
    p: scryptParallelization,
    maxmem: 64 * 1024 * 1024,
  }) as Buffer;

  return `$scrypt$N=${scryptCost},r=${scryptBlockSize},p=${scryptParallelization}$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`;
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  const match = /^\$scrypt\$N=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/.exec(passwordHash);
  if (!match) return false;

  const [, nText, rText, pText, saltText, keyText] = match;
  const n = Number(nText);
  const r = Number(rText);
  const p = Number(pText);
  const salt = Buffer.from(saltText, 'base64url');
  const expected = Buffer.from(keyText, 'base64url');
  if (n !== scryptCost || r !== scryptBlockSize || p !== scryptParallelization || salt.length !== saltLength || expected.length !== keyLength) {
    return false;
  }

  const actual = await deriveKey(password, salt, {
    N: n,
    r,
    p,
    maxmem: 64 * 1024 * 1024,
  }) as Buffer;
  return timingSafeEqual(actual, expected);
}

export function createSessionToken(userId: string, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(JSON.stringify({
    sub: userId,
    iss: issuer,
    aud: audience,
    iat: nowSeconds,
    exp: nowSeconds + sessionLifetimeSeconds,
  }));
  const signingInput = `${header}.${payload}`;
  const signature = createHmac('sha256', signingKey()).update(signingInput).digest();
  return `${signingInput}.${base64Url(signature)}`;
}

export function verifySessionToken(token: string, nowSeconds = Math.floor(Date.now() / 1000)): SessionClaims | null {
  if (token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerPart, payloadPart, signaturePart] = parts;
  try {
    const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const signingInput = `${headerPart}.${payloadPart}`;
    const expectedSignature = createHmac('sha256', signingKey()).update(signingInput).digest();
    const actualSignature = Buffer.from(signaturePart, 'base64url');
    if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) return null;

    const claims = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as Partial<SessionClaims>;
    if (
      typeof claims.sub !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claims.sub) ||
      claims.iss !== issuer ||
      claims.aud !== audience ||
      typeof claims.iat !== 'number' ||
      typeof claims.exp !== 'number' ||
      claims.iat > nowSeconds + 60 ||
      claims.exp <= nowSeconds ||
      claims.exp - claims.iat > sessionLifetimeSeconds
    ) return null;

    return claims as SessionClaims;
  } catch {
    return null;
  }
}

export const adminSessionCookieName = 'civicfix_admin_session';
export const adminSessionLifetimeSeconds = sessionLifetimeSeconds;
