import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** `npm run dev` only: serves content/ unencrypted on this computer, so no login is needed there. */
const devContent: Plugin = {
  name: 'dev-content',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__content', async (req, res, next) => {
      // @ts-expect-error plain script without types
      const { core, dir } = await import('./scripts/content.mjs');
      const name = decodeURIComponent((req.url ?? '').split('?')[0]);
      if (name === '/core.json') return res.end(JSON.stringify(core()));
      const file = path.join(dir, 'files', name);
      if (!file.startsWith(path.join(dir, 'files')) || !fs.existsSync(file)) return next();
      if (file.endsWith('.pdf')) res.setHeader('Content-Type', 'application/pdf');
      fs.createReadStream(file).pipe(res);
    });
  },
};

export default defineConfig({
  base: './',
  plugins: [react(), devContent],
  build: { chunkSizeWarningLimit: 1000 },
});
