// TYPE: Functional
// ROLE: Endpoints de ciudad, cuenta y atributos: plots, bio, foto y perfil visible.
// RESPONSIBILITY: Servir la ciudad pública, la foto y bio propias y los atributos con su visibilidad.
// MAIN OPERATION: plotsHandler lista la ciudad; atributosHandlers sirven el set (la ruta la pone routes.ts).

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import {
	chequearAtributosSet,
	chequearBio,
	chequearFoto,
	CUENTA_LIMITS,
	BUSQUEDA_LIMITS,
	ErrorCampo,
	UsernameSchema
} from 'posta-shared';
import { orm } from '../../config/pgsql.ts';
import { userNames, users } from '../../schema.ts';
import { usuarioDe } from '../../api/middleware/auth.ts';
import { handler } from '../../api/middleware/legacy.ts';
import { campoPerfil } from './campo-perfil.ts';
import { ciudad, ciudadPorRectangulo, perfilPublicoDe, resumenCiudad, sugerenciasPara, vecinasDe } from './service.ts';
import {
	atributosPropios,
	atributosPublicos,
	campo400,
	clavesDelMapa,
	guardarAtributo,
	quitarAtributo,
	reemplazarAtributos,
	valoresDelMapa
} from './atributos.ts';

// Ciudad pública: sin query = toda la ciudad (compat con el frontend actual:
// GET /world/plots sin rectángulo sigue respondiendo lo de hoy). Con
// ?x0&y0&x1&y1 = solo el rectángulo (MAPA-02, área máxima 400 celdas).
const EnteroRect = (campo: string) =>
	v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, `${campo} no es entero`)), undefined);
const PlotsQuery = v.object({
	x0: EnteroRect('x0'),
	y0: EnteroRect('y0'),
	x1: EnteroRect('x1'),
	y1: EnteroRect('y1'),
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres')), undefined)
});

