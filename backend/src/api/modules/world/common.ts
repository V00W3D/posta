// TYPE: Functional
// ROLE: Shared helpers for the world endpoints (plots, fields, attributes).
// RESPONSIBILITY: Providing runPlots/runSaveField/runReadField/runUpsert plus field defs.
// MAIN OPERATION: runPlots (+runUpsert, runSaveField, runReadField) are shared readers/writers.

import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { ErrorCampo, chequearBio, chequearFoto } from 'posta-shared';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { ciudad, ciudadPorRectangulo } from '../../../modules/world/service.ts';
import { campo400, guardarAtributo } from '../../../modules/world/atributos.ts';

export type FieldDef = { column: 'fotoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared city read: optional viewer, full city or rectangle (max 400 cells). */
export const runPlots = async (raw: Record<string, string | undefined>, viewer: string | null): Promise<unknown> => {
	const texto = (raw['q'] ?? '').trim() || undefined;
	const dados = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].filter((n) => n !== undefined);
	if (dados.length === 0) return ciudad(texto, viewer);
	if (dados.length !== 4)
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: x0, y0, x1, y1 requeridos', cause: { field: 'rectangulo' } });
	const nums = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].map((n) => Number(n));
	if (nums.some((n) => !Number.isInteger(n)))
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas enteras requeridas', cause: { field: 'rectangulo' } });
	return ciudadPorRectangulo(nums[0]!, nums[1]!, nums[2]!, nums[3]!, texto, viewer);
};

/** Shared upsert: creates or updates one owner pair. */
export const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	guardarAtributo(userId, key, body as { valor?: unknown; visible?: unknown });

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
export const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (e instanceof ErrorCampo) campo400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'fotoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/medios\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/medios\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			const { marcarUsoMedio } = await import('../../../modules/medios/service.ts');
			await marcarUsoMedio(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/** Shared field read: returns the owner's current value. */
export const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

export const photoDef: FieldDef = { column: 'fotoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: chequearFoto };
export const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: chequearBio };
