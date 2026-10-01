// TYPE: Functional
// ROLE: Datos de tienda de una empresa (PERF-06): rubro, dirección, horario y contacto.
// RESPONSIBILITY: Validar y persistir la tienda solo para cuentas empresa sobre atributos.
// MAIN OPERATION: guardarTienda valida tipo empresa (403 persona) y horario día/franja, luego hace upsert.

import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { userAtributos, users } from '../../schema.ts';
import { guardarAtributo } from './atributos.ts';
import { ATRIBUTO_LIMITS } from 'posta-shared';

export type Tienda = { rubro: string | null; direccion: string | null; horario: string | null; contacto: string | null };

// Propósito: aceptar horarios "día franja" legibles sin imponer un formato rígido.
// Decisión que toma: exige al menos un día (lun..dom) y una franja HH:MM-HH:MM.
// Falla con false si falta día o franja; si falla, el PUT responde 400 sin persistir.
// Los valores viven en user_atributos: rige ATRIBUTO_LIMITS.valor (1–30).
export function horarioValido(raw: string): boolean {
	const v = raw.trim().toLowerCase();
	if (v.length < ATRIBUTO_LIMITS.valor.min || v.length > ATRIBUTO_LIMITS.valor.max) return false;
	const dias = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
	if (!dias.some((d) => v.includes(d))) return false;
	const m = v.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
	if (!m) return false;
	const h = [Number(m[1]), Number(m[3])];
	const mi = [Number(m[2]), Number(m[4])];
	if (h.some((x) => x < 0 || x > 23) || mi.some((x) => x < 0 || x > 59)) return false;
	return h[0] * 60 + mi[0] < h[1] * 60 + mi[1];
}

// Guarda la tienda del dueño: solo empresa (persona → 403); horario inválido → 400.
// Efecto: hace upsert de las claves provistas como atributos visibles.
export async function guardarTienda(userId: string, body: Record<string, unknown>): Promise<Tienda> {
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if (tipo !== 'empresa') throw new HTTPException(403, { message: 'No tenés permiso para eso' });
	const campos: Array<'rubro' | 'direccion' | 'horario' | 'contacto'> = ['rubro', 'direccion', 'horario', 'contacto'];
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		if (typeof v !== 'string' || v.trim().length < ATRIBUTO_LIMITS.valor.min || v.trim().length > ATRIBUTO_LIMITS.valor.max)
			throw new HTTPException(400, { message: `Datos inválidos: ${k}: texto de 1 a 30 caracteres` });
		if (k === 'horario' && !horarioValido(v))
			throw new HTTPException(400, { message: 'Datos inválidos: horario: día y franja HH:MM-HH:MM requeridos' });
	}
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		await guardarAtributo(userId, k, { valor: (v as string).trim(), visible: true });
	}
	const filas = await db
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(eq(userAtributos.userId, userId));
	const get = (k: string) => filas.find((f) => f.clave === k)?.valor ?? null;
	return { rubro: get('rubro'), direccion: get('direccion'), horario: get('horario'), contacto: get('contacto') };
}
