function secureUrl(value, name, { loopbackHttp = false } = {}) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(`Invalid ${name}`); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.protocol !== 'https:' && !(loopbackHttp && loopback && parsed.protocol === 'http:'))) throw new Error(`Invalid ${name}`);
  return parsed;
}
export function loadConfig(env = process.env) {
  const mode = env.NODE_ENV || 'development';
  if (!['development', 'test', 'production'].includes(mode)) throw new Error('Invalid NODE_ENV');
  const port = Number(env.PORT || 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const publicOrigin = secureUrl(env.PUBLIC_ORIGIN || 'http://127.0.0.1:3001', 'PUBLIC_ORIGIN', { loopbackHttp: mode !== 'production' }).origin;
  const databaseUrl = env.DATABASE_URL || null;
  if (databaseUrl) {
    let parsed; try { parsed = new URL(databaseUrl); } catch { throw new Error('Invalid DATABASE_URL'); }
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !parsed.hostname || /REPLACE_ME|APP_USER/.test(databaseUrl)) throw new Error('Invalid DATABASE_URL');
    if ([...parsed.searchParams.keys()].some(k => /^ssl/i.test(k) || k.toLowerCase()==='uselibpqcompat')) throw new Error('Database TLS must be configured outside the connection URL');
  }
  const sslRequired = env.DATABASE_SSL_REQUIRED === 'true' || (mode === 'production' && env.DATABASE_SSL_REQUIRED !== 'false');
  if (mode === 'production' && !sslRequired) throw new Error('Production database TLS is required');
  const issuer = env.AUTH_ISSUER || null;
  const jwksUrl = env.AUTH_JWKS_URL || null;
  const audience = env.AUTH_AUDIENCE || null;
  if (issuer) secureUrl(issuer, 'AUTH_ISSUER');
  if (jwksUrl) secureUrl(jwksUrl, 'AUTH_JWKS_URL');
  const supabaseUrl = env.SUPABASE_URL || null;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY || null;
  if (!!supabaseUrl !== !!publishableKey) throw new Error('Both public Supabase settings are required');
  if (supabaseUrl) {
    const url=secureUrl(supabaseUrl,'SUPABASE_URL');
    if (url.pathname!=='/' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)) throw new Error('Invalid hosted Supabase project URL');
    if (!/^sb_publishable_[A-Za-z0-9_-]{12,256}$/.test(publishableKey)) throw new Error('Only a Supabase publishable key is allowed in browser configuration');
    if (issuer!==`${url.origin}/auth/v1` || jwksUrl!==`${url.origin}/auth/v1/.well-known/jwks.json` || audience!=='authenticated') throw new Error('Browser and API identity configuration must match');
  }
  const configured = !!(databaseUrl && issuer && jwksUrl && audience);
  if (mode === 'production' && !configured) throw new Error('Production identity and database configuration is required');
  return { mode, port, host: env.HOST || '127.0.0.1', publicOrigin, databaseUrl, sslRequired, issuer, jwksUrl, audience, configured, supabaseUrl, publishableKey };
}
