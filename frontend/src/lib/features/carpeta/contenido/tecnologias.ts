// TYPE: Declarative/Data
// ROLE: Registro de tecnologías — única fuente para logo, versión y rol.
// RESPONSIBILITY: Cada tecnología con versión tomada de Cargo.toml o
//                  package.json (no de memoria), estado en-uso/prevista y
//                  justificación breve. Los íconos SVG son oficiales
//                  (Simple Icons, CC0); sin ícono → distintivo tipográfico.
// DEFINES: Tecnologia, TECNOLOGIAS.

import {
	siBun,
	siGit,
	siHuggingface,
	siLeaflet,
	siOpenstreetmap,
	siPostgresql,
	siPrettier,
	siRust,
	siSvelte,
	siTailwindcss,
	siTauri,
	siTypescript,
	siVite,
	siVitest
} from 'simple-icons';
import type { IconoMarca } from './tipos';

const svg = (icono: { path: string; hex: string }): IconoMarca => ({
	tipo: 'svg',
	path: icono.path,
	hex: icono.hex
});
const texto = (texto: string): IconoMarca => ({ tipo: 'texto', texto });

export interface Tecnologia {
	id: string;
	nombre: string;
	version: string;
	estado: 'en-uso' | 'prevista';
	icono: IconoMarca;
	url: string;
	rol: string;
	justificacion: string;
}

