// TYPE: Functional
// ROLE: Mediadora de acuerdos: la IA que escucha el regateo y anota términos.
// RESPONSIBILITY: Extraer precio_final/moneda/lugar/fecha_hora del hilo por MD,
// guardar clave:valor y avisar a ambos por el hub. Instancia separada de Laya
// (MEDIADOR_URL, no LAYA_URL) y del juez (JUEZ_URL).
// DEFINES: ver marcadores por bloque.
import { publish } from '../events/socket.ts';
import { orm } from '../../../db.ts';
import { conversations, dealTerms } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { ThreadLine, loadThread } from '../posts/verdict.ts';
import { placeOf } from '../posts/base.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── mediator-prompt.ts:  Prompt de la mediadora (dialecto rioplatense incluido). ──
/** Prompt de la mediadora: escucha compraventa argentina y devuelve SOLO JSON. */
const MEDIATOR_SYS = 'Mediadora argentina. SOLO JSON: {\"precio_final\"|null, \"moneda\":ARS|USD|null, \"lugar\"|null, \"fecha_hora\"|null, \"pago\":efectivo|transferencia|cripto|null, \"sena_monto\"|null, \"cuotas\"|null, \"fecha_iso\"|null}. ESCRITO o null: el numero sale de lo escrito via reglas, jamas inventado. Vale lo aceptado por AMBOS; sin respuesta=null. DUDA sin cierre bilateral lleva "?" y el cierre la QUITA. ARS default; USD solo si lo dicen. luca/k=1000, palo=1M, gamba=100k, mango=1, chirola->null. SUELTO CON CIERRE = N mas tres ceros (45+dale=45000, 50+dale=50000, 100+dale=100000); sin cierre=null; UNA SOLA VOZ siempre null. UnidadxCantidad con ambos numeros y cierre. CIERRE: dale/hecho/cerrado/listo/sale/pulgar/apreton. RECHAZO/DUDA/SENA-CUOTAS-MITAD sin numero/TRUEQUE=null. PAGO literal; billeteras=transferencia; tarjeta/cripto=cripto; mezcla=null. SENA monto escrito. CUOTAS cantidad, precio=TOTAL. CALLES sin articulo y con altura; generico natural; te lo alcanzo=domicilio comprador. ZONA: interpreta calles dentro de la ZONA DE LA PUBLICACION (si la hay). tipo 19=19:00. FECHA_ISO: si la fecha es concreta, ISO con -03:00 (ej manana a las 18 un 17/10 = 2026-10-18T18:00-03:00); si es vaga, null. Sin nada: todo null. Ej1: B: 8 lucas. S: Dale, 8, plaza 18hs. -> {\"precio_final\": \"8000\", \"moneda\": \"ARS\", \"lugar\": \"la plaza\", \"fecha_hora\": \"manana a las 18\", \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej2: B: 100 dolis MP. S: Hecho. -> {\"precio_final\": \"100\", \"moneda\": \"USD\", \"lugar\": null, \"fecha_hora\": null, \"pago\": \"transferencia\", \"sena_monto\": null, \"cuotas\": null}. Ej3: B: 2 gambas. S: Menos de 250 no. B: Dale 250, finde tu casa. -> {\"precio_final\": \"250000\", \"moneda\": \"ARS\", \"lugar\": \"la casa del vendedor\", \"fecha_hora\": \"el finde\", \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej4: B: 50mil en transferencia? -> {\"precio_final\": \"50000?\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": \"transferencia?\", \"sena_monto\": null, \"cuotas\": null}. Ej5: B: 50 en transferencia. S: Hecho. -> {\"precio_final\": \"50000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": \"transferencia\", \"sena_monto\": null, \"cuotas\": null}. Ej6: B: Te doy 50? -> todo null. Ej7: B: Te lo dejo en 50. S: Dale. -> {\"precio_final\": \"50000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej8: B: 100. S: Dale. -> {\"precio_final\": \"100000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej9: B: 5 de sena, resto efectivo. S: Dale. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": null, \"fecha_hora\": null, \"pago\": \"efectivo\", \"sena_monto\": \"5000\", \"cuotas\": null}. Ej10: B: En 3 cuotas? S: Dale. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": \"3?\"}. Ej11: B: 30 en 3 cuotas. S: Hecho. -> {\"precio_final\": \"30000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": \"3\"}. Ej12: B: USDT. S: Dale. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": null, \"fecha_hora\": null, \"pago\": \"cripto\", \"sena_monto\": null, \"cuotas\": null}. Ej13: B: Mitad efectivo mitad MP. S: Bueno. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej14: B: 5mil? S: Dale. -> {\"precio_final\": \"5000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej15: B: 5mil? -> todo null (una sola voz nunca es acuerdo). Ej16: B: Eran 30, no 50. S: Dale, 30. -> {\"precio_final\": \"30000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej17: B: Chacabuco? S: De una. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": \"chacabuco\", \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej18: B: Chacabuco 456, 30. S: Hecho. -> {\"precio_final\": \"30000\", \"moneda\": \"ARS\", \"lugar\": \"chacabuco 456\", \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej19: B: Play + 50. S: Constitucion manana. -> {\"precio_final\": \"50000\", \"moneda\": \"ARS\", \"lugar\": \"constitucion\", \"fecha_hora\": \"manana\", \"pago\": null, \"sena_monto\": null, \"cuotas\": null}. Ej20: B: 3 lucas c/u, 2. S: 6 total. -> {\"precio_final\": \"6000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null, \"pago\": null, \"sena_monto\": null, \"cuotas\": null}.';

