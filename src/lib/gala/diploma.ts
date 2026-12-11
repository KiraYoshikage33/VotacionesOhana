// Diplomas de la gala: se dibujan en SVG (con las fuentes dentro) y se pasan a JPG o se imprimen.
// Mantienen la esencia de los de siempre (arcos del color de la edición arriba, «PREMIOS OHANA», logo, categoría,
// nombre a mano, texto, fecha y firma) con detalles de la edición: su color, el número romano y un sello.
import bebasUrl from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url';
import vibesUrl from '@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2?url';
import franklinUrl from '@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2?url';
import { numeralPath } from '../numeral-svg';
import { LOGO_AXIS_PX, LOGO_URL } from '../brand';

export const W = 2000;
export const H = 1414;

export interface DiplomaStyle {
  brand: string;
  year: string; // año de la gala: «OHANA 2027»
  numeral: string | null; // V detrás del logo (desde la quinta)
  sealNumeral: string; // número romano del sello
  sealText: string; // «PREMIOS OHANA · QUINTA EDICIÓN»
  body: string;
  date: string;
  signature: string | null; // data URL
}

export interface DiplomaAssets {
  bebas: string;
  franklin: string;
  vibes: string;
  logo: string;
}

let cached: Promise<DiplomaAssets> | null = null;
async function toDataUrl(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}
/** Fuentes y logo en base64 (las imágenes SVG no pueden cargar nada de fuera). */
export function diplomaAssets() {
  cached ??= (async () => {
    const [bebas, franklin, vibes, logo] = await Promise.all([toDataUrl(bebasUrl), toDataUrl(franklinUrl), toDataUrl(vibesUrl), toDataUrl(LOGO_URL)]);
    // para poder medir los textos con las mismas fuentes
    await Promise.all(
      [new FontFace('DipVibes', `url(${vibes})`), new FontFace('DipFranklin', `url(${franklin})`, { weight: '100 900' })].map(async (f) => document.fonts.add(await f.load())),
    );
    return { bebas, franklin, vibes, logo };
  })();
  return cached;
}

