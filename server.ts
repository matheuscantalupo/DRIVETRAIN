import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const RELEASE_DIR = path.resolve(__dirname, 'release');
const DIST_DIR = path.resolve(__dirname, 'dist');

const ALLOWED_DOWNLOAD_PATTERN = /^Drivetrain-[A-Za-z0-9._-]+(?:-x86_64\.AppImage|-source\.zip|-SHA256SUMS\.txt)$/;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Direct download route for verified release artifacts in release/
  app.get('/downloads/:filename', (req, res) => {
    const rawName = req.params.filename;
    const safeName = path.basename(rawName);

    if (rawName !== safeName || !ALLOWED_DOWNLOAD_PATTERN.test(safeName)) {
      res.status(400).json({ error: 'Invalid artifact filename.' });
      return;
    }

    const filePath = path.resolve(RELEASE_DIR, safeName);
    if (!filePath.startsWith(`${RELEASE_DIR}${path.sep}`) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Artifact not found.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.download(filePath, safeName);
  });

  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DRIVETRAIN server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DRIVETRAIN server:', err);
  process.exit(1);
});
