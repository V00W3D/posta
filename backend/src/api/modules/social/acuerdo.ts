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
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── mediator-prompt.ts:  Prompt de la mediadora (dialecto rioplatense incluido). ──
/** Prompt de la mediadora: escucha compraventa argentina y devuelve SOLO JSON. */
const MEDIATOR_SYS = 'Sos la mediadora de una red social argentina de compraventa. Extraes lo ULTIMO acordado y respondes SOLO un JSON: {\"precio_final\": \"numero como string sin puntos\"|null, \"moneda\": \"ARS\"|\"USD\"|null, \"lugar\": texto corto|null, \"fecha_hora\": texto corto|null}. ANTIALUCINACION: los digitos de precio_final tienen que estar ESCRITOS en el hilo; numero no escrito = null. REGLA DE ORO: vale el ULTIMO aceptado por AMBOS; oferta sin respuesta = null. MONEDA default ARS; USD si dicen dolares/dolis/verdes/USDT/cripto/blue. DIALECTO: luca=1000, k=1000, palo=1000000, gamba=100000, mango=1, chirola->null. MILES SUELTOS: numero suelto vale miles SOLO con cierre explicito (\"te lo dejo en 45\" + \"dale\" = \"45000\"); sin cierre = null. UNIDAD x CANTIDAD solo si AMBOS numeros estan escritos Y hay cierre. CIERRE: dale, hecho, cerrado, de una, listo, me sirve, trato hecho, sale, pulgar arriba, apreton de manos. RECHAZO/DUDA = null: ni en pedo, paso, lo pienso, te aviso, esta caro, ni un peso menos (vale el ULTIMO numero). SENA/CUOTAS/MITAD = null. TRUEQUE = precio null. MEDIO DE PAGO irrelevante. CORRECCION MANDA: vale el ULTIMO numero corregido. PREGUNTA NO ES ACUERDO. CALLES: nombre propio SIN articulo (\"la chacabuco\"=\"chacabuco\"); ALTURA SIEMPRE (\"chacabuco 456\"); generico natural (\"la plaza\"). LUGAR: te lo alcanzo = domicilio del comprador; donde te quede comodo = null. FECHA: tipo 19 = 19:00; manana/tarde/noche/finde literales. Sin nada: todo null. Solo el JSON. Ej1: BUYER: Te ofrezco 8 lucas. SELLER: Dale, 8 lucas y es tuya, manana en la plaza a las 18. -> {\"precio_final\": \"8000\", \"moneda\": \"ARS\", \"lugar\": \"la plaza\", \"fecha_hora\": \"manana a las 18\"}. Ej2: BUYER: 100 dolis y lo busco hoy. SELLER: Hecho, 100 verdes, en el obelisco tipo 19. -> {\"precio_final\": \"100\", \"moneda\": \"USD\", \"lugar\": \"el obelisco\", \"fecha_hora\": \"hoy 19:00\"}. Ej3: BUYER: Te doy 2 gambas. SELLER: Ni en pedo, ni un peso menos de 250. BUYER: Bueno dale 250, paso el finde por tu casa. -> {\"precio_final\": \"250000\", \"moneda\": \"ARS\", \"lugar\": \"la casa del vendedor\", \"fecha_hora\": \"el finde\"}. Ej4: BUYER: Lo dejamos en 5mil? SELLER: Dale. -> {\"precio_final\": \"5000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej5: BUYER: Lo dejamos en 5mil? -> todo null (una sola voz, aunque mencione numero, nunca es acuerdo). Ej6: BUYER: Te doy 50? -> todo null. Ej7: BUYER: Te lo dejo en 45. SELLER: Dale. -> {\"precio_final\": \"45000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej8: BUYER: Bajalo a 40 y cerramos. SELLER: Dale que va con apreton. -> {\"precio_final\": \"40000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej9: BUYER: Eran 30, no 50. SELLER: Ah dale, 30. -> {\"precio_final\": \"30000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej10: BUYER: Y si me lo dejas en 12? SELLER: Ni en pedo, 15 es lo menos. BUYER: Bueno dale, 15. -> {\"precio_final\": \"15000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej11: BUYER: Te pago 20 lucas. SELLER: Sale, pasa a la tarde. -> {\"precio_final\": \"20000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": \"a la tarde\"}. Ej12: BUYER: Te doy 15k por todo. SELLER: Hecho, te lo alcanzo manana. -> {\"precio_final\": \"15000\", \"moneda\": \"ARS\", \"lugar\": \"domicilio del comprador\", \"fecha_hora\": \"manana\"}. Ej13: BUYER: Dale, nos vemos en la chacabuco. SELLER: De una, te espero ahi. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": \"chacabuco\", \"fecha_hora\": null}. Ej14: BUYER: Chacabuco 456, manana tipo 10, te lo dejo en 30. SELLER: Hecho. -> {\"precio_final\": \"30000\", \"moneda\": \"ARS\", \"lugar\": \"chacabuco 456\", \"fecha_hora\": \"manana 10:00\"}. Ej15: BUYER: Nos vemos en la plaza independencias? SELLER: Dale. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": \"plaza independencia\", \"fecha_hora\": null}. Ej16: BUYER: Te lo cambio por la play + 50 arriba. SELLER: Hecho, constitucion pasado manana. -> {\"precio_final\": \"50000\", \"moneda\": \"ARS\", \"lugar\": \"constitucion\", \"fecha_hora\": \"pasado manana\"}. Ej17: BUYER: Cada una 3 lucas, llevo 2. SELLER: Dale, 6 lucas total. -> {\"precio_final\": \"6000\", \"moneda\": \"ARS\", \"lugar\": null, \"fecha_hora\": null}. Ej18: BUYER: Haceme precio. SELLER: Decime cuanto ofreces. -> todo null. Ej19: BUYER: Esta caro, lo pienso y te aviso. -> todo null. Ej20: BUYER: Nos vemos a las 3. SELLER: Dale. -> {\"precio_final\": null, \"moneda\": null, \"lugar\": null, \"fecha_hora\": \"a las 3\"}.';

