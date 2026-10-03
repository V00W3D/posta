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
