// Prueba las migraciones y la lógica de votación sobre un Postgres en memoria (PGlite).
// Simula lo mínimo de Supabase (esquema auth, roles anon/authenticated).
// Uso: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const db = new PGlite({ extensions: { pgcrypto } });

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create or replace function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);

const dir = path.resolve('supabase/migrations');
for (const f of (await fs.readdir(dir)).sort()) {
  await db.exec(await fs.readFile(path.join(dir, f), 'utf8'));
  console.log('✔ migración', f);
}
// Como un proyecto nuevo de Supabase: ningún permiso de tabla salvo los que dan las migraciones

const q = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await q(sql, params))[0];
const asAnon = async (fn) => {
  await db.exec(`set role anon`);
  try { return await fn(); } finally { await db.exec(`reset role`); }
};
const expectError = async (p, msg) => {
  try { await p; } catch (e) { assert.match(e.message, new RegExp(msg)); return; }
  assert.fail(`se esperaba el error "${msg}"`);
};

// --- Datos de prueba ---
const ed = await one(`insert into editions (slug, name, phase, is_current) values ('t', 'Test', 'cerrada', true) returning id`);
const cats = [];
for (let c = 0; c < 3; c++) {
  const cat = await one(`insert into categories (edition_id, position, name, in_phase1) values ($1, $2, $3, $4) returning id`,
    [ed.id, c, `Cat ${c}`, c !== 2]); // la categoría 2 solo existe en fase 2
  const noms = [];
  for (let n = 0; n < (c === 2 ? 4 : 8); n++) {
    noms.push((await one(`insert into nominees (category_id, position, label, in_phase2) values ($1, $2, $3, $4) returning id`,
      [cat.id, n, `Nom ${c}.${n}`, c === 2 || n < 4])).id);
  }
  cats.push({ id: cat.id, noms });
}
await q(`insert into voters (edition_id, name, code) values ($1, 'Eric', 'ABCD-2345'), ($1, 'Mario', 'WXYZ-6789')`, [ed.id]);

// --- Login ---
let r = await asAnon(() => one(`select voter_login('abcd 2345') as r`));
assert.equal(r.r.ok, true); assert.equal(r.r.voter.name, 'Eric'); assert.equal(r.r.phase, null);
r = await asAnon(() => one(`select voter_login('NOPE-0000') as r`));
assert.equal(r.r.error, 'invalid_code');
console.log('✔ login con código (y normaliza minúsculas/espacios)');

// --- El público no puede leer tablas privadas ---
for (const t of ['voters', 'ballots', 'ballot_entries', 'editions', 'categories', 'nominees']) {
  await asAnon(() => expectError(q(`select * from ${t}`), 'permission denied'));
}
const someVoter = await one(`select id from voters limit 1`);
await asAnon(() => expectError(q(`insert into ballots (edition_id, voter_id, phase) values ($1, $2, 1)`, [ed.id, someVoter.id]), 'permission denied|row-level security'));
await asAnon(() => expectError(q(`update editions set phase = 'fase1'`), 'permission denied'));
assert.equal((await one(`select phase from editions`)).phase, 'cerrada', 'anon no puede abrir la votación');
console.log('✔ el público no puede leer votantes ni votos');

