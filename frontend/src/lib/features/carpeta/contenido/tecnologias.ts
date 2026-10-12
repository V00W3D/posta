// TYPE: Declarative/Data
// ROLE: Registro de tecnologías — única fuente para logo, versión y rol.
// RESPONSIBILITY: Cada tecnología con versión tomada de package.json (no de
//                  memoria), estado en-uso/prevista y justificación breve.
//                  Los íconos de marca son oficiales (Simple Icons, CC0);
//                  el micrófono es el glifo de Material Icons (Apache-2.0).
// DEFINES: Tecnologia, TECNOLOGIAS.

import {
	siBun,
	siDrizzle,
	siGit,
	siHono,
	siHuggingface,
	siJson,
	siLucide,
	siMermaid,
	siOpenstreetmap,
	siPostgresql,
	siPrettier,
	siSharp,
	siSvelte,
	siTailwindcss,
	siTauri,
	siTypescript,
	siVite
} from 'simple-icons';
import type { IconBrand } from './tipos';
import { VALIBOT_SVG } from '../logos/valibot-icon';

const svg = (brandIcon: { path: string; hex: string }): IconBrand => ({
	tipo: 'svg',
	path: brandIcon.path,
	hex: brandIcon.hex
});
const texto = (text: string): IconBrand => ({ tipo: 'texto', texto: text });

/** Símbolo exportado `Tecnologia`. */
export type Tecnologia = {
	id: string;
	nombre: string;
	version: string;
	estado: 'en-uso' | 'prevista';
	icono: IconBrand;
	url: string;
	autor: string;
	licencia: string;
	rol: string;
	justificacion: string;
};

