/**
 * @module contenido
 * @description Contenido de la carpeta de presentación TFI — las 12 secciones
 *              de la guía UTN-FRT como datos tipados. El render vive en
 *              `routes/carpeta`. Lo técnico es real; los datos personales
 *              e institucionales pendientes van marcados [COMPLETAR].
 */

export type Bloque =
	| { tipo: 'parrafo'; texto: string }
	| { tipo: 'lista'; items: string[] }
	| { tipo: 'tabla'; cabeza: string[]; filas: string[][] };

export interface Seccion {
	/** Ancla para el índice (ej. 'resumen'). */
	id: string;
	/** Número de sección ("3"). */
	numero: string;
	titulo: string;
	bloques: Bloque[];
}

export interface Portada {
	proyecto: string;
	autor: string;
	carrera: string;
	institucion: string;
	tutor: string;
	fecha: string;
}

export const PORTADA: Portada = {
	proyecto: 'Posta — Cartelera hiperlocal verificada',
	autor: 'Navarro, Victor Leandro',
	carrera: 'Tecnicatura Universitaria en Programación (TUP) — Plan 2024',
	institucion: 'UTN · Facultad Regional Tucumán (FRT)',
	tutor: '[COMPLETAR: tutor/a académico/a]',
	fecha: '[COMPLETAR: fecha de presentación]'
};

