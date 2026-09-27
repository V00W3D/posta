// TYPE: Functional
// ROLE: Motor conversacional de borradores (sin LLM: reglas deterministas verbatim).
// RESPONSIBILITY: Detectar categoría/slots, preguntar lo que falta y publicar al completar, sin nada de HTTP.
// MAIN OPERATION: abrirBorrador, sumarTurno, publicarBorrador (idempotente) y descartarBorrador.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import {
	esquemaDe,
	crearPosta,
	postaActivaPorId,
	postaJson
} from '../../postas/services/store.ts';
import { postaBorradorMensajes, postaBorradores } from '../../../schema.ts';

export interface Estado {
	categoria: string;
	titulo: string;
	cuerpo: string;
	slots: Record<string, string>;
}

export interface Renglon {
	kind: string;
	key: string;
	label_es: string;
	required: boolean;
	hint?: string | null;
}

const minus = (s: string): string => s.toLowerCase();

export function detectarCategoria(texto: string): string {
	const t = minus(texto);
	const tiene = (ks: string[]): boolean => ks.some((k) => t.includes(k));
	if (
		tiene([
			'encontré',
			'encontre',
			'perdí',
			'perdi',
			'perdido',
			'encontrado',
			'extravié',
			'extravie',
			'llaves',
			'billetera',
			'documento'
		])
	)
		return 'objetos_perdidos';
	if (
		tiene([
			'cuidado',
			'corte',
			'cortado',
			'sin luz',
			'sin agua',
			'peligro',
			'roto',
			'alerta',
			'aviso'
		])
	)
		return 'alerta_reporte';
	if (
		tiene([
			'necesito',
			'ayuda',
			'dono',
			'donación',
			'donacion',
			'solidario',
			'colaboración',
			'colaboracion'
		])
	)
		return 'ayuda_mutua';
	if (
		tiene([
			'hago',
			'arreglo',
			'arreglos',
			'clases',
			'reparo',
			'servicio',
			'ofrezco clases',
			'presupuesto'
		])
	)
		return 'servicio';
	if (tiene(['vendo', 'vende', 'ofrezco', 'oferta', 'precio', 'compré', 'compre', 'venta']))
		return 'venta_oferta';
	if (tiene(['propongo', 'feria', 'reunión', 'reunion', 'juntada', 'encuentro', 'lugar', 'barrio']))
		return 'propuesta';
	return 'propuesta';
}

function numeroAntes(tramo: string): string | null {
	const rec = tramo.trimEnd();
	let n = '';
	for (let i = rec.length - 1; i >= 0; i--) {
		const ch = rec[i]!;
		if (/[0-9]/.test(ch)) n = ch + n;
		else if ((ch === '.' || ch === ',' || ch === ' ') && /[0-9]/.test(n)) n = ch + n;
		else break;
	}
	const dig = n.replace(/[^0-9]/g, '');
	return dig ? n.replace(/^[., ]+|[., ]+$/g, '') : null;
}

function numeroEn(tramo: string): string | null {
	let n = '';
	let empezo = false;
	for (const ch of tramo) {
		if (/[0-9]/.test(ch)) {
			n += ch;
			empezo = true;
		} else if (empezo && (ch === '.' || ch === ',')) n += ch;
		else if (empezo) break;
	}
	return n.replace(/[^0-9]/g, '') ? n.replace(/^[.,]+|[.,]+$/g, '') : null;
}

function extraerPrecio(t: string): string | null {
	for (const m of [
		'$',
		'precio',
		'pesos',
		'vale',
		'sale',
		'cuesta',
		'compré',
		'compre',
		'costó',
		'costo',
		'pagué',
		'pague'
	]) {
		const pos = t.indexOf(m);
		if (pos < 0) continue;
		return numeroAntes(t.slice(0, pos)) ?? numeroEn(t.slice(pos + m.length));
	}
	return null;
}

function extraerMoneda(t: string): string | null {
	if (['dólar', 'dolar', 'usd', 'u$s', 'us$'].some((k) => t.includes(k))) return 'USD';
	if (['pesos', 'ars', '$'].some((k) => t.includes(k))) return 'ARS';
	return null;
}

function extraerContacto(original: string, precio: string | undefined): string | null {
	const digPrecio = (precio ?? '').replace(/[^0-9]/g, '');
	for (const palabra of original.split(/\s+/)) {
		const limpia = palabra.replace(/^[.,;]+|[.,;]+$/g, '');
		if (limpia.startsWith('@') && limpia.length > 1) return limpia;
		if (limpia.includes('$') || limpia.includes('http') || /[a-zA-Z]/.test(limpia)) continue;
		const dig = limpia.replace(/[^0-9]/g, '');
		if (dig.length >= 7 && dig !== digPrecio) return limpia;
	}
	return null;
}

