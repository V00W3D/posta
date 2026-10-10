// TYPE: Functional
// ROLE: Genera el par de claves VAPID para Web Push (una vez por despliegue).
// RESPONSIBILITY: Crear P-256, imprimir pública/privada en base64url para el .env.
// MAIN OPERATION: bun run push:claves

export {};

// Salida directa (no logger): el operador pega estas líneas en el .env una sola vez.

const toB64u = (data: Uint8Array): string => {
	let bin = '';
	for (const b of data) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const fromB64u = (s: string): Uint8Array => {
	const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
};
// La privada viaja en JWK (campo d); el par público se deriva de ella al firmar.
const raw = fromB64u(String(jwk['d']));
process.stdout.write(`VAPID_PUBLIC=${toB64u(pub)}\n`);
process.stdout.write(`VAPID_PRIVATE=${toB64u(raw)}\n`);
process.stdout.write('VAPID_SUBJECT=mailto:tu-correo@ejemplo.com\n');
