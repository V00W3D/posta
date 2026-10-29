import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

type PackageFile = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

const EXCLUDED = new Set(['.git', '.svelte-kit', 'build', 'coverage', 'dist', 'node_modules']);
const SOURCE = new Set(['.svelte', '.ts']);

const walkFiles = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return EXCLUDED.has(entry.name) ? [] : walkFiles(path);
		return entry.isFile() ? [path] : [];
	});

const countLines = (files: string[]): number =>
	files.reduce((total, file) => total + readFileSync(file, 'utf8').split('\n').filter((line) => line.trim()).length, 0);

const countMatches = (files: string[], pattern: RegExp): number =>
	files.reduce((total, file) => total + [...readFileSync(file, 'utf8').matchAll(pattern)].length, 0);

const readJson = (file: string): PackageFile => JSON.parse(readFileSync(file, 'utf8')) as PackageFile;

const isSource = (file: string): boolean => SOURCE.has(file.slice(file.lastIndexOf('.')));

const main = (): void => {
	const root = process.cwd();
	const all = walkFiles(root);
	const source = all.filter(isSource);
	const backend = source.filter((file) => relative(root, file).startsWith('backend/'));
	const frontend = source.filter((file) => relative(root, file).startsWith('frontend/'));
	const endpoints = backend.filter((file) => relative(root, file).startsWith('backend/src/api/modules/'));
	const packages = ['package.json', 'backend/package.json', 'frontend/package.json'].map((file) => readJson(join(root, file)));
	const dependencies = packages.reduce((total, pkg) => total + Object.keys(pkg.dependencies ?? {}).length + Object.keys(pkg.devDependencies ?? {}).length, 0);
	const metrics = {
		generatedAt: new Date().toISOString(),
		sourceFiles: source.length,
		sourceLines: countLines(source),
		backendTests: backend.filter((file) => file.endsWith('.test.ts')).length,
		frontendFiles: frontend.length,
		routes: countMatches(endpoints, /^\s*method:\s*'(?:GET|POST|PATCH|PUT|DELETE|HEAD)',/gm),
		migrations: all.filter((file) => relative(root, file).startsWith('backend/drizzle/') && file.endsWith('.sql') && statSync(file).isFile()).length,
		dependencies,
	};
	console.log(JSON.stringify(metrics, null, 2));
};

main();
