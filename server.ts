import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const RELEASE_DIR = path.resolve(__dirname, 'release');
const DIST_DIR = path.resolve(__dirname, 'dist');

// Keep individual chunk responses well under Cloud Run's 32 MiB HTTP/1.1 limit
const CHUNK_SIZE_BYTES = 16 * 1024 * 1024;
const LARGE_FILE_HTML_THRESHOLD_BYTES = 24 * 1024 * 1024;

const ALLOWED_DOWNLOAD_PATTERN =
  /^Drivetrain-[A-Za-z0-9._-]+(?:-x86_64\.AppImage|-source\.zip|-SHA256SUMS\.txt)$/;
const PART_SUFFIX_PATTERN = /^(Drivetrain-[A-Za-z0-9._-]+-x86_64\.AppImage)\.part(\d{2,3})$/;

interface ManifestEntry {
  filename: string;
  sizeBytes: number;
  mtimeMs: number;
  chunkSizeBytes: number;
  totalChunks: number;
  sha256: string;
}

const manifestCache = new Map<string, ManifestEntry>();

function resolveSafeReleaseFile(rawName: string): { safeName: string; filePath: string } | null {
  const safeName = path.basename(rawName);
  if (rawName !== safeName || !ALLOWED_DOWNLOAD_PATTERN.test(safeName)) {
    return null;
  }
  const filePath = path.resolve(RELEASE_DIR, safeName);
  if (!filePath.startsWith(`${RELEASE_DIR}${path.sep}`) || !fs.existsSync(filePath)) {
    return null;
  }
  return { safeName, filePath };
}

