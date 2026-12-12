// Convierte el modelo 3D generado del trofeo (GLB pesado, solo geometría) en uno ligero para la web:
// simplifica la malla, se queda con la figura dorada (guarda las medidas de la peana) y comprime con meshopt.
// Uso: node scripts/build-trophy.mjs ruta/al/modelo.glb [--ratio=0.14] [--smooth=0] [--rx=0] [--ry=0] [--out=public/models/trofeo.glb]
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

// Opciones: --ratio=0.14 (cuánto se simplifica), --rx=0 --ry=0 (girar en grados si el modelo
// viene tumbado o mirando hacia otro lado: la figura debe quedar de pie y mirando a +Z).
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));
const opt = (name, def) => Number(args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? def);
if (!input) throw new Error('Falta la ruta del GLB');
const OUT = args.find((a) => a.startsWith('--out='))?.slice(6) ?? 'public/models/trofeo.glb';

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const src = await io.read(input);

// Junta todas las mallas en una sola (solo la forma: texturas y materiales se descartan)
const P = [], I = [];
const v = [0, 0, 0];
for (const node of src.getRoot().listNodes()) {
  const m = node.getMesh();
  if (!m) continue;
  const w = node.getWorldMatrix();
  for (const p of m.listPrimitives()) {
    if (p.getMode() !== 4) continue;
    const pa = p.getAttribute('POSITION');
    const off = P.length / 3;
    for (let i = 0; i < pa.getCount(); i++) {
      pa.getElement(i, v);
      P.push(w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]);
    }
    const ia = p.getIndices();
    if (ia) for (const k of ia.getArray()) I.push(off + k);
    else for (let k = 0; k < pa.getCount(); k++) I.push(off + k);
  }
}

// Gira si hace falta, centra y escala a 2 de alto (de y=-1 a y=1)
const rx = (opt('rx', 0) * Math.PI) / 180, ry = (opt('ry', 0) * Math.PI) / 180;
for (let i = 0; i < P.length; i += 3) {
  let [x, y, z] = [P[i], P[i + 1], P[i + 2]];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  P[i] = x; P[i + 1] = y; P[i + 2] = z;
}
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
const k = 2 / (hi[1] - lo[1]);
const c = [(hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2, (hi[2] + lo[2]) / 2];
for (let i = 0; i < P.length; i++) P[i] = (P[i] - c[i % 3]) * k;

// Suavizado de Taubin: quita los bultos de la malla generada sin encogerla.
// Antes se juntan los vértices que están en el mismo sitio (vienen separados por las costuras de la textura).
const smooth = opt('smooth', 0);
if (smooth > 0) {
  const key = new Map(), remap = new Int32Array(P.length / 3), Q = [];
  for (let i = 0; i < P.length / 3; i++) {
    const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
    let j = key.get(k);
    if (j === undefined) { j = Q.length / 3; key.set(k, j); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
    remap[i] = j;
  }
  for (let i = 0; i < I.length; i++) I[i] = remap[I[i]];
  P.length = 0; P.push(...Q);
  const n = P.length / 3, nb = Array.from({ length: n }, () => new Set());
  for (let f = 0; f < I.length; f += 3) {
    const [a, b, c] = [I[f], I[f + 1], I[f + 2]];
    nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b);
  }
  const step = (factor) => {
    const out = new Float64Array(P.length);
    for (let i = 0; i < n; i++) {
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb[i]) { sx += P[j * 3]; sy += P[j * 3 + 1]; sz += P[j * 3 + 2]; }
      const m = nb[i].size || 1;
      for (const [a, s] of [[0, sx], [1, sy], [2, sz]]) out[i * 3 + a] = P[i * 3 + a] + factor * (s / m - P[i * 3 + a]);
    }
    for (let i = 0; i < P.length; i++) P[i] = out[i];
  };
  for (let it = 0; it < smooth; it++) { step(0.5); step(-0.53); }
}

const doc = new Document();
const root = doc.getRoot();
const buf = doc.createBuffer();
doc.createScene().addChild(
  doc.createNode('trofeo').setMesh(
    doc.createMesh('trofeo').addPrimitive(
      doc.createPrimitive()
        .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf))
        .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buf)),
    ),
  ),
);

await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: opt('ratio', 0.14), error: 0.0006 }));

const mesh = root.listMeshes()[0];
const prim = mesh.listPrimitives()[0];
const pos = prim.getAttribute('POSITION');
const idx = prim.getIndices().getArray();

// Altura donde termina la peana: la sección deja de ser ancha (> 0.4 de ancho en X)
let minY = Infinity, maxY = -Infinity;
for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]); }
const bins = 400, width = Array.from({ length: bins }, () => [Infinity, -Infinity]);
for (let i = 0; i < pos.getCount(); i++) {
  pos.getElement(i, v);
  const b = Math.min(bins - 1, Math.floor(((v[1] - minY) / (maxY - minY)) * bins));
  width[b][0] = Math.min(width[b][0], v[0]); width[b][1] = Math.max(width[b][1], v[0]);
}
let top = 0;
for (let b = 0; b < bins * 0.4; b++) if (width[b][1] - width[b][0] > 0.4) top = b;
const baseTop = minY + ((top + 1) / bins) * (maxY - minY);

// La figura dorada se queda; de la peana generada solo guardamos sus medidas (en la web se construye limpia)
const goldIdx = [];
const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
let baseFaces = 0;
for (let f = 0; f < idx.length; f += 3) {
  let cy = 0;
  for (let k = 0; k < 3; k++) { pos.getElement(idx[f + k], v); cy += v[1] / 3; }
  if (cy >= baseTop) { goldIdx.push(idx[f], idx[f + 1], idx[f + 2]); continue; }
  baseFaces++;
  for (let k = 0; k < 3; k++) { pos.getElement(idx[f + k], v); for (let a = 0; a < 3; a++) { bmin[a] = Math.min(bmin[a], v[a]); bmax[a] = Math.max(bmax[a], v[a]); } }
}
const IndexArray = pos.getCount() > 65535 ? Uint32Array : Uint16Array;
const gold = doc.createPrimitive().setName('oro').setAttribute('POSITION', pos)
  .setIndices(doc.createAccessor().setType('SCALAR').setArray(new IndexArray(goldIdx)))
  .setMaterial(doc.createMaterial('oro').setBaseColorFactor([1, 0.7, 0.28, 1]).setMetallicFactor(1).setRoughnessFactor(0.16));
mesh.removePrimitive(prim);
mesh.addPrimitive(gold);
prim.dispose();
root.listScenes()[0].setExtras({ base: { min: bmin, max: bmax } });

await doc.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(OUT, doc);

const fs = await import('node:fs');
console.log(`peana hasta y=${baseTop.toFixed(3)} (de ${minY.toFixed(3)} a ${maxY.toFixed(3)})`);
console.log(`triángulos oro: ${goldIdx.length / 3} (peana descartada: ${baseFaces})`, 'peana', bmin, bmax);
console.log(`${OUT}: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
