// TYPE: Contract
// ROLE: Spec OpenAPI mínima del backend: lista solo lo implementado.
// RESPONSIBILITY: Exponer el documento de /openapi.json sin pudrirse.
// DEFINED: RUTAS y openApiDoc con método+resumen por ruta migrada.

const RUTAS: Array<[string, string, string]> = [
	['post', '/register', 'Crea una cuenta (sin sesión)'],
	['post', '/login', 'Abre la sesión única con username o email más clave (cookie posta_sid)'],
	['post', '/logout', 'Cierra la sesión revocando su familia y limpia la cookie'],
	['get', '/auth/me', 'Identidad de la sesión vigente (cookie posta_sid)'],
	['post', '/verify/email/request', 'Pide un código para el email'],
	['post', '/verify/email/confirm', 'Confirma el código del email'],
	['post', '/verify/phone/request', 'Pide un código para el teléfono'],
	['post', '/verify/phone/confirm', 'Confirma el código del teléfono'],
	['post', '/recovery/request', 'Pide un token de recovery para el email'],
	['post', '/recovery/reset', 'Resetea la clave con el token de recovery'],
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
	['get', '/usuarios/{username}/atributos', 'Atributos visibles de un usuario'],
	['get', '/mapa/claves', 'Claves de atributos con conteo de parcelas'],
	['get', '/mapa/buscar', 'Busca postas y personas agrupadas por caja (q, clave, valor, categoria, zona)'],
	['get', '/mapa/valores', 'Valores de una clave con conteo'],
	['get', '/admin/users', 'Lista usuarios con rol'],
	['get', '/admin/reportes', 'Lista reportes con posta y reportero'],
	['patch', '/admin/reportes/{id}', 'Modera el reporte (pendiente|revisado|descartado)'],
	['patch', '/admin/users/{id}/rol', 'Cambia el rol'],
	['delete', '/admin/users/{id}', 'Baja lógica de usuario'],
	['post', '/me/datos', 'Pide la copia de datos propios con contraseña (enlace 24 h)'],
	['get', '/me/datos', 'Descarga la copia propia con el token del enlace (?token=)']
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
