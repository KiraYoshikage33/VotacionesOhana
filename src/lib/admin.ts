// Datos y operaciones del panel de administración.
import { supabase } from './supabase';
import type { Ballot, BallotEntryRow, Category, Edition, Nominee, Phase, Tiebreak, TiebreakVote, Voter } from './types';

export interface AdminData {
  edition: Edition;
  categories: Category[];
  nominees: Nominee[];
  voters: Voter[];
  ballots: Ballot[];
  entries: BallotEntryRow[];
  tiebreaks: Tiebreak[];
  tiebreakVotes: TiebreakVote[];
  subscribers: number;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listEditions(): Promise<Edition[]> {
  return check(await supabase.from('editions').select('*').order('created_at', { ascending: false }));
}

export async function loadEdition(editionId: string): Promise<AdminData> {
  const [edition, categories, voters, ballots, tiebreaks, subs] = await Promise.all([
    supabase.from('editions').select('*').eq('id', editionId).single(),
    supabase.from('categories').select('*').eq('edition_id', editionId).order('position').order('created_at'),
    supabase.from('voters').select('*').eq('edition_id', editionId).order('position').order('created_at'),
    supabase.from('ballots').select('*').eq('edition_id', editionId).order('created_at'),
    supabase.from('tiebreaks').select('*').eq('edition_id', editionId).order('created_at'),
    supabase.from('push_subscriptions').select('endpoint', { count: 'exact', head: true }),
  ]);
  const cats = check(categories) as Category[];
  const catIds = cats.map((c) => c.id);
  const ballotRows = check(ballots) as Ballot[];
  const tbs = check(tiebreaks) as Tiebreak[];

  const [nominees, entries, tbVotes] = await Promise.all([
    catIds.length ? supabase.from('nominees').select('*').in('category_id', catIds).order('position').order('created_at') : { data: [], error: null },
    ballotRows.length ? fetchAllEntries(ballotRows.map((b) => b.id)) : Promise.resolve([]),
    tbs.length ? supabase.from('tiebreak_votes').select('*').in('tiebreak_id', tbs.map((t) => t.id)) : { data: [], error: null },
  ]);

  return {
    edition: check(edition) as Edition,
    categories: cats,
    nominees: check(nominees as { data: Nominee[] | null; error: null }),
    voters: check(voters) as Voter[],
    ballots: ballotRows,
    entries: entries as BallotEntryRow[],
    tiebreaks: tbs,
    tiebreakVotes: check(tbVotes as { data: TiebreakVote[] | null; error: null }),
    subscribers: subs.count ?? 0,
  };
}

// Las papeletas pueden tener muchas filas: se piden por tandas
async function fetchAllEntries(ballotIds: string[]): Promise<BallotEntryRow[]> {
  const out: BallotEntryRow[] = [];
  for (let i = 0; i < ballotIds.length; i += 100) {
    const chunk = ballotIds.slice(i, i + 100);
    let from = 0;
    for (;;) {
      const rows = check(await supabase.from('ballot_entries').select('*').in('ballot_id', chunk).range(from, from + 999)) as BallotEntryRow[];
      out.push(...rows);
      if (rows.length < 1000) break;
      from += 1000;
    }
  }
  return out;
}

// ------------------------------------------------------------------ recuento
export interface Standing {
  nominee: Nominee;
  points: number;
  firsts: number;
  votes: number;
  place: number; // posición (los empatados comparten)
  qualified?: boolean;
}

export interface CategoryResult {
  category: Category;
  standings: Standing[];
  /** empate que impide decidir: en fase 1 en el corte de 4, en fase 2 en el 1º */
  tie: { nominees: Nominee[]; slots: number } | null;
  tiebreak: Tiebreak | null;
  winners: Nominee[]; // fase 2: ganador(es) (tras desempate si lo hubo)
  ballotsCounted: number;
  abstentions: number;
}

export function isFinalist(c: Category, n: Nominee) {
  return n.in_phase2 || !c.in_phase1;
}

export function computeResults(d: AdminData, phase: 1 | 2): CategoryResult[] {
  const ballotsById = new Map(d.ballots.filter((b) => b.phase === phase).map((b) => [b.id, b]));
  const entries = d.entries.filter((e) => ballotsById.has(e.ballot_id));

  return d.categories
    .filter((c) => (phase === 1 ? c.in_phase1 : c.in_phase2))
    .map((c) => {
      const noms = d.nominees.filter((n) => n.category_id === c.id && (phase === 1 || isFinalist(c, n)));
      const catEntries = entries.filter((e) => e.category_id === c.id);
      const rows = noms.map((n) => {
        const mine = catEntries.filter((e) => e.nominee_id === n.id && e.rank);
        return {
          nominee: n,
          points: mine.reduce((s, e) => s + (5 - (e.rank ?? 5)), 0),
          firsts: mine.filter((e) => e.rank === 1).length,
          votes: mine.length,
          place: 0,
        } as Standing;
      });
      rows.sort((a, b) => b.points - a.points || b.firsts - a.firsts || a.nominee.position - b.nominee.position);
      rows.forEach((r, i) => (r.place = i > 0 && rows[i - 1].points === r.points ? rows[i - 1].place : i + 1));

      const slots = phase === 1 ? 4 : 1;
      let tie: CategoryResult['tie'] = null;
      if (rows.length > slots) {
        const cut = rows[slots - 1].points;
        const above = rows.filter((r) => r.points > cut).length;
        const atCut = rows.filter((r) => r.points === cut);
        if (above + atCut.length > slots && catEntries.length > 0) tie = { nominees: atCut.map((r) => r.nominee), slots: slots - above };
      }
      const tiebreak =
        [...d.tiebreaks].reverse().find((t) => t.category_id === c.id && t.phase === phase) ?? null;

      if (phase === 1) rows.forEach((r) => (r.qualified = r.nominee.in_phase2));

      let winners: Nominee[] = [];
      if (phase === 2 && rows.length && catEntries.length) {
        if (tiebreak?.status === 'cerrado' && tiebreak.winner_ids) winners = noms.filter((n) => tiebreak.winner_ids!.includes(n.id));
        else if (!tie) winners = [rows[0].nominee];
      }

      const ballotIds = new Set(catEntries.map((e) => e.ballot_id));
      return {
        category: c,
        standings: rows,
        tie,
        tiebreak,
        winners,
        ballotsCounted: ballotIds.size,
        abstentions: catEntries.filter((e) => !e.nominee_id).length,
      };
    });
}

/** Matriz tipo Excel: rank de cada votante a cada nominado */
export function voteMatrix(d: AdminData, phase: 1 | 2, categoryId: string) {
  const ballots = d.ballots.filter((b) => b.phase === phase);
  const byVoter = new Map(ballots.map((b) => [b.voter_id, b]));
  return d.voters.map((v) => {
    const b = byVoter.get(v.id);
    if (!b) return { voter: v, status: 'pending' as const, ranks: {} as Record<string, number> };
    const es = d.entries.filter((e) => e.ballot_id === b.id && e.category_id === categoryId);
    if (es.length === 1 && !es[0].nominee_id) return { voter: v, status: 'abstained' as const, ranks: {} as Record<string, number>, at: b.created_at };
    return { voter: v, status: 'voted' as const, ranks: Object.fromEntries(es.map((e) => [e.nominee_id!, e.rank!])) as Record<string, number>, at: b.created_at };
  });
}

// ------------------------------------------------------------------ mutaciones
export async function updateEdition(id: string, patch: Partial<Edition>) {
  check(await supabase.from('editions').update(patch).eq('id', id));
}

export async function setPhase(id: string, phase: Phase) {
  await updateEdition(id, { phase });
}

export async function setCurrentEdition(id: string) {
  check(await supabase.from('editions').update({ is_current: false }).eq('is_current', true));
  check(await supabase.from('editions').update({ is_current: true }).eq('id', id));
}

export async function createEdition(e: Pick<Edition, 'name' | 'slug' | 'theme_color'>, copyFrom?: { editionId: string; nominees: boolean; voters: boolean }) {
  const created = check(await supabase.from('editions').insert({ ...e, phase: 'cerrada' }).select().single()) as Edition;
  if (copyFrom) {
    const cats = check(await supabase.from('categories').select('*').eq('edition_id', copyFrom.editionId).order('position')) as Category[];
    for (const c of cats) {
      const nc = check(
        await supabase
          .from('categories')
          .insert({ edition_id: created.id, position: c.position, name: c.name, description: c.description, color: c.color, in_phase1: c.in_phase1, in_phase2: c.in_phase2 })
          .select()
          .single(),
      ) as Category;
      if (copyFrom.nominees) {
        const noms = check(await supabase.from('nominees').select('*').eq('category_id', c.id).order('position')) as Nominee[];
        if (noms.length)
          check(
            await supabase.from('nominees').insert(
              noms.map((n) => ({ category_id: nc.id, position: n.position, label: n.label, short_label: n.short_label, media_type: n.media_type, media_url: n.media_url, thumb_url: n.thumb_url })),
            ),
          );
      }
    }
    if (copyFrom.voters) {
      const vs = check(await supabase.from('voters').select('*').eq('edition_id', copyFrom.editionId).order('position')) as Voter[];
      if (vs.length) check(await supabase.from('voters').insert(vs.map((v, i) => ({ edition_id: created.id, name: v.name, position: i, code: newCode() }))));
    }
  }
  return created;
}

export async function deleteEdition(id: string) {
  check(await supabase.from('editions').delete().eq('id', id));
}

export async function createCategory(editionId: string, name: string, position: number, onlyPhase2 = false) {
  return check(
    await supabase.from('categories').insert({ edition_id: editionId, name, position, in_phase1: !onlyPhase2, in_phase2: true }).select().single(),
  ) as Category;
}

export async function updateCategory(id: string, patch: Partial<Category>) {
  check(await supabase.from('categories').update(patch).eq('id', id));
}

export async function deleteCategory(id: string) {
  check(await supabase.from('categories').delete().eq('id', id));
}

export async function reorder(table: 'categories' | 'nominees' | 'voters', ids: string[]) {
  await Promise.all(ids.map((id, position) => supabase.from(table).update({ position }).eq('id', id)));
}

export async function createNominees(rows: Partial<Nominee>[]) {
  return check(await supabase.from('nominees').insert(rows).select()) as Nominee[];
}

export async function updateNominee(id: string, patch: Partial<Nominee>) {
  check(await supabase.from('nominees').update(patch).eq('id', id));
}

export async function deleteNominee(id: string) {
  check(await supabase.from('nominees').delete().eq('id', id));
}

// Códigos de votante: 8 caracteres sin letras/números confusos
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export async function createVoters(editionId: string, names: string[], startPosition: number) {
  return check(
    await supabase
      .from('voters')
      .insert(names.map((name, i) => ({ edition_id: editionId, name, code: newCode(), position: startPosition + i })))
      .select(),
  ) as Voter[];
}

export async function updateVoter(id: string, patch: Partial<Voter>) {
  check(await supabase.from('voters').update(patch).eq('id', id));
}

export async function deleteVoter(id: string) {
  check(await supabase.from('voters').delete().eq('id', id));
}

export async function deleteBallot(id: string) {
  check(await supabase.from('ballots').delete().eq('id', id));
}

export async function applyFinalists(editionId: string) {
  const { data, error } = await supabase.rpc('admin_apply_finalists', { p_edition: editionId, p_create_tiebreaks: true });
  if (error) throw new Error(error.message);
  return data as { category_id: string; name: string; status: 'ok' | 'tie'; tied?: string[]; slots?: number }[];
}

export async function createTiebreak(t: Pick<Tiebreak, 'edition_id' | 'category_id' | 'phase' | 'nominee_ids' | 'slots'>) {
  return check(await supabase.from('tiebreaks').insert(t).select().single()) as Tiebreak;
}

export async function closeTiebreak(id: string, force?: string[]) {
  const { data, error } = await supabase.rpc('admin_close_tiebreak', { p_tiebreak: id, p_force: force ?? null });
  if (error) throw new Error(error.message);
  return data as { ok: boolean; error?: string; winners?: string[]; tied?: string[]; above?: string[] };
}

export async function deleteTiebreak(id: string) {
  check(await supabase.from('tiebreaks').delete().eq('id', id));
}

// ------------------------------------------------------------------ archivos
/** Sube un archivo a Supabase Storage y devuelve su URL pública. */
export async function uploadMedia(file: Blob, path: string, contentType?: string) {
  const { error } = await supabase.storage.from('media').upload(path, file, { upsert: true, contentType: contentType ?? file.type, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// ------------------------------------------------------------------ push
export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export async function sendPush(msg: PushMessage) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(msg),
  });
  const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as { total: number; sent: number; failed: number; removed: number };
}

export async function pushLog() {
  return check(await supabase.from('push_log').select('*').order('created_at', { ascending: false }).limit(20)) as {
    id: string;
    title: string;
    body: string;
    url: string;
    sent: number;
    failed: number;
    created_at: string;
  }[];
}

export const PUSH_TEMPLATES: (PushMessage & { label: string })[] = [
  { label: '🎬 Tráiler / web nueva', title: '¡Ya está aquí el tráiler de los Premios Ohana! 🎬', body: 'Y estrenamos web renovada. Entra a verlo todo.', url: '/', tag: 'trailer' },
  { label: '🗳️ Fase 1 abierta', title: '¡La votación está abierta! 🗳️', body: 'Ya puedes votar en la fase 1 de los Premios Ohana. Ten a mano tu código.', url: '/votar', tag: 'fase' },
  { label: '⚖️ Hay desempates', title: '¡Hay empate! ⚖️', body: 'Algunas categorías han quedado empatadas. Entra a decidir quién pasa.', url: '/desempate', tag: 'desempate' },
  { label: '🏁 Fase final abierta', title: '¡Arranca la fase final! 🏁', body: 'Ya están los finalistas de cada categoría. Vota a tus favoritos.', url: '/votar', tag: 'fase' },
  { label: '⏰ Último día', title: '⏰ Último día para votar', body: 'Si aún no has votado, hoy es el día. ¡Que no se te pase!', url: '/votar', tag: 'recordatorio' },
  { label: '🏆 Gala', title: '🏆 Hoy es la gala de los Premios Ohana', body: 'Nos vemos esta tarde. ¡Que gane el mejor!', url: '/', tag: 'gala' },
];
