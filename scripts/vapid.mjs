// Genera un par de claves VAPID para las notificaciones push.
// Uso: npm run vapid
// - La pública va en VITE_VAPID_PUBLIC_KEY (.env.local y Cloudflare).
// - La privada va SOLO en Cloudflare como secreto VAPID_PRIVATE_KEY. No la subas a git.
import { webcrypto as crypto } from 'node:crypto';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

console.log('VITE_VAPID_PUBLIC_KEY=' + b64url(raw));
console.log('VAPID_PRIVATE_KEY=' + jwk.d);