// --- Votación cerrada ---
const ballot1 = JSON.stringify([
  { category_id: cats[0].id, ranking: cats[0].noms.slice(0, 4) },
  { category_id: cats[1].id, ranking: [] }, // se abstiene
]);
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`, [ballot1]), 'voting_closed'));
console.log('✔ no se puede votar con la votación cerrada');

// --- Fase 1 ---
await q(`update editions set phase = 'fase1'`);
const pub = await asAnon(() => one(`select public_edition() as e`));
assert.equal(pub.e.categories.length, 2);
assert.equal(pub.e.categories[0].nominees.length, 8);
console.log('✔ la web pública ve 2 categorías con 8 nominados en fase 1');

await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`,
  [JSON.stringify([{ category_id: cats[0].id, ranking: cats[0].noms.slice(0, 3) }, { category_id: cats[1].id, ranking: [] }])]), 'incomplete_ranking'));
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`,
  [JSON.stringify([{ category_id: cats[0].id, ranking: cats[0].noms.slice(0, 4) }])]), 'missing_category'));
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`,
  [JSON.stringify([{ category_id: cats[0].id, ranking: [cats[0].noms[0], cats[0].noms[0], cats[0].noms[1], cats[0].noms[2]] }, { category_id: cats[1].id, ranking: [] }])]), 'duplicate key|ballot_entries_nominee'));
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`,
  [JSON.stringify([{ category_id: cats[0].id, ranking: cats[1].noms.slice(0, 4) }, { category_id: cats[1].id, ranking: [] }])]), 'invalid_nominee'));
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`,
  [JSON.stringify([{ category_id: cats[0].id, ranking: [] }, { category_id: cats[1].id, ranking: [] }])]), 'empty_ballot'));
assert.equal((await one(`select count(*)::int as n from ballots`)).n, 0, 'los intentos fallidos no deben dejar papeletas a medias');
console.log('✔ rechaza papeletas incompletas, repetidas, con nominados de otra categoría o vacías (sin dejar restos)');

r = await asAnon(() => one(`select submit_ballot('ABCD-2345', 1, $1::jsonb) as r`, [ballot1]));
assert.equal(r.r.ok, true);
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`, [ballot1]), 'already_voted'));
r = await asAnon(() => one(`select voter_login('ABCD-2345') as r`));
assert.equal(r.r.already_voted, true);
console.log('✔ vota una vez y el segundo intento se rechaza (already_voted)');

const entries = await q(`select rank, rank_points(rank) as pts from ballot_entries where nominee_id is not null order by rank`);
assert.deepEqual(entries.map((e) => e.pts), [4, 3, 2, 1]);
console.log('✔ puntos 4-3-2-1 según la posición');

// --- Fase 2 ---
await q(`update editions set phase = 'fase2'`);
const pub2 = await asAnon(() => one(`select public_edition() as e`));
assert.equal(pub2.e.categories.length, 3);
assert.ok(pub2.e.categories.every((c) => c.nominees.length === 4));
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 1, $1::jsonb)`, [ballot1]), 'voting_closed'));
const ballot2 = JSON.stringify(cats.map((c) => ({ category_id: c.id, ranking: c.noms.slice(0, 4).reverse() })));
r = await asAnon(() => one(`select submit_ballot('ABCD-2345', 2, $1::jsonb) as r`, [ballot2]));
assert.equal(r.r.ok, true);
await asAnon(() => expectError(q(`select submit_ballot('ABCD-2345', 2, $1::jsonb)`,
  [JSON.stringify(cats.map((c) => ({ category_id: c.id, ranking: c.noms.slice(4, 8) })))]), 'already_voted|invalid_nominee'));
console.log('✔ fase 2: solo los 4 finalistas, la categoría nueva aparece y se puede votar otra vez una vez');

