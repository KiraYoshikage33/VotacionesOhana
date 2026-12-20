// Acceso a datos de la parte pública. Si Supabase no está configurado, funciona en
// "modo demostración" con los datos de la edición 2025/26 (útil para probar en local).
import { isConfigured, supabase } from './supabase';
import type { BallotEntry, LoginResult, Phase, PublicCategory, PublicEdition, PublicTiebreak } from './types';

export class ApiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function rpcError(e: { message?: string } | null): never {
  const msg = e?.message ?? 'unknown';
  const known = ['voting_closed', 'invalid_code', 'already_voted', 'incomplete_ranking', 'missing_category', 'invalid_nominee',
    'empty_ballot', 'tiebreak_closed', 'invalid_choice', 'no_edition', 'unknown_category'];
  throw new ApiError(known.find((k) => msg.includes(k)) ?? 'network');
}

export const ERROR_TEXT: Record<string, string> = {
  voting_closed: 'La votación de esta fase ya no está abierta.',
  invalid_code: 'Ese código no es válido. Revísalo bien (mayúsculas y guion no importan).',
  already_voted: 'Ya has votado en esta fase. ¡Solo se puede votar una vez!',
  incomplete_ranking: 'Te falta completar el orden en alguna categoría.',
  missing_category: 'Falta alguna categoría por votar.',
  invalid_nominee: 'Algún nominado ya no es válido. Recarga la página.',
  empty_ballot: 'No puedes abstenerte en todas las categorías.',
  tiebreak_closed: 'Este desempate ya se ha cerrado.',
  invalid_choice: 'Elección no válida.',
  no_edition: 'No hay ninguna edición activa ahora mismo.',
  network: 'No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.',
};

// ------------------------------------------------------------------ demo
type SeedNominee = [string, string, boolean?, string?, string?, string?];
interface SeedCategory { name: string; color: string; description?: string; in_phase1?: boolean; nominees: SeedNominee[] }

export const isDemo = !isConfigured;

function demoPhase(): Phase {
  const fromUrl = new URLSearchParams(location.search).get('demo');
  if (fromUrl) sessionStorage.setItem('ohana:demo-phase', fromUrl);
  return (sessionStorage.getItem('ohana:demo-phase') as Phase) || 'fase1';
}

// Los datos de demostración solo se descargan en modo demo
type Seed = { trailer_url: string; categories: SeedCategory[] };
let seed: Seed = { trailer_url: '', categories: [] };
const loadSeed = async () => {
  if (!seed.categories.length) seed = (await import('../../supabase/seed/edicion-2025-26.json')).default as unknown as Seed;
};

function demoCategories(phase: Phase): PublicCategory[] {
  const cats = seed.categories
    .map((c, ci) => ({ c, ci }))
    .filter(({ c }) => (phase === 'fase1' ? c.in_phase1 !== false : true));
  return cats.map(({ c, ci }) => ({
    id: `c${ci}`,
    name: c.name,
    description: c.description ?? null,
    color: c.color as PublicCategory['color'],
    position: ci,
    nominees: c.nominees
      .map((n, ni) => ({ n, ni }))
      .filter(({ n }) => phase === 'fase1' || n[2] === true)
      .map(({ n, ni }) => ({
        id: `c${ci}n${ni}`,
        label: n[0],
        media_type: (n[3] ?? 'none') as PublicCategory['nominees'][number]['media_type'],
        media_url: n[4] ?? null,
        thumb_url: n[5] ?? (n[3] === 'image' ? n[4] ?? null : null),
      })),
  }));
}

const demoEdition = (): PublicEdition => {
  const p = demoPhase();
  const phase = (p as string) === 'desempate' ? 'entre_fases' : p;
  return {
    id: 'demo',
    slug: '2026-27',
    name: 'Premios Ohana 2026/27',
    phase,
    theme_color: '#6d0ba5',
    opens_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 12).toISOString(),
    gala_date: null,
    trailer_url: seed.trailer_url,
    open_tiebreaks: (p as string) === 'desempate' ? 1 : 0,
    categories: phase === 'fase1' || phase === 'fase2' ? demoCategories(phase) : [],
  };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ API
