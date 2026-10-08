import { describe, expect, test } from 'bun:test';
import { POST_VISIBILITY_LEVELS } from '../src/contracts/post.ts';
import { validateVisibility } from '../src/api/modules/posts/post-validation.ts';

// PRIV-01: nine levels back and front; the composer offers seven,
// validation accepts all nine (legacy cercanos/solo_yo preserved on edit).
describe('visibility levels', () => {
	test('source lists nine levels including bonds and legacy', () => {
		expect(POST_VISIBILITY_LEVELS).toHaveLength(9);
		for (const level of ['publica', 'cercanos', 'solo_yo', 'amigos', 'mejores', 'pareja'])
			expect(POST_VISIBILITY_LEVELS as readonly string[]).toContain(level);
	});
	test('validation accepts every listed level, rejects the rest', () => {
		for (const level of POST_VISIBILITY_LEVELS) expect(validateVisibility(level)).toBe(level);
		expect(() => validateVisibility('nadie')).toThrow();
	});
});

// B1/H1: SQL (visibleTo) y TS (canSee) derivan de la misma tabla LEVEL_RULES.
// Si agregás un nivel sin regla, estos tests fallan: K=1 con guarda.
import { LEVEL_RULES, visibleTo } from '../src/api/visibility.ts';

/** SQL text of a fragment (params inline, drizzle internal shape). */
const sqlText = (node: unknown): string => {
	if (typeof node === 'string') return node;
	if (node && typeof node === 'object') {
		const n = node as { constructor?: { name?: string }; value?: unknown; queryChunks?: unknown[] };
		if (n.constructor?.name === 'StringChunk') return String(n.value);
		if (Array.isArray(n.queryChunks)) return n.queryChunks.map(sqlText).join('');
	}
	return '';
};

describe('visibility parity SQL/TS', () => {
	test('every level has exactly one rule, no orphan rules', () => {
		expect(new Set(Object.keys(LEVEL_RULES))).toEqual(new Set(POST_VISIBILITY_LEVELS as readonly string[]));
	});
	test('each tie level renders its tie (and status) in the SQL', () => {
		const text = sqlText(visibleTo('00000000-0000-0000-0000-000000000001'));
		const ties: Record<string, string> = {
			seguidores: 'sigue',
			cercanos: 'cercano',
			amigos: 'amistad',
			mejores: 'mejor',
			pareja: 'pareja'
		};
		for (const [level, type] of Object.entries(ties)) {
			expect(text).toContain(`"postas"."visibilidad" = ${level}`);
			expect(text).toContain(`"vinculos"."tipo" = ${type}`);
		}
		expect(text).toContain(`"vinculos"."estado" = aceptado`);
		expect(text).toContain('"post_ocultos"."post_id"');
		expect(text).toContain('"grupo_miembros"."grupo_id"');
	});
	test('publica keeps profile/group gates with follower/member fallback (same as canSee)', () => {
		const text = sqlText(visibleTo('00000000-0000-0000-0000-000000000001'));
		expect(text).toContain(`"postas"."visibilidad" = 'publica'`);
		expect(text).toContain(`COALESCE("users"."visibilidad",'publico') = 'publico'`);
		expect(text).toContain(`COALESCE("grupos"."visibilidad",'publico') = 'publico'`);
	});
});