export const plotsHandler = handler({
	query: PlotsQuery,
	handler: async (c, { query }) => {
		const q = query as { x0?: string; y0?: string; x1?: string; y1?: string; q?: string };
		const texto = (q.q ?? '').trim() || undefined;
		let visor: string | null = null;
		try {
			const { usuarioOpcional } = await import('../../api/middleware/auth.ts');
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch { visor = null; }
		const dados = [q.x0, q.y0, q.x1, q.y1].filter((n) => n !== undefined);
		c.header('Cache-Control', 'public, max-age=30');
		if (dados.length === 0) return c.json(await ciudad(texto, visor), 200);
		if (dados.length !== 4)
			throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: x0, y0, x1, y1 requeridos', cause: { field: 'rectangulo' } });
		const nums = [q.x0, q.y0, q.x1, q.y1].map((n) => Number(n));
		if (nums.some((n) => !Number.isInteger(n)))
			throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas enteras requeridas', cause: { field: 'rectangulo' } });
		return c.json(await ciudadPorRectangulo(nums[0]!, nums[1]!, nums[2]!, nums[3]!, texto, visor), 200);
	}
});

// GET /world/plots/resumen: totales, extensión ocupada y celdas libres.
export const plotsResumenHandler = handler({
	handler: async (c) => {
		return c.json(await resumenCiudad(), 200);
	}
});

// GET /world/plots/vecinas?x&y: las 8 celdas de alrededor (mismo esquema
// plots, PRIV-01 aplicado; bordes y celdas libres se omiten solos).
const VecinasQuery = v.object({
	x: v.pipe(v.string(), v.regex(/^-?\d+$/, 'x no es entero')),
	y: v.pipe(v.string(), v.regex(/^-?\d+$/, 'y no es entero'))
});

export const vecinasHandler = handler({
	query: VecinasQuery,
	handler: async (c, { query }) => {
		let visor: string | null = null;
		try {
			const { usuarioOpcional } = await import('../../api/middleware/auth.ts');
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch { visor = null; }
		return c.json(await vecinasDe(Number(query.x), Number(query.y), visor), 200);
	}
});

// GET /mapa/sugerencias: MAPA-05 con ?q= devuelve tres grupos de máx 4
// ({atributos, cuentas, postas}); sin q mantiene el legado MAPA-07 (array).
export const sugerenciasHandler = handler({
	query: v.object({ q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres'))) }),
	handler: async (c, { query }) => {
		let visor: string | null = null;
		try {
			const { usuarioOpcional } = await import('../../api/middleware/auth.ts');
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch { visor = null; }
		const q = (query.q ?? '').trim();
		if (q) {
			const { sugerenciasMapa } = await import('./sugerencias.ts');
			return c.json(await sugerenciasMapa(q, visor), 200);
		}
		return c.json(await sugerenciasPara(visor), 200);
	}
});


const UsernameParam = v.object({ username: UsernameSchema });

const AtributosInput = v.object({ atributos: v.array(v.unknown()) });

// GET /cuenta/atributos: set propio con sesión (todos, incluidos privados).
export const atributosPropiosHandler = handler({
	handler: async (c) => {
		return c.json(await atributosPropios(usuarioDe(c).userId), 200);
	}
});

// PUT /cuenta/atributos: reemplaza el set completo del dueño (máx 20, 1–30 c/u).
export const atributosReemplazoHandler = handler({
	body: AtributosInput,
	handler: async (c, { body }) => {
		let items;
		try {
			items = chequearAtributosSet(body.atributos);
		} catch (e) {
			if (e instanceof ErrorCampo)
				throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
			throw e;
		}
		return c.json(await reemplazarAtributos(usuarioDe(c).userId, items), 200);
	}
});

// PERF-04: PUT /me/atributos/:clave — alta o edición de un par (duplicada
// actualiza; 400 ante clave/valor fuera de límites). La ruta la pone routes.ts.
const AtributoUnicoInput = v.object({ valor: v.unknown(), visible: v.optional(v.unknown()) });
const ClaveParam = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });

// Guarda el atributo de la clave (upsert del dueño con sesión).
export const atributoPutHandler = handler({
	params: ClaveParam,
	body: AtributoUnicoInput,
	handler: async (c, { params, body }) => {
		return c.json(await guardarAtributo(usuarioDe(c).userId, params.clave, body as { valor?: unknown; visible?: unknown }), 200);
	}
});

// PERF-04: DELETE /me/atributos/:clave — baja idempotente (inexistente → 200).
// Quita el atributo del dueño sin fallar si no existe.
export const atributoDeleteHandler = handler({
	params: ClaveParam,
	handler: async (c, { params }) => {
		return c.json(await quitarAtributo(usuarioDe(c).userId, params.clave), 200);
	}
});

// PERF-05: PATCH /me/atributos/:clave/visibilidad — cambia solo visible.
// Cambia el flag sin reenviar el valor; inexistente → 404.
export const atributoVisibilidadHandler = handler({
	params: ClaveParam,
	body: v.object({ visible: v.unknown() }),
	handler: async (c, { params, body }) => {
		const { cambiarVisibilidadAtributo } = await import('./atributos.ts');
		return c.json(await cambiarVisibilidadAtributo(usuarioDe(c).userId, params.clave, (body as { visible?: unknown }).visible), 200);
	}
});

// PERF-06: PUT /me/tienda — datos de tienda solo para empresa (persona → 403).
// Guarda rubro/dirección/horario/contacto como atributos visibles.
export const tiendaHandler = handler({
	body: v.record(v.string(), v.unknown()),
	handler: async (c, { body }) => {
		const { guardarTienda } = await import('./tienda.ts');
		return c.json(await guardarTienda(usuarioDe(c).userId, body as Record<string, unknown>), 200);
	}
});

// GET /usuarios/:username/atributos: público, solo visibles.
export const atributosPublicosHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		return c.json(await atributosPublicos(params.username), 200);
	}
});

// GET /usuarios/:username/perfil: público (username, foto, bio y visibles; SOC-02: 404 si hay bloqueo).
export const perfilPublicoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		let visor: string | null = null;
		try {
			const { usuarioOpcional } = await import('../../api/middleware/auth.ts');
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch { visor = null; }
		return c.json(await perfilPublicoDe(params.username, visor), 200);
	}
});

// Foto y bio salen del generador único campoPerfil (GET+PATCH cada uno,
// esquemas compartidos FUND-02, vaciar borra). Decisión MED-01 (comentario,
// no subida): la foto sigue siendo URL pegada.
const fotoCampo = campoPerfil({ columna: 'fotoUrl', claveBody: 'foto_url', claveResp: 'foto_url', chequear: chequearFoto });
const bioCampo = campoPerfil({ columna: 'bio', claveBody: 'bio', claveResp: 'bio', chequear: chequearBio });