export async function getPublicEdition(): Promise<PublicEdition | null> {
  if (isDemo) {
    await loadSeed();
    return demoEdition();
  }
  const { data, error } = await supabase.rpc('public_edition');
  if (error) rpcError(error);
  return (data as PublicEdition | null) ?? null;
}

export async function login(code: string): Promise<LoginResult> {
  if (isDemo) {
    await sleep(500);
    if (code.replace(/[^a-z0-9]/gi, '').length < 6) return { ok: false, error: 'invalid_code' };
    const phase = demoPhase();
    const voted = localStorage.getItem(`ohana:demo-voted:${phase}`) === '1';
    return { ok: true, voter: { id: 'demo', name: 'Invitado' }, phase: phase === 'fase1' ? 1 : phase === 'fase2' ? 2 : null, already_voted: voted, voted_tiebreaks: [] };
  }
  const { data, error } = await supabase.rpc('voter_login', { p_code: code });
  if (error) rpcError(error);
  return data as LoginResult;
}

export async function submitBallot(code: string, phase: 1 | 2, entries: BallotEntry[]): Promise<void> {
  if (isDemo) {
    await sleep(900);
    localStorage.setItem(`ohana:demo-voted:${demoPhase()}`, '1');
    return;
  }
  const { error } = await supabase.rpc('submit_ballot', { p_code: code, p_phase: phase, p_entries: entries });
  if (error) rpcError(error);
}

export async function getTiebreaks(): Promise<PublicTiebreak[]> {
  if (isDemo) {
    await loadSeed();
    if (demoPhase() !== ('desempate' as Phase)) return [];
    const c = demoCategories('fase1')[2];
    return [{ id: 'tb-demo', phase: 1, slots: 1, category: { id: c.id, name: c.name, color: c.color }, nominees: c.nominees.slice(3, 5) }];
  }
  const { data, error } = await supabase.rpc('public_tiebreaks');
  if (error) rpcError(error);
  return (data as PublicTiebreak[]) ?? [];
}

export async function submitTiebreak(code: string, tiebreakId: string, nomineeIds: string[]): Promise<void> {
  if (isDemo) {
    await sleep(600);
    return;
  }
  const { error } = await supabase.rpc('submit_tiebreak', { p_code: code, p_tiebreak: tiebreakId, p_nominees: nomineeIds });
  if (error) rpcError(error);
}

// ------------------------------------------------------------------ juego de parejas
export interface GameScore {
  name: string;
  ms: number;
  moves: number;
  created_at: string;
}

const DEMO_SCORES = 'ohana:demo-scores';

/** La mejor marca de cada jugador, de más rápido a más lento. */
export async function getGameTop(pairs: number, limit = 10): Promise<GameScore[]> {
  if (isDemo) {
    const all: (GameScore & { pairs: number })[] = JSON.parse(localStorage.getItem(DEMO_SCORES) ?? '[]');
    const best = new Map<string, GameScore>();
    for (const s of all.filter((x) => x.pairs === pairs).sort((a, b) => a.ms - b.ms || a.moves - b.moves))
      if (!best.has(s.name.toLowerCase())) best.set(s.name.toLowerCase(), s);
    return [...best.values()].slice(0, limit);
  }
  const { data, error } = await supabase.rpc('game_top', { p_pairs: pairs, p_limit: limit });
  if (error) throw new ApiError('network');
  return (data as GameScore[]) ?? [];
}

/** Guarda una partida y devuelve el puesto del jugador en el ranking. */
export async function submitGameScore(name: string, ms: number, moves: number, pairs: number): Promise<number> {
  if (isDemo) {
    const all = JSON.parse(localStorage.getItem(DEMO_SCORES) ?? '[]');
    all.push({ name, ms, moves, pairs, created_at: new Date().toISOString() });
    localStorage.setItem(DEMO_SCORES, JSON.stringify(all));
    const top = await getGameTop(pairs, 50);
    return top.findIndex((s) => s.name.toLowerCase() === name.toLowerCase()) + 1;
  }
  const { data, error } = await supabase.rpc('submit_game_score', { p_name: name, p_ms: ms, p_moves: moves, p_pairs: pairs });
  if (error) throw new Error(error.message?.includes('Espera') ? 'Espera un momento antes de volver a guardar' : error.message?.includes('nombre') ? error.message : 'No se ha podido guardar');
  return data as number;
}
