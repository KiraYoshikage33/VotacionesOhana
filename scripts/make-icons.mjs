// Genera los iconos de la app (PWA) a partir del logo. Uso: node scripts/make-icons.mjs [#color]
import sharp from 'sharp';
const color = process.argv[2] || '#6d0ba5';
const logo = 'legacy/Recursos/OhanaLogo.png';
const trimmed = await sharp(logo).trim().toBuffer();

async function icon(size, scale, out, { radius = 0 } = {}) {
  const inner = Math.round(size * scale);
  const l = await sharp(trimmed).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  const mask = radius
    ? Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`)
    : null;
  const bg = Buffer.from(`<svg width="${size}" height="${size}"><defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></radialGradient></defs><rect width="${size}" height="${size}" fill="${color}"/><rect width="${size}" height="${size}" fill="url(#g)"/></svg>`);
  let img = sharp(bg).composite([{ input: l, gravity: 'center' }]);
  if (mask) img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }]);
  await img.png().toFile(out);
}

await icon(192, 0.72, 'public/icons/icon-192.png');
await icon(512, 0.72, 'public/icons/icon-512.png');
await icon(512, 0.56, 'public/icons/maskable-512.png');
await icon(180, 0.7, 'public/icons/apple-touch-icon.png');
// Icono pequeño monocromo para la barra de notificaciones de Android
await sharp(trimmed).resize({ width: 80, height: 80, fit: 'inside' }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile('public/icons/badge-96.png');
// Imagen para compartir en WhatsApp/redes
const ogLogo = await sharp(trimmed).resize({ height: 380 }).toBuffer();
await sharp(Buffer.from(`<svg width="1200" height="630"><rect width="1200" height="630" fill="${color}"/><text x="600" y="585" font-family="Franklin Gothic Medium, Arial" font-size="54" fill="#fff" text-anchor="middle" letter-spacing="12">PREMIOS OHANA</text></svg>`))
  .composite([{ input: ogLogo, top: 70, left: Math.round(600 - (await sharp(ogLogo).metadata()).width / 2) }])
  .png().toFile('public/icons/og.png');
console.log('Iconos generados con el color', color);
