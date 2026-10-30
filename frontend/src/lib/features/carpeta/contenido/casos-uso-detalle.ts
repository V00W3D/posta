// Detalle por caso de uso para los diagramas individuales del capítulo 4.
// Fuente: CU_ROWS (títulos) y los contratos reales de backend/src/api/modules.
// Cada fila: id, módulo, actor primario, actor secundario, incluye, evidencia API.

import { CU_ROWS } from './casos-uso';
import type { Bloque } from './tipos';

/** Caso de uso con actores, relaciones include y trazabilidad al API real. */
export type CuDetalle = {
	id: string;
	titulo: string;
	modulo: string;
	actor: string;
	actorSecundario: string | null;
	incluye: string[];
	evidencia: string;
};

type Fila = [
	id: string,
	modulo: string,
	actor: string,
	actorSecundario: string | null,
	incluye: string,
	evidencia: string
];

const FILAS: Fila[] = [
	['CU-01', 'Identidad', 'Visitante', null, 'Aceptar términos|Validar datos|Crear cuenta', 'POST /usuarios · POST /me/aceptaciones'],
	['CU-02', 'Identidad', 'Persona', null, 'Pedir código|Confirmar código', 'POST /me/verificaciones · PATCH /me/verificaciones/:canal'],
	['CU-03', 'Identidad', 'Persona', null, 'Validar credenciales|Abrir sesión|Cerrar sesión', 'POST /sesiones · DELETE /sesiones'],
	['CU-04', 'Identidad', 'Persona', null, 'Iniciar alta TOTP|Confirmar código|Desafío de login', 'GET/POST/PATCH /me/2fa · POST /sesiones/2fa'],
	['CU-05', 'Identidad', 'Persona', null, 'Listar familias|Cerrar una|Cerrar las demás', 'GET /sesiones · DELETE /sesiones/:familia'],
	['CU-06', 'Identidad', 'Visitante', null, 'Pedir recupero|Validar token|Cambiar clave', 'POST /recuperaciones · POST /recuperaciones/restablecer'],
	['CU-07', 'Publicación', 'Persona', null, 'Elegir canal|Elegir audiencia|Adjuntar medios', 'GET /canales · POST /postas · POST /medios'],
	['CU-08', 'Publicación', 'Persona', null, 'Elegir nivel|Guardar visibilidad', 'PATCH /postas/:id (audiencia)'],
	['CU-09', 'Publicación', 'Persona', null, 'Seleccionar cuentas|Guardar excepciones', 'PATCH /postas/:id (excepto)'],
	['CU-10', 'Publicación', 'Persona', 'Cuenta de empresa', 'Fijar precio|Declarar lugar|Subir foto', 'POST /postas (canal mercado)'],
	['CU-11', 'Feed', 'Visitante', 'Persona', 'Listar postas|Abrir detalle|Registrar vista', 'GET /postas · GET /postas/:id · POST /postas/:id/vistas'],
	['CU-12', 'Feed', 'Persona', null, 'Buscar texto|Buscar autor|Buscar canal', 'GET /postas?q= · GET /usuarios'],
	['CU-13', 'Feed', 'Persona', null, 'Filtrar contenido|Filtrar precio|Filtrar fecha', 'GET /postas (filtros)'],
	['CU-14', 'Interacción', 'Persona', null, 'Elegir emoji|Guardar reacción', 'PUT /postas/:id/reacciones/:emoji'],
	['CU-15', 'Interacción', 'Persona', null, 'Elegir verbo|Confirmar adhesión', 'PUT /postas/:id/adhesiones/:tipo'],
	['CU-16', 'Interacción', 'Persona', null, 'Guardar posta|Quitar guardado|Listar guardados', 'PUT/DELETE /me/guardados/:id · GET /me/guardados'],
	['CU-17', 'Interacción', 'Persona', null, 'Ver resultados|Emitir voto', 'GET /postas/:id/encuesta · PUT /postas/:id/encuesta/voto'],
	['CU-18', 'Conversación', 'Persona', null, 'Escribir mensaje|Responder en hilo', 'POST /postas/:id/comentarios · GET /postas/:id'],
	['CU-19', 'Conversación', 'Persona', null, 'Elegir emoji|Guardar reacción', 'PUT /comentarios/:id/reacciones/:emoji'],
	['CU-20', 'Conversación', 'Persona', null, 'Editar comentario|Borrar comentario', 'PATCH /comentarios/:id · DELETE /comentarios/:id'],
	['CU-21', 'Publicación', 'Persona', null, 'Abrir posta|Marcar resuelta', 'PATCH /postas/:id (resuelta)'],
	['CU-22', 'Publicación', 'Persona', null, 'Abrir editor|Guardar cambios', 'PATCH /postas/:id'],
	['CU-23', 'Publicación', 'Persona', null, 'Confirmar baja|Retirar del feed', 'DELETE /postas/:id'],
	['CU-24', 'Red', 'Persona', null, 'Seguir|Dejar de seguir', 'PUT/DELETE /me/seguidos/:username'],
	['CU-25', 'Red', 'Persona', null, 'Marcar cercana|Quitar cercana', 'PUT/DELETE /me/cercanos/:username'],
	['CU-26', 'Red', 'Persona', null, 'Pedir vínculo|Responder solicitud', 'PUT /me/vinculos/:kind/:username · PATCH /me/solicitudes/:username'],
	['CU-27', 'Red', 'Persona', null, 'Bloquear|Silenciar|Deshacer', 'PUT/DELETE /me/bloqueos/:username · /me/silencios/:username'],
	['CU-28', 'Red', 'Visitante', 'Persona', 'Ver perfil|Ver contadores|Ver red', 'GET /usuarios/:username · GET /usuarios/:username/atributos'],
	['CU-29', 'Mensajes', 'Persona', null, 'Abrir conversación|Enviar mensaje', 'POST /conversaciones · POST /conversaciones/:id/mensajes'],
	['CU-30', 'Mensajes', 'Persona', null, 'Aceptar|Rechazar|Silenciar', 'PATCH /conversaciones/:id'],
	['CU-31', 'Mensajes', 'Persona', null, 'Pactar lugar|Confirmar asistencia', 'PUT /postas/:id/encuentro · POST /postas/:id/asistencia'],
	['CU-32', 'Grupos', 'Persona', null, 'Elegir nombre|Crear parcela|Crear grupo', 'POST /grupos · POST /medios'],
	['CU-33', 'Grupos', 'Persona', 'Administrador de grupo', 'Invitar|Solicitar ingreso|Aceptar', 'PUT /grupos/:slug/miembros/:username · PATCH /grupos/:slug/miembros/:username'],
	['CU-34', 'Grupos', 'Administrador de grupo', null, 'Elegir miembro|Cambiar rol', 'PATCH /grupos/:slug/miembros/:username'],
	['CU-35', 'Grupos', 'Propietario', null, 'Traspasar propiedad|Salir del grupo', 'PATCH /grupos/:slug · DELETE /grupos/:slug/miembros/:username'],
	['CU-36', 'Moderación', 'Persona', null, 'Elegir objeto|Elegir motivo|Enviar reporte', 'POST /reportes/objetos'],
	['CU-37', 'Moderación', 'Persona', null, 'Listar mis reportes|Ver estado', 'GET /reportes/objetos'],
	['CU-38', 'Moderación', 'Administrador', null, 'Leer reporte|Emitir veredicto', 'GET/PATCH /admin/reportes/objetos · POST /admin/veredictos'],
	['CU-39', 'Moderación', 'Administrador', null, 'Suspender cuenta|Restaurar cuenta', 'PATCH /admin/usuarios/:id · PATCH /admin/usuarios/:id/restaurar'],
	['CU-40', 'Moderación', 'Administrador', null, 'Cambiar rol|Consultar auditoría', 'PATCH /admin/usuarios/:id/rol · GET /admin/auditoria/eventos'],
	['CU-41', 'Identidad', 'Persona', null, 'Ajustar privacidad|Editar contacto|Guardar ajustes', 'GET/PATCH /me/ajustes · GET /me/contacto'],
	['CU-42', 'Identidad', 'Persona', null, 'Cambiar clave|Cambiar email|Cambiar teléfono', 'PATCH /me/contrasena · PATCH /me/contacto'],
	['CU-43', 'Identidad', 'Persona', null, 'Pedir exportación|Descargar copia', 'POST /me/exportaciones · GET /me/exportaciones/:id'],
	['CU-44', 'Identidad', 'Persona', null, 'Confirmar baja|Restaurar en 30 días', 'DELETE /me'],
	['CU-45', 'Feed', 'Visitante', null, 'Generar tarjeta|Compartir enlace', 'GET /postas/:id/tarjeta'],
	['CU-46', 'Red', 'Persona', null, 'Listar avisos|Marcar leído', 'GET /notificaciones · PATCH /notificaciones/:id']
];

/** 46 casos de uso con su detalle, en el orden canónico del documento. */
export const CASOS_USO: CuDetalle[] = FILAS.map(([id, modulo, actor, actorSecundario, incluye, evidencia]) => {
	const fila = CU_ROWS.find((r) => r[0] === id);
	if (!fila) throw new Error(`CU sin título: ${id}`);
	return { id, titulo: fila[2], modulo, actor, actorSecundario, incluye: incluye.split('|'), evidencia };
});

/** Bloques de figura para el capítulo 4, agrupados por módulo y en orden CU. */
export const BLOQUES_CASOS_USO = (): Bloque[] => {
	const out: Bloque[] = [];
	for (const cu of CASOS_USO) {
		out.push({
			tipo: 'cu',
			id: `fig-${cu.id.toLowerCase()}`,
			cu: cu.id,
			leyenda: `${cu.id} · ${cu.titulo}. Actor: ${cu.actor}${cu.actorSecundario ? `; actor secundario: ${cu.actorSecundario}` : ''}.`,
			fuente: `API Posta — ${cu.evidencia}.`
		});
	}
	return out;
};
