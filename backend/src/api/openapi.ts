// TYPE: Functional
// ROLE: OpenAPI document generated straight from the endpoint contracts.
// RESPONSIBILITY: Turning every registered Contract (path, method, summary,
// tags, inputs, output, outcomes, examples) into an OpenAPI 3.1 path item, with
// Valibot schemas converted to JSON Schema. No hand-written paths.
// MAIN OPERATION: apiOpenApi() answers the full document for Scalar.

import { toJsonSchema } from '@valibot/to-json-schema';
import { createRequire } from 'node:module';
import type { Contract } from './contract.ts';
import { apiRoutes } from './index.ts';
import { requireAdmin, requireSession } from './middleware/auth.ts';

// Versión del doc: sale del package.json del backend (una sola fuente).
const backendVersion = (): string => {
	try {
		const require = createRequire(import.meta.url);
		const pkg = require('../../package.json') as { version?: unknown };
		return typeof pkg.version === 'string' ? pkg.version : 'Desconocido — requiere investigación';
	} catch {
		return 'Desconocido — requiere investigación';
	}
};

/**
 * Converts a Valibot schema to JSON Schema, falling back to `{}`.
 * Exotic schemas (records with dynamic keys, customs) convert partially;
 * the fallback keeps the doc building instead of crashing it.
 */
const schemaOf = (schema: unknown): Record<string, unknown> => {
	try {
		return toJsonSchema(schema as never) as Record<string, unknown>;
	} catch {
		return {};
	}
};

/**
 * Parameters of a path item: route params plus query fields.
 * Query object schemas expand to one parameter per property; anything else
 * becomes a single free-form object parameter.
 */
const parametersOf = (contract: Contract): Array<Record<string, unknown>> => {
	const out: Array<Record<string, unknown>> = [];
	for (const input of contract.I) {
		if (input.from !== 'params' && input.from !== 'query') continue;
		const js = schemaOf(input.schema);
		const props = (js['properties'] ?? {}) as Record<string, unknown>;
		const required = (js['required'] ?? []) as string[];
		const where = input.from === 'params' ? 'path' : 'query';
		for (const [name, prop] of Object.entries(props)) {
			out.push({ name, in: where, required: required.includes(name), schema: prop });
		}
	}
	return out;
};

// Un guard exige sesión si es el middleware de sesión/admin por referencia, o
// si su nombre o su código remiten a la sesión (fábricas como requireRole()
// devuelven clausuras anónimas, así que la referencia sola no las ve).
const AUTH_GUARD_RE = /requireSession|requireRole|requireAdmin|requireOwner|sessionOfCookie/;
const needsAuth = (guard: unknown): boolean => {
	if (guard === requireSession || guard === requireAdmin) return true;
	if (typeof guard !== 'function') return false;
	const fn = guard as { name?: unknown };
	if (typeof fn.name === 'string' && AUTH_GUARD_RE.test(fn.name)) return true;
	try {
		return AUTH_GUARD_RE.test(Function.prototype.toString.call(guard));
	} catch {
		return false;
	}
};

// operationId único derivado de método + path normalizado
// (GET /postas/{id} → getPostasId); choques agregan sufijo numérico.
const usedOperationIds = new Set<string>();
const operationIdOf = (contract: Contract): string => {
	const parts = contract.path
		.split('/')
		.filter(Boolean)
		.map((seg) =>
			seg.startsWith(':')
				? seg.slice(1).replace(/^./, (c) => c.toUpperCase())
				: seg.replace(/[{}]/g, '').replace(/^./, (c) => c.toUpperCase())
		);
	let base =
		(contract.method.toLowerCase() + parts.join('')).replace(/[^A-Za-z0-9]/g, '') || contract.method.toLowerCase();
	base = base.replace(/^./, (c) => c.toLowerCase());
	let id = base;
	for (let n = 2; usedOperationIds.has(id); n++) id = `${base}${n}`;
	usedOperationIds.add(id);
	return id;
};

// Componente de error según el código: refleja el envelope real
// {error:{code,message,request_id}} que responde el borde único (on-error).
const errorRefOf = (code: number): string => {
	if (code === 401) return '#/components/schemas/Unauthorized';
	if (code === 403) return '#/components/schemas/Forbidden';
	if (code === 404) return '#/components/schemas/NotFound';
	if (code === 429) return '#/components/schemas/RateLimited';
	if (code >= 500) return '#/components/schemas/ServerError';
	return '#/components/schemas/ValidationError';
};

