import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The CSP meta in index.html is production-strict (no inline script/style).
 * Vite's dev server injects inline HMR preamble and <style> tags, so the meta
 * is stripped ONLY while serving; `vite build` output keeps it untouched.
 */
function devOnlyCspRelax(): Plugin {
  return {
    name: 'kinetrust-dev-csp-relax',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, '');
    },
  };
}

export default defineConfig({
  plugins: [react(), devOnlyCspRelax()],
  build: {
    sourcemap: false,
    target: 'es2022',
    assetsInlineLimit: 0,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/i18n/')) return 'i18n';
          if (id.includes('/node_modules/react') || id.includes('/node_modules/scheduler')) return 'react-vendor';
          if (id.includes('/node_modules/lucide-react')) return 'icons';
          return undefined;
        },
      },
    },
  },
});
