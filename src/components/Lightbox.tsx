import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import Modal from './Modal';
import { mediaUrl, youtubeId } from '../lib/media';

export type LightboxItem =
  | { type: 'image'; src: string; alt?: string }
  | { type: 'video'; src: string; poster?: string | null }
  | { type: 'audio'; src: string; title?: string }
  | { type: 'youtube'; url: string };

const Ctx = createContext<(item: LightboxItem) => void>(() => {});
export const useLightbox = () => useContext(Ctx);

export function LightboxProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<LightboxItem | null>(null);
  const close = useCallback(() => setItem(null), []);

  return (
    <Ctx.Provider value={setItem}>
      {children}
      <Modal open={!!item} onClose={close} variant="bare" className="h-full">
        {item?.type === 'image' && (
          <img
            src={mediaUrl(item.src)}
            alt={item.alt ?? ''}
            className="max-h-[88dvh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
            onClick={close}
          />
        )}
        {item?.type === 'video' && (
          <video
            src={mediaUrl(item.src)}
            poster={mediaUrl(item.poster)}
            controls
            autoPlay
            playsInline
            className="max-h-[85dvh] max-w-[94vw] rounded-2xl bg-black shadow-2xl"
          />
        )}
        {item?.type === 'audio' && (
          <div className="w-[min(92vw,420px)] rounded-3xl bg-charcoal p-6 text-center shadow-2xl">
            <div className="mb-4 text-5xl">🎧</div>
            {item.title && <p className="mb-4 text-xl font-bold">{item.title}</p>}
            <audio src={mediaUrl(item.src)} controls autoPlay className="w-full" />
          </div>
        )}
        {item?.type === 'youtube' && (
          <div className="aspect-video w-[min(94vw,1100px)] overflow-hidden rounded-2xl bg-black shadow-2xl">
            <iframe
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${youtubeId(item.url)}?autoplay=1&rel=0`}
              title="Vídeo de YouTube"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        )}
      </Modal>
    </Ctx.Provider>
  );
}
