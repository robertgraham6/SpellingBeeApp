import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(rootDir, '.env'));
loadEnvFile(path.join(rootDir, 'app', '.env'));

const distDir = fs.existsSync(path.join(rootDir, 'dist', 'index.html'))
  ? path.join(rootDir, 'dist')
  : path.join(rootDir, 'app', 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('No built app found. Run "npm run setup" or "npm run build" first.');
  process.exit(1);
}

const audioDir = process.env.AUDIO_DIR ? path.resolve(process.env.AUDIO_DIR) : '';
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function safeResolve(baseDir, urlPath) {
  const cleaned = decodeURIComponent(urlPath.split('?')[0]).replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleaned);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function sendFile(res, filePath, cacheControl = 'public, max-age=3600') {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-cache' : cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];

  // Serve optional self-hosted audio files from AUDIO_DIR (/audio/<file> or /<file>.mp3)
  if (audioDir && fs.existsSync(audioDir)) {
    const audioCandidate = reqPath.startsWith('/audio/')
      ? safeResolve(audioDir, reqPath.slice('/audio/'.length))
      : reqPath.toLowerCase().endsWith('.mp3')
        ? safeResolve(audioDir, reqPath)
        : null;

    if (audioCandidate && fs.existsSync(audioCandidate) && fs.statSync(audioCandidate).isFile()) {
      return sendFile(res, audioCandidate, 'public, max-age=86400');
    }
  }

  // Serve static files from dist/
  const filePath = safeResolve(distDir, reqPath === '/' ? 'index.html' : reqPath);
  if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const isHashedAsset = reqPath.startsWith('/assets/');
    return sendFile(res, filePath, isHashedAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
  }

  // Do not fall back to index.html for missing static assets or audio files
  const ext = path.extname(reqPath).toLowerCase();
  if (ext && ext !== '.html') {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not Found');
  }

  // SPA fallback for React Router routes (/home, /login, /review, /practice, etc.)
  return sendFile(res, path.join(distDir, 'index.html'));
});

server.listen(port, host, () => {
  console.log(`\nSpelling Bee Trainer is running:`);
  console.log(`  Local:   http://localhost:${port}`);
  if (audioDir) {
    console.log(`  Audio:   ${audioDir}`);
  }
  console.log(`  Serving: ${distDir}\n`);
});