const standardErrorExample = (codeName: string, message: string): Record<string, unknown> => ({
	error: { code: codeName, message, request_id: '3f2a1b4c-0000-4000-8000-000000000000' }
});

// Envelope de error compartido: {error:{code,message,request_id}} más el code
// fijo de cada caso; el ejemplo sale del mensaje declarado en el contrato.
const errorSchema = (codeName: string, message: string): Record<string, unknown> => ({
	type: 'object',
	required: ['error'],
	properties: {
		error: {
			type: 'object',
			required: ['code', 'message', 'request_id'],
			properties: {
				code: { type: 'string', const: codeName },
				message: { type: 'string', example: message },
				request_id: { type: 'string', format: 'uuid' }
			}
		}
	}
});

const errorComponents = (): Record<string, unknown> => ({
	Unauthorized: errorSchema('UNAUTHORIZED', 'Credenciales inválidas'),
	Forbidden: errorSchema('FORBIDDEN', 'Prohibido'),
	NotFound: errorSchema('NOT_FOUND', 'No encontrado'),
	ValidationError: errorSchema('VALIDATION_ERROR', 'Datos inválidos'),
	RateLimited: errorSchema('RATE_LIMITED', 'Demasiadas solicitudes'),
	ServerError: errorSchema('SERVER_ERROR', 'Error interno')
});

// Extrae nombres de params del path del contrato (:id o {id}).
const pathNamesOf = (path: string): string[] => {
	const out: string[] = [];
	for (const m of path.matchAll(/[:{]([A-Za-z_][A-Za-z0-9_]*)\}?/g)) {
		const name = m[1];
		if (name && !out.includes(name)) out.push(name);
	}
	return out.filter((n) => path.includes(`:${n}`) || path.includes(`{${n}}`));
};

/**
 * Builds one OpenAPI path item from a contract.
 * 2xx comes from `O` (or an empty object when undeclared); every outcome
 * code gets its message; examples ride the 2xx response. Non-2xx responses
 * point at the shared error components with the standard envelope example.
 * Declared `{param}` segments always get a path parameter (required:true);
 * contract params schemas refine the schema when available, else string.
 */
const pathItemOf = (contract: Contract): Record<string, unknown> => {
	const codes = Object.keys(contract.outcomes).map(Number);
	const ok = codes.find((x) => x >= 200 && x < 300) ?? 200;
	const responses: Record<string, unknown> = {};
	for (const code of codes) {
		const msg = contract.outcomes[code] ?? (code < 400 ? 'OK' : 'Error');
		if (code === ok) {
			responses[String(code)] = {
				description: msg,
				content: {
					'application/json': {
						schema: contract.O ? schemaOf(contract.O) : {},
						...(contract.examples?.length
							? { examples: Object.fromEntries(contract.examples.map((e) => [e.title, { value: e.answers }])) }
							: {})
					}
				}
			};
		} else {
			const ref = errorRefOf(code);
			const codeName = ref.split('/').pop() ?? 'Error';
			responses[String(code)] = {
				description: msg,
				content: {
					'application/json': {
						schema: { $ref: ref },
						example: standardErrorExample(codeName.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase(), msg)
					}
				}
			};
		}
	}
	const body = contract.I.find((i) => i.from === 'body');
	const authed = contract.guards.some(needsAuth);
	const parameters = parametersOf(contract);
	for (const name of pathNamesOf(contract.path)) {
		if (parameters.some((p) => p['name'] === name && p['in'] === 'path')) continue;
		const declared = parameters.find((p) => p['name'] === name);
		const schema =
			declared && typeof declared['schema'] === 'object' && declared['schema'] !== null
				? (declared['schema'] as Record<string, unknown>)
				: { type: 'string' };
		const idx = parameters.findIndex((p) => p['name'] === name);
		const entry = { name, in: 'path', required: true, schema };
		if (idx >= 0) parameters[idx] = entry;
		else parameters.push(entry);
	}
	return {
		[contract.method.toLowerCase()]: {
			operationId: operationIdOf(contract),
			summary: contract.summary,
			description: contract.summary,
			tags: contract.tags,
			security: authed ? [{ cookieAuth: [] }] : [],
			parameters,
			...(body
				? { requestBody: { required: true, content: { 'application/json': { schema: schemaOf(body.schema) } } } }
				: {}),
			responses
		}
	};
};

