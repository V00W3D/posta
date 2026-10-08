// TYPE: Functional
// ROLE: Perfil público y reputación.
// RESPONSIBILITY: Proyección pública de usuarios y reputación por rubro.
// MAIN OPERATION: publicProfileOf, reputationOf.

import { eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { userNames, users } from '../../../schema/auth.ts';
import { visibleAttributesByUser } from './attributes.ts';
import { horarioValid } from './store-names.ts';

/** Perfil público de un usuario. */
export type PublicProfile = {
	user_id: string;
	username: string;
	nombre: string | null;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	alta: string | null;
	email_verificado: boolean;
	telefono_verificado: boolean;
	atributos: Array<{ clave: string; valor: string }>;
	n_seguidores?: number;
	n_seguidos?: number;
	reputacion?: Array<{ rubro: string; bien: number; mal: number }>;
}

// Propósito: única fuente del perfil público (perfil y listado).
// Busca case-insensitive, excluye borradas y jamás expone
// email/teléfono/sexo/ocultos. SOC-02: blockedBetween → 404 sin oráculo.
// PRIV-01: perfil no visible → 200 con locked ({privado:true}, sin foto/bio/atributos).
/**
 * Única fuente del perfil público (perfil y listado).
 * @param username Nombre buscado (case-insensitive).
 * @param viewerId Visor o null.
 * @returns Perfil público; si no visible, versión locked con privado:true.
 * @throws HTTPException 404 si no existe, está borrado o hay bloqueo.
 */
/** Símbolo exportado `publicProfileOf`. */
export const publicProfileOf = async (username: string, viewerId: string | null = null): Promise<PublicProfile & { privado?: boolean }> => {
	const db = orm();
	const u = await db
		.select({
			id: users.id,
			username: users.username,
			photoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			vemail: users.vemail,
			vphone: users.vphone,
			visibilidad: users.visibility,
			createdAt: users.createdAt
		})
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	if (viewerId && viewerId !== row.id) {
		const { blockedBetween } = await import('../social/blocks.ts');
		if (await blockedBetween(viewerId, row.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const { profileVisibleTo } = await import('../../visibility.ts');
	if (!(await profileVisibleTo(viewerId, { id: row.id, visibilidad: (row as unknown as Record<string, string>).visibilidad ?? 'publico' }))) {
		return {
			user_id: row.id, username: row.username, nombre: null, foto_url: null, bio: null, tipo_cuenta: row.accountType ?? 'persona',
			alta: null, email_verificado: false, telefono_verificado: false, atributos: [], privado: true,
			n_seguidores: 0, n_seguidos: 0
		};
	}
	const visibles = await visibleAttributesByUser([row.id]);
	const { countNetwork } = await import('../social/network.ts');
	const cont = await countNetwork(username, viewerId).catch(() => ({ seguidores: 0, seguidos: 0 }));
	const nomRows = await db.select().from(userNames).where(eq(userNames.userId, row.id));
	const first = nomRows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = nomRows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = nomRows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	const name = [first, ...middles, ...lasts].filter(Boolean).join(' ') || null;
	return {
		user_id: row.id,
		username: row.username,
		nombre: name,
		foto_url: row.photoUrl ?? null,
		bio: row.bio ?? null,
		tipo_cuenta: row.accountType ?? 'persona',
		alta: row.createdAt ? (row.createdAt as Date).toISOString() : null,
		email_verificado: row.vemail != null,
		telefono_verificado: row.vphone != null,
		atributos: (visibles.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })),
		n_seguidores: cont.seguidores,
		n_seguidos: cont.seguidos,
		reputacion: await reputationOf(row.id)
	};
}

/**
 * Símbolo exportado `reputationOf`. Proyección pública: conteos bien/mal
 * por rubro (la calcula refreshReputation; nadie la edita a mano).
 */
export const reputationOf = async (userId: string): Promise<Array<{ rubro: string; bien: number; mal: number }>> => {
	const { userReputation } = await import('../../../schema/social.ts');
	const { fetchSettings } = await import('../auth/settings.ts');
	const settings = (await fetchSettings(userId)) as { mostrar_reputacion?: boolean };
	if (settings.mostrar_reputacion === false) return [];
	const rows = await orm()
		.select({ rubro: userReputation.rubro, bien: userReputation.bien, mal: userReputation.mal })
		.from(userReputation)
		.where(eq(userReputation.userId, userId));
	return rows;
}



// Propósito: aceptar horarios "día franja" legibles sin imponer un formato rígido.
// Decisión que toma: exige al menos un día (lun..dom) y una franja HH:MM-HH:MM.
// Falla con false si falta día o franja; si falla, el PUT responde 400 sin persistir.
// Los valores viven en user_atributos: rige ATTRIBUTE_LIMITS.valor (1–30).
/**
 * Valida un horario "día + franja" (exige día lun..dom y franja HH:MM-HH:MM válida).
 * @param raw Texto crudo.
 * @returns True si es válido.
 */
/** Símbolo exportado `horarioValid`. */