// ------------------------------------------------------------------ utilidades
function rgb(hex: string) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function mix(a: string, b: string, t: number) {
  const x = rgb(a),
    y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let ctx: CanvasRenderingContext2D | null = null;
function measure(text: string, font: string) {
  ctx ??= document.createElement('canvas').getContext('2d');
  ctx!.font = font;
  return ctx!.measureText(text).width;
}
function wrap(text: string, font: string, max: number) {
  const lines: string[] = [];
  for (const para of text.split(/\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next, font) > max && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}
/** Tamaño de letra más grande (hasta `size`) con el que el texto cabe en `max`. */
function fit(text: string, family: string, size: number, max: number, weight = '') {
  let s = size;
  while (s > 20 && measure(text, `${weight} ${s}px ${family}`) > max) s -= 2;
  return s;
}

const SERIF = `Georgia, 'Times New Roman', serif`;

// ------------------------------------------------------------------ diploma
export function diplomaSvg(category: string, name: string, st: DiplomaStyle, a: DiplomaAssets) {
  const b = st.brand;
  // tinta neutra (el logo es negro de origen); los colores salen todos del de la edición
  const ink = '#111111';
  const dark = mix(b, '#000000', 0.4);
  const b300 = mix(b, '#ffffff', 0.55);
  const b400 = mix(b, '#ffffff', 0.32);
  const soft = mix(b, '#ffffff', 0.25);

  const cat = category.toUpperCase();
  const catSize = fit(cat, 'DipFranklin', 104, 1400, '900');
  const nameSize = fit(name, 'DipVibes', 158, 1300);
  const bodyFont = `31px ${SERIF}`;
  const lines = wrap(st.body, bodyFont, 1330).slice(0, 9);
  const bodyTop = 945;

  const num = st.numeral ? numeralPath(st.numeral) : null;
  const seal = numeralPath(st.sealNumeral);
  // V detrás del logo: alto 300, centrado en x=1000
  const logoW = 300,
    logoH = (logoW * 451) / 553,
    logoY = 318;
  const numH = logoH * 1.15,
    numK = numH / 100;
  const numW = num ? num.width * numK : 0;

  const sealR = 74,
    sealX = 1000,
    sealY = 1326;
  const sealK = 46 / 100;
  const sealNW = seal.width * sealK;

  const side = (flip: boolean) => `
    <g ${flip ? `transform="translate(${W} 0) scale(-1 1)"` : ''}>
      <polygon points="0,0 210,0 120,720 320,${H} 0,${H}" fill="url(#side)"/>
      <polygon points="0,150 92,150 30,760 175,${H} 0,${H}" fill="${b400}" opacity=".85"/>
      <polygon points="0,${H - 420} 120,${H} 0,${H}" fill="${soft}" opacity=".75"/>
      <polyline points="210,0 120,720 320,${H}" fill="none" stroke="url(#gold)" stroke-width="6"/>
    </g>`;

  const arc = (rx: number, ry: number, w: number, color: string, extra = '') =>
    `<path d="M ${1000 - rx} -40 A ${rx} ${ry} 0 0 0 ${1000 + rx} -40" fill="none" stroke="${color}" stroke-width="${w}" ${extra}/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <style>
    @font-face{font-family:DipBebas;src:url(${a.bebas}) format('woff2')}
    @font-face{font-family:DipFranklin;src:url(${a.franklin}) format('woff2');font-weight:100 900}
    @font-face{font-family:DipVibes;src:url(${a.vibes}) format('woff2')}
  </style>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff0b0"/><stop offset=".45" stop-color="#e2b23d"/><stop offset="1" stop-color="#9a6a0c"/>
  </linearGradient>
  <linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3c2"/><stop offset=".5" stop-color="#e5b444"/><stop offset="1" stop-color="#a87412"/>
  </linearGradient>
  <linearGradient id="side" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${dark}"/>
  </linearGradient>
  <linearGradient id="title" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${b400}"/><stop offset="1" stop-color="${b}"/>
  </linearGradient>
  <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${b}" stop-opacity="0"/><stop offset=".2" stop-color="${b}"/><stop offset=".8" stop-color="${b}"/><stop offset="1" stop-color="${b}" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="paper" cx=".5" cy=".45" r=".75">
    <stop offset=".55" stop-color="#ffffff"/><stop offset="1" stop-color="${mix(b, '#ffffff', 0.9)}"/>
  </radialGradient>
  <filter id="ink"><feColorMatrix type="matrix" values="0 0 0 0 ${rgb(ink)[0] / 255} 0 0 0 0 ${rgb(ink)[1] / 255} 0 0 0 0 ${rgb(ink)[2] / 255} 0 0 0 1 0"/></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".25"/></filter>
  <path id="ring" d="M ${sealX} ${sealY} m -${sealR - 17} 0 a ${sealR - 17} ${sealR - 17} 0 1 1 ${(sealR - 17) * 2} 0 a ${sealR - 17} ${sealR - 17} 0 1 1 -${(sealR - 17) * 2} 0"/>
</defs>

<rect width="${W}" height="${H}" fill="url(#paper)"/>
${num ? `<g transform="translate(${1000 - (num.width * 9) / 2} 330) scale(9)" fill="none" stroke="${b}" stroke-opacity=".05" stroke-width="2.2">${num.paths}</g>` : ''}

${arc(860, 640, 64, b)}
${arc(800, 578, 62, soft)}
${arc(742, 516, 56, b300)}
${arc(905, 690, 5, 'url(#gold)')}
<rect x="0" y="0" width="${W}" height="22" fill="${b}"/>
${side(false)}
${side(true)}

<text x="1000" y="112" text-anchor="middle" font-family="DipFranklin" font-weight="500" font-size="64" letter-spacing="6" fill="${b}">PREMIOS</text>
<rect x="830" y="130" width="340" height="5" fill="${b}"/>
<text x="1000" y="296" text-anchor="middle" font-family="DipBebas" font-size="200" letter-spacing="6" fill="url(#title)">OHANA ${esc(st.year)}</text>

${num ? `<g transform="translate(${1000 - logoW / 2 + (LOGO_AXIS_PX / 553) * logoW - numW / 2} ${logoY - numH * 0.06}) scale(${numK})" fill="none" stroke="url(#goldV)" stroke-width="6">${num.paths}</g>` : ''}
<image href="${a.logo}" xlink:href="${a.logo}" x="${1000 - logoW / 2}" y="${logoY}" width="${logoW}" height="${logoH}" filter="url(#ink)"/>

<text x="1000" y="${logoY + logoH + 128}" text-anchor="middle" font-family="DipFranklin" font-weight="900" font-size="${catSize}" letter-spacing="3" fill="${ink}">${esc(cat)}</text>
<text x="1000" y="${bodyTop - 70}" text-anchor="middle" font-family="DipVibes" font-size="${nameSize}" fill="${ink}">${esc(name)}</text>
<rect x="300" y="${bodyTop - 46}" width="1400" height="7" fill="url(#rule)"/>
<text x="1000" y="${bodyTop}" text-anchor="middle" font-family="${SERIF}" font-size="31" fill="#1d1d1f">${lines
    .map((l, i) => `<tspan x="1000" dy="${i ? 40 : 0}">${esc(l)}</tspan>`)
    .join('')}</text>

<text x="530" y="1302" text-anchor="middle" font-family="DipVibes" font-size="86" fill="${ink}">${esc(st.date)}</text>
<rect x="310" y="1322" width="440" height="6" fill="${b}"/>
<text x="530" y="1378" text-anchor="middle" font-family="DipFranklin" font-weight="700" font-size="36" fill="#2b2b33">Fecha</text>
${st.signature ? `<image href="${st.signature}" xlink:href="${st.signature}" x="1260" y="1150" width="420" height="170" preserveAspectRatio="xMidYMax meet"/>` : ''}
<rect x="1250" y="1322" width="440" height="6" fill="${b}"/>
<text x="1470" y="1378" text-anchor="middle" font-family="DipFranklin" font-weight="700" font-size="36" fill="#2b2b33">Firmado</text>

<g filter="url(#soft)">
  <circle cx="${sealX}" cy="${sealY}" r="${sealR}" fill="url(#gold)"/>
  <circle cx="${sealX}" cy="${sealY}" r="${sealR - 6}" fill="none" stroke="#fff6d0" stroke-width="2" opacity=".9"/>
  <circle cx="${sealX}" cy="${sealY}" r="${sealR - 28}" fill="${b}"/>
</g>
<text font-family="DipFranklin" font-weight="800" font-size="11" letter-spacing="1.4" fill="#5a3c06"><textPath href="#ring" xlink:href="#ring" startOffset="0">${esc(st.sealText)}</textPath></text>
<g transform="translate(${sealX - sealNW / 2} ${sealY - 23}) scale(${sealK})" fill="none" stroke="#ffffff" stroke-width="8">${seal.paths}</g>
</svg>`;
}

export function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Pasa el SVG a JPG (A4 apaisado a buena resolución para imprimir). */
export async function svgToJpeg(svg: string, width = 2480) {
  const img = new Image();
  img.src = svgUrl(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((width * H) / W);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen'))), 'image/jpeg', 0.93));
}

/** Convierte una foto o escaneo de la firma en tinta con fondo transparente. */
export async function cleanSignature(file: Blob, color = '#111111') {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 900 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d')!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height);
  const [r, gg, b] = rgb(color);
  for (let i = 0; i < im.data.length; i += 4) {
    const lum = 0.299 * im.data[i] + 0.587 * im.data[i + 1] + 0.114 * im.data[i + 2];
    const alpha = (im.data[i + 3] / 255) * Math.max(0, Math.min(1, (215 - lum) / 120));
    im.data[i] = r;
    im.data[i + 1] = gg;
    im.data[i + 2] = b;
    im.data[i + 3] = Math.round(alpha * 255);
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}
