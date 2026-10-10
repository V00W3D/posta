// Anexos — glosario, API, modelo, repo, instalación, capturas, atribuciones.

import type { Seccion } from './tipos';
import { GLOSARIO } from './glosario';
import { TECNOLOGIAS_EN_USO, TECNOLOGIAS_PREVISTAS } from './tecnologias';
import type { Tecnologia } from './tecnologias';

const rowTec = (t: Tecnologia) => [t.nombre, t.version, t.licencia, t.rol];

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '10',
	title: 'Anexos',
	bloques: [],
	subsecciones: [
		{
			id: 'anexo-glosario',
			numero: 'A',
			title: 'Glosario',
			bloques: [
				{
					tipo: 'tabla',
					id: 'glosario-anexo',
					cabeza: ['Término', 'Definición'],
					leyenda: 'Glosario único del documento.',
					rows: GLOSARIO.map((g) => [g.termino, g.definicion])
				}
			]
		},
		{
			id: 'anexo-api',
			numero: 'B',
			title: 'API: endpoints, acceso y códigos',
			bloques: [
				{
					tipo: 'tabla',
					id: 'contrato-api',
					cabeza: ['Método', 'Ruta', 'Acceso', 'Éxito', 'Errores'],
					leyenda: 'Contrato vigente de la API: 156 rutas (generado del registry del backend).',
					rows: [
						['GET', '/', 'Público', '200', '—'],
						['HEAD', '/', 'Público', '200', '—'],
						['POST', '/account-recovery', 'Público', '200', '—'],
						['POST', '/account-recovery/reset', 'Público', '200', '—'],
						['GET', '/admin/auditoria', 'Admin', '200', '—'],
						['GET', '/admin/moderacion', 'Admin', '200', '—'],
						['POST', '/admin/moderacion/actuar', 'Admin', '200', '—'],
						['POST', '/admin/moderacion/levantar', 'Admin', '200', '—'],
						['GET', '/admin/reportes', 'Admin', '200', '—'],
						['PATCH', '/admin/reportes/:id', 'Admin', '200', '—'],
						['GET', '/admin/users', 'Admin', '200', '—'],
						['DELETE', '/admin/users/:id', 'Admin', '204', '—'],
						['PATCH', '/admin/users/:id/restaurar', 'Admin', '200', '—'],
						['PATCH', '/admin/users/:id/rol', 'Admin', '200', '—'],
						['POST', '/auth/2fa/desafio', 'Público', '200', '400, 401'],
						['POST', '/auth/2fa/disable', 'Sesión', '200', '401'],
						['POST', '/auth/2fa/enable', 'Sesión', '200', '400'],
						['GET', '/auth/2fa/estado', 'Sesión', '200', '—'],
						['POST', '/auth/2fa/setup', 'Sesión', '200', '400'],
						['POST', '/auth/login', 'Público', '200', '401, 403'],
						['GET', '/auth/me', 'Sesión', '200', '—'],
						['POST', '/auth/register', 'Público', '201', '—'],
						['POST', '/auth/verify/email/confirm', 'Sesión', '200', '400'],
						['POST', '/auth/verify/email/send', 'Sesión', '200', '—'],
						['POST', '/auth/verify/phone/confirm', 'Sesión', '200', '400'],
						['POST', '/auth/verify/phone/send', 'Sesión', '200', '—'],
						['GET', '/buscar/grupos', 'Público', '200', '—'],
						['GET', '/buscar/personas', 'Público', '200', '—'],
						['GET', '/canales', 'Público', '200', '—'],
						['GET', '/compartir/postas/:id', 'Público', '200', '—'],
						['GET', '/cuenta/atributos', 'Sesión', '200', '—'],
						['PUT', '/cuenta/atributos', 'Sesión', '200', '—'],
						['PUT', '/cuenta/atributos/:clave', 'Sesión', '200', '—'],
						['DELETE', '/cuenta/atributos/:clave', 'Sesión', '200', '—'],
						['PATCH', '/cuenta/atributos/:clave/visibilidad', 'Sesión', '200', '—'],
						['GET', '/cuenta/bio', 'Sesión', '200', '—'],
						['PATCH', '/cuenta/bio', 'Sesión', '200', '—'],
						['GET', '/cuenta/bloqueados', 'Sesión', '200', '—'],
						['GET', '/cuenta/foto', 'Sesión', '200', '—'],
						['PATCH', '/cuenta/foto', 'Sesión', '200', '—'],
						['GET', '/cuenta/guardados', 'Sesión', '200', '—'],
						['GET', '/cuenta/memoria', 'Sesión', '200', '—'],
						['GET', '/cuenta/nombres', 'Sesión', '200', '—'],
						['PATCH', '/cuenta/nombres', 'Sesión', '200', '—'],
						['GET', '/cuenta/silenciados', 'Sesión', '200', '—'],
						['GET', '/enlace/vista', 'Sesión', '200', '—'],
						['GET', '/eventos', 'Sesión', '101', '429'],
						['GET', '/feed', 'Público', '200', '—'],
						['POST', '/grupos', 'Sesión', '201', '409'],
						['GET', '/grupos/:slug', 'Público', '200', '—'],
						['PATCH', '/grupos/:slug', 'Sesión', '200', '—'],
						['DELETE', '/grupos/:slug', 'Sesión', '200', '—'],
						['POST', '/grupos/:slug/aceptar', 'Sesión', '200', '—'],
						['POST', '/grupos/:slug/invitar', 'Sesión', '201', '—'],
						['GET', '/grupos/:slug/membresia', 'Sesión', '200', '—'],
						['GET', '/grupos/:slug/miembros', 'Sesión', '200', '—'],
						['POST', '/grupos/:slug/miembros', 'Sesión', '200, 201', '—'],
						['PATCH', '/grupos/:slug/miembros/:username', 'Sesión', '200', '—'],
						['DELETE', '/grupos/:slug/miembros/:username', 'Sesión', '200', '—'],
						['POST', '/grupos/:slug/rechazar', 'Sesión', '200', '—'],
						['DELETE', '/grupos/:slug/salir', 'Sesión', '200', '409'],
						['POST', '/grupos/:slug/solicitar', 'Sesión', '201', '409'],
						['POST', '/grupos/:slug/transferir', 'Sesión', '200', '—'],
						['GET', '/grupos/mios', 'Sesión', '200', '—'],
						['GET', '/lista', 'Público', '200', '503'],
						['POST', '/logout', 'Público', '200', '—'],
						['DELETE', '/me', 'Sesión', '200', '409'],
						['GET', '/me/ajustes', 'Sesión', '200', '—'],
						['PATCH', '/me/ajustes', 'Sesión', '200', '—'],
						['GET', '/me/contacto', 'Sesión', '200', '—'],
						['POST', '/me/email/cambiar', 'Sesión', '200', '409'],
						['POST', '/me/email/confirmar', 'Sesión', '200', '409'],
						['POST', '/me/exportar', 'Sesión', '200', '403, 429'],
						['GET', '/me/exportar/:id', 'Sesión', '200', '—'],
						['PATCH', '/me/password', 'Sesión', '200', '409'],
						['PATCH', '/me/perfil', 'Sesión', '200', '—'],
						['PATCH', '/me/phone', 'Sesión', '200', '409'],
						['GET', '/me/sesiones', 'Sesión', '200', '—'],
						['DELETE', '/me/sesiones', 'Sesión', '200', '—'],
						['DELETE', '/me/sesiones/:familia', 'Sesión', '200', '—'],
						['POST', '/me/telefono', 'Sesión', '200', '409'],
						['POST', '/me/telefono/confirmar', 'Sesión', '200', '409'],
						['POST', '/me/terminos', 'Sesión', '200', '—'],
						['PUT', '/me/tienda', 'Sesión', '200', '—'],
						['POST', '/medios', 'Sesión', '201', '400, 413'],
						['GET', '/medios/:id', 'Público', '200', '—'],
						['GET', '/mensajes', 'Sesión', '200', '—'],
						['POST', '/mensajes/:conversacion/aceptar', 'Sesión', '200', '—'],
						['POST', '/mensajes/:conversacion/rechazar', 'Sesión', '204', '—'],
						['PATCH', '/mensajes/:id', 'Sesión', '200', '—'],
						['DELETE', '/mensajes/:id', 'Sesión', '204', '—'],
						['POST', '/mensajes/:id/reaccion', 'Sesión', '200, 201', '—'],
						['DELETE', '/mensajes/:id/reaccion/:emoji', 'Sesión', '204', '—'],
						['GET', '/mensajes/:id/reacciones', 'Público', '200', '—'],
						['GET', '/mensajes/directos/:id', 'Sesión', '200', '—'],
						['PATCH', '/mensajes/directos/:id/estado', 'Sesión', '200', '—'],
						['POST', '/mensajes/directos/:id/leido', 'Sesión', '200', '—'],
						['POST', '/mensajes/directos/:username', 'Sesión', '201', '—'],
						['GET', '/metricas', 'Público', '200', '—'],
						['GET', '/normas', 'Público', '200', '—'],
						['GET', '/notificaciones', 'Sesión', '200', '—'],
						['PATCH', '/notificaciones/:id/leida', 'Sesión', '200', '—'],
						['GET', '/notificaciones/contador', 'Sesión', '200', '—'],
						['POST', '/notificaciones/leer-todas', 'Sesión', '200', '—'],
						['GET', '/plantillas/:canal', 'Público', '200', '—'],
						['GET', '/postas', 'Público', '200', '—'],
						['POST', '/postas', 'Sesión', '201', '—'],
						['GET', '/postas/:id', 'Público', '200', '—'],
						['PATCH', '/postas/:id', 'Sesión', '200', '—'],
						['DELETE', '/postas/:id', 'Sesión', '200', '—'],
						['POST', '/postas/:id/adherir', 'Sesión', '200, 201', '—'],
						['DELETE', '/postas/:id/adherir/:tipo', 'Sesión', '204', '—'],
						['POST', '/postas/:id/encuentro', 'Sesión', '201', '—'],
						['GET', '/postas/:id/encuesta', 'Sesión', '200', '—'],
						['POST', '/postas/:id/encuesta', 'Sesión', '200', '—'],
						['POST', '/postas/:id/guardar', 'Sesión', '200, 201', '—'],
						['DELETE', '/postas/:id/guardar', 'Sesión', '204', '—'],
						['GET', '/postas/:id/juicio', 'Público', '200', '—'],
						['GET', '/postas/:id/mensajes', 'Público', '200', '—'],
						['POST', '/postas/:id/mensajes', 'Sesión', '201', '—'],
						['PATCH', '/postas/:id/mensajes/:mensajeId', 'Sesión', '200', '—'],
						['DELETE', '/postas/:id/mensajes/:mensajeId', 'Sesión', '204', '—'],
						['POST', '/postas/:id/reaccion', 'Sesión', '200, 201', '—'],
						['DELETE', '/postas/:id/reaccion/:emoji', 'Sesión', '204', '—'],
						['GET', '/postas/:id/reacciones', 'Público', '200', '—'],
						['PATCH', '/postas/:id/resolver', 'Sesión', '200', '—'],
						['GET', '/postas/:id/seen', 'Sesión', '200', '—'],
						['POST', '/postas/:id/seen', 'Sesión', '200, 201', '—'],
						['GET', '/privacidad', 'Público', '200', '—'],
						['POST', '/register', 'Público', '201', '—'],
						['POST', '/reportes', 'Sesión', '200, 201', '—'],
						['GET', '/solicitudes', 'Sesión', '200', '—'],
						['POST', '/solicitudes/:username/aceptar', 'Sesión', '200', '—'],
						['POST', '/solicitudes/:username/rechazar', 'Sesión', '204', '—'],
						['GET', '/suggestions/cuentas', 'Sesión', '200', '—'],
						['GET', '/terminos', 'Público', '200', '—'],
						['POST', '/usuarios/:username/amistad', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/amistad', 'Sesión', '200', '—'],
						['GET', '/usuarios/:username/atributos', 'Público', '200', '—'],
						['POST', '/usuarios/:username/bloquear', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/bloquear', 'Sesión', '204', '—'],
						['POST', '/usuarios/:username/cercano', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/cercano', 'Sesión', '204', '—'],
						['GET', '/usuarios/:username/contadores', 'Público', '200', '—'],
						['POST', '/usuarios/:username/mejor', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/mejor', 'Sesión', '200', '—'],
						['POST', '/usuarios/:username/pareja', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/pareja', 'Sesión', '200', '—'],
						['GET', '/usuarios/:username/perfil', 'Público', '200', '—'],
						['GET', '/usuarios/:username/seguidores', 'Público', '200', '—'],
						['GET', '/usuarios/:username/seguidos', 'Público', '200', '—'],
						['POST', '/usuarios/:username/seguir', 'Sesión', '200, 201', '—'],
						['DELETE', '/usuarios/:username/seguir', 'Sesión', '204', '—'],
						['POST', '/usuarios/:username/silenciar', 'Sesión', '200', '—'],
						['DELETE', '/usuarios/:username/silenciar', 'Sesión', '204', '—'],
						['GET', '/usuarios/:username/vinculo', 'Público', '200', '—'],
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
			title: 'Modelo de datos',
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
					leyenda: 'DER — dominio identidad (users, tokens, grupos).',
					fuente: 'Elaboración propia desde backend/src/schema/.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda:
						'DER — dominio contenido (postas, plantillas, interacciones, reportes, vistas).',
					fuente: 'Elaboración propia desde backend/src/schema/.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Treinta y tres tablas en cinco dominios. Identidad: roles, sexes, users (con borrado lógico), user_names (nombres por kind y posición), user_atributos (clave, valor, visible), tokens (tabla única de sesión, verificación y recupero: kind, token_hash, family_id, persistente, payload, intentos) y user_ajustes. Contenido: plantillas (esquema de items por canal, con canal único), postas (autor, canal, grupo opcional, regla de resolución, borrado lógico), posta_items (kind, data JSONB), mensajes (tabla única por contexto: posta, directo o grupo), mensaje_reacciones, posta_interacciones (guardados, adhesiones y reacciones unificadas), posta_reportes, reportes, posta_vistas, post_juicios, post_veredictos, chat_juicios, post_ocultos, poll_votos y medios. Social y grupos: grupos y grupo_miembros, vinculos, notificaciones, conversaciones con lecturas y estado, usuario_reputacion. Soporte: rate_contadores, idem_claves y auditoria. Sin tablas de borradores ni endpoints de borradores o voz. PK marcadas con * y FK con flecha, cardinalidad pata de gallo.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Sin vistas, funciones ni triggers en el backend actual. Normalización: claves primarias UUID, foráneas explícitas, atributos atómicos (1FN), dependencia total de la clave (2FN) y sin dependencias transitivas (3FN); los seis canales viven en un contrato versionado y las plantillas en tabla propia en vez de repetirse como texto.'
				},
				{
					tipo: 'figura',
					id: 'fig-verificacion',
					svg: 'verificacion',
					leyenda: 'Zona de mercado: país y provincia declarados, filtro sin acentos. Sin GPS ni IP por diseño.',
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
			title: 'Estructura del repositorio',
			bloques: [
				{
					tipo: 'codigo',
					lenguaje: 'text',
					texto:
						'backend/\n  src/index.ts app.ts db.ts env.ts time.ts\n  src/contracts/    vocabulario compartido: canales, verbos, reacciones, doc, límites\n  src/schema/       33 tablas (auth, posts, groups, social, moderation, system)\n  src/api/modules/  un módulo por dominio, un archivo por endpoint:\n                    admin auth events groups health legales media posts social world\n  src/api/errors/   códigos SQLSTATE/Valibot + borde onError\n  src/api/middleware/ guards de acceso, límites y validación por fuente\n  src/api/jobs/     planificador y seis purgas (tokens, cuentas, postas, medios, avisos, auditoría)\n  src/api/notify/   canales de aviso (log, smtp, sms) con cola y reintentos\n  drizzle/          migraciones SQL generadas (drizzle-kit generate)\n  tests/            29 casos en 9 archivos\nfrontend/src/\n  routes/           feed, mensajes, grupos, notificaciones, user, ajustes, admin, carpeta…\n  lib/core/         http + async (Resource/Action)\n  lib/contracts/    espejo generado de los contratos del backend\n  lib/domain/       tipos, límites y reglas\n  lib/features/     admin auth carpeta errores legales media messages nav posts settings social ventanas world\n  lib/design-system/ primitivas + Field + ConfirmHost\n  lib/stores/       theme, toast, session, canales, notifications\nscripts/            verificaciones de contratos, diseño, idioma, estilo y tipografía'
				}
			]
		},
		{
			id: 'anexo-instalacion',
			numero: 'E',
			title: 'Instalación y puesta en marcha',
			bloques: [
				{
					tipo: 'codigo',
					lenguaje: 'bash',
					texto:
						'# Backend (requiere PostgreSQL en marcha)\ncp backend/.env.example backend/.env  # editar PG_USER y PG_DB\ncd backend && bun run db:migrate  # aplica drizzle/ (revisar qué pisa antes)\ncd backend && bun run dev  # escucha en 127.0.0.1:8081\n\n# Frontend\ncd frontend && bun install && bun run dev  # puerto 1420'
				},
				{
					tipo: 'parrafo',
					texto:
						'Verificado al 09/10/2026: tipos y cliente regenerado en verde en ambos proyectos. El arranque con base real requiere PostgreSQL en marcha.'
				}
			]
		},
		{
			id: 'anexo-capturas',
			numero: 'F',
			title: 'Capturas de la aplicación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Capturas tomadas en entorno real a 1440 px: PostgreSQL + backend con seed (12 publicaciones demo en los seis canales) y frontend dev con sesión de prueba (datos no personales). Procedimiento: bun scripts/manual-capturas.ts (CDP contra headless-shell).'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-red-claro',
					src: '/capturas/manual-feed.png',
					leyenda: 'Red con datos (claro) — publicaciones y filtros por canal.',
					fuente: 'Captura 1440 px, tema claro.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-formulario',
					src: '/capturas/manual-publicar.png',
					leyenda: 'Formulario de publicación.',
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
					src: '/capturas/manual-detalle.png',
					leyenda: 'Detalle de una publicación con datos de autor.',
					fuente: 'Captura 1440 px.'
				}
			]
		},
		{
			id: 'anexo-atribuciones',
			numero: 'G',
			title: 'Atribuciones',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Logos de tecnologías: Simple Icons, dominio público CC0; colores oficiales de cada marca.',
						'Logo UTN-FRT: marca de la Universidad Tecnológica Nacional, uso académico.',
						'Tipografías Fraunces y Figtree: SIL Open Font License (Fontsource).'
					]
				}
			]
		},
		{
			id: 'anexo-tablero',
			numero: 'H',
			title: 'Tablero Kanban: tarjetas y estados',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Tablero al cierre del proyecto (C18-19): tres columnas (Por hacer, En curso y Terminado) con límite de una tarjeta en curso. Cada tarjeta trae identificador, unidad de trabajo, historia de usuario, prioridad, puntos y estado. Solo queda en curso la defensa oral.'
				},
				{
					tipo: 'tabla',
					id: 'tablero-kanban',
					cabeza: ['ID', 'Unidad de trabajo', 'Historia', 'Prioridad', 'Puntos', 'Estado'],
					leyenda: 'Tarjetas del tablero: 15 terminadas, 1 en curso.',
					rows: [
						['TJ-01', 'Registro, login, sesiones y segundo factor', 'HU-01', 'Alta', '8', 'Terminado'],
						['TJ-02', 'Publicación por canales con validación de mercado', 'HU-02', 'Alta', '8', 'Terminado'],
						['TJ-03', 'Feed, filtros y búsqueda viva', 'HU-03', 'Alta', '8', 'Terminado'],
						['TJ-04', 'Reacciones, adhesiones, guardados y encuestas', 'HU-04', 'Media', '—', 'Terminado'],
						['TJ-05', 'Comentarios en hilos', 'HU-05', 'Media', '—', 'Terminado'],
						['TJ-06', 'Resolución, edición y baja propia', 'HU-06', 'Media', '—', 'Terminado'],
						['TJ-07', 'Mensajes directos y encuentros', 'HU-08', 'Alta', '5', 'Terminado'],
						['TJ-08', 'Grupos y solicitudes', 'HU-09', 'Media', '5', 'Terminado'],
						['TJ-09', 'Notificaciones', 'Transversal (HU-02 a HU-09)', 'Media', '3', 'Terminado'],
						['TJ-10', 'Perfil, reputación y red', 'HU-07', 'Media', '3', 'Terminado'],
						['TJ-11', 'Ajustes, cuenta y exportación de datos', 'HU-12', 'Media', '5', 'Terminado'],
						['TJ-12', 'Administración, moderación y auditoría', 'HU-10, HU-11', 'Alta', '8', 'Terminado'],
						['TJ-13', 'Carpeta web y PDF', 'Transversal', 'Media', '5', 'Terminado'],
						['TJ-14', 'Tests, calidad y correcciones', 'Transversal', 'Alta', '5', 'Terminado'],
						['TJ-15', 'Despliegue, seed y documentación', 'Transversal', 'Media', '3', 'Terminado'],
						['TJ-16', 'Defensa oral', 'Transversal', 'Alta', '—', 'En curso']
					]
				}
			]
		},
		{
			id: 'anexo-tecnologias',
			numero: 'I',
			title: 'Tecnologías: versiones y licencias',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Las tecnologías solo se detallan en este anexo: cada fila indica versión tomada de package.json, licencia y rol.'
				},
				{
					tipo: 'tabla',
					id: 'tecnologias-en-uso',
					cabeza: ['Tecnología', 'Versión', 'Licencia', 'Rol'],
					leyenda: 'Tecnologías en uso.',
					rows: TECNOLOGIAS_EN_USO.map(rowTec)
				},
				{
					tipo: 'tabla',
					id: 'tecnologias-previstas',
					cabeza: ['Tecnología', 'Versión', 'Licencia', 'Rol previsto'],
					leyenda: 'Tecnologías previstas (trabajo futuro).',
					rows: TECNOLOGIAS_PREVISTAS.map(rowTec)
				},
				{
					tipo: 'parrafo',
					texto:
						'Las previstas figuran como previstas porque no hay código ni dependencia de ellas en el repo.'
					}
				]
			},
			{
				id: 'anexo-manual',
				numero: 'J',
				title: 'Manual de usuario',
				bloques: [
					{
						tipo: 'parrafo',
						texto:
							'Guía paso a paso con el frente real: capturas a 1440 px en tema claro, con sesión de prueba (datos demo, nada personal). Procedimiento: bun scripts/manual-capturas.ts (CDP contra headless-shell).'
					},
					{ tipo: 'subtitulo', texto: 'MU-01 Crear cuenta' },
					{
						tipo: 'captura',
						id: 'fig-manual-registro',
						src: '/capturas/manual-registro.png',
						leyenda: 'Formulario de creación de cuenta.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Abrir /register o tocar Crear cuenta.',
							'Elegir usuario (3 a 30 caracteres, sin espacios), email, contraseña y nombre; el teléfono es opcional.',
							'Al registrarse llega un código para verificar el email; sin esa verificación la cuenta queda limitada.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-02 Ingresar' },
					{
						tipo: 'captura',
						id: 'fig-manual-login',
						src: '/capturas/manual-login.png',
						leyenda: 'Ingreso con usuario o email y contraseña.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Abrir /login, escribir usuario o email y contraseña.',
							'Recordarme en este dispositivo deja la sesión iniciada; en una computadora compartida no se marca.',
							'Si hay segundo factor activado, pide el código de 6 dígitos tras la contraseña; ¿Olvidaste tu contraseña? inicia el recupero.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-03 Recorrer el feed' },
					{
						tipo: 'captura',
						id: 'fig-manual-feed',
						src: '/capturas/manual-feed.png',
						leyenda: 'Feed con pestañas por canal y panel de filtros.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Las pestañas Todo, Siguiendo, Mercado, Eventos, Ayuda, Alertas y Sistema filtran por canal.',
							'El panel Filtros combina palabras, persona, grupo, fechas, solo con fotos y zona; se aplica con Aplicar.',
							'El buscador de arriba encuentra publicaciones, personas y grupos con tolerancia a tildes.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-04 Publicar' },
					{
						tipo: 'captura',
						id: 'fig-manual-publicar',
						src: '/capturas/manual-publicar.png',
						leyenda: 'Nueva publicación: audiencia, canal y editor de bloques.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Tocar Publicar; primero se elige quién la ve (Pública, Seguidores, Amigos, Mejores, Pareja, Grupo o Elegir).',
							'Luego el canal: mercado pide precio, operación y zona (país y provincia); eventos pide fecha y lugar.',
							'El editor acepta texto con formato, fotos, listas y tablas; Publicar la deja visible según la audiencia.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-05 Ver el detalle e interactuar' },
					{
						tipo: 'captura',
						id: 'fig-manual-detalle',
						src: '/capturas/manual-detalle.png',
						leyenda: 'Detalle con comentarios, métricas y resolución.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Las pestañas Comentarios, Métricas y Más separan la conversación de los números.',
							'En mercado, Confirmar disponibilidad avanza la venta; la oferta de un comprador llega como comentario.',
							'La autora resuelve, edita o da de baja desde el menú de la publicación.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-06 Mensajes directos' },
					{
						tipo: 'captura',
						id: 'fig-manual-mensajes',
						src: '/capturas/manual-mensajes.png',
						leyenda: 'Bandeja con chats y solicitudes.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Nuevo empieza una conversación buscando a la persona.',
							'La pestaña Solicitudes recibe los pedidos de chat: hay que aceptar antes de conversar.',
							'Desde el menú de un chat se exporta o imprime la conversación.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-07 Grupos' },
					{
						tipo: 'captura',
						id: 'fig-manual-grupos',
						src: '/capturas/manual-grupos.png',
						leyenda: 'Grupos con acción para crear el primero.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Crear grupo pide nombre y descripción; la creadora queda como propietaria.',
							'Propietaria y administradoras invitan, aceptan solicitudes y cambian roles; la propiedad se traspasa.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-08 Perfil' },
					{
						tipo: 'captura',
						id: 'fig-manual-perfil',
						src: '/capturas/manual-perfil.png',
						leyenda: 'Perfil con publicaciones y datos.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Las pestañas Publicaciones y Sobre mí separan la actividad de los datos.',
							'En perfil ajeno se sigue, se pide vínculo o se bloquea; en el propio se edita con Editar perfil.'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-09 Ajustes y datos' },
					{
						tipo: 'captura',
						id: 'fig-manual-ajustes',
						src: '/capturas/manual-ajustes.png',
						leyenda: 'Ajustes por secciones con ayuda contextual.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Perfil, Seguridad (contraseña y segundo factor), Privacidad, Avisos, Bloqueados, Apariencia y Mis datos.',
							'Mis datos exporta la copia en JSON, ZIP o CSV por tabla; Zona de peligro da de baja la cuenta (reversible).'
						]
					},
					{ tipo: 'subtitulo', texto: 'MU-10 Administración' },
					{
						tipo: 'captura',
						id: 'fig-manual-admin',
						src: '/capturas/manual-admin.png',
						leyenda: 'Panel admin: usuarios, reportes y auditoría.',
						fuente: 'Captura 1440 px.'
					},
					{
						tipo: 'lista',
						items: [
							'Solo rol administrador: /admin con Usuarios, Reportes y Auditoría.',
							'Los reportes se resuelven con descarte, ocultamiento, advertencia, suspensión o baja; todo queda en auditoría.'
						]
					}
				]
			},
			{
				id: 'anexo-requerimientos',
				numero: 'K',
				title: 'Requerimientos de hardware y software',
				bloques: [
					{
						tipo: 'parrafo',
						texto:
							'Mínimos para correr el sistema: el cliente es una SPA estática (cualquier hosting sirve); el servidor necesita Bun y PostgreSQL 16 en la misma red o máquina.'
					},
					{
						tipo: 'tabla',
						id: 'req-cliente',
						cabeza: ['Recurso', 'Mínimo'],
						leyenda: 'Requerimientos del cliente.',
						rows: [
							['Navegador', 'Versión vigente de Chrome, Edge, Firefox o Safari, con JavaScript activado'],
							['Pantalla', '360 px de ancho (móvil) en adelante; 1440 px recomendado para el panel admin'],
							['Red', 'Banda ancha para fotos y tiempo real; la lectura funciona con conexiones lentas'],
							['Notificaciones push', 'Navegador con Push API y Service Workers (no disponible en modo incógnito iOS)']
						]
					},
					{
						tipo: 'tabla',
						id: 'req-servidor',
						cabeza: ['Recurso', 'Mínimo'],
						leyenda: 'Requerimientos del servidor.',
						rows: [
							['CPU', '1 vCPU (2 recomendados con transcripción local de voz)'],
							['Memoria', '1 GB (2 GB recomendados con seed demo y Laya en marcha)'],
							['Disco', '10 GB SSD (base + fotos locales + WAL de Postgres)'],
							['Sistema', 'Linux x86_64 con Bun 1.x y PostgreSQL 16 con extensiones de búsqueda en español'],
							['Red', 'HTTPS con certificado válido; cookies seguras para app + API en orígenes distintos']
						]
					}
				]
			}
		]
};