// --- Admin ---
await q(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'admin@test')`);
await q(`insert into admins (user_id) values ('00000000-0000-0000-0000-000000000001')`);
await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';`);
assert.equal((await q(`select * from ballots`)).length, 0, 'un usuario no admin no ve votos');
await db.exec(`set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';`);
assert.equal((await q(`select * from ballots`)).length, 2, 'el admin ve los votos');
assert.equal((await q(`select * from voters`)).length, 2);
// El panel lee y escribe las tablas directamente
for (const t of ['editions', 'categories', 'nominees', 'voters', 'ballots', 'ballot_entries', 'tiebreaks', 'tiebreak_votes', 'push_subscriptions', 'push_log', 'admins']) await q(`select 1 from ${t} limit 1`);
await q(`update editions set name = name`);
{ // "+ Nueva edición" desde el panel: edición, categorías y votantes copiados
  const ne = await one(`insert into editions (slug, name, phase, theme_color) values ('2099-00', 'Nueva', 'cerrada', '#1d3fa8') returning id`);
  await q(`insert into categories (edition_id, position, name) select $1, position, name from categories where edition_id = $2`, [ne.id, ed.id]);
  await q(`insert into voters (edition_id, name, position, code) values ($1, 'Copia', 0, 'ZZZZ-9999')`, [ne.id]);
  assert.ok((await one(`select count(*)::int n from categories where edition_id = $1`, [ne.id])).n > 0);
  await q(`delete from editions where id = $1`, [ne.id]);
}
await db.exec(`set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';`);
await q(`update editions set name = 'hack'`);
await db.exec(`reset role`);
assert.equal((await one(`select count(*)::int n from editions where name = 'hack'`)).n, 0, 'un no admin no puede cambiar ediciones');
await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';`);
await db.exec(`reset role`);
console.log('✔ solo el administrador puede ver los votos');

