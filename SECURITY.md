# Security notes for this fork (single-owner self-hosting)

This is a hardened fork of finereli/whatsapp-mcp for one person running their own copy. The review that produced it,
what was changed and what risk remains, is below.

## Review result
- **No backdoors found.** Outbound network calls are only: WhatsApp (via Baileys websocket and `mmg.whatsapp.net` media CDN),
  `web.whatsapp.com` (version lookup), Cloudflare Workers AI (only if you add the `AI` binding), and the optional GitHub
  feedback and email-alert features. No `eval`, no dynamic code, no obfuscated blobs in `src/`. The only binary is
  `whatsapp-rust-bridge`'s wasm from npm, extracted at install by `scripts/vendor-bridge.mjs`.
- No leaked secrets in history (gitleaks, 61 commits). Upstream's `secrets/` folder was git-crypt encrypted; removed here.
- Dependencies: `npm audit` was 9 findings (1 critical, 5 high, 3 moderate), all fixed by `npm audit fix`. 0 now.

## Changes in this fork
| Upstream behaviour | Here |
| --- | --- |
| Open dynamic client registration; anyone could register an OAuth client that redirects to their own site and phish your password for a token to your messages | Redirect hosts allow-listed (`ALLOWED_REDIRECT_HOSTS`, default claude.ai, claude.com, loopback), enforced at `/authorize` and `/pair/finish`; consent page shows the redirect host |
| Refresh tokens lived 10 years (each carries your data key) | 90 days |
| Operator "notice" injected text into agent tool results | Removed (prompt-injection channel) |
| `send_feedback` could post agent text to a public GitHub issue on upstream's repo | Off unless you set both `GITHUB_TOKEN` and `FEEDBACK_REPO`; no default repo |
| Multi-user mode defaulted to upstream's login service (`login.finereli.com`, which can derive every user's key) | Disabled: Worker returns 503 if `OPEN_SIGNUP` or `LOGIN_URL` is set |
| Google Fonts loaded on every page | Removed |
| No security headers on HTML | CSP, `frame-ancestors 'none'`, nosniff, HSTS, no-referrer |
| `/debug` PIN compare leaked length | Constant-time hash compare |
| Docker ran as root, `.dev.vars` world-readable | Non-root user, `umask 077`, cap_drop ALL, no-new-privileges, healthcheck, requires 12+ char password |
| Author's analytics script, deploy notes, encrypted secrets | Removed |
| No CI | `.github/workflows/security.yml`: typecheck, tests, `npm audit`, signatures, gitleaks, trivy; Dependabot |

## Third parties
See [DEPENDENCIES.md](DEPENDENCIES.md) (pins and provenance) and [AUTH-AUDIT.md](AUTH-AUDIT.md) (auth review).

## Auth model (single owner)
- `OWNER_PASSWORD` creates your account on first sign-in. Password -> PBKDF2-SHA256 (600k rounds) -> wraps a random data key (AES-256-GCM). Messages are encrypted at rest with that key.
- Wrong-password lockout is enforced inside the Durable Object (5 tries, then exponential back-off).
- Your data key travels only inside the OAuth token / session cookie (encrypted under the token). The server stores nothing that opens your data on its own.
- MCP is read-only: no tool sends, edits or deletes WhatsApp messages. Tool results are untrusted text (messages from other people can contain prompt injection); don't pair this server with tools that act on its output without confirmation.

## Residual risks
- While a request is running, your key and plaintext are in Worker memory. Whoever controls your Cloudflare account can deploy code that reads them. Protect that account with 2FA.
- Use a long random password (it is the only thing protecting the data at rest, and there is no recovery).
- Baileys is an unofficial WhatsApp Web client; WhatsApp may restrict accounts that use it. Use it read-only on your own account.
- `wrangler dev` (the Docker mode) is a development server; keep it bound to 127.0.0.1 behind a TLS tunnel.
- Not independently audited. `vendor/whatsapp-rust-bridge` wasm and Baileys are third-party code you are trusting.

- Single-owner mode shows strangers nothing: `/` is a bare sign-in button, and `/llms.txt`, `/privacy`, `/tos` and the logos return 404. Responses carry `X-Robots-Tag: noindex` and `/robots.txt` disallows crawling.
