import { describe, expect, test } from 'bun:test';
import { groupReactors } from '../src/api/modules/posts/post-react.ts';

// C2: la forma reactors (agrupar por emoji, ISO, orden cronológico) es una sola.
describe('groupReactors', () => {
	test('groups by emoji with ISO dates in chronological order', () => {
		const out = groupReactors([
			{ emoji: '❤️', username: 'b', createdAt: new Date('2026-01-02T00:00:00.000Z') },
			{ emoji: '❤️', username: 'a', createdAt: new Date('2026-01-01T00:00:00.000Z') },
			{ emoji: '👍', username: 'c', createdAt: '2026-01-03T00:00:00.000Z' }
		]);
		expect(Object.keys(out).sort()).toEqual(['❤️', '👍']);
		expect(out['❤️']!.map((r) => r.username)).toEqual(['a', 'b']);
		expect(out['❤️']![0]!.created_at).toBe('2026-01-01T00:00:00.000Z');
		expect(out['👍']).toEqual([{ username: 'c', created_at: '2026-01-03T00:00:00.000Z' }]);
	});
	test('empty in, empty out', () => {
		expect(groupReactors([])).toEqual({});
	});
});
