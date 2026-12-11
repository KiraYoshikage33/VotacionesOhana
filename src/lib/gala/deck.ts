// Genera la presentación de la gala: un HTML autónomo (sin internet ni programas) + carpeta media/
// con las fotos, vídeos y audios. Se puede ver antes en el navegador o guardar en el pendrive.
import bebasUrl from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url';
import franklinUrl from '@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2?url';
import { computeResults, isFinalist, type AdminData } from '../admin';
import { editionNumber, galaYear, logoNumeral, ordinal, seasonLabel } from '../edition-meta';
import { LOGO_AXIS, LOGO_URL } from '../brand';
import { mediaUrl } from '../media';
import { numeralPath } from '../numeral-svg';
import type { CategoryColor, MediaType, Nominee } from '../types';
import deckCss from './runtime/deck.css?raw';
import deckJs from './runtime/deck.js?raw';

export interface DeckNominee {
  l: string; // nombre
  t: MediaType;
  s?: string; // archivo
  th?: string; // miniatura
  w?: boolean; // ganador
}
export interface DeckCategory {
  name: string;
  desc?: string;
  tone: CategoryColor;
  fin: DeckNominee[];
  out: DeckNominee[];
}
export interface DeckData {
  title: string;
  season: string;
  year: string;
  ordinal: string;
  numeral: { paths: string; width: number } | null;
  brand: string;
  endTitle: string;
  endMessage: string;
  reveal: boolean;
  logo: string;
  trophy: string;
  cats: DeckCategory[];
}

export interface DeckOptions {
  reveal: boolean;
  endTitle: string;
  endMessage: string;
}

/** Un archivo que hay que copiar: de dónde se descarga y dónde va dentro de la carpeta. */
export interface DeckAsset {
  url: string;
  path: string;
}

export interface DeckPlan {
  data: DeckData; // con las rutas en línea (url absolutas)
  assets: DeckAsset[];
  warnings: string[];
  folder: string;
}

export function defaultEndMessage(d: AdminData) {
  const n = editionNumber(d.edition.slug);
  return `Ha terminado la ${ordinal(n)} edición de los ${d.edition.name}. Gracias por participar y por asistir. Enhorabuena a los ganadores, ¡nos vemos el año que viene!`;
}

const abs = (p: string) => new URL(mediaUrl(p)!, location.origin).href;
const clean = (s: string) =>
  s
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'archivo';
const pad = (n: number) => String(n).padStart(2, '0');

function extOf(url: string, type: MediaType) {
  const m = url.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i);
  return m ? m[1].toLowerCase() : type === 'video' ? 'mp4' : type === 'audio' ? 'mp3' : 'jpg';
}

