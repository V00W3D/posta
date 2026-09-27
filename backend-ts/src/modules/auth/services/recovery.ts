// TYPE: Functional
// ROLE: Recovery de clave espejo de services/recovery.rs (siempre 200 sin oráculo).
// RESPONSIBILITY: Emitir tokens de reseteo y rotar la clave revocando sesiones, sin HTTP.
// MAIN OPERATION: pedir/recovery y resetearRecovery — emite y resetea; falla si (401 token, 429 abuso).

import { hashPassword, generateToken, hashToken, ctEq } from '../../../crypto.ts';
import { queryOpt, execute, log } from '../../../db.ts';
import { tx } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar } from './limites.ts';
import { enmascarar } from './codigos.ts';

const RECOVERY_SECS = 3600;

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
export async function pedirRecovery(email: string, ip: string): Promise<number> {
	const mail = email.trim().toLowerCase();
	const espera = anotar('recovery', mail);
	if (espera != null)
		throw new HTTPException(429, {
			message: 'Demasiados intentos',
			cause: { retryAfterSecs: espera }
		});
	const found = await queryOpt<{ id: string }>(
		`SELECT id FROM users WHERE email = $1 AND deleted = FALSE`,
		[mail]
	);
	if (found) {
		const { token, tokenHash } = generateToken();
		await execute(
			`DELETE FROM user_tokens WHERE user_id = $1 AND kind = 'password_reset' AND used_at IS NULL`,
			[found.id]
		);
		await execute(
			`INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1,'password_reset',$2,$3, NOW() + (60 * INTERVAL '1 minute'))`,
			[found.id, tokenHash, mail]
		);
		log('info', 'token de recovery (sin SMTP real)', { destino: enmascarar(mail) });
	}
	log('info', 'pedido de recovery', { ip });
	return RECOVERY_SECS;
}

// Resetea la clave con el token y revoca todas las sesiones.
export async function resetearRecovery(token: string, newPassword: string): Promise<void> {
	const hash = hashToken(token.trim());
	const row = await queryOpt<{ id: string; user_id: string; token_hash: string }>(
		`SELECT id, user_id, token_hash FROM user_tokens WHERE kind = 'password_reset' AND token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
		[hash]
	);
	if (!row || !ctEq(row.token_hash, hash))
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const passHash = await hashPassword(newPassword);
	await tx(async (t) => {
		await t.execute(`UPDATE users SET pass_hash = $2 WHERE id = $1`, [row.user_id, passHash]);
		await t.execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
		await t.execute(
			`UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
			[row.user_id]
		);
		await t.execute(
			`UPDATE refresh_tokens SET revocado_at = now() WHERE user_id = $1 AND revocado_at IS NULL`,
			[row.user_id]
		);
	});
	log('info', 'clave reseteada por recovery', { userId: row.user_id });
}
