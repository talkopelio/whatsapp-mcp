// npm audit only knows advisories that have reached the npm database, which lags: six Baileys advisories (three high,
// including a server-authentication bypass) were public on GitHub days before. This asks the upstream repo directly.
import { readFileSync } from 'node:fs';
import { satisfies, valid } from 'semver';

const REPOS = { '@whiskeysockets/baileys': 'WhiskeySockets/Baileys', libsignal: 'WhiskeySockets/libsignal-node', 'whatsapp-rust-bridge': 'jlucaso1/whatsapp-rust-bridge', '@cloudflare/workers-oauth-provider': 'cloudflare/workers-oauth-provider', '@modelcontextprotocol/sdk': 'modelcontextprotocol/typescript-sdk' };
let bad = 0;
for (const [pkg, repo] of Object.entries(REPOS)) {
  const version = JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')).version;
  const res = await fetch(`https://api.github.com/repos/${repo}/security-advisories?per_page=100`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'advisory-check', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) } });
  if (!res.ok) { console.log(`${pkg}: could not read advisories (${res.status})`); continue; }
  for (const a of await res.json()) {
    const hit = (a.vulnerabilities ?? []).some((v) => v.package?.name === pkg || !v.package?.name ? satisfies(version, String(v.vulnerable_version_range ?? '').replace(/,\s*/g, ' ').split(/\s*;\s*/)[0].replace(/\s+/g, ' ') || '<0', { includePrerelease: true }) : false);
    if (hit && valid(version)) { bad++; console.log(`VULNERABLE ${pkg}@${version}: ${a.ghsa_id} ${a.severity} ${a.summary} (patched: ${a.vulnerabilities?.[0]?.patched_versions})`); }
  }
  console.log(`${pkg}@${version} checked against ${repo}`);
}
process.exit(bad ? 1 : 0);