/** Reúne categorías, finalistas, eliminados y (si se quiere) ganadores, y la lista de archivos a copiar. */
export function planDeck(d: AdminData, opts: DeckOptions): DeckPlan {
  const warnings: string[] = [];
  const winners = new Map<string, Set<string>>();
  if (opts.reveal) {
    for (const r of computeResults(d, 2)) {
      if (r.winners.length) winners.set(r.category.id, new Set(r.winners.map((w) => w.id)));
      else warnings.push(`«${r.category.name}» aún no tiene ganador decidido: no se podrá desvelar.`);
    }
  }

  const assets = new Map<string, string>(); // url -> ruta local
  const cats = d.categories.filter((c) => c.in_phase2);
  const deckCats: DeckCategory[] = cats.map((c, ci) => {
    const all = d.nominees.filter((n) => n.category_id === c.id).sort((a, b) => a.position - b.position);
    let fin = all.filter((n) => isFinalist(c, n));
    let out = all.filter((n) => !isFinalist(c, n));
    if (!fin.length) {
      if (all.length) warnings.push(`«${c.name}» aún no tiene finalistas: saldrán todos sus nominados.`);
      else warnings.push(`«${c.name}» no tiene nominados.`);
      fin = all;
      out = [];
    }
    const folder = `${pad(ci + 1)} ${clean(c.name)}`;
    const conv = (n: Nominee, i: number, extra = ''): DeckNominee => {
      const item: DeckNominee = { l: n.label, t: n.media_type };
      const base = `${folder}/${extra}${i + 1} ${clean(n.label)}`;
      if (n.media_url) {
        const url = abs(n.media_url);
        if (!assets.has(url)) assets.set(url, `${base}.${extOf(url, n.media_type)}`);
        item.s = url;
      }
      if (n.thumb_url && n.media_type !== 'image') {
        const url = abs(n.thumb_url);
        if (!assets.has(url)) assets.set(url, `${base} (miniatura).${extOf(url, 'image')}`);
        item.th = url;
      }
      if (winners.get(c.id)?.has(n.id)) item.w = true;
      return item;
    };
    return {
      name: c.name,
      desc: c.description ?? undefined,
      tone: c.color,
      fin: fin.map((n, i) => conv(n, i)),
      out: out.map((n, i) => conv(n, i, 'fuera ')),
    };
  });

  const numeral = logoNumeral(d.edition.slug);
  return {
    folder: `Gala ${d.edition.name.replace(/\//g, '-')}`,
    warnings,
    assets: [...assets].map(([url, path]) => ({ url, path: `media/${path}` })),
    data: {
      title: d.edition.name,
      season: seasonLabel(d.edition.slug),
      year: String(galaYear(d.edition.slug) ?? ''),
      ordinal: editionNumber(d.edition.slug) ? ordinal(editionNumber(d.edition.slug)) : '',
      numeral: numeral ? numeralPath(numeral) : null,
      brand: d.edition.theme_color,
      endTitle: opts.endTitle,
      endMessage: opts.endMessage,
      reveal: opts.reveal,
      logo: '',
      trophy: '',
      cats: deckCats,
    },
  };
}

