// workerd refuses to compile wasm from bytes at runtime, and whatsapp-rust-bridge
// ships its wasm as base64 compiled via `new WebAssembly.Module(bytes)`. Extract
// the SIMD build into a real .wasm file so wrangler can bundle it as a
// CompiledWasm module, and patch the loader to use it. wrangler.jsonc aliases
// the package to vendor/whatsapp-rust-bridge.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Audited build of whatsapp-rust-bridge@0.5.4 (its dist/index.js, which embeds the wasm), and the wasm extracted from it.
// If either hash changes, the package changed: stop and re-audit instead of shipping it.
const AUDITED_INDEX_SHA256 = '13586c5d558b7a683f1aa5678dadf8cbe664182fbc63608d294c9a5c7378e206';
const AUDITED_WASM_SHA256 = '5cb7b88a01e6e71e8646af35cc301c5be7d07110686b3d90ffc8301daed78ecb';
const sha = (b) => createHash('sha256').update(b).digest('hex');

const src = readFileSync('node_modules/whatsapp-rust-bridge/dist/index.js', 'utf8');
if (sha(src) !== AUDITED_INDEX_SHA256) throw new Error('whatsapp-rust-bridge differs from the audited 0.5.4 build: re-audit before updating the pinned hashes in scripts/vendor-bridge.mjs');
const m = src.match(/if \(simdSupported && tryInit\("([A-Za-z0-9+/=]+)"\)\)/);
if (!m) throw new Error('could not find the SIMD wasm blob');
const tailStart = src.indexOf('var forceNoSimd');
const tailEnd = src.indexOf('var __wasmSimdActive = simdUsed;') + 'var __wasmSimdActive = simdUsed;'.length;
if (tailStart < 0 || tailEnd < tailStart) throw new Error('could not find the loader tail');

const out = 'vendor/whatsapp-rust-bridge';
mkdirSync(out, { recursive: true });
const wasm = Buffer.from(m[1], 'base64');
if (sha(wasm) !== AUDITED_WASM_SHA256) throw new Error('extracted wasm does not match the audited hash');
writeFileSync(`${out}/bridge.wasm`, wasm);
const patched =
  src.slice(0, tailStart) +
  `import bridgeWasm from './bridge.wasm';\ninitSync({ module: bridgeWasm });\nvar __wasmSimdActive = true;` +
  src.slice(tailEnd);
writeFileSync(`${out}/index.js`, patched);
console.log(`vendored bridge: ${(m[1].length * 0.75 / 1e6).toFixed(1)}MB wasm`);
