// TYPE: Contract
// ROLE: Spec OpenAPI mínima del backend: lista solo lo implementado.
// RESPONSIBILITY: Exponer el documento de /openapi.json sin pudrirse.
// DEFINED: RUTAS y openApiDoc con método+resumen por ruta migrada.

const RUTAS: Array<[string, string, string]> = [
	['head', '/', 'Liveness por HEAD: mismo proceso vivo sin cuerpo'],
	['post', '/register', 'Crea una cuenta (sin sesión)'],
	['post', '/auth/register', 'Crea una cuenta con parcela y abre la sesión (ruta canónica AUTH-01, cookie posta_sid)'],
	['post', '/login', 'Abre la sesión única con username o email más clave (alias de compat)'],
	['post', '/auth/login', 'Abre la sesión única con username o email más clave (ruta canónica AUTH-02, cookie posta_sid)'],
	['post', '/logout', 'Cierra la sesión revocando su familia y limpia la cookie'],
	['get', '/auth/me', 'Identidad de la sesión vigente (cookie posta_sid)'],
	['post', '/auth/verify/email/send', 'Pide un código para el email'],
	['post', '/auth/verify/email/confirm', 'Confirma el código del email'],
	['post', '/auth/verify/phone/send', 'Pide un código para el teléfono'],
	['post', '/auth/verify/phone/confirm', 'Confirma el código del teléfono'],
	['post', '/recovery/request', 'Pide un token de recovery para el email (alias de compat)'],
	['post', '/account-recovery', 'Pide un token de recovery para el email (ruta canónica AUTH-10)'],
	['post', '/account-recovery/reset', 'Resetea la clave con el token de recovery (ruta canónica AUTH-11)'],
	['post', '/recovery/reset', 'Resetea la clave con el token de recovery (alias de compat)'],
	['get', '/postas', 'Lista la cartelera activa'],
	['post', '/postas', 'Publica una posta'],
	['get', '/postas/{id}', 'Detalle público de la posta'],
	['patch', '/postas/{id}', 'Edita la posta propia'],
	['delete', '/postas/{id}', 'Archiva la posta propia'],
	['patch', '/postas/{id}/resolver', 'Marca la posta propia como resuelta'],
	['get', '/postas/{id}/mensajes', 'Lista el chat de la posta'],
	['post', '/postas/{id}/mensajes', 'Publica en el chat (con detecciones del lector)'],
	['post', '/postas/{id}/encuentro', 'Fija el encuentro de la posta'],
	['post', '/postas/{id}/adherir', 'Adhiere un verbo tipificado a la posta (idempotente)'],
	['delete', '/postas/{id}/adherir/{tipo}', 'Quita la adhesión propia del tipo (idempotente)'],
	['post', '/postas/{id}/guardar', 'Guarda la posta en favoritos (idempotente)'],
	['post', '/postas/{id}/reportar', 'Reporta la posta con motivo 1–200 (idempotente)'],
	['post', '/reportes', 'Reporta posta|perfil|grupo|mensaje con motivo de lista (idempotente)'],
	['delete', '/postas/{id}/guardar', 'Quita la posta de favoritos (idempotente)'],
	['get', '/cuenta/guardados', 'Lista las postas guardadas propias'],
	['get', '/feed', 'Feed global con filtro ?zona= y extras de mensajes y guardados'],
	['get', '/categorias', 'Catálogo de categorías'],
	['get', '/plantillas/{categoria}', 'Esquema de items de la categoría'],
	['get', '/zonas', 'Catálogo de zonas'],
	['get', '/zona/verificar', 'Verifica un punto contra los polígonos'],
	['get', '/world/plots', 'Ciudad con parcelas y atributos visibles (rectángulo ?x0&y0&x1&y1, área máx 400; sin query = toda)'],
	['get', '/world/plots/resumen', 'Resumen de la ciudad: totales, extensión y celdas libres'],
	['get', '/world/plots/vecinas', 'Vecinas de una celda (?x&y, 8 celdas, mismo esquema plots)'],
	['get', '/mapa/sugerencias', 'Sugerencias por vive_en visible (máx 12, sin bloqueados ni fuera de búsqueda)'],
	['get', '/cuenta/atributos', 'Atributos propios (incluye privados)'],
	['put', '/cuenta/atributos', 'Reemplaza los atributos propios'],
	['put', '/me/atributos/{clave}', 'Crea o edita un atributo propio (ruta canónica PERF-04)'],
	['put', '/cuenta/atributos/{clave}', 'Crea o edita un atributo propio (alias de compat)'],
	['delete', '/me/atributos/{clave}', 'Quita un atributo propio, inexistente → 200 (ruta canónica PERF-04)'],
	['delete', '/cuenta/atributos/{clave}', 'Quita un atributo propio (alias de compat)'],
	['patch', '/me/atributos/{clave}/visibilidad', 'Cambia la visibilidad de un atributo propio (ruta canónica PERF-05)'],
	['patch', '/cuenta/atributos/{clave}/visibilidad', 'Cambia la visibilidad de un atributo propio (alias de compat)'],
	['get', '/usuarios/{username}/atributos', 'Atributos visibles de un usuario'],
	['put', '/me/tienda', 'Guarda los datos de tienda (solo empresa, PERF-06)'],
	['get', '/mapa/claves', 'Claves de atributos con conteo de parcelas'],
	['get', '/mapa/buscar', 'Busca postas y personas agrupadas por caja (q, clave, valor, categoria, zona)'],
	['get', '/mapa/valores', 'Valores de una clave con conteo'],
	['get', '/admin/users', 'Lista usuarios con rol'],
	['get', '/admin/reportes', 'Lista reportes con posta y reportero'],
	['patch', '/admin/reportes/{id}', 'Modera el reporte (pendiente|revisado|descartado)'],
	['patch', '/admin/users/{id}/rol', 'Cambia el rol'],
	['patch', '/admin/users/{id}/restaurar', 'Restaura una cuenta dada de baja'],
	['post', '/admin/users/{id}/restaurar', 'Restaura una cuenta dada de baja (alias POST de compat)'],
	['delete', '/admin/users/{id}', 'Baja lógica de usuario'],
	['get', '/me/sesiones', 'Sesiones abiertas agrupadas por familia (con cuál es la actual)'],
	['delete', '/me/sesiones', 'Cierra todas las sesiones menos la actual'],
	['delete', '/me/sesiones/{familia}', 'Cierra una sesión puntual por familia'],
	['patch', '/me/password', 'Cambia la clave con la actual (revoca las otras sesiones)'],
	['post', '/me/email', 'Pide el cambio de email con clave actual (código al email nuevo, ruta canónica AUTH-15)'],
	['post', '/me/email/cambiar', 'Pide el cambio de email con clave actual (alias de compat)'],
	['post', '/me/email/confirmar', 'Confirma el cambio de email con el código'],
	['patch', '/me/phone', 'Cambia el teléfono (queda sin verificar)'],
	['patch', '/me/perfil', 'Edita bio (hasta 280) y nombres propios'],
	['post', '/me/telefono', 'Pide el cambio de teléfono con clave actual (código al número nuevo)'],
	['post', '/me/telefono/confirmar', 'Confirma el cambio de teléfono con el código'],
	['delete', '/me', 'Baja voluntaria de la cuenta con clave (restaurable 30 días)'],
	['get', '/me/ajustes', 'Ajustes propios (privacidad, avisos, encuentro)'],
	['patch', '/me/ajustes', 'Actualiza los ajustes propios'],
	['post', '/me/terminos', 'Acepta los términos vigentes'],
	['patch', '/postas/{id}/mensajes/{mensajeId}', 'Edita un mensaje propio del chat'],
	['delete', '/postas/{id}/mensajes/{mensajeId}', 'Borra un mensaje propio del chat'],
	['get', '/compartir/postas/{id}', 'Datos para compartir una posta (título, texto, enlace)'],
	['patch', '/me/foto', 'Cambia la foto (URL http/https, ruta canónica PERF-03)'],
	['get', '/me/foto', 'Foto propia (ruta canónica PERF-03)'],
	['patch', '/cuenta/foto', 'Cambia la foto (URL http/https, alias de compat)'],
	['get', '/cuenta/foto', 'Foto propia (alias de compat)'],
	['patch', '/cuenta/bio', 'Cambia la bio (máx 280)'],
	['get', '/cuenta/bio', 'Bio propia'],
	['get', '/cuenta/nombres', 'Nombres propios'],
	['patch', '/cuenta/nombres', 'Edita los nombres propios'],
	['get', '/usuarios/{username}/perfil', 'Perfil público (sin email, teléfono ni ocultos, alias de compat)'],
	['get', '/users/{username}', 'Perfil público (sin email, teléfono ni ocultos, ruta canónica PERF-01)'],
	['post', '/grupos', 'Crea un grupo con su parcela'],
	['get', '/grupos/{slug}', 'Detalle público del grupo'],
	['patch', '/grupos/{slug}', 'Edita el grupo (roles altos)'],
	['delete', '/grupos/{slug}', 'Da de baja el grupo'],
	['post', '/grupos/{slug}/solicitar', 'Pide unirse al grupo'],
	['post', '/grupos/{slug}/miembros', 'Unirse al grupo (canónica GRUP-04: público directo, privado pendiente)'],
	['post', '/grupos/{slug}/invitaciones', 'Invita un usuario al grupo (ruta canónica GRUP-05)'],
	['post', '/grupos/{slug}/invitar', 'Invita un usuario al grupo (alias de compat)'],
	['post', '/grupos/{slug}/aceptar', 'Acepta solicitud o invitación pendiente'],
	['post', '/grupos/{slug}/rechazar', 'Rechaza solicitud o invitación pendiente'],
	['delete', '/grupos/{slug}/salir', 'Sale del grupo'],
	['delete', '/grupos/{slug}/miembros/{username}', 'Quita un miembro (roles altos)'],
	['patch', '/grupos/{slug}/miembros/{username}', 'Cambia el rol de un miembro'],
	['post', '/grupos/{slug}/transferir', 'Transfiere la propiedad del grupo'],
	['get', '/grupos/{slug}/miembros', 'Miembros del grupo'],
	['get', '/grupos/{slug}/membresia', 'Membresía propia en el grupo'],
	['post', '/usuarios/{username}/seguir', 'Sigue o pide seguir a un usuario'],
	['delete', '/usuarios/{username}/seguir', 'Deja de seguir'],
	['get', '/usuarios/{username}/vinculo', 'Estado del vínculo con un usuario'],
	['post', '/usuarios/{username}/cercano', 'Marca un seguido como cercano (alias de compat)'],
	['delete', '/usuarios/{username}/cercano', 'Quita la marca de cercano (alias de compat)'],
	['put', '/me/cercanos/{username}', 'Marca un seguido como cercano (ruta canónica SOC-04)'],
	['delete', '/me/cercanos/{username}', 'Quita la marca de cercano (ruta canónica SOC-04)'],
	['post', '/usuarios/{username}/bloquear', 'Bloquea a un usuario'],
	['delete', '/usuarios/{username}/bloquear', 'Desbloquea'],
	['post', '/usuarios/{username}/silenciar', 'Silencia a un usuario'],
	['delete', '/usuarios/{username}/silenciar', 'Quita el silencio'],
	['get', '/cuenta/bloqueados', 'Usernames bloqueados propios'],
	['get', '/cuenta/silenciados', 'Usernames silenciados propios'],
	['get', '/usuarios/{username}/seguidores', 'Seguidores visibles de un usuario'],
	['get', '/usuarios/{username}/seguidos', 'Seguidos visibles de un usuario'],
	['get', '/usuarios/{username}/contadores', 'Contadores públicos (seguidores, seguidos, postas)'],
	['get', '/me/solicitudes', 'Solicitudes de seguimiento recibidas (ruta canónica SOC-03)'],
	['post', '/me/solicitudes/{username}/aceptar', 'Acepta una solicitud de seguimiento (ruta canónica SOC-03; :id = username)'],
	['post', '/me/solicitudes/{username}/rechazar', 'Rechaza una solicitud de seguimiento (ruta canónica SOC-03; :id = username)'],
	['get', '/solicitudes', 'Solicitudes de seguimiento recibidas (alias de compat)'],
	['post', '/solicitudes/{username}/aceptar', 'Acepta una solicitud de seguimiento (alias de compat)'],
	['post', '/solicitudes/{username}/rechazar', 'Rechaza una solicitud de seguimiento (alias de compat)'],
	['get', '/notificaciones', 'Notificaciones propias paginadas'],
	['get', '/notificaciones/contador', 'Cantidad sin leer'],
	['post', '/notificaciones/{id}/leida', 'Marca una notificación como leída (canónica SOC-14)'],
	['patch', '/notificaciones/{id}/leida', 'Marca una notificación como leída (alias de compat)'],
	['post', '/notificaciones/leidas', 'Marca todas como leídas (canónica SOC-14)'],
	['post', '/notificaciones/leer-todas', 'Marca todas como leídas (alias de compat)'],
	['get', '/mensajes', 'Bandeja de directos (último por conversación)'],
	['post', '/mensajes', 'Envía un directo con {destinatario, cuerpo} (canónica SOC-10)'],
	['get', '/mensajes/directos/{id}', 'Directos de una conversación'],
	['post', '/mensajes/directos/{username}', 'Envía un directo a un usuario'],
	['patch', '/mensajes/{id}', 'Edita un directo propio'],
	['delete', '/mensajes/{id}', 'Borra un directo propio'],
	['post', '/mensajes/directos/{id}/leido', 'Marca una conversación como leída'],
	['patch', '/mensajes/directos/{id}/estado', 'Silencia u oculta una conversación'],
	['post', '/mensajes/{conversacion}/aceptar', 'Acepta una solicitud de mensaje (SOC-12)'],
	['post', '/mensajes/{conversacion}/rechazar', 'Rechaza una solicitud de mensaje (SOC-12)'],
	['get', '/admin/moderacion', 'Cola de moderación'],
	['post', '/admin/moderacion/actuar', 'Aplica una acción de moderación'],
	['post', '/admin/moderacion/levantar', 'Levanta una sanción'],
	['post', '/admin/categorias', 'Crea una categoría del catálogo'],
	['patch', '/admin/categorias/{slug}/desactivar', 'Desactiva una categoría'],
	['get', '/admin/auditoria', 'Registro de auditoría'],
	['post', '/medios', 'Sube un archivo (límite de tamaño y tipo)'],
	['get', '/medios/{id}', 'Descarga un medio propio o público'],
	['get', '/terminos', 'Términos vigentes'],
	['get', '/privacidad', 'Política de privacidad vigente'],
	['get', '/normas', 'Normas de la comunidad'],
	['get', '/eventos', 'Eventos en vivo por SSE (requiere sesión)'],
	['post', '/me/exportar', 'Pide la copia de datos propios con contraseña (enlace 24 h, un solo uso)'],
	['get', '/me/exportar/{id}', 'Descarga la copia propia con el id del enlace'],
	['post', '/me/datos', 'Alias de compat de POST /me/exportar'],
	['get', '/me/datos', 'Alias de compat de GET /me/exportar/{id} (?token=)']
];

