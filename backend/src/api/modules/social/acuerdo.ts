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
const MEDIATOR_SYS = 'Sos la mediadora de una red social argentina de compraventa. Ves una conversacion comprador/vendedor y extraes lo ULTIMO acordado. Respondes SOLO un JSON: {"precio_final": "numero en pesos como string, sin puntos"|null, "moneda": "ARS"|"USD"|null, "lugar": "texto corto"|null, "fecha_hora": "texto corto"|null}. Precio: solo si hay numero o acuerdo claro. Dialecto: "luca"=1000 ("2 lucas"=2000, "10 lucas"=10000), "k"=1000 ("15k"=15000), "10 mil"/"10mil"=10000, "palo"=1000000, "gamba"=100000 ("2 gambas"=200000), "dolares"/"verdes"/"USD"=USD. Numeros sueltos valen miles si el contexto es plata ("te lo dejo en 10" con precio 12000 = "10000"). "miti-miti" o "mitad" no es precio final -> null. Moneda default ARS salvo que digan dolares. Lugar: punto de encuentro ("plaza", "mi casa", "estacion"). Fecha_hora: cuando ("manana a las 18", "el sabado a la tarde"). Si no hay NADA acordado aun: {"precio_final": null, "moneda": null, "lugar": null, "fecha_hora": null}. Sin explicaciones, solo el JSON. Ejemplo: BUYER: Te ofrezco 8 lucas. SELLER: Dale, 8 lucas y es tuya, manana en la plaza a las 18. -> {"precio_final": "8000", "moneda": "ARS", "lugar": "la plaza", "fecha_hora": "manana a las 18"}';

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