async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function getFileManifest(safeName: string, filePath: string): Promise<ManifestEntry> {
  const stat = fs.statSync(filePath);
  const cached = manifestCache.get(filePath);
  if (cached && cached.sizeBytes === stat.size && cached.mtimeMs === stat.mtimeMs) {
    return cached;
  }

  const sha256 = await computeFileSha256(filePath);
  const totalChunks = Math.max(1, Math.ceil(stat.size / CHUNK_SIZE_BYTES));
  const entry: ManifestEntry = {
    filename: safeName,
    sizeBytes: stat.size,
    mtimeMs: stat.mtimeMs,
    chunkSizeBytes: CHUNK_SIZE_BYTES,
    totalChunks,
    sha256,
  };
  manifestCache.set(filePath, entry);
  return entry;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatMiB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MiB`;
}

function sendChunkSlice(
  res: express.Response,
  filePath: string,
  totalSize: number,
  chunkIndex: number,
  attachmentName?: string
) {
  const start = chunkIndex * CHUNK_SIZE_BYTES;
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || start >= totalSize) {
    res.status(404).json({ error: 'Chunk index out of range.' });
    return;
  }
  const end = Math.min(totalSize - 1, start + CHUNK_SIZE_BYTES - 1);
  const length = end - start + 1;

  res.status(200);
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', String(length));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (attachmentName) {
    res.setHeader('Content-Disposition', `attachment; filename="${attachmentName}"`);
  }

  const stream = fs.createReadStream(filePath, { start, end });
  stream.on('error', () => {
    if (!res.headersSent) {
      res.status(500).end();
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
}

function buildChunkedDownloaderHtml(manifest: ManifestEntry): string {
  const safeName = escapeHtml(manifest.filename);
  const safeSha = escapeHtml(manifest.sha256);
  const encodedName = encodeURIComponent(manifest.filename);
  const partLinksHtml = Array.from({ length: manifest.totalChunks }, (_, idx) => {
    const partLabel = `part${String(idx + 1).padStart(2, '0')}`;
    const start = idx * manifest.chunkSizeBytes;
    const len = Math.min(manifest.chunkSizeBytes, manifest.sizeBytes - start);
    return `<a class="part-link" href="/downloads/parts/${encodedName}.${partLabel}" download="${safeName}.${partLabel}">${partLabel} (${formatMiB(len)})</a>`;
  }).join('');

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Download — ${safeName}</title>
    <style>
      :root {
        color-scheme: light dark;
        --bg: #fafafa;
        --card: #ffffff;
        --surface: #f2f2f4;
        --fg: #1e1e1e;
        --muted: #5e5c64;
        --border: rgba(0, 0, 0, 0.12);
        --accent: #1c71d8;
        --accent-fg: #ffffff;
        --ok: #26a269;
        --err: #c01c28;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #1e1e1e;
          --card: #28282c;
          --surface: #333338;
          --fg: #ffffff;
          --muted: #b0b0b8;
          --border: rgba(255, 255, 255, 0.12);
          --accent: #3584e4;
          --accent-fg: #ffffff;
          --ok: #33d17a;
          --err: #ff7b63;
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: Inter, system-ui, -apple-system, sans-serif;
        background: var(--bg);
        color: var(--fg);
        display: grid;
        place-items: center;
        padding: 20px;
      }
      .card {
        width: 100%;
        max-width: 620px;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 24px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
      }
      .header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 14px;
      }
      h1 {
        margin: 0;
        font-size: 18px;
        font-weight: 700;
        word-break: break-all;
      }
      .meta {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        color: var(--muted);
      }
      .progress-wrap {
        width: 100%;
        height: 10px;
        border-radius: 999px;
        background: var(--surface);
        overflow: hidden;
        margin: 14px 0 10px;
      }
      .progress-bar {
        width: 0%;
        height: 100%;
        background: var(--accent);
        transition: width 160ms ease;
      }
      .status {
        font-size: 14px;
        margin: 0 0 14px;
        color: var(--fg);
      }
      .status.ok { color: var(--ok); font-weight: 600; }
      .status.err { color: var(--err); font-weight: 600; }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 16px;
      }
      button, .btn {
        appearance: none;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--fg);
        padding: 10px 16px;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      button.primary {
        background: var(--accent);
        border-color: var(--accent);
        color: var(--accent-fg);
      }
      button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      [hidden] {
        display: none !important;
      }
      .box {
        background: var(--surface);
        border-radius: 10px;
        padding: 12px 14px;
        font-size: 12px;
        color: var(--muted);
        line-height: 1.5;
      }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        color: var(--fg);
        overflow-wrap: anywhere;
      }
      details {
        margin-top: 14px;
        font-size: 13px;
        color: var(--muted);
      }
      summary { cursor: pointer; font-weight: 600; color: var(--fg); }
      .parts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        gap: 8px;
        margin-top: 10px;
      }
      .part-link {
        padding: 7px 10px;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--fg);
        text-decoration: none;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        text-align: center;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="header">
        <h1>${safeName}</h1>
        <span class="meta">${formatMiB(manifest.sizeBytes)} · ${manifest.totalChunks} partes</span>
      </div>

      <p class="status" id="status" role="status" aria-live="polite">
        Iniciando transferência em partes seguras com verificação SHA-256...
      </p>

      <div class="progress-wrap" aria-hidden="true">
        <div class="progress-bar" id="progress-bar"></div>
      </div>

      <div class="actions">
        <button id="save-btn" class="primary" type="button" disabled>
          Preparando arquivo...
        </button>
        <button id="retry-btn" type="button" hidden>
          Tentar novamente
        </button>
        <a class="btn" href="/downloads">Todos os arquivos</a>
      </div>

      <div class="box">
        <div><strong>SHA-256 esperado:</strong></div>
        <code>${safeSha}</code>
        <div style="margin-top: 8px;">
          Após baixar no Linux:<br />
          <code>chmod +x ${safeName} && ./${safeName}</code>
        </div>
      </div>

      <details>
        <summary>Download manual em partes (${manifest.totalChunks} arquivos menores que 16 MiB)</summary>
        <p style="margin: 8px 0;">
          Caso prefira baixar as partes individualmente, junte-as depois com:<br />
          <code>cat ${safeName}.part* &gt; ${safeName} &amp;&amp; chmod +x ${safeName}</code>
        </p>
        <div class="parts-grid">${partLinksHtml}</div>
      </details>
    </main>

    <script>
      (function () {
        const filename = ${JSON.stringify(manifest.filename)};
        const totalSize = ${manifest.sizeBytes};
        const totalChunks = ${manifest.totalChunks};
        const expectedSha = ${JSON.stringify(manifest.sha256)};

        const statusEl = document.getElementById('status');
        const barEl = document.getElementById('progress-bar');
        const saveBtn = document.getElementById('save-btn');
        const retryBtn = document.getElementById('retry-btn');

        let readyObjectUrl = null;

        function setStatus(text, kind) {
          statusEl.textContent = text;
          statusEl.className = 'status' + (kind ? ' ' + kind : '');
        }

        function triggerSave() {
          if (!readyObjectUrl) return;
          const a = document.createElement('a');
          a.href = readyObjectUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }

        async function fetchChunkWithRetry(index) {
          const url = '/downloads/chunks/' + encodeURIComponent(filename) + '/' + index;
          let lastError = null;
          for (let attempt = 1; attempt <= 3; attempt += 1) {
            try {
              const resp = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
              if (!resp.ok) {
                throw new Error('HTTP ' + resp.status);
              }
              const buf = await resp.arrayBuffer();
              return new Uint8Array(buf);
            } catch (err) {
              lastError = err;
              await new Promise((r) => setTimeout(r, attempt * 400));
            }
          }
          throw lastError || new Error('Falha ao baixar parte ' + (index + 1));
        }

        function toHex(buffer) {
          return Array.from(new Uint8Array(buffer))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
        }

        async function runDownload() {
          retryBtn.hidden = true;
          saveBtn.disabled = true;
          saveBtn.textContent = 'Baixando...';
          barEl.style.width = '0%';
          if (readyObjectUrl) {
            URL.revokeObjectURL(readyObjectUrl);
            readyObjectUrl = null;
          }

          try {
            const merged = new Uint8Array(totalSize);
            let offset = 0;

            for (let i = 0; i < totalChunks; i += 1) {
              setStatus('Baixando parte ' + (i + 1) + ' de ' + totalChunks + '...');
              const chunk = await fetchChunkWithRetry(i);
              merged.set(chunk, offset);
              offset += chunk.byteLength;
              const pct = Math.round(((i + 1) / totalChunks) * 100);
              barEl.style.width = pct + '%';
            }

            if (offset !== totalSize) {
              throw new Error('Tamanho montado diverge do esperado (' + offset + ' / ' + totalSize + ').');
            }

            if (window.crypto && window.crypto.subtle) {
              setStatus('Verificando integridade SHA-256...');
              const digest = await window.crypto.subtle.digest('SHA-256', merged.buffer);
              const actualSha = toHex(digest);
              if (actualSha !== expectedSha) {
                throw new Error('SHA-256 inválido (' + actualSha + ').');
              }
            }

            const blob = new Blob([merged], { type: 'application/octet-stream' });
            readyObjectUrl = URL.createObjectURL(blob);

            saveBtn.disabled = false;
            saveBtn.textContent = 'Salvar ' + filename;
            setStatus('Arquivo montado e verificado (SHA-256 OK). Iniciando salvamento...', 'ok');
            triggerSave();
          } catch (err) {
            console.error(err);
            setStatus(
              'Erro ao montar o AppImage: ' + (err && err.message ? err.message : 'erro desconhecido') +
                '. Use as partes individuais abaixo se necessário.',
              'err'
            );
            saveBtn.disabled = true;
            saveBtn.textContent = 'Falha na transferência';
            retryBtn.hidden = false;
          }
        }

        saveBtn.addEventListener('click', triggerSave);
        retryBtn.addEventListener('click', runDownload);
        runDownload();
      })();
    </script>
  </body>
</html>`;
}

