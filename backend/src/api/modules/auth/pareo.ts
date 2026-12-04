// TYPE: Functional
// ROLE: Emparejamiento por QR: entrar a Posta sin escribir la clave.
// RESPONSIBILITY: Un navegador pide un código y lo muestra; un dispositivo con
//                 sesión lo autoriza; el navegador recibe la sesión.
// DEFINES: ver marcadores por bloque.
import { and, eq, isNull, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { pareos, users } from '../../../schema/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { enforceOrigin, ipOf, requireSession, setSessionCookie } from '../../middleware/auth.ts';
import type { Context } from 'hono';
import { env } from '../../../env.ts';
import { limit } from '../../middleware/limits.ts';
import { emit, SESSION_HOURS } from './session.ts';
import { or404 } from '../../errors.ts';
import { log } from '../../telemetry.ts';

/** Minutos que vive un código de emparejamiento. */
const MINUTOS = 3;

const EntradaPareo = v.pipe(
	v.string(),
	v.regex(/^[a-z0-9]{6,40}$/, 'el código no tiene la forma esperada')
);

// ── pareo.ts:  Pedir, consultar y autorizar un emparejamiento por QR. ──
/** Contrato: pide un código nuevo (sin sesión; el navegador que quiere entrar). */
export const CrearPareoContract = {
	path: '/pareos',
	method: 'POST',
	summary: 'Ask for a pairing code to enter with a QR.',
	tags: ['auth'],
	guards: [enforceOrigin, limit('pareo')],
	I: [],
	examples: [{ title: 'pendiente', answers: { codigo: 'kq3m9f2x7t', expira_en: 180 } }]
} satisfies Contract;

/** Genera un código corto y legible (sin 0/o ni 1/l). */
const codigo = (): string => {
	const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
	const bytes = crypto.getRandomValues(new Uint8Array(10));
	return Array.from(bytes, (b) => abc[b % abc.length]).join('');
};

/**
 * Ready Hono app answering POST /pareos.
 * Mount it with `app.route('/', crearPareo)`.
 */
export const crearPareo = defineEndpoint(CrearPareoContract, async (_ctx, c) => {
	const code = codigo();
	const expiraEn = new Date(Date.now() + MINUTOS * 60 * 1000);
	await orm().insert(pareos).values({ codigo: code, expiraEn, ip: ipOf(c), agente: c.req.header('user-agent') ?? null });
	return { codigo: code, expira_en: MINUTOS * 60, url: `${urlParaEscanear(c)}/autorizar?c=${code}` };
});

/**
 * Origen que el teléfono puede abrir: si el navegador entró por localhost, ese
 * host no existe fuera de la máquina, así que se usa el primer origen de
 * FRONTEND_URL que no sea loopback (la IP de la red o el dominio público).
 */
const urlParaEscanear = (c: Context): string => {
	const actual = c.req.header('origin');
	const candidatos = env.FRONTEND_URL.split(',')
		.map((o) => o.trim().replace(/\/$/, ''))
		.filter(Boolean);
	const alcanzable = candidatos.find((o) => !/\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:|$)/.test(o));
	return alcanzable ?? actual ?? candidatos[0] ?? '';
};

