// TYPE: Functional
// ROLE: Social graph: ties, requests, attributes and store.
// RESPONSIBILITY: Follow state, requests, attributes, shop and network list.
// DEFINES: ver marcadores por bloque.
import type { RenglonRed } from '$lib/features/world/api';
import { ATTRIBUTE_LIMITS } from '../../contracts/limits.ts';

// ── red.ts:  Lógica pura de la UI de red (UI-16) — filtro y etiquetas. ──
/** Propósito: filtro local del buscador fijo; compara username y bio sin
 *  distinguir mayúsculas. Vacío devuelve todo. Si falla, muestra todo. */
export const filtrarRed = (rows: RenglonRed[], consulta: string): RenglonRed[] => {
	const q = consulta.trim().toLowerCase();
	if (!q) return rows;
	return rows.filter(
		(f) =>
			f.username.toLowerCase().includes(q) || (f.bio ?? '').toLowerCase().includes(q)
	);
}

/** Propósito: texto del buscador con el total ya cargado ("Buscar entre N …"). */
export const textBuscadorRed = (lado: 'seguidores' | 'seguidos', total: number): string => {
	const qué = lado === 'seguidores' ? 'seguidores' : 'seguidos';
	return total > 0 ? `Buscar entre ${total} ${qué}` : `Buscar ${qué}`;
}

// ── requests.ts:  Lógica pura de solicitudes de seguimiento (UI-27). ──
/** Quita el username resuelto (aceptado o rechazado); el total es length sin recargar. */
export const quitarResuelta = (pendientes: string[], username: string): string[] => {
	return pendientes.filter((u) => u !== username);
}

// ── vinculo.ts:  Etiqueta del botón de vínculo con una cuenta (UI-45). ──
/** Estado que devuelve GET /usuarios/:username/vinculo. */
export type RelationshipStatus = 'sigue' | 'pendiente' | 'ninguno' | string;

/** Etiqueta del botón según el estado real del vínculo (UI-45 CD). */
export const labelVinculo = (status: RelationshipStatus): 'Seguir' | 'Siguiendo' | 'Solicitado' => {
	if (status === 'sigue') return 'Siguiendo';
	if (status === 'pendiente') return 'Solicitado';
	return 'Seguir';
}

// ── attributes.ts:  Tipos del editor de atributos (el formulario valida con $lib/contracts). ──
/** Un par clave/valor con visibilidad propia. */
export type AttributeEdit = {
	clave: string;
	valor: string;
	visible: boolean;
}

/** Tope del editor (re-export del límite único; MyData lo usa para el cupo). */
export const MAX_ATTRIBUTES = ATTRIBUTE_LIMITS.set.max;

// ── store.ts:  Lógica pura de la tarjeta de tienda del perfil (UI-46) ──
/** Abreviatura del día de una fecha (getDay: 0=domingo). */
export const abreviaturaHoy = (fecha: Date = new Date()): string => {
	const porGetDay = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
	return porGetDay[fecha.getDay()] ?? 'lun';
}

// Propósito: resaltar en la tarjeta solo la línea del horario de hoy.
// Qué falla si: horario vacío o sin la abreviatura de hoy. Efecto: -1, sin resaltado.
/** Índice de la línea del horario que menciona hoy, o -1 si ninguna. */
export const indiceLineaHoy = (horario: string | null, fecha: Date = new Date()): number => {
	if (!horario?.trim()) return -1;
	const hoy = abreviaturaHoy(fecha);
	const lineas = horario.split('\n');
	return lineas.findIndex((l) => l.toLowerCase().includes(hoy));
}

// Propósito: la dirección de la tienda lleva al feed con esa búsqueda.
// Qué falla si: dirección vacía. Efecto: null y la vista muestra texto plano.
/** URL del feed buscando la dirección, o null si no hay dirección. */
export const urlMapaPara = (direccion: string | null): string | null => {
	if (!direccion?.trim()) return null;
	return `/feed?q=${encodeURIComponent(direccion.trim())}`;
}


// ── routes:adminGrupo.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Matriz de permisos de administración de grupo (UI-25).
// RESPONSIBILITY: Decidir qué acción puede hacer cada rol sin tocar DOM ni red.
// MAIN OPERATION: puedeHacer + mensajeSinPermiso.

