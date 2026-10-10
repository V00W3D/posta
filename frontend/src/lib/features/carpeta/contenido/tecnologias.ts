// TYPE: Declarative/Data
// ROLE: Registro de tecnologías — única fuente para logo, versión y rol.
// RESPONSIBILITY: Cada tecnología con versión tomada de package.json (no de
//                  memoria), estado en-uso/prevista y justificación breve.
//                  Los íconos SVG son oficiales (Simple Icons, CC0);
//                  sin ícono → distintivo tipográfico.
// DEFINES: Tecnologia, TECNOLOGIAS.

import {
	siBun,
	siDrizzle,
	siGit,
	siHono,
	siHuggingface,
	siOpenstreetmap,
	siPostgresql,
	siPrettier,
	siSvelte,
	siTailwindcss,
	siTauri,
	siTypescript,
	siVite,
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
}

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
		licencia: 'Apache-2.0',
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
		id: 'huggingface',
		nombre: 'Hugging Face',
		version: 'hub de modelos',
		autor: 'Hugging Face, Inc.',
		licencia: 'según modelo',
		estado: 'prevista',
		icono: svg(siHuggingface),
		url: 'https://huggingface.co',
		rol: 'Origen previsto de modelos de voz/visión para el agente futuro.',
		justificacion:
			'Se usa solo como referencia de procedencia de modelos; la transcripción futura sería local.'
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
	},
	{
		id: 'voz-local',
		nombre: 'Transcripción local (prevista)',
		version: 'prevista (sin dependencia en el repo)',
		autor: 'a definir',
		licencia: 'según modelo',
		estado: 'prevista',
		icono: texto('voz-local'),
		url: 'https://huggingface.co',
		rol: 'Futura transcripción local de voz para el agente (hoy sin endpoint de voz).',
		justificacion:
			'Transcribir en el propio servidor evita enviar audio a servicios externos (privacidad) y evita costo por uso.'
	},
	{
		id: 'audio-wav',
		nombre: 'Decodificación WAV (prevista)',
		version: 'prevista (sin dependencia en el repo)',
		autor: 'a definir',
		licencia: 'según modelo',
		estado: 'prevista',
		icono: texto('wav'),
		url: 'https://huggingface.co',
		rol: 'Futura decodificación del audio crudo para la voz del agente.',
		justificacion:
			'Decodificar sin dependencias nativas pesadas mantiene el build reproducible.'
	},
	{
		id: 'vocabulario-voz',
		nombre: 'Vocabulario del modelo de voz (previsto)',
		version: 'prevista (sin dependencia en el repo)',
		autor: 'a definir',
		licencia: 'según modelo',
		estado: 'prevista',
		icono: texto('vocabulario'),
		url: 'https://huggingface.co',
		rol: 'Futuro vocabulario del modelo de transcripción.',
		justificacion:
			'El vocabulario debe acompañar a los pesos del modelo elegido; usar otro rompería la correspondencia entre token y texto.'
	}
];

/** Solo las en uso (tablas y franja de portada). */
export const TECNOLOGIAS_EN_USO = TECNOLOGIAS.filter((t) => t.estado === 'en-uso');

/** Solo las previstas (trabajo futuro). */
export const TECNOLOGIAS_PREVISTAS = TECNOLOGIAS.filter((t) => t.estado === 'prevista');