// Descripción en español por tag, derivada de los módulos del backend; los
// tags sin entrada caen a la descripción genérica (ningún tag queda sin texto).
const TAG_DESCRIPTIONS: Record<string, string> = Object.fromEntries([
	['auth', 'Registro, sesión, verificación, recupero y cuenta del usuario.'],
	['posts', 'Postas: publicación, edición, mensajes, adhesiones y guardados.'],
	['groups', 'Grupos: creación, membresía, roles y caja compartida.'],
	['admin', 'Moderación y administración (solo rol admin).'],
	['social', 'Vínculos, bloqueos, notificaciones y mensajes directos.'],
	['media', 'Subida y lectura de archivos multimedia.'],
	['legales', 'Términos, privacidad, normas y su aceptación.'],
	['health', 'Salud del servicio: liveness, readiness y métricas.'],
	['world', 'Ciudad, parcelas, mapa, feed y perfil público.'],
	['catalogs', 'Catálogos públicos: categorías y plantillas.'],
	['eventos', 'Eventos en vivo por WebSocket.'],
	['docs', 'Documentación de la API (este documento y Scalar).']
]);

const tagGroupsOf = (tags: string[]): Array<Record<string, unknown>> => {
	const groupOf = (tag: string): string => {
		if (['auth', 'social', 'world'].includes(tag)) return 'Personas y ciudad';
		if (['posts', 'groups', 'media', 'eventos'].includes(tag)) return 'Contenido';
		if (['admin', 'health', 'legales', 'catalogs'].includes(tag)) return 'Plataforma';
		return 'Documentación';
	};
	const groups = new Map<string, string[]>();
	for (const tag of tags) {
		const g = groupOf(tag);
		groups.set(g, [...(groups.get(g) ?? []), tag]);
	}
	return [...groups.entries()].map(([name, groupTags]) => ({ name, tags: groupTags }));
};

/**
 * Documento OpenAPI 3.1 desde los contratos (única fuente).
 * @returns El spec con paths, operationIds, security y componentes.
 */
export const apiOpenApi = (): Record<string, unknown> => {
	usedOperationIds.clear();
	const staticDoc = (summary: string, description: string): Record<string, unknown> => ({
		get: {
			operationId: `get${summary.replace(/[^A-Za-z0-9]/g, '')}`,
			summary,
			description,
			tags: ['docs'],
			security: [],
			parameters: [],
			responses: { 200: { description } }
		}
	});
	const paths: Record<string, unknown> = {
		'/openapi.json': staticDoc('Spec OpenAPI', 'Especificación OpenAPI generada desde los contratos.'),
		'/api-openapi.json': staticDoc('Spec OpenAPI generada', 'Alias de /openapi.json: la misma especificación.'),
		'/docs': staticDoc('Scalar docs', 'Documentación interactiva Scalar de la API.')
	};
	for (const { contract } of apiRoutes) {
		// OpenAPI nombra params {id}; los contratos usan :id de Hono.
		const key = contract.path.replace(/:([A-Za-z_]+)/g, '{$1}');
		paths[key] = { ...((paths[key] ?? {}) as object), ...pathItemOf(contract) };
	}
	const usedTags = [...new Set(Object.values(paths).flatMap((p) => Object.values(p as object).flatMap((op) => (op as { tags?: string[] }).tags ?? [])))];
	return {
		openapi: '3.1.0',
		info: {
			title: 'Posta API',
			version: backendVersion(),
			description: 'API REST de Posta: postas, grupos, ciudad y vínculos, con sesión por cookie.',
			contact: { name: 'Posta — TFI UTN-FRT' },
			license: { name: 'Uso académico — todos los derechos reservados' }
		},
		tags: usedTags.sort().map((name) => ({
			name,
			description: TAG_DESCRIPTIONS[name] ?? `Operaciones de ${name}.`
		})),
		'x-tagGroups': tagGroupsOf(usedTags.sort()),
		paths,
		components: {
			securitySchemes: {
				cookieAuth: { type: 'apiKey', in: 'cookie', name: 'posta_sid', description: 'Sesión en cookie HttpOnly posta_sid.' }
			},
			schemas: errorComponents()
		}
	};
};
