// TYPE: Functional
// ROLE: Servicio único de notificaciones (nadie inserta en la tabla a mano).
// RESPONSIBILITY: Notificar un evento con filtros y agrupación, y leer/marcar avisos propios.
// MAIN OPERATION: notificar inserta (o agrupa) salvo uno mismo/bloqueados/silenciados; falla si nada.

import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { notificaciones } from '../../schema.ts';

// Propósito: avisar una sola vez por evento y juntar los parecidos en la
// misma agrupa_clave. Si falla, el aviso no existe (el evento igual pasó).
// PRIV-02 NO existe: sin user_ajustes → se respeta solo si la tabla existe
// (comentario, no rama). MOD-02 NO existe: tipo moderacion se omite emitir.
// INFRA-02 NO existe: retención 90d la hará un job (pendiente).
export const TIPOS_NOTIF = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion',
	'datos_listos'
] as const;

export type TipoNotif = (typeof TIPOS_NOTIF)[number];

export interface NotificarInput {
	destinatario: string;
	tipo: TipoNotif;
	actor?: string | null;
	objetoTipo?: string | null;
	objetoId?: string | null;
	agrupaClave?: string | null;
}

export async function notificar(inp: NotificarInput): Promise<{ id: string } | null> {
	// No uno mismo.
	if (inp.actor && inp.actor === inp.destinatario) return null;
	// Bloqueados/silenciados en cualquier sentido no reciben ni provocan.
	const { bloqueadoEntre, silenciadosDe } = await import('./vinculos.ts');
	if (inp.actor) {
		if (await bloqueadoEntre(inp.destinatario, inp.actor)) return null;
		const sil = await silenciadosDe(inp.destinatario);
		if (sil.has(inp.actor)) return null;
	}
	// PRIV-01: no avisar sobre postas que el destinatario no puede ver.
	if (inp.objetoTipo === 'posta' && inp.objetoId) {
		try {
			const { postaDetallePorId } = await import('../postas/services/store.ts');
			const { puedeVer } = await import('../../api/visibility.ts');
			const r = await postaDetallePorId(inp.objetoId);
			if (!r) return null;
			const ok = await puedeVer(inp.destinatario, {
				authorId: (r as unknown as Record<string, string>).author_id,
				visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
				grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
				autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
				grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
			});
			if (!ok) return null;
		} catch { return null; }
	}
	// PRIV-02: respeta la preferencia de avisos del destinatario (false = no avisar).
	const { leerAjustes } = await import('../../api/modules/auth/settings.ts');
	try {
		const aj = await leerAjustes(inp.destinatario);
		if (aj.avisos[inp.tipo as keyof typeof aj.avisos] === false) return null;
	} catch { /* defaults = avisar */ }
	const clave = inp.agrupaClave ?? null;
	// Agrupación: si hay un aviso sin leer con la misma clave, no se duplica
	// (se deja el existente; el contador ya lo refleja).
	if (clave) {
		const prev = await orm()
			.select({ id: notificaciones.id })
			.from(notificaciones)
			.where(
				and(
					eq(notificaciones.userId, inp.destinatario),
					eq(notificaciones.agrupaClave, clave),
					isNull(notificaciones.leidaAt)
				)
			)
			.limit(1);
		if (prev[0]) return { id: prev[0].id };
	}
	const ins = await orm()
		.insert(notificaciones)
		.values({
			userId: inp.destinatario,
			tipo: inp.tipo,
			actorId: inp.actor ?? null,
			objetoTipo: inp.objetoTipo ?? null,
			objetoId: inp.objetoId ?? null,
			agrupaClave: clave
		})
		.returning({ id: notificaciones.id });
	const row = ins[0];
	// INFRA-04: tiempo real best-effort (nunca rompe el aviso).
	try {
		const { publicar } = await import('../eventos/eventos.ts');
		await publicar(inp.destinatario, { tipo: 'aviso', datos: { aviso_id: row?.id ?? null, tipo: inp.tipo, actor: inp.actor ?? null, objeto_tipo: inp.objetoTipo ?? null, objeto_id: inp.objetoId ?? null } });
	} catch { /* el aviso ya quedó */ }
	return row ? { id: row.id } : null;
}

export async function contarSinLeer(userId: string): Promise<number> {
	const r = await orm()
		.select({ n: count() })
		.from(notificaciones)
		.where(and(eq(notificaciones.userId, userId), isNull(notificaciones.leidaAt)));
	return Number(r[0]?.n ?? 0);
}

export async function listarNotifs(userId: string, limit: number, offset: number) {
	return orm()
		.select({
			id: notificaciones.id,
			tipo: notificaciones.tipo,
			actor_id: notificaciones.actorId,
			objeto_tipo: notificaciones.objetoTipo,
			objeto_id: notificaciones.objetoId,
			leida: notificaciones.leidaAt,
			created_at: notificaciones.createdAt
		})
		.from(notificaciones)
		.where(eq(notificaciones.userId, userId))
		.orderBy(desc(notificaciones.createdAt))
		.limit(limit)
		.offset(offset);
}