async function dataUrl(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** El HTML completo. `local` = rutas relativas a la carpeta media/ (para el pendrive). */
export async function deckHtml(plan: DeckPlan, local: boolean) {
  const [bebas, franklin, logo, trophy] = await Promise.all([dataUrl(bebasUrl), dataUrl(franklinUrl), dataUrl(LOGO_URL), dataUrl('/media/OhanaTrofeo.webp')]);
  const map = new Map(plan.assets.map((a) => [a.url, encodeURI(a.path)]));
  const loc = (u?: string) => (u && local ? map.get(u) ?? u : u);
  const data: DeckData = {
    ...plan.data,
    logo,
    trophy,
    cats: plan.data.cats.map((c) => ({
      ...c,
      fin: c.fin.map((n) => ({ ...n, s: loc(n.s), th: loc(n.th) })),
      out: c.out.map((n) => ({ ...n, s: loc(n.s), th: loc(n.th) })),
    })),
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const title = `${plan.data.title} · Gala`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title.replace(/</g, '&lt;')}</title>
<style>
@font-face{font-family:'Bebas';src:url(${bebas}) format('woff2');font-display:block}
@font-face{font-family:'Franklin';src:url(${franklin}) format('woff2');font-weight:100 900;font-display:block}
</style>
<style>${deckCss}</style>
<style>.logo svg{left:${LOGO_AXIS}}</style>
</head>
<body>
<script type="application/json" id="deck-data">${json}</script>
<script>${deckJs}</script>
</body>
</html>`;
}

const README = (name: string) => `${name}

Cómo usar la presentación
-------------------------
1. Copia esta carpeta entera (con la carpeta «media» dentro) al ordenador o úsala desde el pendrive.
2. Abre «Presentación.html» con Chrome o Edge (doble clic). No hace falta internet ni instalar nada.
3. Pulsa F para pantalla completa.

Teclas
  → / espacio / clicker   siguiente
  ←                       anterior
  1, 2, 3, 4              abrir el nominado (foto, vídeo o audio) en grande
  E                       ver los que se quedaron fuera de la final
  G                       desvelar el ganador (si se incluyeron)
  I                       índice para saltar a cualquier categoría
  Esc                     cerrar lo que esté abierto

En la carpeta «media» están todos los archivos ordenados por categoría, por si los necesitas sueltos.
`;

export type Progress = { done: number; total: number; bytes: number; file: string };

async function fetchOk(url: string) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`No se ha podido descargar ${decodeURI(url.split('/').pop() ?? url)} (${res.status})`);
  return res;
}

/** ¿Este navegador deja escribir directamente en una carpeta (pendrive)? */
export const canWriteFolder = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

interface DirHandle {
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<{ createWritable(): Promise<WritableStream<Uint8Array> & { write(d: Blob | string): Promise<void>; close(): Promise<void> }> }>;
}

/** Escribe la presentación en una carpeta que elige el usuario (p. ej. el pendrive). */
export async function saveToFolder(plan: DeckPlan, onProgress: (p: Progress) => void) {
  const picker = (window as unknown as { showDirectoryPicker: (o: object) => Promise<DirHandle> }).showDirectoryPicker;
  const root = await picker({ mode: 'readwrite', id: 'ohana-gala' });
  const dir = await root.getDirectoryHandle(clean(plan.folder), { create: true });
  const writeText = async (name: string, text: string) => {
    const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await w.write(new Blob([text], { type: 'text/plain' }));
    await w.close();
  };
  await writeText('Presentación.html', await deckHtml(plan, true));
  await writeText('LÉEME.txt', README(plan.data.title));
  let bytes = 0;
  for (const [i, a] of plan.assets.entries()) {
    onProgress({ done: i, total: plan.assets.length, bytes, file: a.path });
    const parts = a.path.split('/');
    let d = dir;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const res = await fetchOk(a.url);
    const w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
    await res.body!.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform: (c, ctl) => { bytes += c.byteLength; ctl.enqueue(c); } })).pipeTo(w);
  }
  onProgress({ done: plan.assets.length, total: plan.assets.length, bytes, file: '' });
}

/** Lo mismo pero en un .zip que se descarga (para navegadores sin acceso a carpetas). */
export async function downloadZip(plan: DeckPlan, onProgress: (p: Progress) => void) {
  const { Zip, ZipPassThrough, strToU8 } = await import('fflate');
  const chunks: Uint8Array[] = [];
  let finished!: () => void;
  let failed!: (e: Error) => void;
  const done = new Promise<void>((res, rej) => ((finished = res), (failed = rej)));
  const zip = new Zip((err, chunk, final) => {
    if (err) return failed(err);
    chunks.push(chunk);
    if (final) finished();
  });
  const root = clean(plan.folder);
  const addText = (name: string, text: string) => {
    const f = new ZipPassThrough(`${root}/${name}`);
    zip.add(f);
    f.push(strToU8(text), true);
  };
  addText('Presentación.html', await deckHtml(plan, true));
  addText('LÉEME.txt', README(plan.data.title));
  let bytes = 0;
  for (const [i, a] of plan.assets.entries()) {
    onProgress({ done: i, total: plan.assets.length, bytes, file: a.path });
    const reader = (await fetchOk(a.url)).body!.getReader();
    const f = new ZipPassThrough(`${root}/${a.path}`);
    zip.add(f);
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      bytes += value.byteLength;
      f.push(value, false);
    }
    f.push(new Uint8Array(0), true);
  }
  zip.end();
  await done;
  onProgress({ done: plan.assets.length, total: plan.assets.length, bytes, file: '' });
  const url = URL.createObjectURL(new Blob(chunks as BlobPart[], { type: 'application/zip' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${root}.zip` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Abre la presentación en otra pestaña usando los archivos de la web (para verla antes). */
export async function preview(plan: DeckPlan) {
  const win = window.open('', '_blank');
  const html = await deckHtml(plan, false);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  if (win) win.location.href = url;
  else location.href = url;
}
