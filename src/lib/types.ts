export type Phase = 'cerrada' | 'fase1' | 'entre_fases' | 'fase2' | 'finalizada';
export type MediaType = 'none' | 'image' | 'video' | 'audio';
export type CategoryColor = 'lila' | 'verde' | 'dorado' | 'gris';

export interface PublicNominee {
  id: string;
  label: string;
  media_type: MediaType;
  media_url: string | null;
  thumb_url: string | null;
}

export interface PublicCategory {
  id: string;
  name: string;
  description: string | null;
  color: CategoryColor;
  position: number;
  nominees: PublicNominee[];
}

export interface PublicEdition {
  id: string;
  slug: string;
  name: string;
  phase: Phase;
  theme_color: string;
  opens_at: string | null;
  gala_date: string | null;
  trailer_url: string | null;
  open_tiebreaks: number;
  categories: PublicCategory[];
}

export interface PublicTiebreak {
  id: string;
  phase: 1 | 2;
  slots: number;
  category: { id: string; name: string; color: CategoryColor };
  nominees: PublicNominee[];
}

export interface LoginResult {
  ok: boolean;
  error?: 'invalid_code' | 'no_edition';
  voter?: { id: string; name: string };
  phase?: 1 | 2 | null;
  already_voted?: boolean;
  voted_tiebreaks?: string[];
}

export interface BallotEntry {
  category_id: string;
  ranking: string[]; // ids de nominados en orden; vacío = abstención
}

// ---- Tablas (panel de administración) ----
export interface Edition {
  id: string;
  slug: string;
  name: string;
  phase: Phase;
  is_current: boolean;
  theme_color: string;
  opens_at: string | null;
  gala_date: string | null;
  trailer_url: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  edition_id: string;
  position: number;
  name: string;
  description: string | null;
  color: CategoryColor;
  in_phase1: boolean;
  in_phase2: boolean;
}

export interface Nominee {
  id: string;
  category_id: string;
  position: number;
  label: string;
  short_label: string | null;
  media_type: MediaType;
  media_url: string | null;
  thumb_url: string | null;
  in_phase2: boolean;
}

export interface Voter {
  id: string;
  edition_id: string;
  name: string;
  code: string;
  position: number;
}

export interface Ballot {
  id: string;
  edition_id: string;
  voter_id: string;
  phase: 1 | 2;
  created_at: string;
}

export interface BallotEntryRow {
  ballot_id: string;
  category_id: string;
  nominee_id: string | null;
  rank: number | null;
}

export interface Tiebreak {
  id: string;
  edition_id: string;
  category_id: string;
  phase: 1 | 2;
  nominee_ids: string[];
  slots: number;
  status: 'abierto' | 'cerrado';
  winner_ids: string[] | null;
  created_at: string;
  closed_at: string | null;
}

export interface TiebreakVote {
  tiebreak_id: string;
  voter_id: string;
  nominee_ids: string[];
  created_at: string;
}

export const PHASES: { id: Phase; label: string; short: string; hint: string }[] = [
  { id: 'cerrada', label: 'Votación cerrada', short: 'Cerrada', hint: 'La web muestra la cuenta atrás y el juego para matar la espera.' },
  { id: 'fase1', label: 'Fase 1 abierta', short: 'Fase 1', hint: 'Todos los nominados. Cada votante ordena su top 4 en cada categoría.' },
  { id: 'entre_fases', label: 'Entre fases', short: 'Recuento', hint: 'Fase 1 cerrada. Se calculan finalistas y se resuelven empates.' },
  { id: 'fase2', label: 'Fase 2 (final) abierta', short: 'Fase 2', hint: 'Solo los 4 finalistas de cada categoría.' },
  { id: 'finalizada', label: 'Votación terminada', short: 'Terminada', hint: 'Los resultados se desvelan en la gala.' },
];
