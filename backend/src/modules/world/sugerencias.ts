// TYPE: Functional
// ROLE: Sugerencias del buscador del mapa en tres grupos.
// RESPONSIBILITY: Buscar por texto q en atributos, cuentas/grupos y postas con tope 4 por grupo.
// MAIN OPERATION: sugerenciasMapa(q, visorId) devuelve {atributos, cuentas, postas}.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { grupos, postas, userAtributos, users } from '../../schema.ts';

export interface SugerenciaAtributo { clave: string; valor: string }
export interface SugerenciaCuenta { tipo: 'usuario' | 'grupo'; nombre: string }
export interface SugerenciaPosta { id: string; titulo: string; ocupante: string }

export interface SugerenciasMapa {
	atributos: SugerenciaAtributo[];
	cuentas: SugerenciaCuenta[];
	postas: SugerenciaPosta[];
}

// Propósito: tres grupos de hasta 4 para el panel bajo el buscador.
// Qué falla si: q vacío o sin coincidencias. Efecto: grupos vacíos.
export async function sugerenciasMapa(qCrudo: string, visorId: string | null): Promise<SugerenciasMapa> {
	const q = qCrudo.trim().slice(0, 80);
	if (!q) return { atributos: [], cuentas: [], postas: [] };
	const patron = `%${q}%`;
	const coincide = (col: unknown) => sql`lower(${col as never}) LIKE lower(${patron})`;

	// Grupo 1: atributos visibles cuyo clave o valor matchea.
	const filasA = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.visible, true), eq(users.deleted, false), sql`(${coincide(userAtributos.clave)} OR ${coincide(userAtributos.valor)})`))
		.groupBy(userAtributos.clave, userAtributos.valor)
		.orderBy(userAtributos.clave, userAtributos.valor)
		.limit(4);
	const atributos = filasA.map((f) => ({ clave: f.clave, valor: f.valor }));

	// Grupo 2: cuentas y grupos por username/slug (máx 4 combinados).
	const filasU = await orm()
		.select({ username: users.username, id: users.id })
		.from(users)
		.where(and(eq(users.deleted, false), coincide(users.username)))
		.orderBy(users.username)
		.limit(4);
	const filasG = await orm()
		.select({ slug: grupos.slug })
		.from(grupos)
		.where(and(eq(grupos.deleted, false), coincide(grupos.slug)))
		.orderBy(grupos.slug)
		.limit(4);
	let cuentas: SugerenciaCuenta[] = [
		...filasU.map((f) => ({ tipo: 'usuario' as const, nombre: f.username, id: f.id })),
		...filasG.map((f) => ({ tipo: 'grupo' as const, nombre: f.slug, id: null as string | null }))
	]
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.slice(0, 4);
	// Respeta bloqueos y aparece_en_busqueda=false (solo usuarios; grupos siempre visibles).
	try {
		const ids = filasU.map((f) => f.id);
		const { leerAjustesDe } = await import('../../api/modules/auth/settings.ts');
		const ajm = ids.length > 0 ? await leerAjustesDe(ids) : new Map();
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		const porId = new Map(filasU.map((f) => [f.id, f.username]));
		let bloqueados = new Set<string>();
		if (visorId) {
			const { bloqueadoEntre } = await import('../social/vinculos.ts');
			for (const f of filasU) {
				if (await bloqueadoEntre(visorId, f.id)) bloqueados.add(f.id);
			}
		}
		cuentas = cuentas.filter((c) => {
			if (c.tipo === 'grupo') return c.nombre.toLowerCase().includes(q.toLowerCase());
			const id = [...porId.entries()].find(([, n]) => n === c.nombre)?.[0];
			if (!id) return true;
			if (fuera.has(id) && id !== visorId) return false;
			if (bloqueados.has(id)) return false;
			return true;
		});
	} catch { /* sin ajustes = aparece */ }
	cuentas = cuentas.map(({ tipo, nombre }) => ({ tipo, nombre }));

	// Grupo 3: postas por título (máx 4; solo no borradas).
	const filasP = await orm()
		.select({ id: postas.id, titulo: postas.titulo, authorUsername: users.username, authorId: postas.authorId })
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.where(and(eq(postas.deleted, false), eq(users.deleted, false), coincide(postas.titulo)))
		.orderBy(postas.titulo)
		.limit(4);
	// Filtra postas de autores fuera de búsqueda (salvo propias).
	try {
		const { leerAjustesDe } = await import('../../api/modules/auth/settings.ts');
		const ajm = await leerAjustesDe([...new Set(filasP.map((f) => f.authorId))]);
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		var postasFiltradas = filasP.filter((f) => !fuera.has(f.authorId) || f.authorId === visorId);
	} catch {
		var postasFiltradas = filasP;
	}
	const postasOut = postasFiltradas.slice(0, 4).map((f) => ({ id: f.id, titulo: f.titulo, ocupante: f.authorUsername }));

	return { atributos, cuentas, postas: postasOut };
}
