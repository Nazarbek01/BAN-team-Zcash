import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';

// Commit shown in the footer so judges can match the site to the submitted commit.
// Netlify sets COMMIT_REF; locally fall back to git.
const commit = process.env.COMMIT_REF ?? (() => {
  try {
    return execSync('git rev-parse HEAD').toString().trim();
  } catch {
    return '';
  }
})();

// Strict Content-Security-Policy for production builds: the page may only talk to
// the lightwalletd proxy and the price API. (Not in dev: Vite HMR needs websockets.)
const CSP = [
  "default-src 'self'",
  // 'unsafe-eval': wasm_thread (inside WebZjs) calls js_sys::eval("self") to detect
  // workers. connect-src below is what keeps the key from leaving the page.
  "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'",
  "worker-src 'self' blob:",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self' https://zjs.zec.rocks",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

const cspPlugin = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

// WebZjs runs Rust threads in web workers on a SharedArrayBuffer,
// which browsers only allow on "cross-origin isolated" pages.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  plugins: [cspPlugin()],
  define: { 'import.meta.env.VITE_COMMIT_REF': JSON.stringify(commit) },
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { target: 'es2022' },
});
