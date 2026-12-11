// Preparación de archivos en el navegador antes de subirlos:
// fotos -> .webp más ligeras; vídeos -> se saca un fotograma como miniatura.
import type { MediaType } from './types';

export function detectType(file: File): MediaType | null {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'avif'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'webm', 'm4v'].includes(ext)) return 'video';
  if (['mp3', 'm4a', 'ogg', 'wav', 'opus', 'aac'].includes(ext)) return 'audio';
  return null;
}

/** "IMG_2034 pelotazo-adonay.jpg" -> "Pelotazo adonay" (sin números de cámara ni extensión) */
export function labelFromFilename(name: string) {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/^(IMG|VID|PXL|WhatsApp (Image|Video|Audio)|Screenshot|Captura)[\s_-]*[\d\s_.-]*(at)?[\d\s_.-]*/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Nominado';
}

function canvasToBlob(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo convertir la imagen'))), 'image/webp', quality));
}

/** Reduce la foto a 1600 px como mucho y la pasa a webp (los GIF se dejan tal cual para no perder la animación). */
export async function compressImage(file: File, max = 1600): Promise<{ blob: Blob; ext: string }> {
  if (file.type === 'image/gif') return { blob: file, ext: 'gif' };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return { blob: await canvasToBlob(canvas), ext: 'webp' };
  } catch {
    return { blob: file, ext: file.name.split('.').pop() || 'jpg' };
  }
}

/** Saca un fotograma del vídeo (al segundo 1) para usarlo de miniatura. */
export function videoThumbnail(file: File, max = 900): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    const done = (b: Blob | null) => {
      URL.revokeObjectURL(url);
      resolve(b);
    };
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 2) / 3);
    };
    video.onseeked = async () => {
      const scale = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
      done(await canvasToBlob(canvas, 0.75).catch(() => null));
    };
    video.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
  });
}

export const uid = () => crypto.randomUUID().slice(0, 8);
