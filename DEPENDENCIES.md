> **Correction (2026-12-11).** The first version of this audit pinned Baileys **7.0.0** and called it clean because `npm audit` reported
> nothing. That was wrong: seven GitHub security advisories exist for Baileys, and `npm audit` had not picked up the six published on
> 2026-12-04. 7.0.0 and 7.0.1 are affected, including **GHSA-xq6x-f65q-gm4j (high): the Noise handshake never authenticates the WhatsApp
> server**, plus a remote crash, a media-download host chosen by the message sender, and message re-send on retry receipts. All are fixed in
> **7.0.2**, which is now pinned. `scripts/check-advisories.mjs` (run in CI) now queries the upstream repos' advisories directly.
> Baileys 6.x is affected by the same handshake flaw (its `Curve.verify` ignores the signature result and it checks only a certificate
> serial), so it is not a safe way to avoid the Rust bridge.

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
| `@whiskeysockets/baileys` | 7.0.2 | The WhatsApp Web client. Network targets are only `wss://web.whatsapp.com`, `web.whatsapp.com` and WhatsApp's CDN. The upstream-GitHub version fetch is not in the bundle. Its `child_process` use is for media conversion when *sending*, which is unreachable here and stubbed on Workers. Published with npm provenance (SLSA), **but released 2026-12-01, so it is young.** |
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

## Provenance verification (second pass, 2026-12-11)
Checked against sources other than the package itself:

| Package | npm attestation decoded | Built by | Source commit exists on GitHub | deps.dev | OSV |
| --- | --- | --- | --- | --- | --- |
| baileys 7.0.2 (was 7.0.0, see correction) | SLSA v1, repo WhiskeySockets/Baileys, tag v7.0.0, `publish-release.yml` | GitHub-hosted runner | 8e25444, "chore(release): v7.0.0", by github-actions | SLSA verified | 0 advisories |
| libsignal 6.0.0 | SLSA v1, WhiskeySockets/libsignal-node, tag v6.0.0 | GitHub-hosted runner | bcea72d, release commit | SLSA verified | 0 |
| workers-oauth-provider 0.7.0 | SLSA v1, cloudflare/workers-oauth-provider, `release.yml` | GitHub-hosted runner | b2f0d94, GitHub-signed "Version Packages (#212)" | SLSA verified | 0 |
| MCP sdk 1.32.2 | SLSA v1, modelcontextprotocol/typescript-sdk, tag 1.32.2 | GitHub-hosted runner | 3b73021, GitHub-signed | SLSA verified | 0 |
| **whatsapp-rust-bridge 0.5.4** | **none** | **the maintainer's own laptop** | **see below** | no provenance | 0 |

Notes: `libsignal-node` is archived upstream (still receiving pushes). Baileys release commits are unsigned bot commits, which is normal for release automation.

### whatsapp-rust-bridge 0.5.4 is the weak link
- One maintainer, one star, one fork, no CI publishing, no npm provenance. Baileys pins it exactly (0.5.4).
- The `gitHead` npm reports for 0.5.4 (`a0b265b`) is **not on the repo's master**: master is at 0.5.2 (Feb 2026). The commit is
  7 commits ahead and reachable only through the fork network (`clonazepanico/whatsapp-rust-bridge`, GitHub shares objects between forks). It
  is not a pull request. So the public default branch does not contain what was published.
- I read that 7-commit diff (author João Lucas, plus one contributor commit "Use sync function to load wasm"). The JavaScript and
  build script changes are benign: a dual SIMD/no-SIMD wasm build with a runtime probe. Cargo.lock changes move to newer crates.io versions and
  pin the Rust protocol library (`jlucaso1/whatsapp-rust`) by commit `95397408`.
- The shipped wasm embeds Rust source paths from the maintainer's machine (`/home/jlucaso/.cargo/...`). Every crate named in those paths
  is in that Cargo.lock, and the whatsapp-rust path carries commit `9539740`, matching the lock. No URL or credential strings.
- Its 99 imports are JS builtins, logging, `getRandomValues` and the session-store callbacks. **It has no way to make a network request.**
- Not done: a bit-for-bit rebuild (needs Rust nightly-2026-01-30, wasm-pack, binaryen, bun; local toolchain output is rarely byte-identical anyway).
- Net: the wasm cannot phone home, but it handles plaintext messages and keys, and I can't prove it equals the source. The hash lock stops
  silent change. If that is not acceptable, the alternative is a Baileys version that doesn't use the Rust bridge.
