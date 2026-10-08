import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { sanear } from '../src/api/telemetry.ts';

// Secrets never reach the logs; the logger is the only console.* owner.
describe('telemetry', () => {
	test('masks secret values', () => {
		const out = sanear({ user: 'ana', password: 'x', nested: { token: 'y' } }) as Record<
			string,
			unknown
		>;
		expect(out['user']).toBe('ana');
		expect(out['password']).not.toBe('x');
		expect((out['nested'] as Record<string, unknown>)['token']).not.toBe('y');
	});
	test('no console.* outside the logger', async () => {
		const hits: string[] = [];
		const glob = new Glob('src/**/*.ts');
		for await (const file of glob.scan({ cwd: import.meta.dir + '/..', absolute: true })) {
			if (file.endsWith('api/telemetry.ts')) continue;
			const text = await Bun.file(file).text();
			const lines = text.split('\n');
			lines.forEach((line, i) => {
				if (/console\.(log|error|warn|info|debug|trace)/.test(line)) hits.push(`${file}:${i + 1}`);
			});
		}
		expect(hits).toEqual([]);
	});
});
