// Anexos — glosario, API, modelo, repo, instalación, capturas, atribuciones.

import type { Seccion } from './tipos';
import { GLOSARIO } from './glosario';

export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '10',
	titulo: 'Anexos',
	bloques: [],
	subsecciones: [
		{
			id: 'anexo-glosario',
			numero: 'A',
			titulo: 'Glosario',
			bloques: [
				{
					tipo: 'tabla',
					id: 'glosario-anexo',
					cabeza: ['Término', 'Definición'],
					leyenda: 'Glosario único del documento.',
					filas: GLOSARIO.map((g) => [g.termino, g.definicion])
				}
			]
		},
		{
			id: 'anexo-api',
			numero: 'B',
			titulo: 'API: endpoints, acceso y códigos',
			bloques: [
				{
					tipo: 'tabla',
					id: 'contrato-api',
					cabeza: ['Método', 'Ruta', 'Acceso', 'Éxito', 'Errores'],
					leyenda: 'Contrato vigente de la API.',
					filas: [
											['POST', '/auth/register', 'Público', '201 + {user_id}', '400, 409, 429'],
						['POST', '/auth/login', 'Público', '200 + {user_id, username, tipo_cuenta, rol} + cookie posta_sid', '401, 429'],
						['POST', '/auth/logout', 'Público', '200 (idempotente, borra cookie)', '—'],
						['GET', '/auth/me', 'Sesión', '200 + identidad', '401'],
						['POST', '/auth/verify/email/request', 'Sesión', '200 + {expires_in_secs: 600}', '400, 401, 429'],
						['POST', '/auth/verify/email/confirm', 'Sesión', '200', '400, 401, 429'],
						['POST', '/auth/verify/phone/request', 'Sesión', '200 + {expires_in_secs: 600}', '400, 401, 429'],
						['POST', '/auth/verify/phone/confirm', 'Sesión', '200', '400, 401, 429'],
						['POST', '/auth/recovery/request', 'Público', '200 (uniforme, exista o no)', '429'],
						['POST', '/auth/recovery/reset', 'Público', '200', '400, 429'],
						['GET', '/postas', 'Público', '200 + lista', '—'],
						['POST', '/postas', 'Sesión', '201 + posta', '400, 401, 429'],
						['GET', '/postas/{id}', 'Público', '200 + posta (+1 vista)', '404'],
						['PATCH', '/postas/{id}', 'Autor', '200 + posta', '400, 401, 403, 404'],
						['PATCH', '/postas/{id}/resolver', 'Autor', '200 + posta', '401, 403, 404'],
						['DELETE', '/postas/{id}', 'Autor', '200', '401, 403, 404'],
						['GET', '/postas/{id}/mensajes', 'Sesión', '200 + lista', '401, 404'],
						['POST', '/postas/{id}/mensajes', 'Sesión', '201 + mensaje', '400, 401, 404, 429'],
						['POST', '/postas/{id}/encuentro', 'Sesión', '201', '400, 401, 404'],
						['POST', '/postas/{id}/guardar', 'Sesión', '201 nuevo / 200 ya guardada', '401, 404'],
						['DELETE', '/postas/{id}/guardar', 'Sesión', '204', '401, 404'],
						['POST', '/postas/{id}/adherir', 'Sesión', '201 nuevo / 200 ya adherida', '401, 404, 429'],
						['DELETE', '/postas/{id}/adherir/{tipo}', 'Sesión', '204', '401, 404'],
						['POST', '/postas/{id}/reportar', 'Sesión', '201 nuevo / 200 ya reportada', '400, 401, 404, 429'],
						['GET', '/cuenta/guardados', 'Sesión', '200 + lista', '401'],
						['GET', '/categorias', 'Público', '200 + lista', '—'],
						['GET', '/plantillas/{categoria}', 'Público', '200 + plantilla', '404'],
						['GET', '/zonas', 'Público', '200 + lista', '—'],
						['GET', '/zona/verificar', 'Público', '200 + veredicto', '400'],
						['POST', '/grupos', 'Sesión', '201 + grupo', '400, 401'],
						['GET', '/grupos/{slug}', 'Público', '200 + grupo', '404'],
						['PATCH', '/grupos/{slug}', 'Sesión', '200 + grupo', '400, 401, 403, 404'],
						['DELETE', '/grupos/{slug}', 'Sesión', '200', '401, 403, 404'],
						['GET', '/grupos/{slug}/miembros', 'Sesión', '200 + lista', '401, 404'],
						['GET', '/grupos/{slug}/membresia', 'Sesión', '200', '401, 404'],
						['POST', '/grupos/{slug}/invitar', 'Sesión', '200', '400, 401, 403, 404'],
						['POST', '/grupos/{slug}/solicitar', 'Sesión', '200', '401, 404'],
						['POST', '/grupos/{slug}/aceptar', 'Sesión', '200', '401, 403, 404'],
						['POST', '/grupos/{slug}/rechazar', 'Sesión', '200', '401, 403, 404'],
						['DELETE', '/grupos/{slug}/salir', 'Sesión', '200', '401, 404'],
						['DELETE', '/grupos/{slug}/miembros/{username}', 'Sesión', '200', '401, 403, 404'],
						['PATCH', '/grupos/{slug}/miembros/{username}', 'Sesión', '200', '401, 403, 404'],
						['POST', '/grupos/{slug}/transferir', 'Sesión', '200', '401, 403, 404'],
						['GET', '/admin/users', 'Admin', '200 + lista', '401, 403'],
						['PATCH', '/admin/users/{id}/rol', 'Admin', '200 + usuario', '400, 401, 403, 404'],
						['DELETE', '/admin/users/{id}', 'Admin', '204', '401, 403, 404'],
						['PATCH', '/admin/users/{id}/restaurar', 'Admin', '200 + usuario', '401, 403, 404'],
						['GET', '/admin/reportes', 'Admin', '200 + lista', '401, 403'],
						['PATCH', '/admin/reportes/{id}', 'Admin', '200 + reporte', '400, 401, 403, 404'],
						['GET', '/feed', 'Público', '200 + lista', '—'],
						['GET', '/world/plots', 'Público', '200 + parcelas del rectángulo', '400'],
						['GET', '/world/plots/resumen', 'Público', '200 + totales', '—'],
						['GET', '/cuenta/foto', 'Sesión', '200', '401'],
						['PATCH', '/cuenta/foto', 'Sesión', '200', '400, 401'],
						['GET', '/cuenta/bio', 'Sesión', '200', '401'],
						['PATCH', '/cuenta/bio', 'Sesión', '200', '400, 401'],
						['GET', '/cuenta/nombres', 'Sesión', '200', '401'],
						['PATCH', '/cuenta/nombres', 'Sesión', '200', '400, 401'],
						['GET', '/cuenta/atributos', 'Sesión', '200 + lista', '401'],
						['PUT', '/cuenta/atributos', 'Sesión', '200 + conjunto', '400, 401'],
						['GET', '/usuarios/{username}/atributos', 'Público', '200 + visibles', '404'],
						['GET', '/usuarios/{username}/perfil', 'Público', '200 + perfil', '404'],
						['GET', '/mapa/claves', 'Público', '200 + lista', '—'],
						['GET', '/mapa/valores', 'Público', '200 + lista', '400, 429'],
						['GET', '/mapa/buscar', 'Público', '200 + resultados por caja', '400, 429'],
						['GET', '/', 'Público', '200 (liveness)', '—'],
						['HEAD', '/', 'Público', '200 sin cuerpo', '—'],
						['GET', '/lista', 'Público', '200 (readiness con DB)', '503'],
						['GET', '/openapi.json', 'Público', '200 + spec', '—']
					]
				},
				{
					tipo: 'parrafo',
					texto:
						'Todos los errores usan el sobre {error:{code,message}} con códigos NOT_FOUND, UNAUTHORIZED, FORBIDDEN, CONFLICT, VALIDATION, PAYLOAD_TOO_LARGE, UNAVAILABLE e INTERNAL.'
				}
			]
		},
		{
			id: 'anexo-modelo',
			numero: 'C',
			titulo: 'Modelo de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Convenciones de las figuras: trazo 1 pt, radio 3 px, texto Figtree ≥9 pt, punteado = previsto/no implementado. Toda figura usa paleta --doc-* y respeta rejilla de 8 pt.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-identidad',
					svg: 'der-identidad',
					leyenda: 'DER — dominio identidad (users, tokens, parcelas, grupos).',
					fuente: 'Elaboración propia desde backend/src/schema.ts.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda:
						'DER — dominio contenido (postas, categorías, zonas, interacciones, reportes, vistas).',
					fuente: 'Elaboración propia desde backend/src/schema.ts.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Treinta tablas en cuatro dominios. Identidad: roles, sexes, users (con borrado lógico), user_names (nombres por kind y posición), user_atributos (clave, valor, visible), tokens (tabla única de sesión, verificación y recupero: kind, token_hash, family_id, persistente, payload, intentos) y parcelas (x, y, ocupante usuario o grupo, estado). Contenido: categorias (catálogo con slug único), plantillas (esquema de items por categoría), zones (polígono GeoJSON), postas (autor, categoría, grupo opcional, resolved/resolved_by, borrado lógico), posta_items, posta_mensajes, posta_interacciones (guardados, adhesiones y reacciones unificadas), posta_reportes, reportes, posta_vistas y medios. Social y grupos: grupos y grupo_miembros, vinculos, notificaciones, conversaciones con lecturas y estado. Soporte: user_ajustes, rate_contadores, idem_claves, auditoria y ciudad_seq. Sin tablas de borradores (posta_borradores, posta_borrador_mensajes) ni endpoints de borradores o voz. PK marcadas con * y FK con flecha, cardinalidad pata de gallo.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Sin vistas, funciones ni triggers en el backend actual. Normalización: claves primarias UUID, foráneas explícitas, atributos atómicos (1FN), dependencia total de la clave (2FN) y sin dependencias transitivas (3FN); el catálogo y las zonas viven en tablas propias en vez de repetirse como texto.'
				},
				{
					tipo: 'figura',
					id: 'fig-verificacion',
					svg: 'verificacion',
					leyenda: 'Verificación de zona: del click al veredicto.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-pipeline',
					svg: 'pipeline',
					leyenda: 'Pipeline de verificación: test, tipos, lint y build.',
					fuente: 'Elaboración propia.'
				}
			]
		},
		{
			id: 'anexo-repo',
			numero: 'D',
			titulo: 'Estructura del repositorio',
			bloques: [
				{
					tipo: 'codigo',
					lenguaje: 'text',
					texto:
						'backend/src/\n  index.ts config/ modules/ schema.ts\n  config/env.ts    Config tipado (PG_URL, PORT, CORS)\n  config/http.ts   App Hono: montaje de rutas + OpenAPI\n  config/pgsql.ts  Cliente postgres + Drizzle\n  modules/auth/    register, login, logout, me, verify×4, recovery×2\n  modules/postas/  CRUD, resolver, mensajes, encuentro, guardar, adherir, reportar, categorías, zonas\n  modules/grupos/  crear, ver, miembros, invitaciones, roles, baja\n  modules/world/   feed, plots por rectángulo (+resumen), foto, bio, nombres, atributos, perfil, mapa/buscar\n  modules/admin/   lista de usuarios, cambio de rol, baja, restaurar, reportes\n  modules/health/  GET+HEAD / (liveness) + GET /lista (readiness)\n  schema.ts        Esquema Drizzle (espejo tipado de drizzle/)\n  drizzle/         Migraciones SQL generadas (drizzle-kit generate)\nfrontend/src/\n  lib/core/         http + async (Resource/Action)\n  lib/domain/       tipos, límites y reglas\n  lib/features/     postas, mapa, carpeta\n  lib/design-system/ primitivas + Field + ConfirmHost\n  lib/stores/       theme, toast, session, categorias'
				}
			]
		},
		{
			id: 'anexo-instalacion',
			numero: 'E',
			titulo: 'Instalación y puesta en marcha',
			bloques: [
				{
					tipo: 'codigo',
					lenguaje: 'bash',
					texto:
						'# Backend (requiere PostgreSQL en marcha)\ncp backend/.env.example backend/.env  # editar PG_URL\ncd backend && bun run db:migrate  # aplica drizzle/ (revisar qué pisa antes)\ncd backend && bun run dev  # escucha en 127.0.0.1:8081\n\n# Frontend\ncd frontend && bun install && bun run dev  # puerto 1420'
				},
				{
					tipo: 'parrafo',
					texto:
						'Verificado al 19/09/2026: compilación y tests de ambos proyectos en verde. El arranque con base real requiere PostgreSQL en marcha.'
				}
			]
		},
		{
			id: 'anexo-capturas',
			numero: 'F',
			titulo: 'Capturas de la aplicación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Capturas tomadas en entorno real con PostgreSQL + backend con seed (4 postas) y frontend en tema claro a 1440 px, con datos no personales de prueba. Procedimiento: backend con seed, frontend con mock de API cuando el entorno no permite conexión directa, captura con Playwright.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-cartelera-claro',
					src: '/capturas/cartelera-claro.png',
					leyenda: 'Cartelera con datos (claro) — 4 postas, filtros por categoría y mapa.',
					fuente: 'Captura 1440 px, tema claro.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-formulario',
					src: '/capturas/formulario-mapa.png',
					leyenda: 'Formulario de publicación con selector de ubicación en mapa.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-vacio',
					src: '/capturas/estado-vacio.png',
					leyenda: 'Estado vacío con filtro sin resultados.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-detalle',
					src: '/capturas/detalle-posta.png',
					leyenda: 'Detalle de una posta con mapa y datos de autor.',
					fuente: 'Captura 1440 px.'
				}
			]
		},
		{
			id: 'anexo-atribuciones',
			numero: 'G',
			titulo: 'Atribuciones',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Logos de tecnologías: Simple Icons, dominio público CC0; colores oficiales de cada marca.',
						'Datos geográficos y tiles: Atribución a los contribuidores de OpenStreetMap, licencia ODbL (openstreetmap.org/copyright); atribución visible en el mapa.',
						'Logo UTN-FRT: marca de la Universidad Tecnológica Nacional, uso académico.',
						'Tipografías Fraunces y Figtree: SIL Open Font License (Fontsource).'
					]
				}
			]
		}
	]
};