export const TECNOLOGIAS: Tecnologia[] = [
	{
		id: 'rust',
		nombre: 'Rust',
		version: 'edición 2024',
		estado: 'en-uso',
		icono: svg(siRust),
		url: 'https://www.rust-lang.org',
		rol: 'Lenguaje del backend: correctitud con el sistema de tipos y rendimiento sin GC.',
		justificacion:
			'El tipado estático elimina clases enteras de errores en tiempo de compilación; el modelo de ownership permite concurrencia segura para el servidor async.'
	},
	{
		id: 'actix-web',
		nombre: 'actix-web',
		version: '4.15.0',
		estado: 'en-uso',
		icono: texto('actix-web'),
		url: 'https://actix.rs',
		rol: 'Framework web del backend: rutas, extractores tipados y respuestas.',
		justificacion:
			'Servidor HTTP async sobre Tokio con enrutado y extractores tipados; el registro único de rutas sale de sus handlers.'
	},
	{
		id: 'tokio',
		nombre: 'Tokio',
		version: '1.53.1',
		estado: 'en-uso',
		icono: texto('tokio'),
		url: 'https://tokio.rs',
		rol: 'Runtime asíncrono: ejecuta el servidor y el pool de conexiones.',
		justificacion:
			'Estándar de facto del async en Rust; actix-web y tokio-postgres trabajan sobre él.'
	},
	{
		id: 'tokio-postgres',
		nombre: 'tokio-postgres',
		version: '0.7.18',
		estado: 'en-uso',
		icono: texto('tokio-postgres'),
		url: 'https://docs.rs/tokio-postgres',
		rol: 'Acceso a PostgreSQL sin ORM: queries con binds vía db::query/query_one/query_opt/execute.',
		justificacion:
			'Frente a un ORM, deja el SQL visible y auditable; evita la capa de abstracción donde no aporta.'
	},
	{
		id: 'postgresql',
		nombre: 'PostgreSQL',
		version: '16 (local)',
		estado: 'en-uso',
		icono: svg(siPostgresql),
		url: 'https://www.postgresql.org/docs/',
		rol: 'Base de datos relacional: 16 tablas, 4 vistas, 4 funciones y 7 triggers.',
		justificacion:
			'Integridad referencial, CHECKs como red de seguridad y tipos (UUID, JSONB, PostGIS a futuro) que el dominio necesita.'
	},
	{
		id: 'argon2',
		nombre: 'Argon2id',
		version: '0.6.0 (crate)',
		estado: 'en-uso',
		icono: texto('argon2'),
		url: 'https://owasp.org/www-community/Password_Storage_Cheat_Sheet',
		rol: 'Hash de contraseñas con parámetros por defecto, en spawn_blocking.',
		justificacion:
			'Recomendación OWASP para almacenamiento de passwords (ganador del PHC); costoso a propósito contra fuerza bruta.'
	},
	{
		id: 'svelte',
		nombre: 'Svelte',
		version: '5.57.1',
		estado: 'en-uso',
		icono: svg(siSvelte),
		url: 'https://svelte.dev',
		rol: 'Framework del frontend con runes: reactividad compilada sin virtual DOM.',
		justificacion:
			'Frente a React/Vue: menos boilerplate, estado con runes y bundle menor; SvelteKit aporta routing y build estático para Tauri.'
	},
	{
		id: 'typescript',
		nombre: 'TypeScript',
		version: '7.0.2',
		estado: 'en-uso',
		icono: svg(siTypescript),
		url: 'https://www.typescriptlang.org',
		rol: 'Tipado del frontend y de los contratos que consume la API.',
		justificacion:
			'Los DTOs tipados hacen que un cambio de contrato rompa en compilación, no en producción.'
	},
	{
		id: 'vite',
		nombre: 'Vite',
		version: '8.3.0',
		estado: 'en-uso',
		icono: svg(siVite),
		url: 'https://vite.dev',
		rol: 'Dev server y build del frontend.',
		justificacion: 'Estándar del ecosistema SvelteKit; HMR rápido en desarrollo.'
	},
	{
		id: 'tailwindcss',
		nombre: 'Tailwind CSS',
		version: '4.3.3',
		estado: 'en-uso',
		icono: svg(siTailwindcss),
		url: 'https://tailwindcss.com',
		rol: 'Estilos por utilidades + design system con tokens del tema claro único.',
		justificacion: 'Los tokens viven en @theme en una sola hoja de estilo, sin variantes por tema.'
	},
	{
		id: 'vitest',
		nombre: 'Vitest',
		version: '5.0.1',
		estado: 'en-uso',
		icono: svg(siVitest),
		url: 'https://vitest.dev',
		rol: 'Tests unitarios del frontend (29 tests).',
		justificacion: 'Mismo pipeline que Vite; tests node puros y rápidos.'
	},
	{
		id: 'leaflet',
		nombre: 'Leaflet',
		version: '1.9.4',
		estado: 'en-uso',
		icono: svg(siLeaflet),
		url: 'https://leafletjs.com',
		rol: 'Mapa interactivo para elegir ubicación (carga diferida).',
		justificacion:
			'Liviano y suficiente para punto + tiles OSM; frente a MapLibre/GL, sin WebGL ni API keys.'
	},
	{
		id: 'osm',
		nombre: 'OpenStreetMap',
		version: 'datos OSM (ODbL)',
		estado: 'en-uso',
		icono: svg(siOpenstreetmap),
		url: 'https://www.openstreetmap.org/copyright',
		rol: 'Tiles del mapa y límite del departamento Capital (relation 3486117) como zona verificada.',
		justificacion:
			'Datos abiertos con licencia ODbL que permite el uso con atribución; sin vendor lock-in ni keys.'
	},
	{
		id: 'git',
		nombre: 'Git',
		version: 'control de versiones',
		estado: 'en-uso',
		icono: svg(siGit),
		url: 'https://git-scm.com',
		rol: 'Historial, ramas y trazabilidad (el cronograma se reconstruye con git log).',
		justificacion: 'Fuente de verdad del quién/cuándo/porqué de cada cambio.'
	},
	{
		id: 'bun',
		nombre: 'Bun',
		version: '1.3.14',
		estado: 'en-uso',
		icono: svg(siBun),
		url: 'https://bun.sh',
		rol: 'Runtime y gestor de paquetes del frontend (scripts test/check/lint/build).',
		justificacion: 'Instalación y ejecución más rápidas que Node para este flujo.'
	},
	{
		id: 'prettier',
		nombre: 'Prettier',
		version: '3.9.8',
		estado: 'en-uso',
		icono: svg(siPrettier),
		url: 'https://prettier.io',
		rol: 'Formato automático (con plugins Svelte y Tailwind).',
		justificacion: 'El estilo se discute una vez en config, nunca en reviews.'
	},
	{
		id: 'huggingface',
		nombre: 'Hugging Face',
		version: 'hub de modelos',
		estado: 'prevista',
		icono: svg(siHuggingface),
		url: 'https://huggingface.co',
		rol: 'Origen previsto de modelos de voz/visión para el agente futuro.',
		justificacion:
			'Se usa solo como referencia de procedencia de modelos; Candle puede cargar pesos compatibles.'
	},
	{
		id: 'tauri',
		nombre: 'Tauri',
		version: 'prevista (sin src-tauri/)',
		estado: 'prevista',
		icono: svg(siTauri),
		url: 'https://tauri.app',
		rol: 'Empaquetado desktop/móvil del frontend (SPA estática, puerto fijo).',
		justificacion:
			'Frente a Electron: binario liviano con backend nativo; el frontend ya compila como SPA estática lista para empaquetar.'
	},
	{
		id: 'candle',
		nombre: 'Candle',
		version: '0.11.0 (candle-core/candle-nn/candle-transformers)',
		estado: 'en-uso',
		icono: texto('candle'),
		url: 'https://github.com/huggingface/candle',
		rol: 'Transcripción local de voz: Whisper tiny en español sobre CPU (POST /voz/transcribir, WAV crudo, tope 10 MB y 120 s).',
		justificacion:
			'Whisper local sin red ni servicio externo: el audio nunca sale del servidor (privacidad) y no hay costo por uso. candle-transformers aporta el modelo, tokenizers el vocabulario y hound (puro Rust, sin codecs nativos) decodifica el WAV.'
	},
	{
		id: 'hound',
		nombre: 'hound',
		version: '3.5.1',
		estado: 'en-uso',
		icono: texto('hound'),
		url: 'https://crates.io/crates/hound',
		rol: 'Decodificación del WAV crudo del endpoint de voz (16 kHz, mono).',
		justificacion:
			'Puro Rust sin dependencias nativas: evita codecs del sistema y mantiene el build reproducible; solo lee el contenedor WAV, el audio lo procesa Candle.'
	},
	{
		id: 'tokenizers',
		nombre: 'tokenizers',
		version: '0.23.2',
		estado: 'en-uso',
		icono: texto('tokenizers'),
		url: 'https://github.com/huggingface/tokenizers',
		rol: 'Vocabulario del modelo Whisper para la transcripción.',
		justificacion:
			'Es el tokenizador oficial que acompaña a los pesos de Whisper; usar otro rompería la correspondencia token↔texto del modelo.'
	},
	{
		id: 'actix-ws',
		nombre: 'actix-ws',
		version: '0.3',
		estado: 'en-uso',
		icono: texto('actix-ws'),
		url: 'https://crates.io/crates/actix-ws',
		rol: 'Websocket del tablero en vivo (GET /tablero/vivo): handshake y sesión por conexión sobre actix-web.',
		justificacion:
			'Es el compañero oficial de actix-web para WS sin actores; evita traer un servidor WS aparte solo para reemitir el hub en memoria.'
	}
];

/** Solo las en uso (tablas y franja de portada). */
export const TECNOLOGIAS_EN_USO = TECNOLOGIAS.filter((t) => t.estado === 'en-uso');

/** Solo las previstas (trabajo futuro). */
export const TECNOLOGIAS_PREVISTAS = TECNOLOGIAS.filter((t) => t.estado === 'prevista');