/** OpenAPI mínima manual: no se pudre porque lista solo lo implementado. */
export function openApiDoc(): Record<string, unknown> {
	const paths: Record<string, Record<string, unknown>> = {
		'/': {
			get: {
				summary: 'Liveness: proceso vivo',
				responses: { '200': { description: 'Proceso vivo.' } }
			}
		},
		'/lista': {
			get: {
				summary: 'Readiness: servicio y base',
				responses: {
					'200': { description: 'Servicio y base operativos.' },
					'503': { description: 'La base no responde.' }
				}
			}
		},
		'/metricas': {
			get: {
				summary: 'Metricas de red interna (loopback o X-Metrics-Token)',
				responses: {
					'200': { description: 'Snapshot ruta×status, latencia, 5xx, pool y alertas.' },
					'403': { description: 'Origen externo sin token.' }
				}
			}
		},
		'/openapi.json': {
			get: { summary: 'Spec OpenAPI', responses: { '200': { description: 'Spec.' } } }
		},
		'/api-openapi.json': {
			get: { summary: 'Spec OpenAPI del patrón nuevo', responses: { '200': { description: 'Spec.' } } }
		},
		'/docs': {
			get: { summary: 'Documentación Scalar', responses: { '200': { description: 'HTML.' } } }
		}
	};
	for (const [method, path, summary] of RUTAS) {
		const p = (paths[path] ??= {});
		p[method] = {
			summary,
			responses: {
				'200': { description: summary },
				default: { description: 'Envelope {error:{code,message}}.' }
			}
		};
	}
	return {
		openapi: '3.1.0',
		info: { title: 'posta-backend', version: '0.1.0' },
		paths
	};
}
