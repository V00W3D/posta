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
	reference: t.reference,
	version: t.version,
	rol: t.rol
});

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '11',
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
					leyenda: 'Contrato vigente de la API: 139 rutas (registry del backend, revisado el 15/10/2026).',
					rows: [
						['GET', '/admin/auditoria/eventos', 'Admin', '200', '—'],
						['GET', '/admin/carpeta', 'Admin', '200', '404'],
						['GET', '/admin/reportes/objetos', 'Admin', '200', '—'],
						['PATCH', '/admin/reportes/objetos/:id', 'Admin', '200', '—'],
						['GET', '/admin/usuarios', 'Admin', '200', '—'],
						['DELETE', '/admin/usuarios/:id', 'Admin', '204', '—'],
						['PATCH', '/admin/usuarios/:id/restaurar', 'Admin', '200', '—'],
						['PATCH', '/admin/usuarios/:id/rol', 'Admin', '200', '—'],
						['GET', '/admin/veredictos', 'Admin', '200', '—'],
						['POST', '/admin/veredictos', 'Admin', '200', '—'],
						['POST', '/admin/veredictos/levantar', 'Admin', '200', '—'],
						['GET', '/canales', 'Público', '200', '—'],
						['PATCH', '/comentarios/:id', 'Sesión', '200', '—'],
						['DELETE', '/comentarios/:id', 'Sesión', '204', '—'],
						['GET', '/comentarios/:id/reacciones', 'Público', '200', '—'],
						['PUT', '/comentarios/:id/reacciones/:emoji', 'Sesión', '200, 201', '—'],
						['DELETE', '/comentarios/:id/reacciones/:emoji', 'Sesión', '204', '—'],
						['GET', '/conversaciones', 'Sesión', '200', '—'],
						['POST', '/conversaciones', 'Sesión', '201', '—'],
						['PATCH', '/conversaciones/:id', 'Sesión', '200, 204', '—'],
						['GET', '/conversaciones/:id/acuerdo', 'Sesión', '200', '403, 404'],
						['POST', '/conversaciones/:id/cerrar', 'Sesión', '200', '403'],
						['GET', '/conversaciones/:id/mensajes', 'Sesión', '200', '—'],
						['POST', '/conversaciones/:id/mensajes', 'Sesión', '201', '—'],
						['PATCH', '/conversaciones/:id/voto', 'Sesión', '200', '409'],
						['GET', '/enlaces/vista-previa', 'Sesión', '200', '—'],
						['GET', '/eventos', 'Sesión', '101', '429'],
						['GET', '/grupos', 'Público', '200', '—'],
						['POST', '/grupos', 'Sesión', '201', '409'],
						['GET', '/grupos/:slug', 'Público', '200', '—'],
						['PATCH', '/grupos/:slug', 'Sesión', '200', '—'],
						['DELETE', '/grupos/:slug', 'Sesión', '200', '—'],
						['GET', '/grupos/:slug/miembros', 'Sesión', '200', '—'],
						['PUT', '/grupos/:slug/miembros/:username', 'Sesión', '200, 201', '409'],
						['PATCH', '/grupos/:slug/miembros/:username', 'Sesión', '200', '—'],
						['DELETE', '/grupos/:slug/miembros/:username', 'Sesión', '200', '409'],
						['GET', '/grupos/:slug/miembros/me', 'Sesión', '200', '—'],
						['GET', '/health', 'Público', '200', '—'],
						['HEAD', '/health', 'Público', '200', '—'],
						['GET', '/health/ready', 'Público', '200', '503'],
						['GET', '/legales/normas', 'Público', '200', '—'],
						['GET', '/legales/privacidad', 'Público', '200', '—'],
						['GET', '/legales/terminos', 'Público', '200', '—'],
						['GET', '/me', 'Sesión', '200', '—'],
						['DELETE', '/me', 'Sesión', '200', '409'],
						['GET', '/me/2fa', 'Sesión', '200', '—'],
						['POST', '/me/2fa', 'Sesión', '201', '400'],
						['PATCH', '/me/2fa', 'Sesión', '200', '400'],
						['POST', '/me/aceptaciones', 'Sesión', '201', '—'],
						['GET', '/me/ajustes', 'Sesión', '200', '—'],
						['PATCH', '/me/ajustes', 'Sesión', '200', '—'],
						['GET', '/me/atributos', 'Sesión', '200', '—'],
						['PUT', '/me/atributos', 'Sesión', '200', '—'],
						['PUT', '/me/atributos/:clave', 'Sesión', '200', '—'],
						['DELETE', '/me/atributos/:clave', 'Sesión', '200', '—'],
						['PATCH', '/me/atributos/:clave/visibilidad', 'Sesión', '200', '—'],
						['GET', '/me/bloqueos', 'Sesión', '200', '—'],
						['PUT', '/me/bloqueos/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/bloqueos/:username', 'Sesión', '204', '—'],
						['PUT', '/me/cercanos/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/cercanos/:username', 'Sesión', '204', '—'],
						['GET', '/me/contacto', 'Sesión', '200', '—'],
						['PATCH', '/me/contacto', 'Sesión', '200', '409'],
						['PATCH', '/me/contrasena', 'Sesión', '200', '409'],
						['POST', '/me/exportaciones', 'Sesión', '202', '403, 429'],
						['GET', '/me/exportaciones/:id', 'Sesión', '200', '—'],
						['GET', '/me/grupos', 'Sesión', '200', '—'],
						['GET', '/me/guardados', 'Sesión', '200', '—'],
						['PUT', '/me/guardados/:id', 'Sesión', '200, 201, 204', '—'],
						['DELETE', '/me/guardados/:id', 'Sesión', '204', '—'],
						['GET', '/me/memoria', 'Sesión', '200', '—'],
						['GET', '/me/perfil', 'Sesión', '200', '—'],
						['PATCH', '/me/perfil', 'Sesión', '200', '—'],
						['PUT', '/me/seguidos/:username', 'Sesión', '200, 201, 202', '—'],
						['DELETE', '/me/seguidos/:username', 'Sesión', '204', '—'],
						['GET', '/me/silencios', 'Sesión', '200', '—'],
						['PUT', '/me/silencios/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/silencios/:username', 'Sesión', '204', '—'],
						['GET', '/me/solicitudes', 'Sesión', '200', '—'],
						['PATCH', '/me/solicitudes/:username', 'Sesión', '200, 204', '—'],
						['GET', '/me/sugerencias/usuarios', 'Sesión', '200', '—'],
						['POST', '/me/suscripciones-push', 'Sesión', '201', '—'],
						['DELETE', '/me/suscripciones-push/:id', 'Sesión', '204', '—'],
						['POST', '/me/verificaciones', 'Sesión', '202', '—'],
						['PATCH', '/me/verificaciones/:canal', 'Sesión', '200', '400'],
						['PUT', '/me/vinculos/amistad/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/vinculos/amistad/:username', 'Sesión', '200', '—'],
						['PUT', '/me/vinculos/mejor/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/vinculos/mejor/:username', 'Sesión', '200', '—'],
						['PUT', '/me/vinculos/pareja/:username', 'Sesión', '200', '—'],
						['DELETE', '/me/vinculos/pareja/:username', 'Sesión', '200', '—'],
						['POST', '/medios', 'Sesión', '201', '400, 413'],
						['GET', '/medios/:id', 'Público', '200', '—'],
						['PATCH', '/mensajes/:id', 'Sesión', '200', '—'],
						['DELETE', '/mensajes/:id', 'Sesión', '204', '—'],
						['GET', '/notificaciones', 'Sesión', '200', '—'],
						['PATCH', '/notificaciones/:id', 'Sesión', '200', '—'],
						['GET', '/notificaciones/contador', 'Sesión', '200', '—'],
						['POST', '/notificaciones/leer-todas', 'Sesión', '200', '—'],
						['GET', '/postas', 'Público', '200', '—'],
						['POST', '/postas', 'Sesión', '201', '—'],
						['GET', '/postas/:id', 'Público', '200', '—'],
						['PATCH', '/postas/:id', 'Sesión', '200', '—'],
						['DELETE', '/postas/:id', 'Sesión', '204', '—'],
						['PUT', '/postas/:id/adhesiones/:tipo', 'Sesión', '200, 201', '—'],
						['DELETE', '/postas/:id/adhesiones/:tipo', 'Sesión', '204', '—'],
						['POST', '/postas/:id/asistencia', 'Sesión', '200', '404'],
						['DELETE', '/postas/:id/asistencia', 'Sesión', '204', '404'],
						['GET', '/postas/:id/asistentes', 'Sesión', '200', '403, 404'],
						['PATCH', '/postas/:id/asistentes/:userId', 'Sesión', '200', '403, 404'],
						['GET', '/postas/:id/comentarios', 'Público', '200', '—'],
						['POST', '/postas/:id/comentarios', 'Sesión', '201', '—'],
						['PUT', '/postas/:id/encuentro', 'Sesión', '201', '—'],
						['GET', '/postas/:id/encuesta', 'Sesión', '200', '—'],
						['PUT', '/postas/:id/encuesta/voto', 'Sesión', '200', '—'],
						['GET', '/postas/:id/juicio', 'Público', '200', '—'],
						['GET', '/postas/:id/ofertas', 'Sesión', '200', '403, 404'],
						['GET', '/postas/:id/pdf', 'Público', '200', '403, 404'],
						['GET', '/postas/:id/reacciones', 'Público', '200', '—'],
						['PUT', '/postas/:id/reacciones/:emoji', 'Sesión', '200, 201', '—'],
						['DELETE', '/postas/:id/reacciones/:emoji', 'Sesión', '204', '—'],
						['GET', '/postas/:id/tarjeta', 'Público', '200', '—'],
						['GET', '/postas/:id/vistas', 'Sesión', '200', '—'],
						['POST', '/postas/:id/vistas', 'Sesión', '200, 201', '—'],
						['GET', '/push/clave-publica', 'Público', '200', '—'],
						['POST', '/recuperaciones', 'Público', '202', '—'],
						['POST', '/recuperaciones/restablecer', 'Público', '200', '—'],
						['POST', '/reportes/objetos', 'Sesión', '200, 201', '—'],
						['GET', '/sesiones', 'Sesión', '200', '—'],
						['POST', '/sesiones', 'Público', '201', '401, 403'],
						['DELETE', '/sesiones', 'Sesión', '200', '—'],
						['POST', '/sesiones/2fa', 'Público', '201', '400, 401'],
						['DELETE', '/sesiones/:familia', 'Sesión', '200', '—'],
						['DELETE', '/sesiones/actual', 'Público', '204', '—'],
						['GET', '/usuarios', 'Público', '200', '—'],
						['POST', '/usuarios', 'Público', '201', '—'],
						['GET', '/usuarios/:username', 'Público', '200', '—'],
						['GET', '/usuarios/:username/atributos', 'Público', '200', '—'],
						['GET', '/vivo', 'Público', '101', '—']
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
			id: 'anexo-tecnologias',
			numero: 'C',
			title: 'Tecnologías: versiones, licencias y referencias',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Las tecnologías solo se detallan en este anexo: cada ficha indica creador, sitio oficial, licencia, versión tomada de package.json, rol y su referencia APA.'
				},
				{
					tipo: 'ficha-tec',
					id: 'tecnologias-en-uso',
					leyenda:
						'Tecnologías en uso (ficha por tecnología: creador, sitio oficial, licencia, versión, rol y referencia).',
					fichas: TECNOLOGIAS_EN_USO.map(fichaTec)
				},
				{
					tipo: 'ficha-tec',
					id: 'tecnologias-previstas',
					leyenda:
						'Tecnologías previstas, trabajo futuro (misma ficha; sin código ni dependencia en el repo).',
					fichas: TECNOLOGIAS_PREVISTAS.map(fichaTec)
				},
				{
					tipo: 'parrafo',
					texto:
						'Las previstas figuran como previstas porque no hay código ni dependencia de ellas en el repo.'
				},
				{
					tipo: 'subtitulo',
					texto: 'Otras referencias (APA 7: antecedentes, cátedra y normativa)'
				},
				{
					tipo: 'lista',
					items: [
					`Mercado Libre, Inc. (2026). About MELI: ecosistema de comercio en 18 países. https://investor.mercadolibre.com/about-meli. (Consulta: 19/09/2026).`,
					`Meta. (2016). Introducing Marketplace: buy and sell with your local community (M. Ku). https://about.fb.com/news/2016/10/introducing-marketplace-buy-and-sell-with-your-local-community/. (Consulta: 19/09/2026).`,
					`Nextdoor, Inc. (2026). About Nextdoor: red vecinal, 110M de vecinos. https://about.nextdoor.com. (Consulta: 19/09/2026).`,
					`Politi, R. (2025). Gestión de Desarrollo de Software: clases 1 a 25 [Material de cátedra no publicado]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.`,
					`Universidad Tecnológica Nacional, Facultad Regional Tucumán. (2025). Guía para la Carpeta de Presentación del Proyecto PPS-TFI.`,
					`Politi, R. (2026). Gestión de Desarrollo de Software: dossier de cátedra [Material de cátedra no publicado]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.`,
					`Universidad Tecnológica Nacional, Facultad Regional Tucumán. (2026). Introducción al Análisis de Datos: dossier de cátedra, unidades 1 y 2 [Material de cátedra no publicado].`,
					`Universidad Tecnológica Nacional. (2024). Ordenanza Nº 2018: Diseño Curricular TUP Plan 2024; Sobre el TFI (95 hs, seguimiento, defensa).`,
					`WhatsApp LLC. (2026). WhatsApp. https://www.whatsapp.com. (Consulta: 19/09/2026).`,
					`World Wide Web Consortium. (2018). ActivityPub (W3C Recommendation, 23 de enero de 2018). https://www.w3.org/TR/activitypub/. (Consulta: 09/10/2026).`,
				]
			}
		]
	}
]
};