function extraerZona(original: string): string | null {
	const t = minus(original);
	let mejor: string | null = null;
	for (const m of ['zona ', 'barrio ', ' en ']) {
		const pos = t.indexOf(m);
		if (pos < 0) continue;
		const resto = original.slice(pos + m.length).trim();
		const fin = resto.search(/[,.;\n]/);
		const zona = (fin < 0 ? resto : resto.slice(0, fin)).trim();
		if (zona.length >= 2 && (!mejor || zona.length > mejor.length)) mejor = zona;
	}
	return mejor;
}

function extraerUrl(original: string): string | null {
	for (const p of original.split(/\s+/)) {
		const q = p.replace(/^[.,;()]+|[.,;()]+$/g, '');
		if (q.startsWith('http://') || q.startsWith('https://')) return q;
	}
	return null;
}

function extraerRubro(t: string, estado: Estado): string | null {
	if (estado.slots['rubro'] || !['servicio', 'lugares'].includes(estado.categoria)) return null;
	for (const m of ['hago ', 'arreglo ', 'arreglos ', 'clases de ', 'servicio de ']) {
		const pos = t.indexOf(m);
		if (pos < 0) continue;
		const resto = t.slice(pos + m.length).trim();
		const fin = resto.search(/[,.;\n]/);
		const rubro = (fin < 0 ? resto : resto.slice(0, fin)).trim();
		if (rubro.length >= 2) return rubro;
	}
	return null;
}

function extraerFecha(t: string): string | null {
	for (const m of ['para el ', 'el ']) {
		const pos = t.indexOf(m);
		if (pos < 0) continue;
		const resto = t.slice(pos + m.length).trim();
		const fin = resto.search(/[,.;\n]/);
		const f = (fin < 0 ? resto : resto.slice(0, fin)).trim();
		if (f.length >= 2) return f;
	}
	return null;
}

/** Junta slots verbatim del texto (sin corregir al vecino). */
export function juntarSlots(estado: Estado, texto: string): void {
	const t = minus(texto);
	const precio = extraerPrecio(t);
	if (precio) estado.slots['precio'] = precio;
	const moneda = extraerMoneda(t);
	if (moneda) estado.slots['moneda'] = moneda;
	if (t.includes('nuevo') || t.includes('nueva')) estado.slots['estado'] = 'nuevo';
	else if (t.includes('usado') || t.includes('usada')) estado.slots['estado'] = 'usado';
	const contacto = extraerContacto(texto, estado.slots['precio']);
	if (contacto) estado.slots['contacto'] = contacto;
	const zona = extraerZona(texto);
	if (zona) estado.slots['zona'] = zona;
	const url = extraerUrl(texto);
	if (url) estado.slots['foto'] = url;
	const rubro = extraerRubro(t, estado);
	if (rubro) estado.slots['rubro'] = rubro;
	const fecha = extraerFecha(t);
	if (fecha) estado.slots['fecha'] = fecha;
}

function sugerenciaCompra(texto: string, estado: Estado): string | null {
	const t = minus(texto);
	const esCompra = ['compré', 'compre', 'me costó', 'me costo', 'pagué', 'pague'].some((k) =>
		t.includes(k)
	);
	if (!esCompra) return null;
	const compra = extraerPrecio(t);
	if (!compra) return null;
	const usado = estado.slots['estado'] === 'usado' || t.includes('usado') || t.includes('usada');
	if (!usado) return null;
	const n = Number(compra.replace(/\./g, '').replace(',', '.'));
	if (!Number.isFinite(n)) return null;
	const sug = Math.round(n * 1.2);
	return `Si la compraste a ${compra} y está usada, con un +20% quedaría en ${sug}. ¿Te sirve ese precio? Decime moneda y estado.`;
}

export function faltante(estado: Estado, esquema: Renglon[]): string[] {
	const f: string[] = [];
	if ([...estado.titulo].length < 3) f.push('titulo');
	for (const r of esquema.filter((r) => r.required)) {
		if (!estado.slots[r.key]) f.push(r.key);
	}
	if (estado.categoria === 'venta_oferta' && !estado.slots['zona']) f.push('zona');
	return f;
}

