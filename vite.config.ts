import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => ({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'inline-single-html',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const distDir = path.resolve(import.meta.dirname, 'dist');
        const htmlPath = path.join(distDir, 'index.html');
        if (!fs.existsSync(htmlPath)) return;
        let html = fs.readFileSync(htmlPath, 'utf-8');
        // Inline built CSS right into <head>
        html = html.replace(
          /<link[^>]+rel="stylesheet"[^>]+href="(\/assets\/[^"]+\.css)"[^>]*>/g,
          (match, href: string) => {
            const fp = path.join(distDir, href.replace(/^\//, ''));
            if (!fs.existsSync(fp)) return match;
            const css = fs.readFileSync(fp, 'utf-8');
            fs.unlinkSync(fp);
            return `<style>${css}</style>`;
          },
        );
        // Inline single JS bundle into body so app boots in zero extra round-trips
        html = html.replace(
          /<script[^>]+type="module"[^>]+src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/g,
          (match, src: string) => {
            const fp = path.join(distDir, src.replace(/^\//, ''));
            if (!fs.existsSync(fp)) return match;
            const js = fs.readFileSync(fp, 'utf-8').replace(/<\/script/gi, '<\\/script');
            fs.unlinkSync(fp);
            return `<script type="module">${js}</script>`;
          },
        );
        fs.writeFileSync(htmlPath, html, 'utf-8');
        const assetsDir = path.join(distDir, 'assets');
        if (fs.existsSync(assetsDir) && fs.readdirSync(assetsDir).length === 0) {
          fs.rmdirSync(assetsDir);
        }
      },
    },
  ],
  build: {
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: false,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
}));