// --- Clasificación automática a fase 2 y desempates ---
{
  const ed2 = await one(`insert into editions (slug, name, phase) values ('t2', 'Test 2', 'fase1') returning id`);
  await q(`update editions set is_current = false`);
  await q(`update editions set is_current = true where id = $1`, [ed2.id]);
  const c1 = await one(`insert into categories (edition_id, position, name) values ($1, 0, 'Clara') returning id`, [ed2.id]);
  const c2 = await one(`insert into categories (edition_id, position, name) values ($1, 1, 'Empate') returning id`, [ed2.id]);
  const c3 = await one(`insert into categories (edition_id, position, name, in_phase1) values ($1, 2, 'Solo F2', false) returning id`, [ed2.id]);
  const mk = async (cid, n) => { const ids = []; for (let i = 0; i < n; i++) ids.push((await one(`insert into nominees (category_id, position, label) values ($1, $2, $3) returning id`, [cid, i, `N${i}`])).id); return ids; };
  const n1 = await mk(c1.id, 6), n2 = await mk(c2.id, 6), n3 = await mk(c3.id, 3);
  const codes = ['AAAA-2222', 'BBBB-3333', 'CCCC-4444'];
  for (const [i, c] of codes.entries()) await q(`insert into voters (edition_id, name, code) values ($1, $2, $3)`, [ed2.id, `V${i}`, c]);
  // Cat Clara: todos votan N0..N3 igual -> N0..N3 pasan claramente.
  // Cat Empate: votante 0 -> 0,1,2,3 ; votante 1 -> 0,1,2,4 ; votante 2 -> 0,1,3,4  => N2, N3 y N4 empatan a 3 puntos por 2 plazas.
  const orders = [[0, 1, 2, 3], [0, 1, 3, 4], [0, 1, 4, 2]];
  for (const [i, c] of codes.entries()) {
    await asAnon(() => q(`select submit_ballot($1, 1, $2::jsonb)`, [c, JSON.stringify([
      { category_id: c1.id, ranking: n1.slice(0, 4) },
      { category_id: c2.id, ranking: orders[i].map((k) => n2[k]) },
    ])]));
  }
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';`);
  const st = await q(`select * from standings($1, 1) where category_id = $2 order by points desc`, [ed2.id, c2.id]);
  assert.deepEqual(st.map((r) => r.points), [12, 9, 3, 3, 3, 0]);
  const res = (await one(`select admin_apply_finalists($1) as r`, [ed2.id])).r;
  await db.exec(`reset role`);
  assert.equal(res.find((r) => r.name === 'Clara').status, 'ok');
  const tie = res.find((r) => r.name === 'Empate');
  assert.equal(tie.status, 'tie'); assert.equal(tie.slots, 2); assert.equal(tie.tied.length, 3);
  assert.equal((await one(`select count(*)::int n from nominees where category_id = $1 and in_phase2`, [c1.id])).n, 4);
  assert.equal((await one(`select count(*)::int n from nominees where category_id = $1 and in_phase2`, [c2.id])).n, 2);
  console.log('✔ cálculo automático de finalistas: pasan los 4 primeros y detecta el empate (3 empatados por 2 plazas)');

  const tbs = await asAnon(() => one(`select public_tiebreaks() as t`));
  assert.equal(tbs.t.length, 1); assert.equal(tbs.t[0].nominees.length, 3);
  const tb = tbs.t[0];
  // dos votan N2+N3, uno N3+N4 -> pasan N2 y N3
  await asAnon(() => q(`select submit_tiebreak('AAAA-2222', $1, $2)`, [tb.id, [n2[2], n2[3]]]));
  await asAnon(() => expectError(q(`select submit_tiebreak('AAAA-2222', $1, $2)`, [tb.id, [n2[2], n2[3]]]), 'already_voted'));
  await asAnon(() => expectError(q(`select submit_tiebreak('BBBB-3333', $1, $2)`, [tb.id, [n2[2]]]), 'invalid_choice'));
  await asAnon(() => expectError(q(`select submit_tiebreak('BBBB-3333', $1, $2)`, [tb.id, [n2[0], n2[2]]]), 'invalid_choice'));
  await asAnon(() => q(`select submit_tiebreak('BBBB-3333', $1, $2)`, [tb.id, [n2[2], n2[3]]]));
  await asAnon(() => q(`select submit_tiebreak('CCCC-4444', $1, $2)`, [tb.id, [n2[3], n2[4]]]));
  await asAnon(() => expectError(q(`select admin_close_tiebreak($1)`, [tb.id]), 'forbidden|permission denied'));
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';`);
  const closed = (await one(`select admin_close_tiebreak($1) as r`, [tb.id])).r;
  await db.exec(`reset role`);
  assert.equal(closed.ok, true);
  const fin = await q(`select position from nominees where category_id = $1 and in_phase2 order by position`, [c2.id]);
  assert.deepEqual(fin.map((r) => r.position), [0, 1, 2, 3]);
  console.log('✔ desempate: un voto por persona, se cierra y los ganadores pasan a la final');

  await q(`update editions set phase = 'fase2' where id = $1`, [ed2.id]);
  const p2 = await asAnon(() => one(`select public_edition() as e`));
  assert.deepEqual(p2.e.categories.map((c) => c.nominees.length), [4, 4, 3]);
  await asAnon(() => q(`select submit_ballot('AAAA-2222', 2, $1::jsonb)`, [JSON.stringify([
    { category_id: c1.id, ranking: n1.slice(0, 4) },
    { category_id: c2.id, ranking: n2.slice(0, 4) },
    { category_id: c3.id, ranking: n3 },
  ])]));
  console.log('✔ fase 2 con categoría "solo fase 2" de 3 nominados (se ordenan 3)');
  assert.equal((await one(`select theme_color from editions where id = $1`, [ed2.id])).theme_color, '#6d0ba5');
  await expectError(q(`update editions set theme_color = 'morado' where id = $1`, [ed2.id]), 'check');
  console.log('✔ color de edición validado');
}

// --- Push ---
await asAnon(() => q(`select push_subscribe('https://push.example/1', 'k', 'a', 'UA')`));
await asAnon(() => q(`select push_subscribe('https://push.example/1', 'k2', 'a2', 'UA')`));
assert.equal((await one(`select count(*)::int n from push_subscriptions`)).n, 1);
await asAnon(() => expectError(q(`select * from push_subscriptions`), 'permission denied'));
console.log('✔ suscripciones push (el público no puede leerlas)');

const code = await one(`select generate_voter_code() as c`);
assert.match(code.c, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
console.log('✔ generador de códigos:', code.c);

console.log('\nTodo correcto ✅');
