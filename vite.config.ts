import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        configureServer(server) {
          const allowed = new Set(['index.html', 'style.css', 'data.json', 'script.js']);
          server.middlewares.use('/backup-source', (req, res, next) => {
            const requested = (req.url || '').replace(/^\/+/, '').split('?')[0];
            if (!allowed.has(requested)) {
              next();
              return;
            }
            const filePath = path.resolve(__dirname, requested);
            if (!fs.existsSync(filePath)) {
              res.statusCode = 404;
              res.end('Not found');
              return;
            }
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(fs.readFileSync(filePath, 'utf8'));
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const rootDataJson = path.resolve(__dirname, 'data.json');
          const distDataJson = path.resolve(distDir, 'data.json');
          if (fs.existsSync(distDir) && fs.existsSync(rootDataJson)) {
            fs.copyFileSync(rootDataJson, distDataJson);
          }
          const backupDir = path.resolve(distDir, 'backup-source');
          if (fs.existsSync(distDir)) {
            fs.mkdirSync(backupDir, {recursive: true});
            for (const fileName of ['index.html', 'style.css', 'data.json', 'script.js']) {
              const srcFile = path.resolve(__dirname, fileName);
              if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, path.resolve(backupDir, fileName));
              }
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
