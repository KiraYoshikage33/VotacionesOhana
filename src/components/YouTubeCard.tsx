import { youtubeId } from '../lib/media';
import { useLightbox } from './Lightbox';

export default function YouTubeCard({ url, title, dark = false }: { url: string; title: string; dark?: boolean }) {
  const open = useLightbox();
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <button
      onClick={() => open({ type: 'youtube', url })}
      className="group block w-full max-w-sm text-center"
      aria-label={`Ver ${title}`}
    >
      <span className={`mb-3 block text-base font-bold ${dark ? 'text-ink' : 'text-white'}`}>{title}</span>
      <span className="relative block overflow-hidden rounded-2xl shadow-xl ring-2 ring-transparent transition duration-300 group-hover:ring-white/80">
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-full object-cover transition duration-500 group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-white/90 text-2xl text-brand shadow-lg transition group-hover:scale-110">▶</span>
        </span>
      </span>
    </button>
  );
}
