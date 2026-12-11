# Auth review (2026-12-11)

Scope: `src/auth.ts`, `src/vault.ts`, `src/index.ts`, the pairing page, the Durable Object's unlock/lockout, and the
`@cloudflare/workers-oauth-provider@0.7.0` source that issues tokens.

## What is solid
- **Key hierarchy** (vault.ts): random 256-bit data key; PBKDF2-SHA256 600k rounds (as chained 100k passes, because Workers cap each call) derives a KEK and an
  independent verifier; AES-256-GCM with random 96-bit nonces and AAD binding each ciphertext to its purpose; HMAC-derived sub-keys for
  encryption, id hashing and search filters. No custom primitives.
- **Single owner sign-in**: password checked inside the Durable Object path with a decoy derivation when there is no account (no timing oracle), 5 failures then
  30s doubling to 1h lockout, constant-time compares.
- **Tokens** (provider): random 128-bit+ secrets, only SHA-256 ids are stored in KV, props are encrypted under a key that is wrapped by the token itself, authorization codes are single-use (reuse revokes the grant), refresh tokens rotate, redirect URIs are matched exactly (loopback port-flexible per RFC 8252), dangerous schemes rejected.
  The risky extras (implicit flow, token exchange, JWT-bearer/EMA, client-metadata-document fetch) are off unless configured, and are not configured here.
- **Browser side**: session cookie HttpOnly, Secure, SameSite=Lax; the `/pair/*` mutation endpoints need a bearer token from the page, not the cookie, so they aren't CSRF-able.

## Findings fixed in this fork
| # | Finding | Fix |
| --- | --- | --- |
| 1 | PKCE optional and `plain` accepted: an intercepted authorization code could be redeemed without the verifier | `allowPlainPKCE: false`, and `/authorize` + `/pair/finish` reject anything but S256 |
| 2 | Open dynamic registration with any redirect URI (phishing relay, KV pollution) | `/register` only accepts allow-listed redirect hosts and small bodies; registrations expire after 90 days |
| 3 | `/pair/finish` trusted the OAuth request echoed by the browser | re-checks redirect allow-list, PKCE and that the client exists |
| 4 | Refresh tokens 10 years | 90 days |
| 5 | Values interpolated into an inline script with plain `JSON.stringify` | `scriptJson` escapes `<`, U+2028/9 |
| 6 | Landing page script called api.github.com from your browser | removed (and CSP blocks it) |
| 7 | Bad authorization requests threw a 500 | now a 400 page |

## Residual risks (not fixed in code)
- **Lockout is also a denial of service**: someone who knows your URL can keep the sign-in locked. Existing tokens keep working. Put a Cloudflare WAF rate-limit rule on `/login` and `/setup`.
- **Unauthenticated KV writes**: `/authorize`, `/setup` and `/register` write small KV entries. Add the same rate-limit rule to stop cost abuse.
- The 12-character minimum is a floor, not a target: use 20+ random characters.
- The access token and refresh token each carry the wrapped data key; whoever holds a live token can read your messages. Revoke by pressing "Unlink and delete" or deleting the grant; tokens last at most 90 days.
- Prompt injection from message text is out of scope for auth but real; tools are read-only so the blast radius is disclosure to the model provider.
