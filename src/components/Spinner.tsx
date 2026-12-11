export default function Spinner({ fullscreen = false, className = '' }: { fullscreen?: boolean; className?: string }) {
  const s = (
    <div className={`relative h-10 w-10 ${className}`} role="status" aria-label="Cargando">
      <div className="absolute inset-0 rounded-full border-4 border-white/15" />
      <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-white" />
    </div>
  );
  if (!fullscreen) return s;
  return <div className="grid min-h-dvh place-items-center bg-brand">{s}</div>;
}