/** Símbolo exportado `TECNOLOGIAS`. */
export const TECNOLOGIAS: Tecnologia[] = [
	{
		id: 'hono',
		nombre: 'Hono',
		version: '4.13.12',
		autor: 'Yusuke Wada',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siHono),
		url: 'https://hono.dev',
		rol: 'Framework web del backend: rutas, validación con Valibot y respuestas.',
		justificacion:
			'Enrutado liviano con validadores por ruta; el registro de rutas del backend sale de sus handlers.'
	},
	{
		id: 'drizzle',
		nombre: 'Drizzle ORM',
		version: '0.45.3',
		autor: 'Drizzle Team',
		licencia: 'Apache-2.0',
		estado: 'en-uso',
		icono: svg(siDrizzle),
		url: 'https://orm.drizzle.team',
		rol: 'Acceso a PostgreSQL con esquema tipado en backend/src/schema.ts.',
		justificacion:
			'El esquema es código TypeScript versionado junto a la API; las consultas quedan tipadas sin esconder el SQL.'
	},
	{
		id: 'valibot',
		nombre: 'Valibot',
		version: '1.5.0',
		autor: 'Fabian Hiller',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: { tipo: 'raw', svg: VALIBOT_SVG },
		url: 'https://valibot.dev',
		rol: 'Validación de entradas en el backend (vía @hono/valibot-validator).',
		justificacion:
			'Esquemas pequeños y componibles por endpoint; lo inválido se rechaza antes de llegar a la lógica.'
	},
	{
		id: 'postgresql',
		nombre: 'PostgreSQL',
		version: '16 (local)',
		autor: 'PostgreSQL Global Development Group',
		licencia: 'PostgreSQL Licence',
		estado: 'en-uso',
		icono: svg(siPostgresql),
		url: 'https://www.postgresql.org/docs/',
		rol: 'Base de datos relacional: 40 tablas; la única función SQL es texto_posta (full-text en español).',
		justificacion:
			'Integridad referencial y CHECKs como red de seguridad; tipos (UUID, JSONB) que el dominio necesita.'
	},
	{
		id: 'argon2',
		nombre: 'Argon2id',
		version: 'vía Bun.password',
		autor: 'A. Biryukov et al. (PHC)',
		licencia: 'RFC 9106; implementación en Bun',
		estado: 'en-uso',
		icono: texto('argon2'),
		url: 'https://owasp.org/www-community/Password_Storage_Cheat_Sheet',
		rol: 'Hash de contraseñas con Argon2id (Bun.password).',
		justificacion:
			'Recomendación OWASP para almacenamiento de passwords (ganador del PHC); costoso a propósito contra fuerza bruta.'
	},
	{
		id: 'svelte',
		nombre: 'Svelte',
		version: '5.57.1',
		autor: 'Rich Harris',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siSvelte),
		url: 'https://svelte.dev',
		rol: 'Framework del frontend con runes: reactividad compilada sin virtual DOM.',
		justificacion:
			'Frente a React/Vue: menos boilerplate, estado con runes y bundle menor; SvelteKit aporta routing y build estático.'
	},
	{
		id: 'typescript',
		nombre: 'TypeScript',
		version: '7.0.2',
		autor: 'Microsoft',
		licencia: 'Apache-2.0',
		estado: 'en-uso',
		icono: svg(siTypescript),
		url: 'https://www.typescriptlang.org',
		rol: 'Tipado del backend y del frontend: contratos que consume la API.',
		justificacion:
			'Un mismo sistema de tipos cubre ambos lados; los DTOs tipados hacen que un cambio de contrato rompa en compilación, no en producción.'
	},
	{
		id: 'vite',
		nombre: 'Vite',
		version: '8.3.0',
		autor: 'Evan You',
		licencia: 'MIT',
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
		autor: 'Tailwind Labs',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siTailwindcss),
		url: 'https://tailwindcss.com',
		rol: 'Estilos por utilidades + design system con tokens del tema claro único.',
		justificacion: 'Los tokens viven en @theme en una sola hoja de estilo, sin variantes por tema.'
	},
	{
		id: 'git',
		nombre: 'Git',
		version: 'control de versiones',
		autor: 'Linus Torvalds',
		licencia: 'GPL-2.0',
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
		autor: 'Oven (J. Sumner)',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siBun),
		url: 'https://bun.sh',
		rol: 'Runtime del backend y gestor de paquetes del monorepo (dev, test, build).',
		justificacion:
			'Un único runtime ejecuta la API, los tests y las herramientas del frontend; instalación y arranque más rápidos que Node para este flujo.'
	},
	{
		id: 'prettier',
		nombre: 'Prettier',
		version: '3.9.8',
		autor: 'Prettier team',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siPrettier),
		url: 'https://prettier.io',
		rol: 'Formato automático (con plugins Svelte y Tailwind).',
		justificacion: 'El estilo se discute una vez en config, nunca en reviews.'
	},
	{
		id: 'json',
		nombre: 'JSON',
		version: 'RFC 8259 (JSONB en PG 16)',
		autor: 'Douglas Crockford / ECMA',
		licencia: 'estándar abierto',
		estado: 'en-uso',
		icono: texto('JSON'),
		url: 'https://www.json.org',
		rol: 'Formato de intercambio entre API y web; columnas JSONB en PostgreSQL (atributos, tarjetas).',
		justificacion:
			'Todo borde habla JSON: respuestas, validación Valibot y exportación de datos; JSONB evita tablas satélite para datos semi-estructurados.'
	},
	{
		id: 'pg-driver',
		nombre: 'postgres (driver)',
		version: '3.4.9',
		autor: 'Rasmus Porsager',
		licencia: 'Unlicense (dominio público)',
		estado: 'en-uso',
		icono: texto('pg'),
		url: 'https://github.com/porsager/postgres',
		rol: 'Driver PostgreSQL del backend: una conexión por consulta vía orm().',
		justificacion:
			'Sin pool externo: el driver liviano alcanza para el volumen de la app y Drizzle lo usa como transporte.'
	},
	{
		id: 'sharp',
		nombre: 'sharp',
		version: '0.35.5',
		autor: 'Lovell Fuller',
		licencia: 'Apache-2.0',
		estado: 'en-uso',
		icono: svg(siSharp),
		url: 'https://sharp.pixelplumbing.com',
		rol: 'Normaliza fotos subidas: rota por EXIF, limita a 1280 px y guarda WebP.',
		justificacion:
			'Rechaza firmas falsas y unifica formato/peso antes de guardar; libvips es lo bastante rápido para hacerlo en el request.'
	},
	{
		id: 'sveltekit',
		nombre: 'SvelteKit',
		version: '2.70.3',
		autor: 'Svelte team',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siSvelte),
		url: 'https://kit.svelte.dev',
		rol: 'Routing, prerender y build del frontend con adapter-static (SPA instalable).',
		justificacion:
			'Una sola app sirve la red social y la carpeta TFI (/carpeta); el build estático sale listo para empaquetar con Tauri.'
	},
	{
		id: 'valibot-json',
		nombre: '@valibot/to-json-schema',
		version: '1.8.0',
		autor: 'Fabian Hiller',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: { tipo: 'raw', svg: VALIBOT_SVG },
		url: 'https://valibot.dev',
		rol: 'Convierte los esquemas Valibot en JSON Schema para servir /openapi.json.',
		justificacion:
			'La documentación OpenAPI sale del mismo esquema que valida: si divergen, rompe el build, no el lector.'
	},
	{
		id: 'drizzle-kit',
		nombre: 'drizzle-kit',
		version: '0.31.11',
		autor: 'Drizzle Team',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siDrizzle),
		url: 'https://orm.drizzle.team/kit-docs/overview',
		rol: 'Genera las migraciones SQL versionadas en backend/drizzle/.',
		justificacion:
			'El esquema TypeScript es la fuente; el SQL de migración se genera y se revisa como código.'
	},
	{
		id: 'lucide',
		nombre: 'Lucide',
		version: '1.50.0 (vía @lucide/svelte)',
		autor: 'Lucide contributors',
		licencia: 'ISC',
		estado: 'en-uso',
		icono: svg(siLucide),
		url: 'https://lucide.dev',
		rol: 'Iconografía de la interfaz (la UI no usa emojis).',
		justificacion: 'Iconos SVG consistentes por componente; se importan solo los usados.'
	},
	{
		id: 'pagedjs',
		nombre: 'Paged.js',
		version: '0.4.3',
		autor: 'Paged.js contributors',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: texto('paged'),
		url: 'https://pagedjs.org',
		rol: 'Pagina la carpeta web a A4: encabezado, pie, índice con números reales y tabla de 130 rutas sin perder filas.',
		justificacion:
			'El documento es la misma app web impresa: lo que ve el tribunal es lo que genera el código, verificado por script.'
	},
	{
		id: 'mermaid',
		nombre: 'Mermaid',
		version: '12 (CDN, solo build de carpeta)',
		autor: 'Knut Sveidqvist',
		licencia: 'MIT',
		estado: 'en-uso',
		icono: svg(siMermaid),
		url: 'https://mermaid.js.org',
		rol: 'Diagramas versionados como texto: contexto, casos de uso, secuencias, DER y canales.',
		justificacion:
			'El diagrama vive en git como .mmd y se renderiza al generar el PDF; cambiar el sistema y su dibujo es un solo commit.'
	},
	{
		id: 'web-push',
		nombre: 'Web Push + VAPID',
		version: 'RFC 8291/8298 (código propio)',
		autor: 'IETF / W3C',
		licencia: 'estándares abiertos',
		estado: 'en-uso',
		icono: texto('push'),
		url: 'https://www.rfc-editor.org/rfc/rfc8030',
		rol: 'Avisos push cifrados con claves VAPID propias, sin proveedor externo.',
		justificacion:
			'Cifrado aes128gcm implementado en el backend: ni el proveedor de push lee el contenido del aviso.'
	},
	{
		id: 'huggingface',
		nombre: 'Hugging Face',
		version: 'hub de modelos',
		autor: 'Hugging Face, Inc.',
		licencia: 'según modelo',
		estado: 'prevista',
		icono: svg(siHuggingface),
		url: 'https://huggingface.co',
		rol: 'Origen previsto de modelos de visión para el agente futuro.',
		justificacion:
			'Se usa solo como referencia de procedencia de modelos; el audio de la app se manda tal cual, sin transcripción.'
	},
	{
		id: 'audio-dispositivo',
		nombre: 'Audio del dispositivo',
		version: 'MediaRecorder + Opus (según navegador)',
		autor: 'estándar web (W3C)',
		licencia: 'estándar abierto',
		estado: 'en-uso',
		icono: svg({
			path: 'M12 15c1.66 0 2.99-1.34 2.99-3L15 6c0-1.66-1.34-3-3-3S9 4.34 9 6v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 15 6.7 12H5c0 3.42 2.72 6.23 6 6.72V22h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
			hex: '000000'
		}),
		url: 'https://developer.mozilla.org/docs/Web/API/MediaRecorder',
		rol: 'Notas de voz con el micrófono en publicaciones y directos (Opus, como WhatsApp); el audio se manda, no se transcribe.',
		justificacion:
			'Grabar con MediaRecorder y guardar el audio en /medios/ evita apps externas; el backend acepta WebM/MP4 por firma mágica.'
	},
	{
		id: 'tauri',
		nombre: 'Tauri',
		version: 'prevista (sin src-tauri/)',
		autor: 'Tauri Programme',
		licencia: 'Apache-2.0 / MIT',
		estado: 'prevista',
		icono: svg(siTauri),
		url: 'https://tauri.app',
		rol: 'Empaquetado desktop/móvil del frontend (SPA estática, puerto fijo).',
		justificacion:
			'Frente a Electron: binario liviano con backend nativo; el frontend ya compila como SPA estática lista para empaquetar.'
	}
];

/** Solo las en uso (tablas y franja de portada). */
export const TECNOLOGIAS_EN_USO = TECNOLOGIAS.filter((t) => t.estado === 'en-uso');

/** Solo las previstas (trabajo futuro). */
export const TECNOLOGIAS_PREVISTAS = TECNOLOGIAS.filter((t) => t.estado === 'prevista');
