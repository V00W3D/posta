// TYPE: Functional
// ROLE: OpenAPI document generated straight from the endpoint contracts.
// RESPONSIBILITY: Turning every registered Contract (path, method, summary,
// tags, inputs, output, outcomes, examples) into an OpenAPI 3.1 path item, with
// Valibot schemas converted to JSON Schema. No hand-written paths.
// MAIN OPERATION: apiOpenApi() answers the full document for Scalar.

import { toJsonSchema } from '@valibot/to-json-schema';
import type { Contract } from './contract.ts';
import { apiRoutes } from './index.ts';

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

/**
 * Builds one OpenAPI path item from a contract.
 * 2xx comes from `O` (or an empty object when undeclared); every outcome
 * code gets its message; examples ride the 2xx response.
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
			responses[String(code)] = { description: msg };
		}
	}
	const body = contract.I.find((i) => i.from === 'body');
	return {
		[contract.method.toLowerCase()]: {
			summary: contract.summary,
			tags: contract.tags,
			parameters: parametersOf(contract),
			...(body
				? { requestBody: { required: true, content: { 'application/json': { schema: schemaOf(body.schema) } } } }
				: {}),
			responses
		}
	};
};

/**
 * Answers the whole OpenAPI 3.1 document from the registered contracts.
 * One source of truth: adding an endpoint file to the registry documents it.
 * The three doc-serving routes ride static (they serve docs, not resources).
 */
/** Símbolo exportado `apiOpenApi`. */
export const apiOpenApi = (): Record<string, unknown> => {
	const paths: Record<string, unknown> = {
		'/openapi.json': { get: { summary: 'Spec OpenAPI', tags: ['docs'], responses: { 200: { description: 'Spec.' } } } },
		'/api-openapi.json': { get: { summary: 'Spec OpenAPI (generated)', tags: ['docs'], responses: { 200: { description: 'Spec.' } } } },
		'/docs': { get: { summary: 'Scalar docs', tags: ['docs'], responses: { 200: { description: 'HTML.' } } } }
	};
	for (const { contract } of apiRoutes) {
		// OpenAPI nombra params {id}; los contratos usan :id de Hono.
		const key = contract.path.replace(/:([A-Za-z_]+)/g, '{$1}');
		paths[key] = { ...((paths[key] ?? {}) as object), ...pathItemOf(contract) };
	}
	return {
		openapi: '3.1.0',
		info: { title: 'Posta', version: '1.0.0' },
		paths
	};
};