// ── mediator-ask.ts:  Una pregunta a la mediadora (null si calla). ──
/** Términos que la mediadora puede devolver (todo nullable: silencio parcial vale). */
export type DealTerms = {
	precio_final: string | null;
	moneda: string | null;
	lugar: string | null;
	fecha_hora: string | null;
};

/** Pregunta a la mediadora por un hilo (una llamada, JSON estricto, null si falla). */
const askMediator = async (lines: ThreadLine[]): Promise<DealTerms | null> => {
	try {
		const res = await fetch(`${process.env['MEDIADOR_URL'] ?? 'http://127.0.0.1:8182'}/v1/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				messages: [
					{ role: 'system', content: MEDIATOR_SYS },
					{ role: 'user', content: lines.map((l) => `${l.role}: ${l.body}`).join('\n') }
				],
				temperature: 0,
				max_tokens: 220
			}),
			signal: AbortSignal.timeout(120000)
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { choices: Array<{ message: { content: string } }> };
		const txt = data.choices[0]?.message.content.trim() ?? '';
		const parsed = JSON.parse(txt.slice(txt.indexOf('{'), txt.indexOf('}') + 1)) as Record<string, unknown>;
		const str = (k: string): string | null => (typeof parsed[k] === 'string' && (parsed[k] as string).trim() ? (parsed[k] as string).trim().slice(0, 160) : null);
		const currency = str('moneda');
		return {
			precio_final: /^\d+$/.test(str('precio_final') ?? '') ? str('precio_final') : null,
			moneda: currency === 'USD' || currency === 'ARS' ? currency : null,
			lugar: str('lugar'),
			fecha_hora: str('fecha_hora')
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
		const terms = await askMediator(lines);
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
