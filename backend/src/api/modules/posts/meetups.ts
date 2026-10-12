// TYPE: Functional
// ROLE: Encuentros y adhesiones: juntadas detectadas y verbos de canal.
// RESPONSIBILITY: Detección de juntadas, fijar encuentro, adherir y salir.
// DEFINES: ver marcadores por bloque.
import { MeetupInput, RESPONSE_TYPES, isCanalVerb, isResponseAmount, isResponseType } from '../../../contracts/index.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { groupKey, notify } from '../social/notifications.ts';
import { blockedBetween } from '../social/blocks.ts';
import { activePostById } from './reading.ts';
import { setMeetupRow } from './messages.ts';
import { respond, unrespond } from './reactions.ts';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── meetup-detect.ts:  Detección de juntadas en texto (pura, sin IO). ──
/** Detección de juntada (fecha/lugar extraídos). */
export type Detection = {
	type: string;
	resumen: string;
	accion: string;
}

const stripAccents = (s: string): string => {
	return s
		.toLowerCase()
		.replace(/[áàäâ]/g, 'a')
		.replace(/[éèëê]/g, 'e')
		.replace(/[íìïî]/g, 'i')
		.replace(/[óòöô]/g, 'o')
		.replace(/[úùüû]/g, 'u')
		.replace(/ñ/g, 'n');
}

const tiene = (norm: string, keys: string[]): boolean => keys.some((k) => norm.includes(k));

const extractAfter = (norm: string, keys: string[]): string | null => {
	for (const k of keys) {
		const pos = norm.indexOf(k);
		if (pos >= 0) {
			const resto = norm
				.slice(pos + k.length)
				.trim()
				.replace(/^[:\- ]+/, '')
				.trim();
			if (resto) return resto.slice(0, 80).trim();
		}
	}
	return null;
}

const hasTime = (norm: string): boolean =>
	/\d{1,2}:\d{2}/.test(norm) ||
	/\b\d{1,2}\s?hs?\b/.test(norm) ||
	tiene(norm, ['a las ']);

const hasDay = (norm: string): boolean =>
	tiene(norm, ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'manana', 'pasado manana', 'hoy']);

const hasPlace = (norm: string): boolean =>
	tiene(norm, ['plaza', 'parque', 'esquina', 'estacion', 'shopping', 'bar ', 'cafe', 'local', 'puerta', 'entrada', 'salida', 'casa', 'laburo', 'trabajo', 'facultad', 'escuela', 'colegio', 'club', 'cancha', 'iglesia', 'plazoleta', 'avenida', 'av ', 'calle ']);

/** Lee un mensaje y propone detecciones (vacío si no ve nada). */
export const readMessage = (cuerpo: string): Detection[] => {
	const norm = stripAccents(cuerpo);
	const out: Detection[] = [];
	if (tiene(norm, ['no puedo', 'cancelo', 'cancela', 'no voy', 'no va a poder', 'se suspende'])) {
		out.push({
			type: 'cancelacion',
			resumen: 'la otra persona avisa que no puede',
			accion: 'registrar_cancelacion'
		});
	}
	if (
		tiene(norm, [
			'nos vemos',
			'manana',
			'hora',
			'lugar',
			'en punto',
			'a las',
			'paso a buscar',
			'te espero'
		]) ||
		(hasTime(norm) && (hasDay(norm) || hasPlace(norm)))
	) {
		const detalle = extractAfter(norm, ['nos vemos en ', 'nos vemos ', 'en ', 'a las ']);
		out.push({
			type: 'acuerdo',
			resumen: detalle ? `acuerdo: ${detalle}` : 'acuerdo de encuentro',
			accion: 'fijar_encuentro'
		});
	}
	if (
		tiene(norm, [
			'gracias',
			'me llego',
			'entregado',
			'listo',
			'recibido',
			'ya lo tengo',
			'todo bien'
		])
	) {
		out.push({
			type: 'entrega',
			resumen: 'la otra persona confirma la entrega',
			accion: 'proponer_cierre'
		});
	}
	return out;
}

// ── set-meetup.ts:  Endpoint POST /posts/:id/encuentro (sets the meetup, members only). ──
/**
 * The contract removes all doubt: session write, members only, answers 201
 * with date+attribute items and a record left in the chat by the service.
 */
