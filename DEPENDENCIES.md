# Third-party audit and pins

Audited 2026-12-11. Everything below is pinned: `package.json` uses exact versions (`.npmrc` has `save-exact`), `package-lock.json`
pins every transitive package with an integrity hash, the Docker base image is pinned by digest, and CI actions by commit SHA.
Updates arrive as Dependabot PRs; review them, don't auto-merge.

## What actually ships in the Worker
`wrangler deploy --dry-run` bundles 59 packages (of 186 in the prod lockfile; the rest is Express and sharp, pulled in by the
MCP SDK and Baileys but tree-shaken out). Only two have install scripts: `@whiskeysockets/baileys` (an engine-version check)
and `protobufjs` (a version-scheme warning). Neither downloads anything. No dependency resolves from git or a URL.

## The ones that matter (they see your plaintext)
| Package | Pinned | Findings |
| --- | --- | --- |
| `@whiskeysockets/baileys` | 7.0.0 | The WhatsApp Web client. Network targets are only `wss://web.whatsapp.com`, `web.whatsapp.com` and WhatsApp's CDN. The upstream-GitHub version fetch is not in the bundle. Its `child_process` use is for media conversion when *sending*, which is unreachable here and stubbed on Workers. Published with npm provenance (SLSA), **but released 2026-12-01, so it is young.** |
| `whatsapp-rust-bridge` | 0.5.4 | A 721 KB wasm (Signal protocol, WhatsApp binary framing). Its imports are only JS builtins, logging, `getRandomValues` and session-store callbacks: no network, no filesystem, no clock. Single maintainer, **no npm provenance**, so the wasm can't be tied to source. `scripts/vendor-bridge.mjs` now refuses to build if the package or extracted wasm hash differs from the audited one. |
| `libsignal` | 6.0.0 | WhiskeySockets fork of Signal's JS crypto. No network or process APIs. GPL-3.0 (matters only if you redistribute). Provenance present. |
| `@cloudflare/workers-oauth-provider` | 0.7.0 | Issues and checks your OAuth tokens. Cloudflare-maintained, provenance present. |
| `@modelcontextprotocol/sdk` | 1.32.2 | MCP protocol. Anthropic/MCP org maintainers, provenance present. |
| `zod`, `qrcode-generator` | 4.6.7, 2.0.4 | Validation, QR rendering. zod was upgraded for a memory-exhaustion CVE. |

Checks: `npm audit` reports 0 vulnerabilities. `npm audit signatures` verified registry signatures for all packages and 48
provenance attestations.

## Limits of this audit
I did not line-by-line review Baileys or reverse-engineer the wasm. I checked their install scripts, the strings and URLs
in the code, what the wasm can import, and publisher and provenance metadata. A malicious update to Baileys or the bridge
would see your messages, which is why they are pinned and why the bridge is hash-locked. Do not bump them casually.
