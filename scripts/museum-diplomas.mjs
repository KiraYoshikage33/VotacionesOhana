// Prepara los diplomas del Museo a partir de la biblioteca de OhanaLib (solo la lee, no cambia nada).
// Cada carpeta "Diplomas OHANA <año de la gala>" es una edición. Genera:
//   public/media/museo/<temporada>/NN.webp      (grande, para verlo en detalle)
//   public/media/museo/<temporada>/NN-s.webp    (mediano, para la exposición)
//   src/content/museum-diplomas.json            (orden y nombre de cada premio)
// Uso: node scripts/museum-diplomas.mjs [carpeta de OhanaLib]
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const LIB = process.argv[2] || 'F:/OhanaLib';
const OUT = path.resolve('public/media/museo');
const JSON_OUT = path.resolve('src/content/museum-diplomas.json');

// Palabras que en los nombres de archivo van sin tilde
const FIX = { REVELACION: 'revelación', VIDEO: 'vídeo', VIDEOJUEGOS: 'videojuegos' };
const KEEP = new Set(['MVP', 'HUGOFRIKI']);
function title(raw) {
  const words = raw.trim().split(/\s+/);
  return words
    .map((w, i) => {
      if (KEEP.has(w)) return w === 'MVP' ? 'MVP' : w[0] + w.slice(1).toLowerCase();
      const low = FIX[w] ?? w.toLowerCase();
      return i === 0 ? low[0].toUpperCase() + low.slice(1) : low;
    })
    .join(' ');
}

const result = {};
const dirs = (await fs.readdir(LIB)).filter((d) => /^Diplomas OHANA \d{4}$/.test(d)).sort();
for (const dir of dirs) {
  const galaYear = Number(dir.slice(-4));
  const season = `${galaYear - 1}-${String(galaYear).slice(2)}`;
  const files = (await fs.readdir(path.join(LIB, dir))).filter((f) => /\.(jpe?g|png)$/i.test(f));
  const items = files
    .map((f) => {
      const m = f.match(/^(?:DIPLOMA\s+)?(\d+)[.\s]+(.+)\.(?:jpe?g|png)$/i);
      if (!m) throw new Error(`No entiendo el nombre: ${dir}/${f}`);
      return { n: Number(m[1]), category: title(m[2]), file: f };
    })
    .sort((a, b) => a.n - b.n);
  await fs.mkdir(path.join(OUT, season), { recursive: true });
  for (const it of items) {
    const src = path.join(LIB, dir, it.file);
    const base = path.join(OUT, season, String(it.n).padStart(2, '0'));
    const img = sharp(src).rotate().flatten({ background: '#ffffff' });
    await img.clone().resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 82 }).toFile(`${base}.webp`);
    await img.clone().resize({ width: 820 }).webp({ quality: 76 }).toFile(`${base}-s.webp`);
  }
  const { width, height } = await sharp(path.join(LIB, dir, items[0].file)).metadata();
  result[season] = { ratio: +(width / height).toFixed(4), items: items.map(({ n, category }) => ({ n, category })) };
  console.log(season, items.length, 'diplomas');
}
await fs.writeFile(JSON_OUT, JSON.stringify(result, null, 2) + '\n');
console.log('Listo:', JSON_OUT);