export const SECCIONES: Seccion[] = [
	{
		id: 'resumen',
		numero: '1',
		titulo: 'Resumen Ejecutivo',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'Posta es una cartelera comunitaria digital hiperlocal: centraliza lo que una comunidad ya comparte de boca en boca —lo que vende, lo que busca, lo que encontró, lo que quiere decir— con ubicación verificada contra un catálogo de zonas. No es una red social: el eje no es el vínculo entre personas sino el contenido circulante, citable y resoluble.'
			},
			{
				tipo: 'lista',
				items: [
					'Objetivo principal: cartelera funcional con publicaciones geoverificadas, categorías y resolución, usable como app de escritorio y móvil (Tauri).',
					'Metodología: desarrollo iterativo por intenciones, con contratos tipados entre frontend y backend, validación en ambos lados y verificación automatizada (tests + check + lint + build).',
					'Resultados esperados: aplicación instalable con alta, búsqueda, resolución y baja de postas, catálogo de categorías y verificación geográfica en San Miguel de Tucumán.',
					'Conclusión general: una base verificable y extensible (agente IA posterior) construida con stack moderno y abierto.'
				]
			}
		]
	},
	{
		id: 'introduccion',
		numero: '2',
		titulo: 'Introducción',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'En los barrios, la información útil circula por canales informales: grupos de WhatsApp, carteles en comercios, el boca en boca. Esos canales no tienen búsqueda, ni vigencia, ni verificación de ubicación, ni estado (¿sigue disponible?). Posta nace de esa necesidad concreta: un lugar único donde lo que circula en la comunidad queda publicado, ubicable y resoluble.'
			},
			{
				tipo: 'parrafo',
				texto: 'El trabajo es relevante porque combina un problema real y acotado con tecnología actual: backend en Rust (correctitud y rendimiento), frontend multiplataforma (Tauri) y, a futuro, un agente que interprete pedidos en lenguaje natural.'
			},
			{
				tipo: 'lista',
				items: [
					'Objetivo general: construir la cartelera hiperlocal verificada funcional.',
					'Objetivos específicos: (1) API REST con autenticación por sesiones; (2) publicaciones con categoría, ubicación y regla de resolución; (3) verificación geográfica contra zonas publicadas; (4) cliente instalable con la misma información; (5) base documentada para el agente IA.'
				]
			}
		]
	},
	{
		id: 'estado',
		numero: '3',
		titulo: 'Estado del Arte',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'El origen de este proyecto es una fricción observada y medible en el comercio electrónico: encontrar lo que se busca exige un esfuerzo desproporcionado. Quien entra a un sitio de compras recorre listas interminables comparando precios, y los objetos usados —que suelen ser exactamente lo que alguien necesita— pierden todo protagonismo enterrados entre publicaciones de empresas. El costo de búsqueda lo paga siempre el usuario, con su tiempo y su atención.'
			},
			{
				tipo: 'parrafo',
				texto: 'Las soluciones existentes cubren el problema solo por partes. Mercado Libre está dedicado al comercio pero replica la misma lógica de catálogo infinito; Facebook Marketplace, Instagram y X distribuyen oferta y demanda, pero atadas a la lógica de la red social —el algoritmo decide qué se ve— y sin estructura de publicación, vigencia ni resolución. Los grupos de mensajería tienen alcance barrial pero ninguna estructura. Ninguna alternativa combina publicación estructurada, hiperlocalidad verificada y ciclo de resolución.'
			},
			{
				tipo: 'tabla',
				cabeza: ['Solución', 'Estructura', 'Hiperlocal', 'Verificación', 'Resolución'],
				filas: [
					['Grupos de mensajería', 'No', 'Parcial', 'No', 'No'],
					['Mercado Libre', 'Sí', 'No', 'No', 'Parcial'],
					['Facebook / Instagram / X', 'Parcial', 'No', 'No', 'No'],
					['Cartelera física', 'No', 'Sí', 'No', 'No'],
					['Posta (propuesta)', 'Sí', 'Sí', 'Sí', 'Sí']
				]
			},
			{
				tipo: 'parrafo',
				texto: 'De esa observación nace la pregunta que guía el proyecto: ¿y si la IA pudiera gestionar mi vida virtual? El horizonte es que ninguna persona tenga que operar sus redes con las manos —recorriendo, comparando, publicando— sino conducirlas por intención en lugar de por acción: declarar qué se busca o qué se ofrece, y que el sistema resuelva el cómo. Posta es el primer paso concreto hacia ese horizonte: una cartelera donde publicar, encontrar y resolver cuesta una intención, no una tarde de scroll.'
			}
		]
	},
	{
		id: 'descripcion',
		numero: '4',
		titulo: 'Descripción del Proyecto',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'Necesidad detectada: la información comunitaria hiperlocal no tiene un soporte que la conserve, la haga buscable y le dé estado. Solución propuesta: Posta, con un backend que expone postas, categorías, zonas y sesiones, y un cliente que publica, lista, filtra, resuelve y da de baja.'
			},
			{
				tipo: 'lista',
				items: [
					'Alcance: API REST completa (auth por sesiones, CRUD de postas, catálogo, verificación), cliente desktop/móvil instalable, verificación geográfica en San Miguel de Tucumán.',
					'Limitaciones (esta etapa): sin agente IA (previsto como fase posterior sobre esta base), sin mensajería entre usuarios, sin sesiones sociales, piloto en una sola ciudad.'
				]
			}
		]
	},
	{
		id: 'metodologia',
		numero: '5',
		titulo: 'Metodología',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'Desarrollo iterativo organizado por intenciones (una intención = un contrato + un handler + una ruta), con evidencia verificable en cada paso: el cambio no está terminado porque compila, sino cuando su necesidad, alcance, evidencia y verificación son conocidos. Cada unidad de trabajo se investiga, se implementa en pequeño y se verifica con tests, chequeo de tipos, lint y build.'
			},
			{
				tipo: 'tabla',
				cabeza: ['Capa', 'Tecnología', 'Rol'],
				filas: [
					['Backend API', 'Rust + Axum 0.8', 'Endpoints, extractores, validación'],
					['Base de datos', 'PostgreSQL + SQLx', 'Postas, usuarios, sesiones, zonas, catálogo'],
					['Auth', 'Sesiones Bearer (JWT-less) + argon2', 'Registro, login, logout, roles'],
					['Frontend web', 'Svelte 5 + SvelteKit', 'Cartelera, publicación, filtros, mapa'],
					['Mapa', 'Leaflet + OSM', 'Selección y verificación de ubicación'],
					['App instalable', 'Tauri', 'Desktop y móvil desde el mismo frontend'],
					['Estilo', 'Tailwind CSS 4', 'Design system con tokens claro/oscuro'],
					['Calidad', 'Vitest + svelte-check-native + oxlint', 'Tests, tipos y lint en el pipeline verify']
				]
			}
		]
	},
	{
		id: 'recursos',
		numero: '6',
		titulo: 'Recursos Necesarios',
		bloques: [
			{
				tipo: 'lista',
				items: [
					'Humanos: desarrollador único (diseño, backend, frontend, documentación y verificación).',
					'Materiales: PC de desarrollo con Rust, Bun/Node y PostgreSQL local; sin costo de licencias (todo el stack es abierto).',
					'Software: Rust + Axum + SQLx, SvelteKit + Tauri, PostgreSQL, Leaflet/OSM, Vitest; control de versiones con Git.'
				]
			}
		]
	},
	{
		id: 'plan',
		numero: '7',
		titulo: 'Plan de Trabajo',
		bloques: [
			{
				tipo: 'tabla',
				cabeza: ['Etapa', 'Entregable', 'Estado'],
				filas: [
					['1. Modelo y base', 'Schema PostgreSQL: postas, usuarios, sesiones, zonas, catálogo', 'Hecho'],
					['2. API backend', 'Auth + CRUD de postas + verificación (10 intenciones)', 'Hecho'],
					['3. Cliente web', 'Cartelera, publicación, filtros, mapa, estados', 'Hecho'],
					['4. Calidad', 'Tests, tipos, lint, build en pipeline verify', 'Hecho'],
					['5. Carpeta y defensa', 'Este documento + demo instalable', '[COMPLETAR: fecha]']
				]
			}
		]
	},
	{
		id: 'resultados',
		numero: '8',
		titulo: 'Resultados Esperados',
		bloques: [
			{
				tipo: 'lista',
				items: [
					'API REST documentada por contrato: registro/login/logout, alta, búsqueda, resolución y baja de postas, catálogo y verificación de zona.',
					'Cliente instalable (Tauri) con cartelera filtrable, publicación con ubicación verificada y estados de carga/error/vacío.',
					'Base verificada: 29 tests de frontend, 4 de backend, chequeo de tipos y lint en verde.',
					'Impacto: herramienta lista para pilotear en la comunidad y base directa para el agente IA (búsqueda por voz y lenguaje natural).'
				]
			}
		]
	},
	{
		id: 'referencias',
		numero: '9',
		titulo: 'Referencias',
		bloques: [
			{
				tipo: 'lista',
				items: [
					'Axum — Web framework para Rust. https://docs.rs/axum (7.ª ed. APA adaptada: documento en línea).',
					'SQLx — Cliente SQL asíncrono para Rust. https://github.com/launchbadge/sqlx.',
					'Svelte 5 / SvelteKit — Framework web reactivo. https://svelte.dev.',
					'Tauri — Apps desktop/móviles con frontend web. https://tauri.app.',
					'Tailwind CSS v4 — Framework de estilos por utilidades. https://tailwindcss.com.',
					'PostgreSQL — Base de datos relacional. https://www.postgresql.org/docs/.',
					'OpenStreetMap — Datos de mapa y política de atribución. https://www.openstreetmap.org/copyright.'
				]
			}
		]
	},
	{
		id: 'anexos',
		numero: '10',
		titulo: 'Anexos',
		bloques: [
			{
				tipo: 'parrafo',
				texto: 'A. Endpoints de la API (contrato vigente).'
			},
			{
				tipo: 'tabla',
				cabeza: ['Método', 'Ruta', 'Acceso', 'Descripción'],
				filas: [
					['POST', '/register', 'Público', 'Registro con user + nombres + sesión'],
					['POST', '/login', 'Público', 'Login con credenciales + dispositivo'],
					['POST', '/logout', 'Sesión', 'Revoca la sesión actual'],
					['GET', '/postas', 'Público', 'Listado con búsqueda y filtros'],
					['POST', '/postas', 'Sesión (201)', 'Alta manual de posta'],
					['GET', '/postas/{id}', 'Público', 'Detalle de una posta'],
					['PATCH', '/postas/{id}/resolver', 'Sesión', 'Marca resuelta (idempotente)'],
					['DELETE', '/postas/{id}', 'Sesión', 'Baja blanda (204)'],
					['GET', '/categorias', 'Público', 'Catálogo activo ordenado'],
					['GET', '/zona/verificar', 'Público', 'Punto en zona publicada']
				]
			},
			{
				tipo: 'parrafo',
				texto: 'B. Estructura del backend (una responsabilidad por archivo, contratos que declaran I/O + método + ruta + acceso, handlers con el negocio, repositorios con las queries).'
			},
			{
				tipo: 'tabla',
				cabeza: ['Carpeta', 'Contiene'],
				filas: [
					['src/contracts/', 'Una intención = un archivo: I/O + METHOD/PATH/ACCESS'],
					['src/handlers/', 'Negocio por intención (hace las veces de services)'],
					['src/repositories/', 'Queries por dominio (postas, zones, session)'],
					['src/http/', 'Maquinaria web: contratos, montaje, traza, respuestas'],
					['src/db/', 'Pool + builders tipados sin macros']
				]
			}
		]
	}
];
