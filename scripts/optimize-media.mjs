// Convierte los recursos originales (legacy/Recursos) en versiones ligeras para la web.
//  - Imágenes  -> .webp redimensionadas
//  - GIFs      -> .mp4 en bucle (pesan ~10 veces menos) + póster .webp
//  - Vídeos    -> .mp4 H.264 a 720p como máximo (Cloudflare no acepta archivos de más de 25 MB)
//  - Audios    -> .mp3 a 128 kbps
// Uso: npm run media   (solo reprocesa lo que haya cambiado)
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import ffmpegPath from 'ffmpeg-static';

const run = promisify(execFile);
const SRC = path.resolve('legacy/Recursos');
const OUT = path.resolve('public/media');

const SKIP = new Set(['TrianguloIzq.png', 'TrianguloDrc.png', 'TrianguloIzqMor.png', 'TrianguloDrcMor.png', 'LineasM.png']);

async function isFresh(src, out) {
  try {
    const [a, b] = await Promise.all([fs.stat(src), fs.stat(out)]);
    return b.mtimeMs >= a.mtimeMs;
  } catch {
    return false;
  }
}

async function ffmpeg(args) {
  await run(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 26 });
}

async function processFile(file) {
  const src = path.join(SRC, file);
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, path.extname(file));

  if (['.jpg', '.jpeg', '.png'].includes(ext)) {
    const out = path.join(OUT, `${base}.webp`);
    if (await isFresh(src, out)) return null;
    const isDiploma = /Dip\d+/.test(base);
    const max = isDiploma ? 1800 : 1400;
    await sharp(src).rotate().resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
    return out;
  }

  if (ext === '.gif') {
    const out = path.join(OUT, `${base}.mp4`);
    const poster = path.join(OUT, `${base}.webp`);
    if (await isFresh(src, out)) return null;
    await ffmpeg(['-i', src, '-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-an', '-c:v', 'libx264', '-crf', '30', '-preset', 'slow',
      '-vf', "scale='min(2000,iw)':-2:flags=lanczos,fps=24,scale=trunc(iw/2)*2:trunc(ih/2)*2", out]);
    const frame = path.join(OUT, `${base}.frame.png`);
    await ffmpeg(['-i', src, '-vf', 'select=eq(n\\,15)', '-frames:v', '1', frame]);
    await sharp(frame).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 70 }).toFile(poster);
    await fs.rm(frame);
    return out;
  }

  if (ext === '.mp4') {
    const out = path.join(OUT, `${base}.mp4`);
    if (await isFresh(src, out)) return null;
    await ffmpeg(['-i', src, '-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '27', '-preset', 'slow',
      '-vf', "scale=-2:'min(720,ih)',fps=30",
      '-c:a', 'aac', '-b:a', '96k', out]);
    return out;
  }

  if (ext === '.mp3') {
    const out = path.join(OUT, `${base}.mp3`);
    if (await isFresh(src, out)) return null;
    await ffmpeg(['-i', src, '-c:a', 'libmp3lame', '-b:a', '128k', out]);
    return out;
  }

  return null;
}

await fs.mkdir(OUT, { recursive: true });
const files = (await fs.readdir(SRC, { withFileTypes: true })).filter((d) => d.isFile() && !SKIP.has(d.name)).map((d) => d.name);

let done = 0;
const queue = [...files];
async function worker() {
  while (queue.length) {
    const f = queue.shift();
    try {
      const out = await processFile(f);
      if (out) {
        const { size } = await fs.stat(out);
        console.log(`✔ ${f} -> ${path.basename(out)} (${(size / 1024 / 1024).toFixed(2)} MB)`);
      }
    } catch (e) {
      console.error(`✖ ${f}:`, e.message);
      process.exitCode = 1;
    }
    done++;
  }
}
await Promise.all([worker(), worker(), worker()]);

// Favicon
await fs.copyFile(path.join(SRC, 'OHANA.ico'), path.resolve('public/favicon.ico'));
console.log(`Listo: ${done} archivos revisados.`);
