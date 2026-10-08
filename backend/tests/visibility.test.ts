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
