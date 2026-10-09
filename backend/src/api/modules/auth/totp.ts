// TYPE: Pure
// ROLE: TOTP para segundo factor (2FA-01)
// RESPONSIBILITY: Generar secretos, URLs otpauth y verificar códigos de 6
// dígitos (RFC 6238, SHA-1, ventana ±1 paso de 30s). Sin dependencias.
// MAIN OPERATION: makeSecret, otpauthUrl, verifyCode.

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const encodeBase32 = (bytes: Buffer): string => {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const b of bytes) {
		value = (value << 8) | b;
		bits += 8;
		while (bits >= 5) {
			out += BASE32[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
	return out;
};

const decodeBase32 = (text: string): Buffer => {
	const clean = text.trim().replace(/=+$/, '').toUpperCase();
	let bits = 0;
	let value = 0;
	const bytes: number[] = [];
	for (const ch of clean) {
		const idx = BASE32.indexOf(ch);
		if (idx < 0) throw new Error('secreto inválido');
		value = (value << 5) | idx;
		bits += 5;
		if (bits >= 8) {
			bytes.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(bytes);
};

const hotp = (key: Buffer, counter: bigint): string => {
	const msg = Buffer.alloc(8);
	msg.writeBigUInt64BE(counter);
	const mac = createHmac('sha1', key).update(msg).digest();
	const offset = mac[mac.length - 1] & 0x0f;
	const code =
		((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
	return String(code % 1_000_000).padStart(6, '0');
};

/** Secreto nuevo de 160 bits en base32 (compatible con apps autenticadoras). */
export const makeSecret = (): string => encodeBase32(randomBytes(20));

/** URL otpauth para "agregar a mano" en la app (sin QR: se muestra el secreto). */
export const otpauthUrl = (secret: string, username: string): string =>
	`otpauth://totp/Posta:${encodeURIComponent(username)}?secret=${secret}&issuer=Posta`;

/** Verifica el código con ventana ±1 paso (reloj del teléfono vs servidor). */
export const verifyCode = (secret: string, code: string, whenMs: number = Date.now()): boolean => {
	if (!/^\d{6}$/.test(code.trim())) return false;
	let key: Buffer;
	try {
		key = decodeBase32(secret);
	} catch {
		return false;
	}
	const step = Math.floor(whenMs / 30_000);
	for (const s of [step - 1, step, step + 1]) {
		const expected = Buffer.from(hotp(key, BigInt(s)));
		const given = Buffer.from(code.trim());
		if (expected.length === given.length && timingSafeEqual(expected, given)) return true;
	}
	return false;
};