function preguntaPor(clave: string): string {
	switch (clave) {
		case 'titulo':
			return 'Contame un poco más, con eso solo no armo el título.';
		case 'precio':
			return '¿A cuánto la vendés? Pasame el precio.';
		case 'moneda':
			return '¿En qué moneda? (pesos, dólares...)';
		case 'foto':
			return 'Pasame una foto (un link http...) o describila y la publicamos igual cuando me digas.';
		case 'contacto':
			return '¿Cómo te ubican? Pasame un teléfono o red.';
		case 'rubro':
			return '¿Qué rubro es? (ej. plomería, clases, arreglo)';
		case 'direccion':
			return '¿Dónde queda? Pasame la dirección o zona.';
		case 'zona':
			return '¿En qué zona es? Escribila como la conozcan en el barrio.';
		case 'fecha':
			return '¿Cuándo sería? Pasame la fecha si ya hay.';
		default:
			return `Pasame ${clave}.`;
	}
}

function responder(estado: Estado, texto: string, esquema: Renglon[]): string {
	let r = '';
	const sug = sugerenciaCompra(texto, estado);
	if (sug) r += sug + ' ';
	const f = faltante(estado, esquema);
	if (f.length === 0) r += 'Listo, ya está completa. Publicala cuando quieras.';
	else {
		r += preguntaPor(f[0]!);
		if (f.length > 1) r += ` (Después te pido: ${f.slice(1).join(',')}.)`;
	}
	return r;
}

function salida(
	id: string,
	respuesta: string,
	estado: Estado,
	esquema: Renglon[]
): Record<string, unknown> {
	const f = faltante(estado, esquema);
	return {
		borrador_id: id,
		respuesta,
		vista_previa: {
			titulo: estado.titulo,
			cuerpo: estado.cuerpo,
			categoria: estado.categoria,
			items: estado.slots,
			faltante: f
		},
		completa: f.length === 0
	};
}

async function leerEstado(userId: string, id: string): Promise<Estado> {
	const filas = await orm()
		.select({ contenido: sql<string>`${postaBorradores.contenido}::TEXT`.as('contenido') })
		.from(postaBorradores)
		.where(
			and(
				eq(postaBorradores.id, id),
				eq(postaBorradores.autorId, userId),
				eq(postaBorradores.estado, 'pendiente')
			)
		)
		.limit(1);
	const r = filas[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		return JSON.parse(r.contenido) as Estado;
	} catch {
		throw new HTTPException(500, { message: 'Error interno del servidor' });
	}
}

async function guardarMensajes(id: string, mensajes: Array<[string, string]>): Promise<void> {
	const maxFilas = await orm()
		.select({ maximo: sql<string>`COALESCE(MAX(${postaBorradorMensajes.position}), 0)`.as('maximo') })
		.from(postaBorradorMensajes)
		.where(eq(postaBorradorMensajes.borradorId, id));
	let pos = Number(maxFilas[0]?.maximo ?? 0);
	for (const [texto, rol] of mensajes) {
		pos += 1;
		await orm().insert(postaBorradorMensajes).values({
			borradorId: id,
			rol,
			contenido: texto,
			position: pos
		});
	}
}

// Abre un borrador con el primer texto; devuelve id y salida (201 + Location afuera).
export async function abrirBorrador(
	userId: string,
	textoRaw: string
): Promise<{ id: string; cuerpo: Record<string, unknown> }> {
	const texto = textoRaw.trim();
	if (!texto)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'el texto no puede estar vacío'
		});
	const estado: Estado = {
		categoria: detectarCategoria(texto),
		titulo: [...texto].slice(0, 120).join('').trim(),
		cuerpo: texto,
		slots: {}
	};
	juntarSlots(estado, texto);
	const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
	const respuesta = responder(estado, texto, esquema);
	const ins = await orm()
		.insert(postaBorradores)
		.values({
			autorId: userId,
			contenido: sql`(${JSON.stringify(estado)}::TEXT)::JSONB`
		} as never)
		.returning({ id: postaBorradores.id });
	const fila = ins[0];
	if (!fila) throw new HTTPException(500, { message: 'Error interno del servidor' });
	await guardarMensajes(fila.id, [
		[texto, 'usuario'],
		[respuesta, 'agente']
	]);
	return { id: fila.id, cuerpo: salida(fila.id, respuesta, estado, esquema) };
}