export const SetMeetupContract = {
	path: '/postas/:id/encuentro',
	method: 'PUT',
	summary: 'Set the meetup of a posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: MeetupInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Fijado',
	},
	examples: [
		{
			title: 'plaza meetup',
			sends: { lugar: 'Plaza San Martín', cuando: '2030-05-01T15:00:00.000Z' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/encuentro.
 * Mount it with `app.route('/', setMeetup)`.
 */
export const setMeetup = defineEndpoint(SetMeetupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await setMeetupRow(
		ctx.user.userId,
		String(ctx.params['id']),
		ctx.body['lugar'] as string,
		ctx.body['cuando'] as string
	);
	return { status: 201, body: out };
});

// ── join-post.ts:  Endpoint POST /posts/:id/adherir (joins with a channel verb). ──
/**
 * The contract removes all doubt: session write with follow quota, verb must
 * fit the channel, amount only rides along with `ofrecer`, idempotent
 * (201 new, 200 already joined), blocked authors hide as 404.
 */
/** Símbolo exportado `JoinPostContract`. */
export const JoinPostContract = {
	path: '/postas/:id/adhesiones/:tipo',
	method: 'PUT',
	summary: 'Join a posta with a channel verb.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()), tipo: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ monto: v.optional(v.unknown()) }) }
	],
	O: v.looseObject({ adherida: v.boolean(), tipo: v.string() }),
	outcomes: {
		200: 'Ya adherida',
		201: 'Adherida',
	},
	examples: [
		{
			title: 'join as helper',
			sends: { tipo: 'ayudar' },
			answers: { adherida: true, tipo: 'ayudar' },
		}
	]
} satisfies Contract;

/** An amount only counts when it carries visible digits. */
const hasAmount = (monto: unknown): boolean =>
	monto !== undefined && monto !== null && String(monto).trim() !== '';

/**
 * Ready Hono app answering POST /posts/:id/adherir.
 * Mount it with `app.route('/', joinPost)`.
 */
export const joinPost = defineEndpoint(JoinPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const type = String(ctx.params['tipo']);
	const monto = ctx.body['monto'];
	if (!isResponseType(type))
		throw new HTTPException(400, { message: `Datos inválidos: tipo vale ${RESPONSE_TYPES.join(', ')}` });
	const me = ctx.user.userId;
	const activa = await activePostById(String(ctx.params['id']));
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	if (!isCanalVerb(activa.canal, type))
		throw new HTTPException(400, { message: `Datos inválidos: tipo no vale para el canal ${activa.canal}` });
	if (type !== 'ofrecer' && hasAmount(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto solo vale con ofrecer' });
	if (!isResponseAmount(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto decimal positivo de hasta 2 decimales' });
	if (activa.author_id !== me && (await blockedBetween(me, activa.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const nuevo = await respond(me, id, type, monto);
	if (nuevo && activa.author_id !== me) {
		try {
			await notify({
				destinatario: activa.author_id,
				type: 'adhesion',
				actor: me,
				objectType: 'posta',
				objectId: id,
				agrupaKey: groupKey('adhesion', id)
			});
		} catch {
			// The join already landed; a missed bell never undoes it.
		}
	}
	return { status: nuevo ? 201 : 200, body: { adherida: true, tipo: type } };
});

// ── leave-join.ts:  Endpoint DELETE /posts/:id/adherir/:tipo (leaves a join). ──
/**
 * The contract removes all doubt: session write, always 204 idempotent,
 * malformed ids are 404 without oracle.
 */
export const LeaveJoinContract = {
	path: '/postas/:id/adhesiones/:tipo',
	method: 'DELETE',
	summary: 'Leave a posta join.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), tipo: v.pipe(v.string(), v.minLength(1)) })
		}
	],
	outcomes: { 204: 'Quitada' },
	examples: [{ title: 'leave join', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id/adherir/:tipo.
 * Mount it with `app.route('/', leaveJoin)`.
 */
export const leaveJoin = defineEndpoint(LeaveJoinContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unrespond(ctx.user.userId, String(ctx.params['id']), String(ctx.params['tipo']));
	return { status: 204 };
});
