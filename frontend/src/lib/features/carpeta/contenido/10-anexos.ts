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
						['POST', '/register', 'Público', '200 + token', '400, 409'],
						['POST', '/login', 'Público', '200 + token', '400, 401'],
						['POST', '/logout', 'Sesión', '200', '401, 404'],
						['GET', '/postas', 'Público', '200 + lista', '—'],
						['POST', '/postas', 'Sesión', '201 + posta', '400, 401'],
						['GET', '/postas/{id}', 'Público', '200 + posta', '400, 404'],
						['PATCH', '/postas/{id}/resolver', 'Sesión', '200 + posta', '400, 401, 404'],
						['DELETE', '/postas/{id}', 'Sesión', '204', '400, 401, 404'],
						['GET', '/categorias', 'Público', '200 + lista', '—'],
						['GET', '/zona/verificar', 'Público', '200 + veredicto', '400'],
						['GET', '/health', 'Público', '200 / 503', '—']
					]
				},
				{
					tipo: 'parrafo',
					texto: 'Todos los errores usan el sobre {error:{code,message}} con códigos NOT_FOUND, UNAUTHORIZED, FORBIDDEN, CONFLICT, VALIDATION, UNAVAILABLE e INTERNAL.'
				}
			]
		},
		{
			id: 'anexo-modelo',
			numero: 'C',
			titulo: 'Modelo de datos',
			bloques: [
				{
					tipo: 'figura',
					id: 'fig-der',
					svg: 'der',
					leyenda: 'DER simplificado: entidades y claves.',
					fuente: 'Elaboración propia desde backend/sql/schema.sql.'
				},
				{
					tipo: 'parrafo',
					texto: 'Quince tablas en tres dominios. Identidad: roles, genders, nationalities, device_types, users (con borrado lógico), user_names (nombres por kind y posición), devices (fingerprint SHA-256 único), sessions (token hasheado, expiración, revocación) y user_tokens. Contenido: categorias (catálogo con slug único), zones (polígono GeoJSON), postas (autor, categoría, regla, resolved/resolved_by, borrado lógico) y posta_items. Futuro agente: posta_borradores y posta_borrador_mensajes, diseñadas y sin uso todavía.'
				},
				{
					tipo: 'parrafo',
					texto: 'Vistas: v_users_full, v_sessions_active, v_user_devices y v_postas_activas (solo postas vigentes, no borradas ni vencidas). Funciones y triggers: updated_at automático, sincronización de borrado lógico, rol por defecto y rotación de una sesión activa por dupla usuario-dispositivo. Normalización: claves primarias UUID, foráneas explícitas, atributos atómicos (1FN), dependencia total de la clave (2FN) y sin dependencias transitivas (3FN); el catálogo y las zonas viven en tablas propias en vez de repetirse como texto.'
				},
				{
					tipo: 'figura',
					id: 'fig-zona',
					svg: 'zona',
					leyenda: 'Verificación de zona: del click al veredicto.',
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
					texto: 'backend/src/\n  main.rs server.rs config.rs error.rs crypto.rs\n  db/          pool + builders sin macros\n  http/         contratos, montaje, traza, respuestas\n  contracts/    un caso de uso = I/O + método + ruta + acceso\n  handlers/     lógica por caso de uso\n  repositories/ queries por dominio\n  sql/          schema.sql + seed.sql\nfrontend/src/\n  core/         http + async (Resource/Action)\n  domain/       tipos, límites y reglas\n  features/     postas, mapa, carpeta\n  design-system/ primitivas + Field + ConfirmHost\n  stores/       theme, toast, session, categorias'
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
					texto: '[COMPLETAR: capturas de cartelera, formulario con mapa, estado vacío y modo oscuro, tomadas con la app corriendo y el seed cargado. Procedimiento: bun run dev + backend con seed, capturar a 1440px en claro y oscuro.]'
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
