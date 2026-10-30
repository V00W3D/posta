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
	flujo: string[];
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

const FLUJOS: Record<string, string> = {
	'CU-01': 'Completa usuario, email y clave|Acepta la versión vigente de términos|POST /usuarios valida y crea la cuenta|Se abre sesión y se guarda la aceptación',
	'CU-02': 'Pide código para email o teléfono|El sistema emite y envía el token|Ingresa el código recibido|El canal queda verificado',
	'CU-03': 'Envía identificador y clave|POST /sesiones valida y abre la familia|La cookie viaja en cada pedido|DELETE /sesiones cierra la sesión',
	'CU-04': 'Inicia el alta TOTP y recibe el secreto|Confirma un código válido|En el login la clave emite un desafío|POST /sesiones/2fa completa el acceso',
	'CU-05': 'Lista las familias de sesión abiertas|Identifica la sesión desconocida|DELETE /sesiones/:familia la revoca|Puede cerrar todas las demás',
	'CU-06': 'Pide recupero con su email|Recibe un token de un solo uso|POST /recuperaciones/restablecer cambia la clave|Se revocan las sesiones abiertas',
	'CU-07': 'Elige uno de los cuatro canales|Define audiencia y visibilidad|Adjunta medios si el canal lo pide|POST /postas guarda la publicación',
	'CU-08': 'Elige el nivel de audiencia|Marca el alcance permitido|PATCH /postas/:id persiste la visibilidad|El feed aplica la regla al leer',
	'CU-09': 'Selecciona las cuentas a excluir|Confirma la lista excepto|El sistema guarda la excepción|La audiencia efectiva descuenta esas cuentas',
	'CU-10': 'Elige el canal mercado|Carga precio, foto y lugar declarado|El sistema exige los campos del canal|POST /postas publica la oferta',
	'CU-11': 'Abre el feed cronológico|GET /postas lista publicaciones visibles|Abre el detalle de una posta|POST /postas/:id/vistas registra la vista',
	'CU-12': 'Escribe texto, autor o canal|GET /postas filtra por coincidencia|GET /usuarios busca personas|Abre el resultado elegido',
	'CU-13': 'Elige contenido, precio o fecha|El sistema combina los filtros|GET /postas devuelve el subconjunto|El feed conserva el orden cronológico',
	'CU-14': 'Abre la posta y elige un emoji|PUT /postas/:id/reacciones/:emoji guarda|El contador se actualiza|Repetir el mismo emoji no duplica',
	'CU-15': 'Identifica el verbo del canal|PUT /postas/:id/adhesiones/:tipo registra|El autor ve la lista de adherentes|La adhesión es idempotente',
	'CU-16': 'Pulsa guardar en una posta|PUT /me/guardados/:id la agrega|GET /me/guardados lista las guardadas|DELETE la quita de la lista',
	'CU-17': 'Abre el bloque de encuesta|GET /postas/:id/encuesta muestra resultados|Emite un voto único|PUT /postas/:id/encuesta/voto lo registra',
	'CU-18': 'Escribe un mensaje en la posta|POST /postas/:id/comentarios lo publica|Responde a un mensaje y crea hilo|GET /postas/:id devuelve la conversación',
	'CU-19': 'Elige un comentario|Selecciona un emoji|PUT /comentarios/:id/reacciones/:emoji|El contador del comentario cambia',
	'CU-20': 'Abre su propio comentario|PATCH /comentarios/:id guarda la edición|O elige borrar el comentario|DELETE /comentarios/:id lo retira',
	'CU-21': 'Abre una posta propia|Marca el estado resuelta|PATCH /postas/:id persiste el cambio|El feed la muestra como cerrada',
	'CU-22': 'Abre el editor de su posta|Modifica texto, audiencia o medios|PATCH /postas/:id valida y guarda|El detalle muestra la versión nueva',
	'CU-23': 'Abre su posta y pide la baja|Confirma la acción|DELETE /postas/:id aplica baja lógica|La posta deja de listarse',
	'CU-24': 'Abre el perfil de otra persona|PUT /me/seguidos/:username sigue|El feed incorpora sus postas|DELETE deja de seguir',
	'CU-25': 'Abre un vínculo existente|Marca la cuenta como cercana|PUT /me/cercanos/:username guarda|DELETE la quita de cercanos',
	'CU-26': 'Elige el tipo de vínculo|PUT /me/vinculos/:kind/:username lo pide|La otra persona ve la solicitud|PATCH /me/solicitudes/:username responde',
	'CU-27': 'Elige bloquear o silenciar|PUT /me/bloqueos o /me/silencios aplica|El sistema corta visibilidad o avisos|DELETE deshace la medida',
	'CU-28': 'Abre el perfil público|GET /usuarios/:username trae datos|GET /usuarios/:username/atributos muestra la red|Los contadores respetan privacidad',
	'CU-29': 'Abre o crea una conversación|POST /conversaciones la inicia|Escribe el mensaje|POST /conversaciones/:id/mensajes lo envía',
	'CU-30': 'Recibe una solicitud de conversación|PATCH /conversaciones/:id acepta o rechaza|Puede silenciar o marcar leída|La bandeja refleja el estado',
	'CU-31': 'Acuerdan un lugar y momento|PUT /postas/:id/encuentro guarda el pacto|Los asistentes confirman|POST /postas/:id/asistencia registra',
	'CU-32': 'Elige nombre y descripción|Sube la imagen del grupo|POST /grupos crea el grupo y su parcela|El creador queda como propietario',
	'CU-33': 'Invita a una cuenta|O recibe una solicitud de ingreso|PUT /grupos/:slug/miembros/:username registra|PATCH acepta o rechaza',
	'CU-34': 'El administrador elige un miembro|Define el nuevo rol|PATCH /grupos/:slug/miembros/:username valida permisos|El miembro ve el rol actualizado',
	'CU-35': 'El dueño elige un nuevo propietario|PATCH /grupos/:slug traspasa la propiedad|Luego sale del grupo|DELETE /grupos/:slug/miembros/:username lo quita',
	'CU-36': 'Elige el objeto a reportar|Selecciona un motivo cerrado|POST /reportes/objetos registra|El reporte entra a la cola',
	'CU-37': 'Abre sus reportes|GET /reportes/objetos lista|Ve estado y motivo|El estado cambia con la moderación',
	'CU-38': 'Abre la cola de reportes|GET /admin/reportes/objetos lee el caso|Elige el veredicto|POST /admin/veredictos aplica la acción',
	'CU-39': 'Elige la cuenta sancionada|PATCH /admin/usuarios/:id la suspende|La sesión y el acceso quedan cortados|PATCH /restaurar la reactiva',
	'CU-40': 'Elige una cuenta y un rol|PATCH /admin/usuarios/:id/rol lo cambia|GET /admin/auditoria/eventos lee el registro|La auditoría es de solo inserción',
	'CU-41': 'Abre sus ajustes de privacidad|Define qué comparte|GET /me/ajustes lee lo vigente|PATCH /me/ajustes guarda el cambio',
	'CU-42': 'Ingresa la clave actual|PATCH /me/contrasena valida y cambia|O cambia email o teléfono|PATCH /me/contacto deja el canal sin verificar',
	'CU-43': 'Pide una copia de sus datos|POST /me/exportaciones genera el pedido|GET /me/exportaciones/:id descarga|La copia incluye sus datos',
	'CU-44': 'Confirma la baja escribiendo BAJA|DELETE /me valida la clave|La cuenta queda inactiva 30 días|Puede restaurarse en ese plazo',
	'CU-45': 'El visitante abre el enlace público|GET /postas/:id/tarjeta genera la vista|La tarjeta muestra título y resumen|El enlace redirige a la posta',
	'CU-46': 'El sistema detecta un aviso de la red|GET /notificaciones lista los avisos|La persona abre uno|PATCH /notificaciones/:id lo marca leído',
};

/** 46 casos de uso con su detalle, en el orden canónico del documento. */
export const CASOS_USO: CuDetalle[] = FILAS.map(([id, modulo, actor, actorSecundario, incluye, evidencia]) => {
	const fila = CU_ROWS.find((r) => r[0] === id);
	if (!fila) throw new Error(`CU sin título: ${id}`);
	return { id, titulo: fila[2], modulo, actor, actorSecundario, incluye: incluye.split('|'), evidencia, flujo: (FLUJOS[id] ?? '').split('|') };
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
