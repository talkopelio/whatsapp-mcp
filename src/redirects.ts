/**
 * Which OAuth redirect hosts may receive an authorization code. Dynamic client registration is open, so without this
 * anyone could register a client that redirects to their own site and send you a sign-in link for it. Defaults cover
 * Claude (web, desktop) and loopback (Claude Code); set ALLOWED_REDIRECT_HOSTS (comma separated) to change them.
 */
const DEFAULT_REDIRECT_HOSTS = 'claude.ai,claude.com,localhost,127.0.0.1,[::1]';
export function redirectAllowed(env: { ALLOWED_REDIRECT_HOSTS?: string }, uri: string): boolean {
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  const hosts = (env.ALLOWED_REDIRECT_HOSTS ?? DEFAULT_REDIRECT_HOSTS).split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(loopback && u.protocol === 'http:')) return false;
  return hosts.includes(u.hostname.toLowerCase());
}

