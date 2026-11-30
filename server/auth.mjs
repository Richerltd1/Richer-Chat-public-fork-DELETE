import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AppError } from './errors.mjs';

export function createTokenVerifier({ issuer, audience, jwksUrl, keyResolver }) {
  if (!issuer || !audience || (!jwksUrl && !keyResolver)) return null;
  const keys = keyResolver || createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 4000, cooldownDuration: 30_000 });
  return async token => {
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer, audience, algorithms: ['RS256', 'ES256'], requiredClaims: ['sub', 'iat', 'exp'], clockTolerance: 5,
      });
      if (typeof payload.sub !== 'string' || payload.sub.length > 255) throw new Error('Invalid subject');
      // Roles or workspace IDs supplied inside the token are intentionally ignored.
      return { issuer: payload.iss, subject: payload.sub };
    } catch { throw new AppError(401, 'UNAUTHENTICATED'); }
  };
}
export function bearerToken(header) {
  if (typeof header !== 'string' || header.length > 8192 || !/^Bearer [A-Za-z0-9_.-]+$/.test(header)) throw new AppError(401, 'UNAUTHENTICATED');
  return header.slice(7);
}
