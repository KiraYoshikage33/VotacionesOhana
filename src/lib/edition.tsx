import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getPublicEdition } from './api';
import { applyTheme } from './theme';
import type { PublicEdition } from './types';

interface EditionCtx {
  edition: PublicEdition | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const Ctx = createContext<EditionCtx>({ edition: null, loading: true, error: null, reload: async () => {} });

export function EditionProvider({ children }: { children: ReactNode }) {
  const [edition, setEdition] = useState<PublicEdition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const e = await getPublicEdition();
      setEdition(e);
      setError(null);
      if (e) applyTheme(e.theme_color);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <Ctx.Provider value={{ edition, loading, error, reload }}>{children}</Ctx.Provider>;
}

export const useEdition = () => useContext(Ctx);