// ── mediator-ask.ts:  Una pregunta a la mediadora (null si calla). ──
/** Términos que la mediadora puede devolver (todo nullable: silencio parcial vale).
 * Los valores pueden traer "?" final = dudoso hasta cierre bilateral. */
export type DealTerms = {
	precio_final: string | null;
	moneda: string | null;
	lugar: string | null;
	fecha_hora: string | null;
	pago: string | null;
	sena_monto: string | null;
	cuotas: string | null;
	fecha_iso: string | null;
};

/** Pregunta a la mediadora por un hilo (una llamada, JSON estricto, null si falla). */
const askMediator = async (lines: ThreadLine[], zone?: string | null): Promise<DealTerms | null> => {
	try {
		const res = await fetch(`${process.env['MEDIADOR_URL'] ?? 'http://127.0.0.1:8182'}/v1/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				messages: [
					{ role: 'system', content: MEDIATOR_SYS },
					{ role: 'user', content: (zone ? `ZONA DE LA PUBLICACION: ${zone}. ` : '') + lines.map((l) => `${l.role}: ${l.body}`).join('\n') }
				],
				temperature: 0,
				max_tokens: 120
			}),
			signal: AbortSignal.timeout(120000)
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { choices: Array<{ message: { content: string } }> };
		const txt = data.choices[0]?.message.content.trim() ?? '';
		const parsed = JSON.parse(txt.slice(txt.indexOf('{'), txt.indexOf('}') + 1)) as Record<string, unknown>;
		const str = (k: string): string | null => (typeof parsed[k] === 'string' && (parsed[k] as string).trim() ? (parsed[k] as string).trim().slice(0, 160) : null);
		const currency = str('moneda');
		const num = (v: string | null): string | null =>
			v && /^\d+\??$/.test(v) ? v : null;
		const payRaw = str('pago');
		const doubt = payRaw?.endsWith('?') ?? false;
		const pay = doubt ? (payRaw as string).slice(0, -1) : payRaw;
		const payOk = pay === 'efectivo' || pay === 'transferencia' || pay === 'cripto' ? pay + (doubt ? '?' : '') : null;
		return {
			precio_final: num(str('precio_final')),
			moneda: currency === 'USD' || currency === 'ARS' ? currency : null,
			lugar: str('lugar'),
			fecha_hora: str('fecha_hora'),
			pago: payOk,
			sena_monto: num(str('sena_monto')),
			cuotas: num(str('cuotas')),
			fecha_iso: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(-03:00)?$/.test(str('fecha_iso') ?? '') ? str('fecha_iso') : null
		};
	} catch { return null; }
};

// ── deal-touch.ts:  Tras cada directo: la mediadora escucha y anota. ──
/** Guarda un término si cambió (upsert por conversación+clave). */
const saveTerm = async (conversationId: string, key: string, value: string): Promise<boolean> => {
	const prev = await orm().select({ value: dealTerms.value }).from(dealTerms).where(and(eq(dealTerms.conversationId, conversationId), eq(dealTerms.key, key))).limit(1);
	if (prev[0]?.value === value) return false;
	await orm().insert(dealTerms).values({ conversationId, key, value, updatedAt: new Date() }).onConflictDoUpdate({ target: [dealTerms.conversationId, dealTerms.key], set: { value, updatedAt: new Date() } });
	return true;
};

/** Zona del propósito para desambiguar calles (leída de la posta, no del hilo).
 * @param conversationId Conversación; @returns "provincia, país" o null. */
export const dealZone = async (conversationId: string): Promise<string | null> => {
	try {
		const f = await orm().select({ postId: conversations.postId }).from(conversations).where(eq(conversations.id, conversationId)).limit(1);
		const postId = f[0]?.postId;
		if (!postId) return null;
		const zone = await placeOf(postId);
		return zone || null;
	} catch {
		return null;
	}
};

/** Lee los términos guardados de una conversación (clave:valor plano). */
export const readTerms = async (conversationId: string): Promise<Record<string, string>> => {
	const rows = await orm().select({ key: dealTerms.key, value: dealTerms.value }).from(dealTerms).where(eq(dealTerms.conversationId, conversationId));
	const out: Record<string, string> = {};
	for (const r of rows) out[r.key] = r.value;
	return out;
};

/**
 * Símbolo exportado `touchAcuerdo`. La mediadora ve el hilo y anota términos;
 * si algo cambió, avisa a ambos por el hub. Best-effort: nunca rompe el envío.
 */
export const touchAcuerdo = async (conversationId: string): Promise<void> => {
	try {
		const { lines } = await loadThread(conversationId);
		if (lines.length === 0) return;
		// Una sola voz nunca es acuerdo bilateral: ni se pregunta.
		if (lines.length < 2) return;
		const terms = await askMediator(lines.slice(-12), await dealZone(conversationId));
		if (!terms) return;
		const entries = Object.entries(terms).filter(([, val]) => val !== null) as Array<[string, string]>;
		if (entries.length === 0) return;
		let changed = false;
		for (const [key, value] of entries) {
			if (await saveTerm(conversationId, key, value)) changed = true;
		}
		if (!changed) return;
		const conv = await orm().select({ aId: conversations.aId, bId: conversations.bId }).from(conversations).where(eq(conversations.id, conversationId)).limit(1);
		if (!conv[0]) return;
		const snapshot = await readTerms(conversationId);
		for (const userId of [conv[0].aId, conv[0].bId]) {
			try {
				await publish(userId, { type: 'acuerdo', datos: { conversacion_id: conversationId, terminos: snapshot } });
			} catch { /* un lado sordo no calla al otro */ }
		}
	} catch {
		// La mediadora callada no frena el chat.
	}
};

// ── get-deal.ts:  Endpoint GET /conversaciones/:id/acuerdo (términos actuales). ──
/**
 * The contract removes all doubt: session read, member only, answers 200
 * with the plain key:value snapshot (empty object when nothing agreed yet).
 */
export const GetDealContract = {
	path: '/conversaciones/:id/acuerdo',
	method: 'GET',
	summary: 'Current mediated deal terms of a conversation.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }
	],
	O: v.looseObject({}),
	outcomes: {
		200: 'Términos actuales',
		403: 'No miembro',
		404: 'Sin chat'
	},
	examples: [{ title: 'acuerdo', answers: { precio_final: '8000', moneda: 'ARS', lugar: 'la plaza', fecha_hora: 'manana a las 18' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /conversaciones/:id/acuerdo.
 * Mount it with `app.route('/', getDeal)`.
 */
export const getDeal = defineEndpoint(GetDealContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const conv = await orm().select({ aId: conversations.aId, bId: conversations.bId }).from(conversations).where(eq(conversations.id, id)).limit(1);
	if (!conv[0]) throw new HTTPException(404, { message: 'No encontrado' });
	if (conv[0].aId !== ctx.user.userId && conv[0].bId !== ctx.user.userId) throw new HTTPException(403, { message: 'No miembro' });
	return { status: 200, body: await readTerms(id) };
});