// Suma un turno; devuelve la salida actualizada.
export async function sumarTurno(
	userId: string,
	id: string,
	textoRaw: string
): Promise<Record<string, unknown>> {
	const texto = textoRaw.trim();
	if (!texto)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'el texto no puede estar vacío'
		});
	const estado = await leerEstado(userId, id);
	estado.cuerpo = estado.cuerpo ? `${estado.cuerpo}\n${texto}` : texto;
	juntarSlots(estado, texto);
	const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
	const respuesta = responder(estado, texto, esquema);
	await orm()
		.update(postaBorradores)
		.set({ contenido: sql`(${JSON.stringify(estado)}::TEXT)::JSONB` as never })
		.where(and(eq(postaBorradores.id, id), eq(postaBorradores.autorId, userId)));
	await guardarMensajes(id, [
		[texto, 'usuario'],
		[respuesta, 'agente']
	]);
	return salida(id, respuesta, estado, esquema);
}

// Publica el borrador completo; idempotente (republicar devuelve la misma posta).
export async function publicarBorrador(
	userId: string,
	id: string
): Promise<{ posta: Record<string, unknown>; location: string }> {
	const yaFilas = await orm()
		.select({ postaResultanteId: postaBorradores.postaResultanteId })
		.from(postaBorradores)
		.where(
			and(
				eq(postaBorradores.id, id),
				eq(postaBorradores.autorId, userId),
				eq(postaBorradores.estado, 'aprobado')
			)
		)
		.limit(1);
	const ya = yaFilas[0];
	if (ya?.postaResultanteId) {
		const p = await postaActivaPorId(ya.postaResultanteId);
		if (!p) throw new HTTPException(404, { message: 'No encontrado' });
		return { posta: postaJson(p), location: `/postas/${p.id}` };
	}
	const estado = await leerEstado(userId, id);
	const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
	const f = faltante(estado, esquema);
	if (f.length > 0)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + `al borrador le falta: ${f.join(', ')}`
		});
	const items = esquema.flatMap((r) => {
		const val = estado.slots[r.key];
		if (!val) return [];
		const data =
			r.kind === 'image'
				? { url: val }
				: r.kind === 'date'
					? { start: val }
					: r.kind === 'location'
						? { zone: val }
						: { key: r.key, value: val };
		return [{ kind: r.kind, label: r.label_es, data }];
	});
	if (estado.slots['estado']) {
		items.push({
			kind: 'attribute',
			label: 'Estado',
			data: { key: 'estado', value: estado.slots['estado'] }
		});
	}
	const posta = await crearPosta(userId, {
		categoria: estado.categoria,
		titulo: estado.titulo,
		cuerpo: estado.cuerpo,
		foto: estado.slots['foto'],
		zone: estado.slots['zona'] ?? estado.slots['direccion'],
		items
	});
	const pid = posta['id'] as string;
	const devueltas = await orm()
		.update(postaBorradores)
		.set({ estado: 'aprobado', postaResultanteId: pid })
		.where(
			and(
				eq(postaBorradores.id, id),
				eq(postaBorradores.autorId, userId),
				eq(postaBorradores.estado, 'pendiente')
			)
		)
		.returning({ id: postaBorradores.id });
	if (devueltas.length === 0) {
		const otraFilas = await orm()
			.select({ postaResultanteId: postaBorradores.postaResultanteId })
			.from(postaBorradores)
			.where(
				and(
					eq(postaBorradores.id, id),
					eq(postaBorradores.autorId, userId),
					eq(postaBorradores.estado, 'aprobado')
				)
			)
			.limit(1);
		const otra = otraFilas[0];
		if (otra?.postaResultanteId) {
			const p = await postaActivaPorId(otra.postaResultanteId);
			if (!p) throw new HTTPException(404, { message: 'No encontrado' });
			return { posta: postaJson(p), location: `/postas/${p.id}` };
		}
		throw new HTTPException(404, { message: 'No encontrado' });
	}
	console.info(JSON.stringify({ evento: 'borrador publicado', ...{ borradorId: id, postaId: pid } }));
	return { posta, location: `/postas/${pid}` };
}

// Descarta el borrador pendiente.
export async function descartarBorrador(
	userId: string,
	id: string
): Promise<{ borrador_id: string; estado: string }> {
	const devueltas = await orm()
		.update(postaBorradores)
		.set({ estado: 'descartado' })
		.where(
			and(
				eq(postaBorradores.id, id),
				eq(postaBorradores.autorId, userId),
				eq(postaBorradores.estado, 'pendiente')
			)
		)
		.returning({ id: postaBorradores.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	return { borrador_id: id, estado: 'descartado' };
}