/** Contrato: consulta el estado (el navegador que espera); al autorizarse, entra. */
export const EstadoPareoContract = {
	path: '/pareos/:codigo',
	method: 'GET',
	summary: 'Pairing state; once authorised it opens the session.',
	tags: ['auth'],
	// Sin enforceOrigin: un GET del mismo origen no manda `Origin` y el guard
	// devolvía 403, con lo que el cliente regeneraba el QR en bucle.
	I: [{ from: 'params', schema: v.object({ codigo: EntradaPareo }) }],
	examples: [
		{ title: 'pendiente', answers: { estado: 'pendiente' } },
		{ title: 'listo', answers: { estado: 'listo', username: 'juan' } }
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /pareos/:codigo.
 * Mount it with `app.route('/', estadoPareo)`.
 */
export const estadoPareo = defineEndpoint(EstadoPareoContract, async (ctx, c) => {
	const code = String(ctx.params['codigo']);
	const [row] = await orm().select().from(pareos).where(eq(pareos.codigo, code)).limit(1);
	if (!row) throw or404(null);
	if (row.expiraEn.getTime() < Date.now() && row.estado === 'pendiente') {
		return { estado: 'vencido' };
	}
	if (row.estado !== 'autorizado' || !row.personaId) return { estado: 'pendiente' };

	// Un solo uso: se consume antes de emitir, así dos consultas no abren dos sesiones.
	const [tomado] = await orm()
		.update(pareos)
		.set({ estado: 'consumido' })
		.where(and(eq(pareos.id, row.id), eq(pareos.estado, 'autorizado')))
		.returning({ personaId: pareos.personaId });
	if (!tomado?.personaId) return { estado: 'pendiente' };

	const [quien] = await orm().select({ username: users.username }).from(users).where(eq(users.id, tomado.personaId)).limit(1);
	const issued = await emit({
		userId: tomado.personaId,
		kind: 'session',
		ttlSecs: SESSION_HOURS * 60 * 60,
		ip: ipOf(c),
		userAgent: c.req.header('user-agent') ?? null,
		persistente: false
	});
	setSessionCookie(c, issued.raw, false);
	log.info(JSON.stringify({ evento: 'sesión por QR', userId: tomado.personaId }));
	return { estado: 'listo', username: quien?.username ?? null };
});

/** Contrato: el dispositivo con sesión autoriza el pedido. */
export const AutorizarPareoContract = {
	path: '/pareos/:codigo/autorizar',
	method: 'POST',
	summary: 'Authorise a pairing from an already signed-in device.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ codigo: EntradaPareo }) }],
	examples: [{ title: 'autorizado', answers: { autorizado: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /pareos/:codigo/autorizar.
 * Mount it with `app.route('/', autorizarPareo)`.
 */
export const autorizarPareo = defineEndpoint(AutorizarPareoContract, async (ctx) => {
	if (!ctx.user) throw new Error('sin sesión: el guard ya lo resolvió');
	const code = String(ctx.params['codigo']);
	const [row] = await orm()
		.select()
		.from(pareos)
		.where(and(eq(pareos.codigo, code), eq(pareos.estado, 'pendiente'), isNull(pareos.personaId)))
		.limit(1);
	if (!row) throw or404(null);
	if (row.expiraEn.getTime() < Date.now()) return { autorizado: false, motivo: 'vencido' };
	await orm()
		.update(pareos)
		.set({ estado: 'autorizado', personaId: ctx.user.userId })
		.where(eq(pareos.id, row.id));
	return { autorizado: true };
});

/** Contrato: quién pide entrar (para mostrarlo en la pantalla de autorización). */
export const FichaPareoContract = {
	path: '/pareos/:codigo/vista',
	method: 'GET',
	summary: 'What the requesting browser looks like, for the authorising screen.',
	tags: ['auth'],
	guards: [enforceOrigin],
	I: [{ from: 'params', schema: v.object({ codigo: EntradaPareo }) }],
	examples: [{ title: 'pedido', answers: { estado: 'pendiente', agente: 'Chrome · Linux' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /pareos/:codigo/vista.
 * Mount it with `app.route('/', fichaPareo)`.
 */
export const fichaPareo = defineEndpoint(FichaPareoContract, async (ctx) => {
	const code = String(ctx.params['codigo']);
	const [row] = await orm()
		.select({ estado: pareos.estado, agente: pareos.agente, expiraEn: pareos.expiraEn })
		.from(pareos)
		.where(eq(pareos.codigo, code))
		.limit(1);
	if (!row) throw or404(null);
	const vencido = row.estado === 'pendiente' && row.expiraEn.getTime() < Date.now();
	return { estado: vencido ? 'vencido' : row.estado, agente: row.agente, };
});
