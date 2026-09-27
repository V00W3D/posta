// TYPE: Functional
// ROLE: Rotación del refresh espejo de services/refresh.rs (access nuevo + refresh nuevo).
// RESPONSIBILITY: Rotar la familia con detección de reuso, sin nada de HTTP.
// MAIN OPERATION: rotarRefresh — rota; falla si (401 ausente, vencido o reusado con familia revocada).

import { and, eq, gt, isNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { devices, deviceTypes, refreshTokens, sessions } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { ACCESS_MINUTOS, REFRESH_DIAS } from './sesion.ts';

// Huella SHA-256 para guardar tokens sin guardar el crudo.
function hashToken(token: string): string {
	return createHash('sha256').update(token, 'utf8').digest('hex');
}

// Token opaco (UUID crudo) + su huella para persistir.
function generateToken(): { token: string; tokenHash: string } {
	const token = randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
	return { token, tokenHash: hashToken(token) };
}

// Rota el refresh: access nuevo + refresh nuevo; el reuso revoca la familia (401).
export async function rotarRefresh(
	refreshCrudo: string,
	userAgent: string
): Promise<{ token: string; refreshRaw: string }> {
	const ua = (userAgent ?? '').trim() || 'unknown';
	const filas = await orm()
		.select({
			id: refreshTokens.id,
			userId: refreshTokens.userId,
			familia: refreshTokens.familia,
			usadoAt: refreshTokens.usadoAt
		})
		.from(refreshTokens)
		.where(
			and(
				eq(refreshTokens.tokenHash, hashToken(refreshCrudo.trim())),
				isNull(refreshTokens.revocadoAt),
				gt(refreshTokens.expiraAt, sql`now()`)
			)
		)
		.limit(1);
	const fila = filas[0];
	if (!fila) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (fila.usadoAt) {
		await orm()
			.update(refreshTokens)
			.set({ revocadoAt: sql`now()` })
			.where(and(eq(refreshTokens.familia, fila.familia), isNull(refreshTokens.revocadoAt)));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	const { token: accessRaw, tokenHash: accessHash } = generateToken();
	const { token: refreshRaw, tokenHash: refreshHash } = generateToken();
	await orm().transaction(async (t) => {
		await t
			.update(refreshTokens)
			.set({ usadoAt: sql`now()` })
			.where(eq(refreshTokens.id, fila.id));
		await t.insert(refreshTokens).values({
			userId: fila.userId,
			tokenHash: refreshHash,
			familia: fila.familia,
			expiraAt: sql`NOW() + (${REFRESH_DIAS} * INTERVAL '1 day')`
		} as never);
		const fp = hashToken(`web-${fila.userId}-${ua}`);
		const devFilas = await t
			.select({ id: devices.id })
			.from(devices)
			.where(eq(devices.fingerprintHash, fp))
			.limit(1);
		let devId: string;
		if (devFilas[0]) devId = devFilas[0].id;
		else {
			const tipo = await t
				.select({ id: deviceTypes.id })
				.from(deviceTypes)
				.where(eq(deviceTypes.name, 'web'))
				.limit(1);
			if (!tipo[0]) throw new HTTPException(500, { message: 'Error interno del servidor' });
			const ins = await t
				.insert(devices)
				.values({ deviceTypeId: tipo[0].id, fingerprintHash: fp, lastUserAgent: ua })
				.returning({ id: devices.id });
			devId = ins[0]!.id;
		}
		await t.insert(sessions).values({
			userId: fila.userId,
			deviceId: devId,
			tokenHash: accessHash,
			expiresAt: sql`NOW() + (${ACCESS_MINUTOS} * INTERVAL '1 minute')`
		} as never);
	});
	return { token: accessRaw, refreshRaw };
}
