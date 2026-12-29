import type { NextFunction, Request, Response } from 'express';
import { getDatabasePool } from '../config/database.js';
import { adminSessionCookieName, verifySessionToken } from './security.js';

export interface AdminIdentity {
  id: string;
  fullName: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      adminUser?: AdminIdentity;
    }
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const pair of cookieHeader.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 0 || pair.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(pair.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function requireAdmin(request: Request, response: Response, next: NextFunction): Promise<void> {
  const token = readCookie(request, adminSessionCookieName);
  const claims = token ? verifySessionToken(token) : null;
  if (!claims) {
    response.status(401).json({ error: 'Please sign in with an administrator account.' });
    return;
  }

  try {
    const result = await getDatabasePool().query<{
      id: string;
      full_name: string;
      email: string;
    }>(
      `SELECT id, full_name, email
       FROM users
       WHERE id = $1 AND role = 'administrator' AND is_active = TRUE`,
      [claims.sub],
    );
    const user = result.rows[0];
    if (!user) {
      response.status(401).json({ error: 'This administrator session is no longer active. Please sign in again.' });
      return;
    }

    request.adminUser = { id: user.id, fullName: user.full_name, email: user.email };
    next();
  } catch (error) {
    console.error('Administrator authorization check failed:', error);
    response.status(503).json({ error: 'Administrator access is temporarily unavailable.' });
  }
}

export function requireRequestHeader(request: Request, response: Response, next: NextFunction): void {
  if (request.get('X-CivicFix-Request') !== '1' || !request.is('application/json')) {
    response.status(403).json({ error: 'This request could not be verified. Refresh the page and try again.' });
    return;
  }
  next();
}
