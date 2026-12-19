import { defineConfig, type Plugin } from 'vite';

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
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { target: 'es2022' },
});
