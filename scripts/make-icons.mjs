// Genera los iconos de la web y de la app (PWA) a partir del logo.
// No dependen de la edición: el logo en negro, como es el original, sobre gris clarito.
// Uso: node scripts/make-icons.mjs
import fs from 'node:fs/promises';
import sharp from 'sharp';

const BG = '#ececee';
const BG2 = '#d9d9de';
const INK = { r: 17, g: 17, b: 17 };
const logo = 'legacy/Recursos/OhanaLogo.png';

// el logo (blanco en el archivo) pasado a negro, conservando la transparencia
const white = await sharp(logo).trim().toBuffer();
const { width, height } = await sharp(white).metadata();
const alpha = await sharp(white).extractChannel('alpha').toBuffer();
const black = await sharp({ create: { width, height, channels: 3, background: INK } }).joinChannel(alpha).png().toBuffer();

const bgSvg = (w, h) =>
  Buffer.from(
    `<svg width="${w}" height="${h}"><defs><radialGradient id="g" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="${BG}"/><stop offset="1" stop-color="${BG2}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/></svg>`,
  );

async function icon(size, scale, { radius = 0 } = {}) {
  const inner = Math.round(size * scale);
  const l = await sharp(black).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  let img = await sharp(bgSvg(size, size)).composite([{ input: l, gravity: 'center' }]).png().toBuffer();
  if (radius) {
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`);
    img = await sharp(img).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  }
  return img;
}

await fs.writeFile('public/icons/icon-192.png', await icon(192, 0.74));
await fs.writeFile('public/icons/icon-512.png', await icon(512, 0.74));
await fs.writeFile('public/icons/maskable-512.png', await icon(512, 0.58));
await fs.writeFile('public/icons/apple-touch-icon.png', await icon(180, 0.72));

// favicon.ico con PNG de 16, 32 y 48 dentro (el formato ICO lo admite tal cual)
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => icon(s, 0.86, { radius: Math.round(s * 0.22) })));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e);
  head.writeUInt8(s, e + 1);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8);
  head.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
await fs.writeFile('public/favicon.ico', Buffer.concat([head, ...pngs]));

// Icono pequeño monocromo para la barra de notificaciones de Android (solo cuenta la forma)
await sharp(white).resize({ width: 80, height: 80, fit: 'inside' }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile('public/icons/badge-96.png');

// Imagen para compartir en WhatsApp/redes
const ogLogo = await sharp(black).resize({ height: 380 }).toBuffer();
const ogW = (await sharp(ogLogo).metadata()).width;
await sharp(bgSvg(1200, 630))
  .composite([
    { input: ogLogo, top: 70, left: Math.round(600 - ogW / 2) },
    {
      input: Buffer.from(
        `<svg width="1200" height="630"><text x="600" y="585" font-family="Franklin Gothic Medium, Arial" font-size="54" fill="#111" text-anchor="middle" letter-spacing="12">PREMIOS OHANA</text></svg>`,
      ),
      top: 0,
      left: 0,
    },
  ])
  .png()
  .toFile('public/icons/og.png');
console.log('Iconos generados');
