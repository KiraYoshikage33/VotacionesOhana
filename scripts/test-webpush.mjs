// Comprueba que el cifrado de las notificaciones es correcto descifrándolo con la librería de referencia (http_ece)
import crypto from 'node:crypto';
import ece from 'http_ece';
import assert from 'node:assert/strict';
import { encryptPayload, vapidAuthHeader, b64urlEncode, b64urlDecode } from '../functions/_lib/webpush.ts';

// "Navegador" de prueba
const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
const auth = crypto.randomBytes(16);
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: b64urlEncode(ua.getPublicKey()), auth: b64urlEncode(auth) };

const msg = { title: '¡Fase 1 abierta! 🏆', body: 'Ya puedes votar', url: '/votar' };
const body = await encryptPayload(sub, new TextEncoder().encode(JSON.stringify(msg)));
const plain = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: ua, authSecret: auth });
assert.deepEqual(JSON.parse(plain.toString('utf8')), msg);
console.log('✔ el cifrado aes128gcm se descifra correctamente');

// VAPID
const v = crypto.createECDH('prime256v1'); v.generateKeys();
const vapid = { publicKey: b64urlEncode(v.getPublicKey()), privateKey: b64urlEncode(v.getPrivateKey()), subject: 'mailto:test@example.com' };
const h = await vapidAuthHeader(sub.endpoint, vapid);
const [, jwt, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
assert.equal(k, vapid.publicKey);
const [hd, cl, sig] = jwt.split('.');
const claims = JSON.parse(Buffer.from(b64urlDecode(cl)).toString());
assert.equal(claims.aud, 'https://fcm.googleapis.com');
const pubKey = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64urlEncode(v.getPublicKey().subarray(1, 33)), y: b64urlEncode(v.getPublicKey().subarray(33)) }, format: 'jwk' });
assert.ok(crypto.verify('sha256', Buffer.from(`${hd}.${cl}`), { key: pubKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64urlDecode(sig))));
console.log('✔ la firma VAPID (JWT ES256) es válida');
