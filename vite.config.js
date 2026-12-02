import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Serves the main NexPay landing/refund page (web/index.html) at "/" and "/refund",
 * while keeping the React bank complaint module (index.html -> src/) accessible at "/bank/".
 */
function nexpayRoutingPlugin() {
  const webHtmlPath = path.resolve(__dirname, 'web/index.html');
  const bankHtmlPath = path.resolve(__dirname, 'index.html');

  return {
    name: 'nexpay-routing',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '/';
        const pathname = url.split('?')[0];

        if (
          pathname === '/' ||
          pathname === '/index.html' ||
          pathname === '/refund' ||
          pathname === '/refund/'
        ) {
          const html = fs.readFileSync(webHtmlPath, 'utf-8');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(html);
          return;
        }

        if (pathname === '/bank' || pathname === '/bank/' || pathname === '/bank/index.html') {
          const rawHtml = fs.readFileSync(bankHtmlPath, 'utf-8');
          const transformed = await server.transformIndexHtml(url, rawHtml);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(transformed);
          return;
        }

        next();
      });
    },
    configurePreviewServer(server) {
      const distDir = path.resolve(__dirname, 'dist');
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '/').split('?')[0];

        if (pathname === '/bank' || pathname === '/bank/' || pathname === '/bank/index.html') {
          const bankDist = path.join(distDir, 'bank/index.html');
          if (fs.existsSync(bankDist)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(fs.readFileSync(bankDist, 'utf-8'));
            return;
          }
        }

        if (pathname === '/refund' || pathname === '/refund/') {
          const homeDist = path.join(distDir, 'index.html');
          if (fs.existsSync(homeDist)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(fs.readFileSync(homeDist, 'utf-8'));
            return;
          }
        }

        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const builtReactHtml = path.join(distDir, 'index.html');
      const bankOutDir = path.join(distDir, 'bank');
      const bankOutHtml = path.join(bankOutDir, 'index.html');

      if (fs.existsSync(builtReactHtml) && fs.existsSync(webHtmlPath)) {
        fs.mkdirSync(bankOutDir, { recursive: true });
        fs.renameSync(builtReactHtml, bankOutHtml);
        fs.copyFileSync(webHtmlPath, builtReactHtml);
      }
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), nexpayRoutingPlugin()],
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/bank-api': {
        target: 'http://localhost:8001',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/bank-api/, '/api'),
      },
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});