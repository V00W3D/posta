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
						['POST', '/register', 'Público', '201 + {user_id}', '400, 409'],
						['POST', '/login', 'Público', '201 + token', '400, 401'],
						['POST', '/logout', 'Sesión', '200', '401, 404'],
						['POST', '/verify/email/request', 'Sesión', '201', '400, 401'],
						['POST', '/verify/email/confirm', 'Sesión', '200', '400, 401'],
						['POST', '/verify/phone/request', 'Sesión', '201', '400, 401'],
						['POST', '/verify/phone/confirm', 'Sesión', '200', '400, 401'],
						['POST', '/recovery/request', 'Público', '201', '400'],
						['POST', '/recovery/reset', 'Público', '200', '400'],
						['GET', '/postas', 'Público', '200 + lista', '—'],
						['POST', '/postas', 'Sesión', '201 + posta', '400, 401'],
						['GET', '/postas/{id}', 'Público', '200 + posta', '400, 404'],
						['PATCH', '/postas/{id}', 'Sesión', '200 + posta', '400, 401, 404'],
						['PATCH', '/postas/{id}/resolver', 'Sesión', '200 + posta', '400, 401, 404'],
						['PATCH', '/postas/{id}/reservar', 'Sesión', '200 + posta', '400, 401, 404, 409'],
						['DELETE', '/postas/{id}', 'Sesión', '204', '400, 401, 404'],
						['GET', '/categorias', 'Público', '200 + lista', '—'],
						['GET', '/plantillas/{categoria}', 'Público', '200 + plantilla', '404'],
						['GET', '/zona/verificar', 'Público', '200 + veredicto', '400'],
						['GET', '/zonas', 'Público', '200 + lista', '—'],
						['POST', '/voz/transcribir', 'Sesión', '200 + texto', '400, 401, 413, 503'],
						['GET', '/admin/users', 'Admin', '200 + lista', '401, 403'],
						['PATCH', '/admin/users/{id}/rol', 'Admin', '200 + usuario', '400, 401, 403, 404'],
						['DELETE', '/admin/users/{id}', 'Admin', '204', '401, 403, 404'],
						['GET', '/', 'Público', '200 / 503', '—'],
						['HEAD', '/', 'Público', '200 / 503 sin cuerpo', '—']
					]
				},
				{
					tipo: 'parrafo',
					texto: 'Todos los errores usan el sobre {error:{code,message}} con códigos NOT_FOUND, UNAUTHORIZED, FORBIDDEN, CONFLICT, VALIDATION, PAYLOAD_TOO_LARGE, UNAVAILABLE e INTERNAL. Voz: cuerpo en bytes WAV crudos (Content-Type audio/wav, tope 10 MB y 120 s), transcribe con Whisper tiny local en español y sin modelo configurado (VOZ_MODEL) responde 503.'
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
					texto: 'Convenciones de las figuras: trazo 1 pt, radio 3 px, texto Figtree ≥9 pt, punteado = previsto/no implementado. Toda figura usa paleta --doc-* y respeta rejilla de 8 pt.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-identidad',
					svg: 'der-identidad',
					leyenda: 'DER — dominio identidad (users, sessions, devices).',
					fuente: 'Elaboración propia desde backend/sql/schema.sql.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda: 'DER — dominio contenido (postas, categorías, zonas) y borradores previstos punteados.',
					fuente: 'Elaboración propia desde backend/sql/schema.sql.'
				},
				{
					tipo: 'parrafo',
					texto: 'Quince tablas en tres dominios. Identidad: roles, sexes, device_types, users (con borrado lógico), user_names (nombres por kind y posición), devices (fingerprint SHA-256 único), sessions (token hasheado, expiración, revocación) y user_tokens. Contenido: categorias (catálogo con slug único), plantillas (esquema de items por categoría), zones (polígono GeoJSON), postas (autor, categoría, regla, resolved/resolved_by, borrado lógico) y posta_items. Futuro agente: posta_borradores y posta_borrador_mensajes, diseñadas y sin uso todavía. PK marcadas con * y FK con →, cardinalidad pata de gallo.'
				},
				{
					tipo: 'parrafo',
					texto: 'Vistas: v_users_full, v_sessions_active, v_user_devices y v_postas_activas (solo postas vigentes, no borradas ni vencidas). Funciones y triggers: updated_at automático, sincronización de borrado lógico, rol por defecto y rotación de una sesión activa por dupla usuario-dispositivo. Normalización: claves primarias UUID, foráneas explícitas, atributos atómicos (1FN), dependencia total de la clave (2FN) y sin dependencias transitivas (3FN); el catálogo y las zonas viven en tablas propias en vez de repetirse como texto.'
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
					leyenda: 'Pipeline de verificación: test → tipos → lint → build.',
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
					texto: 'backend/src/\n  main.rs config/ modules/ utils/ sql/\n  config/http.rs  serve(): banner [TOKIO-PG], tabla de rutas, run()\n  config/mod.rs   Config tipado (database_url, bind, pool, cors)\n  config/pgsql.rs POOL OnceLock + init() + pool()\n  modules/auth/register.rs  POST /register (contrato+service+ruta)\n  modules/health.rs         GET+HEAD / (salud, objeto plano)\n  utils/routes.rs all_routes(): registro único (montaje+banner+OpenAPI)\n  utils/db.rs     query/query_one/query_opt/execute, sin builders ni macros\n  utils/crypto.rs Argon2 + tokens con hash\n  sql/          schema.sql + seed.sql\nfrontend/src/\n  lib/core/         http + async (Resource/Action)\n  lib/domain/       tipos, límites y reglas\n  lib/features/     postas, mapa, carpeta\n  lib/design-system/ primitivas + Field + ConfirmHost\n  lib/stores/       theme, toast, session, categorias'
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
					texto: '# Backend (requiere PostgreSQL en marcha)\ncp backend/.env.example backend/.env  # editar DATABASE_URL\npsql "$DATABASE_URL" -f backend/sql/schema.sql\npsql "$DATABASE_URL" -f backend/sql/seed.sql\ncd backend && cargo run  # escucha en BIND_ADDR\n\n# Frontend\ncd frontend && bun install && bun run dev  # puerto 1420'
				},
				{
					tipo: 'parrafo',
					texto: 'Verificado al 19/09/2026: compilación y tests de ambos proyectos en verde. El arranque con base real requiere PostgreSQL en marcha.'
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
					texto: 'Capturas tomadas en entorno real con PostgreSQL + backend con seed (4 postas) y frontend en claro/oscuro a 1440 px, con datos no personales de prueba. Procedimiento: backend con seed, frontend con mock de API cuando el entorno no permite conexión directa, captura con Playwright.'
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
					id: 'fig-captura-cartelera-oscuro',
					src: '/capturas/cartelera-oscuro.png',
					leyenda: 'Cartelera con datos (oscuro) — mismo contenido, tema oscuro.',
					fuente: 'Captura 1440 px, tema oscuro.'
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
						'Datos geográficos y tiles: © contribuidores de OpenStreetMap, licencia ODbL (openstreetmap.org/copyright); atribución visible en el mapa.',
						'Logo UTN-FRT: marca de la Universidad Tecnológica Nacional, uso académico.',
						'Tipografías Fraunces y Figtree: SIL Open Font License (Fontsource).'
					]
				}
			]
		}
	]
};
