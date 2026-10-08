import { describe, expect, test } from 'bun:test';
import { normalizeKey, bodyHash } from '../src/api/idempotency.ts';

// Contract of the retry key: uuid v4 in, replay-safe out.
describe('normalizeKey', () => {
	test('missing key runs direct', () => {
		expect(normalizeKey(null)).toBeNull();
		expect(normalizeKey(undefined)).toBeNull();
	});
	test('valid v4 passes lowercased', () => {
		expect(normalizeKey('AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE')).toBe(
			'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
		);
	});
	test('malformed key throws 400', () => {
		expect(() => normalizeKey('not-a-key')).toThrow();
	});
});

describe('bodyHash', () => {
	test('stable per body, distinct across bodies', () => {
		expect(bodyHash({ a: 1 })).toBe(bodyHash({ a: 1 }));
		expect(bodyHash({ a: 1 })).not.toBe(bodyHash({ a: 2 }));
	});
});