/** Rol de una membresía activa (lo que el backend usa: owner/admin/miembro). */
export type RolAdmin = 'owner' | 'admin' | 'miembro' | string;

/** Acciones de la pantalla Administrar (CU-UI-25-01). */
export type AccionAdmin =
	| 'editar'
	| 'cambiarRol'
	| 'expulsar'
	| 'aceptarSolicitud'
	| 'invitar'
	| 'transferir'
	| 'darDeBaja';

/**
 * Propósito: matriz única de permisos por rol (owner/admin gestionan todo
 * salvo transferir y dar de baja, que son solo del fundador; el miembro no
 * gestiona nada). Qué falla si: un botón visible llama a un endpoint que
 * responde 403. Efecto: booleano para montar/ocultar la acción.
 */
export const puedeHacer = (role: RolAdmin, action: AccionAdmin): boolean => {
	if (role === 'owner') return true;
	if (role === 'admin')
		return (
			action === 'editar' ||
			action === 'cambiarRol' ||
			action === 'expulsar' ||
			action === 'aceptarSolicitud' ||
			action === 'invitar'
		);
	return false;
}

/** Propósito: explicar el único fundador que no puede salir sin transferir. */
export const mensajeFundadorUnico = (): string => {
	return 'Sos la única persona fundadora: transferí la propiedad antes de salir.';
}

/** Propósito: texto del error cuando algo de gestión falla por permiso. */
export const mensajeSinPermiso = (): string => {
	return 'No tenés permiso para eso.';
}


// ── routes:grupoUi.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura de las pantallas de grupo (UI-24 crear, UI-23 ver).
// RESPONSIBILITY: Validar slug/nombre de grupo, sugerir slug libre,
// extraer la sugerencia del 409, etiquetar roles y decidir
// permisos de gestión y publicación sin tocar el DOM ni la red.
// MAIN OPERATION: validarSlugGrupo + normalizarSlug + sugerirSlug +
// sugerenciaDeError + etiquetaRol + puedeGestionar.

import { GROUP_LIMITS } from '$lib/contracts/limits';

/** Resultado de validar el slug en el formulario de crear grupo. */
export type VeredictoSlug = {
	ok: boolean;
	mensaje: string | null;
};

/**
 * Propósito: validar el @slug con la misma regla del backend (3-30,
 * minúsculas, números, - y _, sin guiones/raya en los bordes).
 * Qué falla si: el backend responde 400/409 al crear. Efecto: veredicto.
 */
export const validarSlugGrupo = (slug: string): VeredictoSlug => {
	const value = slug.trim().toLowerCase();
	if (!value) return { ok: false, mensaje: 'Elegí un @slug para tu grupo.' };
	// Interior del slug: el total es 3–30 con primer y último alfanuméricos.
	const innerMin = GROUP_LIMITS.slug.min - 2;
	const innerMax = GROUP_LIMITS.slug.max - 2;
	if (!new RegExp(`^[a-z0-9][a-z0-9_-]{${innerMin},${innerMax}}[a-z0-9]$`).test(value))
		return { ok: false, mensaje: 'De 3 a 30: minúsculas, números, - y _.' };
	return { ok: true, mensaje: null };
}

/** Propósito: normalizar el slug antes de enviarlo (trim + minúsculas). */
export const normalizarSlug = (slug: string): string => {
	return slug.trim().toLowerCase();
}

/**
 * Propósito: sugerencia local de slug libre cuando el @slug está ocupado
 * (el vivo por GET no trae la del servidor; el 409 sí y tiene prioridad).
 * Qué falla si: la sugerencia también está ocupada. Efecto: slug candidato.
 */
export const sugerirSlug = (slug: string): string => {
	const base = normalizarSlug(slug).replace(/[^a-z0-9_-]/g, '') || 'grupo';
	return `${base}-${Math.floor(100 + Math.random() * 900)}`;
}

/**
 * Propósito: extraer la sugerencia de slug libre del 409 de POST /grupos
 * (ApiError.sugerencia, del envelope del backend).
 * Qué falla si: el error no es un 409 con sugerencia. Efecto: slug o null.
 */
