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


/**
 * Every authorization must use PKCE with S256. The provider treats PKCE as optional and accepts "plain", so without
 * this a leaked authorization code could be redeemed by anyone who has it.
 */
export const pkceOk = (r: { codeChallenge?: string; codeChallengeMethod?: string } | null | undefined): boolean =>
  Boolean(r?.codeChallenge) && r!.codeChallengeMethod === 'S256' && /^[A-Za-z0-9_-]{43,128}$/.test(r!.codeChallenge!);

/** Dynamic client registration is open to the internet; only accept registrations whose redirect URIs we'd allow anyway. */
export function registrationOk(env: { ALLOWED_REDIRECT_HOSTS?: string }, body: unknown): boolean {
  const uris = (body as { redirect_uris?: unknown } | null)?.redirect_uris;
  return Array.isArray(uris) && uris.length > 0 && uris.length <= 10 && uris.every((u) => typeof u === 'string' && redirectAllowed(env, u));
}
