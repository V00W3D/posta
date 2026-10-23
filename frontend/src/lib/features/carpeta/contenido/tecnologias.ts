// TYPE: Declarative/Data
// ROLE: Registro de tecnologías — única fuente para logo, versión y rol.
// RESPONSIBILITY: Cada tecnología con versión tomada de package.json (no de
//                  memoria), estado en-uso/prevista y justificación breve.
//                  Los íconos de marca son oficiales (Simple Icons, CC0) o
//                  logos oficiales vendored (Valibot, Paged.js); JSON usa el
//                  glifo oficial de Simple Icons. Argon2, el driver postgres
//                  y Web Push no tienen logo oficial: usan distintivo
//                  tipográfico neutro (nunca se inventa un logo ni se usa
//                  el de otra marca).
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
import { PAGEDJS_SVG } from '../logos/pagedjs-icon';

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
	reference: string;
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
	reference: 'Hono Contributors. (2026). Hono (v4.13.12). https://hono.dev. (Consulta: 12/10/2026).',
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
	reference: 'Drizzle Team. (2026). Drizzle ORM (v0.45.3). https://orm.drizzle.team. (Consulta: 12/10/2026).',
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
	reference: 'Valibot Contributors. (2026). Valibot (v1.5.0). https://valibot.dev. (Consulta: 12/10/2026).',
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
	reference: 'PostgreSQL Global Development Group. (2026). Documentación de PostgreSQL. https://www.postgresql.org/docs/. (Consulta: 19/09/2026).',
		estado: 'en-uso',
		icono: svg(siPostgresql),
		url: 'https://www.postgresql.org/docs/',
		rol: 'Base de datos relacional: 36 tablas; la única función SQL es texto_posta (full-text en español).',
		justificacion:
			'Integridad referencial y CHECKs como red de seguridad; tipos (UUID, JSONB) que el dominio necesita.'
	},
	{
		id: 'argon2',
		nombre: 'Argon2id',
		version: 'vía Bun.password',
		autor: 'A. Biryukov et al. (PHC)',
		licencia: 'RFC 9106; implementación en Bun',
	reference: 'Biryukov, A., et al. (2021). RFC 9106: Argon2 memory-hard function. IRTF. https://datatracker.ietf.org/doc/html/rfc9106. OWASP Foundation. (2026). Password Storage Cheat Sheet. https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/Password_Storage_Cheat_Sheet.md. (Consulta: 19/09/2026).',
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
	reference: 'Svelte Contributors. (2026). Svelte 5 (v5.57.1). https://svelte.dev. (Consulta: 19/09/2026).',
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
	reference: 'Microsoft. (2026). TypeScript (v7.0.2). https://www.typescriptlang.org. (Consulta: 12/10/2026).',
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
	reference: 'Vite Contributors. (2026). Vite (v8.3.0). https://vite.dev. (Consulta: 12/10/2026).',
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
	reference: 'Tailwind Labs. (2026). Tailwind CSS (v4.3.3). https://tailwindcss.com. (Consulta: 12/10/2026).',
		estado: 'en-uso',
		icono: svg(siTailwindcss),
		url: 'https://tailwindcss.com',
		rol: 'Estilos por utilidades + design system con tokens de color, tipografía, radios y sombras (temas oscuro, claro y automático).',
		justificacion: 'Los tokens viven en @theme y en bloques por tema (oscuro, claro y automático) de una sola hoja de estilo.'
	},
	{
		id: 'fraunces',
		nombre: 'Fraunces',
		version: 'autoalojada (WOFF2)',
		autor: 'Undercase Type',
		licencia: 'OFL-1.1',
		reference:
			'Undercase Type. (2026). Fraunces [Fuente tipográfica, SIL OFL 1.1]. https://github.com/undercasetype/Fraunces. (Consulta: [COMPLETAR: fecha de consulta]).',
		estado: 'en-uso',
		icono: texto('Aa'),
		url: 'https://github.com/undercasetype/Fraunces',
		rol: 'Tipografía serif de los titulares de la aplicación y de esta carpeta.',
		justificacion: 'Aporta carácter editorial y formalidad; se sirve desde static/fonts sin pedidos a terceros.'
	},
	{
		id: 'figtree',
		nombre: 'Figtree',
		version: 'autoalojada (WOFF2)',
		autor: 'Erik D. Kennedy',
		licencia: 'OFL-1.1',
		reference:
			'Kennedy, E. D. (2026). Figtree [Fuente tipográfica, SIL OFL 1.1]. https://github.com/erikdkennedy/figtree. (Consulta: [COMPLETAR: fecha de consulta]).',
		estado: 'en-uso',
		icono: texto('Aa'),
		url: 'https://github.com/erikdkennedy/figtree',
		rol: 'Tipografía de la interfaz y del texto corrido.',
		justificacion: 'Sans geométrica legible a tamaños pequeños, con cifras tabulares para tablas y métricas.'
	},
	{
		id: 'git',
		nombre: 'Git',
		version: 'control de versiones',
		autor: 'Linus Torvalds',
		licencia: 'GPL-2.0',
	reference: 'Git Contributors. (2026). Git. https://git-scm.com. (Consulta: 12/10/2026).',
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
	reference: 'Oven. (2026). Bun (v1.3.14). https://bun.sh. (Consulta: 12/10/2026).',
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
	reference: 'Prettier Contributors. (2026). Prettier (v3.9.8). https://prettier.io. (Consulta: 12/10/2026).',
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
	reference: 'Bray, T. (Ed.). (2017). The JavaScript Object Notation (JSON) Data Interchange Format (STD 90, RFC 8259). IETF. https://www.rfc-editor.org/rfc/rfc8259. (Consulta: 12/10/2026).',
		estado: 'en-uso',
		icono: svg(siJson),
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
	reference: 'Porsager, R. (2026). postgres (v3.4.9, driver). https://github.com/porsager/postgres. (Consulta: 12/10/2026).',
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
	reference: 'Fuller, L. (2026). sharp (v0.35.5). https://sharp.pixelplumbing.com. (Consulta: 12/10/2026).',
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
	reference: 'Svelte Contributors. (2024). SvelteKit (v2.70.3). https://kit.svelte.dev. (Consulta: 12/10/2026).',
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
	reference: 'Valibot Contributors. (2026). @valibot/to-json-schema (v1.8.0). https://valibot.dev. (Consulta: 12/10/2026).',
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
	reference: 'Drizzle Team. (2026). drizzle-kit (v0.31.11). https://orm.drizzle.team/kit-docs/overview. (Consulta: 12/10/2026).',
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
	reference: 'Lucide Contributors. (2026). Lucide (v1.50.0, paquete @lucide/svelte). https://lucide.dev. (Consulta: 12/10/2026).',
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
	reference: 'Paged.js Contributors. (2024). Paged.js (v0.4.3). https://pagedjs.org. (Consulta: 12/10/2026).',
		estado: 'en-uso',
		icono: { tipo: 'raw', svg: PAGEDJS_SVG },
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
	reference: 'Sveidqvist, K. (2024). Mermaid (v12). https://mermaid.js.org. (Consulta: 12/10/2026).',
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
	reference: 'Thomson, M. (2018). Message Encryption for Web Push (RFC 8291). IETF. https://www.rfc-editor.org/rfc/rfc8291. Thomson, M. y Pironti, A. (2018). Voluntary Application Server Identification (VAPID) for Web Push (RFC 8298). IETF. https://www.rfc-editor.org/rfc/rfc8298. (Consulta: 12/10/2026).',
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
	reference: 'Hugging Face. (2026). Hugging Face Hub. https://huggingface.co. (Consulta: 12/10/2026).',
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
	reference: 'Mozilla. (2026). MediaRecorder. En MDN Web Docs. https://developer.mozilla.org/docs/Web/API/MediaRecorder. (Consulta: 12/10/2026).',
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
	reference: 'Tauri Programme. (2026). Tauri. https://tauri.app. (Consulta: 12/10/2026).',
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