export const sugerenciaDeError = (error: unknown): string | null => {
	if (typeof error !== 'object' || error === null) return null;
	const suggestion = (error as { status?: unknown; sugerencia?: unknown }).sugerencia;
	if ((error as { status?: unknown }).status !== 409 || typeof suggestion !== 'string' || !suggestion.trim())
		return null;
	return suggestion.trim();
}

/**
 * Propósito: traducir el rol del backend a la insignia visible.
 * Qué falla si: un rol nuevo muestra su crudo. Efecto: etiqueta en español.
 */
export const labelRol = (role: string): string => {
	if (role === 'owner') return 'Fundador';
	if (role === 'admin') return 'Admin';
	if (role === 'moderador') return 'Moderador';
	return 'Miembro';
}

/** Propósito: solo owner/admin (o admin del sitio) ven y usan la gestión. */
export const puedeGestionar = (
	membership: { rol: string; estado: string } | null,
	isSiteAdmin: boolean
): boolean => {
	if (isSiteAdmin) return true;
	if (!membership || membership.estado !== 'activo') return false;
	return membership.rol === 'owner' || membership.rol === 'admin';
}

/** Propósito: solo miembros activos publican como grupo. */
export const puedePublicar = (membership: { rol: string; estado: string } | null): boolean => {
	return membership?.estado === 'activo';
}

/** Propósito: texto del botón principal según el vínculo propio. */
export const labelActionPrincipal = (membership: { rol: string; estado: string } | null): string => {
	if (!membership) return 'Unirme';
	if (membership.estado === 'solicitud') return 'Solicitud enviada';
	if (membership.estado === 'invitado') return 'Aceptar invitación';
	return 'Miembro';
}


// ── routes:perfilUi.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura del layout del perfil (UI-12) sin Svelte ni DOM
// RESPONSIBILITY: Recorte de bio, etiquetas de pestañas y fecha de alta del perfil
// MAIN OPERATION: recortarBio (bio hasta N líneas con "Ver más")

import { formatMonthYear } from '$lib/utils';

/** Cantidad de líneas visibles de la bio antes de "Ver más" (UI-12). */
export const BIO_LINEAS = 3;

/** Pestañas del perfil (Grupos llega con GRUP-01, fuera de TFI). */
export const PESTANAS = ['postas', 'sobre-mi'] as const;
export type PestanaPerfil = (typeof PESTANAS)[number];

/** Etiqueta visible de cada pestaña. */
export const labelPestana = (tab: PestanaPerfil): string => {
	return tab === 'postas' ? 'Publicaciones' : 'Sobre mí';
}

// Propósito: la bio se muestra hasta 3 líneas y el resto va tras "Ver más".
// Qué falla si: bio vacía o corta. Efecto: no se recorta ni se ofrece ver más.
export const recortarBio = (bio: string | null): { visible: string | null; recortada: boolean } => {
	const text = bio?.trim() ? bio.trim() : null;
	if (!text) return { visible: null, recortada: false };
	const lines = text.split('\n');
	if (lines.length <= BIO_LINEAS) return { visible: text, recortada: false };
	return { visible: lines.slice(0, BIO_LINEAS).join('\n'), recortada: true };
}

// Propósito: "Se unió en octubre de 2026" desde el alta ISO del perfil.
// Qué falla si: alta nula o inválida. Efecto: null y la vista oculta la línea.
export const formatearAlta = (joinedAt: string | null | undefined): string | null => {
	if (!joinedAt) return null;
	const date = new Date(joinedAt);
	if (Number.isNaN(date.getTime())) return null;
	return formatMonthYear(date);
}

// Propósito: el propio perfil ve Editar y sus ocultos con candado; el ajeno no.
// Qué falla si: perfil nulo. Efecto: false, sin Editar ni ocultos.
export const esPerfilPropio = (profileUsername: string | null, sessionUsername: string | null, isAuthenticated: boolean): boolean => {
	if (!isAuthenticated || !profileUsername || !sessionUsername) return false;
	return profileUsername.toLowerCase() === sessionUsername.toLowerCase();
}
