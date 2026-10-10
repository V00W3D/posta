// Anexos — glosario, API, modelo, repo, instalación, capturas, atribuciones.

import type { Seccion } from './tipos';
import { GLOSARIO } from './glosario';
import { TECNOLOGIAS_EN_USO, TECNOLOGIAS_PREVISTAS } from './tecnologias';
import type { FichaTec } from './tipos';
import type { Tecnologia as TecnologiaBase } from './tecnologias';

const fichaTec = (t: TecnologiaBase): FichaTec => ({
	nombre: t.nombre,
	icono: t.icono,
	autor: t.autor,
	url: t.url,
	licencia: t.licencia,
	version: t.version,
	rol: t.rol
});

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '12',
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
					leyenda: 'Contrato vigente de la API: 159 rutas (generado del registry del backend).',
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
						['GET', '/me/push/clave', 'Sesión', '200', '—'],
						['POST', '/me/push/suscripcion', 'Sesión', '200', '—'],
						['DELETE', '/me/push/suscripcion', 'Sesión', '200', '—'],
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
			id: 'anexo-repo',
			numero: 'C',
			title: 'Estructura del repositorio',
			bloques: [
				{
					tipo: 'codigo',
					lenguaje: 'text',
					texto:
						'backend/\n  src/index.ts app.ts db.ts env.ts time.ts\n  src/contracts/    vocabulario compartido: canales, verbos, reacciones, doc, límites\n  src/schema/       40 tablas (auth, posts, groups, social, moderation, system)\n  src/api/modules/  un módulo por dominio, un archivo por endpoint:\n                    admin auth events groups health legales media posts social world\n  src/api/errors/   códigos SQLSTATE/Valibot + borde onError\n  src/api/middleware/ guards de acceso, límites y validación por fuente\n  src/api/jobs/     planificador y seis purgas (tokens, cuentas, postas, medios, avisos, auditoría)\n  src/api/notify/   canales de aviso (log, smtp, sms) con cola y reintentos\n  drizzle/          migraciones SQL generadas (drizzle-kit generate)\n  tests/            27 tests en 9 archivos\nfrontend/src/\n  routes/           feed, mensajes, grupos, notificaciones, user, ajustes, admin, carpeta…\n  lib/core/         http + async (Resource/Action)\n  lib/contracts/    espejo generado de los contratos del backend\n  lib/domain/       tipos, límites y reglas\n  lib/features/     admin auth carpeta errores legales media messages nav posts settings social ventanas world\n  lib/design-system/ primitivas + Field + ConfirmHost\n  lib/stores/       theme, toast, session, canales, notifications\nscripts/            verificaciones de contratos, diseño, idioma, estilo y tipografía'
				}
			]
		},
		{
			id: 'anexo-instalacion',
			numero: 'D',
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
			id: 'anexo-tecnologias',
			numero: 'E',
			title: 'Tecnologías: versiones y licencias',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Las tecnologías solo se detallan en este anexo: cada ficha indica creador, sitio oficial, licencia, versión tomada de package.json y rol.'
				},
				{
					tipo: 'ficha-tec',
					id: 'tecnologias-en-uso',
					leyenda: 'Tecnologías en uso (ficha por tecnología: creador, sitio oficial, licencia, versión y rol).',
					fichas: TECNOLOGIAS_EN_USO.map(fichaTec)
				},
				{
					tipo: 'ficha-tec',
					id: 'tecnologias-previstas',
					leyenda: 'Tecnologías previstas, trabajo futuro (misma ficha; sin código ni dependencia en el repo).',
					fichas: TECNOLOGIAS_PREVISTAS.map(fichaTec)
				},
				{
					tipo: 'parrafo',
					texto:
						'Las previstas figuran como previstas porque no hay código ni dependencia de ellas en el repo.'
					}
				]
			},
	]
};