function buildDownloadsIndexHtml(entries: ManifestEntry[]): string {
  const rows = entries
    .map((entry) => {
      const safeName = escapeHtml(entry.filename);
      const encodedName = encodeURIComponent(entry.filename);
      const sizeText =
        entry.sizeBytes >= 1024 * 1024
          ? formatMiB(entry.sizeBytes)
          : `${Math.max(1, Math.round(entry.sizeBytes / 1024))} KiB`;
      return `<li>
        <div>
          <a href="/downloads/${encodedName}">${safeName}</a>
          <div class="sha">SHA-256: <code>${escapeHtml(entry.sha256)}</code></div>
        </div>
        <span class="size">${sizeText}</span>
      </li>`;
    })
    .join('');

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DRIVETRAIN — Downloads</title>
    <style>
      :root {
        color-scheme: light dark;
        --bg: #fafafa; --card: #ffffff; --fg: #1e1e1e; --muted: #5e5c64;
        --border: rgba(0,0,0,0.12); --accent: #1c71d8;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #1e1e1e; --card: #28282c; --fg: #ffffff; --muted: #b0b0b8;
          --border: rgba(255,255,255,0.12); --accent: #3584e4;
        }
      }
      body { margin: 0; font-family: Inter, system-ui, sans-serif; background: var(--bg); color: var(--fg); padding: 24px; }
      main { max-width: 720px; margin: 24px auto; background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }
      h1 { margin: 0 0 6px; font-size: 20px; }
      p { margin: 0 0 18px; color: var(--muted); font-size: 14px; }
      ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
      li { display: flex; justify-content: space-between; gap: 12px; align-items: center; border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
      a { color: var(--accent); font-weight: 600; text-decoration: none; word-break: break-all; }
      a:hover { text-decoration: underline; }
      .sha { margin-top: 4px; font-size: 11px; color: var(--muted); word-break: break-all; }
      .size { font-family: ui-monospace, monospace; font-size: 12px; color: var(--muted); white-space: nowrap; }
    </style>
  </head>
  <body>
    <main>
      <h1>DRIVETRAIN — Arquivos de distribuição</h1>
      <p>Clique no arquivo desejado para baixar diretamente com verificação SHA-256.</p>
      <ul>${rows}</ul>
    </main>
  </body>
</html>`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Index of available release files
  app.get('/downloads', async (_req, res) => {
    if (!fs.existsSync(RELEASE_DIR)) {
      res.status(404).send('Nenhum arquivo de distribuição disponível.');
      return;
    }
    const filenames = fs
      .readdirSync(RELEASE_DIR)
      .filter((name) => ALLOWED_DOWNLOAD_PATTERN.test(name))
      .sort();
    const manifests = await Promise.all(
      filenames.map((name) => getFileManifest(name, path.join(RELEASE_DIR, name)))
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildDownloadsIndexHtml(manifests));
  });

  // Manifest endpoint for chunked browser assembly
  app.get('/downloads/manifest/:filename', async (req, res) => {
    const resolved = resolveSafeReleaseFile(req.params.filename);
    if (!resolved) {
      res.status(404).json({ error: 'Artifact not found.' });
      return;
    }
    const manifest = await getFileManifest(resolved.safeName, resolved.filePath);
    res.setHeader('Cache-Control', 'no-store');
    res.json(manifest);
  });

  // Chunk endpoint (< 16 MiB per response, safe behind Cloud Run proxy)
  app.get('/downloads/chunks/:filename/:partIndex', (req, res) => {
    const resolved = resolveSafeReleaseFile(req.params.filename);
    if (!resolved) {
      res.status(404).json({ error: 'Artifact not found.' });
      return;
    }
    const partIndex = Number(req.params.partIndex);
    const stat = fs.statSync(resolved.filePath);
    sendChunkSlice(res, resolved.filePath, stat.size, partIndex);
  });

  // Named fallback part downloads (.part01, .part02, ...)
  app.get('/downloads/parts/:partFilename', (req, res) => {
    const match = PART_SUFFIX_PATTERN.exec(path.basename(req.params.partFilename));
    if (!match || match[0] !== req.params.partFilename) {
      res.status(400).json({ error: 'Invalid part filename.' });
      return;
    }
    const baseName = match[1];
    const partNumber = Number(match[2]);
    const resolved = resolveSafeReleaseFile(baseName);
    if (!resolved || !Number.isInteger(partNumber) || partNumber < 1) {
      res.status(404).json({ error: 'Part not found.' });
      return;
    }
    const stat = fs.statSync(resolved.filePath);
    sendChunkSlice(res, resolved.filePath, stat.size, partNumber - 1, req.params.partFilename);
  });

  // Direct download route for verified release artifacts in release/
  app.get('/downloads/:filename', async (req, res) => {
    const resolved = resolveSafeReleaseFile(req.params.filename);
    if (!resolved) {
      const safeName = path.basename(req.params.filename);
      if (req.params.filename !== safeName || !ALLOWED_DOWNLOAD_PATTERN.test(safeName)) {
        res.status(400).json({ error: 'Invalid artifact filename.' });
        return;
      }
      res.status(404).json({ error: 'Artifact not found.' });
      return;
    }

    const stat = fs.statSync(resolved.filePath);
    const acceptsHtml =
      typeof req.headers.accept === 'string' && req.headers.accept.includes('text/html');
    const wantsRaw = req.query.raw === '1' || Boolean(req.headers.range);

    // Cloud Run caps single HTTP/1.1 responses at 32 MiB; serve chunked browser downloader for >24 MiB files
    if (stat.size > LARGE_FILE_HTML_THRESHOLD_BYTES && acceptsHtml && !wantsRaw) {
      const manifest = await getFileManifest(resolved.safeName, resolved.filePath);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buildChunkedDownloaderHtml(manifest));
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.download(resolved.filePath, resolved.safeName);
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