// PATCH /cuenta/foto: cambia la foto de perfil (URL http/https; vacía la borra).
export const fotoHandler = fotoCampo.guardar;

// GET /cuenta/foto: foto propia (para precargar el editor).
export const miFotoHandler = fotoCampo.leer;

// PATCH /cuenta/bio: cambia la bio propia (máx 280 chars; vacía la borra).
export const bioHandler = bioCampo.guardar;

// GET /cuenta/bio: bio propia (para precargar el editor).
export const miBioHandler = bioCampo.leer;

// Nombres propios (GET+PATCH /cuenta/nombres): mismo vocabulario que el alta
// (first_name, middle_names, last_names) con los mismos límites de CUENTA_LIMITS.
const NombresInput = v.object({
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

export function chequearNombres(raw: { first_name?: unknown; middle_names?: unknown; last_names?: unknown }): {
	first: string;
	middles: string[];
	lasts: string[];
} {
	if (typeof raw.first_name !== 'string' || !raw.first_name.trim() || raw.first_name.trim().length > CUENTA_LIMITS.nombre.max)
		throw new ErrorCampo('first_name', 'el nombre mide 1 a 100 caracteres');
	const midsRaw = raw.middle_names ?? [];
	if (!Array.isArray(midsRaw) || midsRaw.length > CUENTA_LIMITS.segundosNombres.max)
		throw new ErrorCampo('middle_names', 'como mucho 10 segundos nombres');
	const lastsRaw = raw.last_names;
	if (!Array.isArray(lastsRaw) || lastsRaw.length < CUENTA_LIMITS.apellidos.min || lastsRaw.length > CUENTA_LIMITS.apellidos.max)
		throw new ErrorCampo('last_names', 'de 1 a 10 apellidos');
	const first = raw.first_name.trim();
	const middles = midsRaw.map((m) => { if (typeof m !== 'string') throw new ErrorCampo('middle_names', 'texto requerido'); return m.trim(); }).filter(Boolean);
	const lasts = (lastsRaw as unknown[]).map((a) => { if (typeof a !== 'string' || !a.trim()) throw new ErrorCampo('last_names', 'apellido no vacío requerido'); return (a as string).trim(); });
	if (lasts.length === 0) throw new ErrorCampo('last_names', 'de 1 a 10 apellidos');
	return { first, middles, lasts };
}

export async function nombresDe(userId: string) {
	const filas = await orm().select().from(userNames).where(eq(userNames.userId, userId));
	const first = filas.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = filas.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = filas.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	return { first_name: first, middle_names: middles, last_names: lasts };
}

// GET /cuenta/nombres: nombres propios para precargar el editor.
export const misNombresHandler = handler({
	handler: async (c) => c.json(await nombresDe(usuarioDe(c).userId), 200)
});

// PATCH /cuenta/nombres: reemplaza los nombres propios en una transacción.
export const nombresHandler = handler({
	body: NombresInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		let n: { first: string; middles: string[]; lasts: string[] };
		try {
			n = chequearNombres(body as Record<string, unknown>);
		} catch (e) {
			campo400(e);
		}
		await orm().transaction(async (t) => {
			await t.delete(userNames).where(eq(userNames.userId, me.userId));
			const filas: Array<{ userId: string; kind: string; name: string; position: number }> = [
				{ userId: me.userId, kind: 'first', name: n!.first, position: 1 },
				...n!.middles.map((m, i) => ({ userId: me.userId, kind: 'additional', name: m, position: i + 1 })),
				...n!.lasts.map((a, i) => ({ userId: me.userId, kind: 'last', name: a, position: i + 1 }))
			];
			for (const f of filas) await t.insert(userNames).values(f);
		});
		return c.json({ first_name: n!.first, middle_names: n!.middles, last_names: n!.lasts }, 200);
	}
});

// GET /mapa/claves: claves distintas con conteo de parcelas que la muestran.
export const mapaClavesHandler = handler({
	handler: async (c) => {
		return c.json(await clavesDelMapa(), 200);
	}
});

// GET /mapa/valores?clave=X: valores con conteo (métricas y chips del filtro).
export const mapaValoresHandler = handler({
	query: v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) }),
	handler: async (c, { query }) => {
		return c.json(await valoresDelMapa(query.clave), 200);
	}
});
