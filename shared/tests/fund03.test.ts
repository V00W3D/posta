// Tests de FUND-03 (esquemas y límites compartidos): el mismo valor
// inválido produce el mismo mensaje en cliente y servidor, los errores
// tienen forma {code, field, message} y ningún límite vive fuera de shared.
// TYPE: Functional — suite de conformidad FUND-03 de posta-shared.
import { describe, test, expect } from 'bun:test';
import * as v from 'valibot';
import {
	UsernameSchema,
	BioSchema,
	TelefonoValorSchema,
	ClaveAtributoSchema,
	chequearBio,
	chequearAtributosSet,
	chequearSinExtras,
	aErrorValidacion,
	mensajeDe,
	errorCampo,
	esErrorCampo,
	type ErrorCampo
} from '../src/esquemas.ts';
import { errorValidacion } from '../src/errores.ts';
import {
	POSTA_LIMITS,
	MENSAJE_LIMITS,
	CUENTA_LIMITS,
	ATRIBUTO_LIMITS,
	GRUPO_LIMITS,
	CATEGORIA_LIMITS,
	REPORTE_LIMITS,
	BUSQUEDA_LIMITS,
	MODERACION_LIMITS,
	PAGINACION_LIMITS
} from '../src/limites.ts';

describe('CA-FUND-03-02 · mismo valor inválido, mismo mensaje en cliente y servidor', () => {
	test('username corto: mensajeDe (cliente) y ErrorCampo (servidor) coinciden', () => {
		const cliente = mensajeDe(UsernameSchema, 'ab');
		expect(cliente as string).toBe('el usuario mide 3 a 30 caracteres');
		const Obj = v.object({ username: UsernameSchema });
		const r = v.safeParse(Obj, { username: 'ab' });
		expect(r.success).toBe(false);
		if (!r.success) {
			const campo = (r.issues[0]?.path ?? []).map((s) => String(s.key ?? '')).filter(Boolean).join('.');
			const servidor = errorCampo(campo || 'username', r.issues[0]?.message ?? '');
			expect(aErrorValidacion(servidor)).toEqual({
				code: 'VALIDATION',
				field: 'username',
				message: cliente as string
			});
		}
	});
	test('bio larga: chequearBio (servidor) usa el mensaje del esquema (cliente)', () => {
		const larga = 'x'.repeat(CUENTA_LIMITS.bio.max + 1);
		const cliente = mensajeDe(BioSchema, larga);
		expect(cliente as string).toBe('como mucho 280 caracteres');
		try {
			chequearBio(larga);
			throw new Error('no falló');
		} catch (e) {
			expect(esErrorCampo(e)).toBe(true);
			expect((e as ErrorCampo).message).toBe(cliente as string);
			expect(aErrorValidacion(e as ErrorCampo).code).toBe('VALIDATION');
		}
	});
	test('atributo con clave vacía: mismo mensaje en ambos lados con su campo', () => {
		const cliente = mensajeDe(ClaveAtributoSchema, '');
		expect(cliente as string).toBe('de 1 a 30 caracteres');
		try {
			chequearAtributosSet([{ clave: '', valor: 'y' }]);
			throw new Error('no falló');
		} catch (e) {
			expect(aErrorValidacion(e as ErrorCampo)).toEqual({
				code: 'VALIDATION',
				field: 'atributos[0].clave',
				message: cliente as string
			});
		}
	});
	test('teléfono con letras: cliente y servidor coinciden', () => {
		const cliente = mensajeDe(TelefonoValorSchema, 'abc');
		expect(cliente as string).toContain('el teléfono pide 7 a 20 caracteres');
		const Obj = v.object({ phone: TelefonoValorSchema });
		const r = v.safeParse(Obj, { phone: 'abc' });
		expect(r.success).toBe(false);
		if (!r.success) expect(r.issues[0]?.message).toBe(cliente as string);
	});
	test('campo desconocido en el body: 400 con el nombre en field', () => {
		try {
			chequearSinExtras(['titulo', 'cuerpo'], { titulo: 'hola', admin: true });
			throw new Error('no falló');
		} catch (e) {
			expect(aErrorValidacion(e as ErrorCampo)).toEqual({
				code: 'VALIDATION',
				field: 'admin',
				message: 'campo desconocido en cuerpo'
			});
		}
		expect(() => chequearSinExtras(['a'], { a: 1 })).not.toThrow();
		expect(() => chequearSinExtras(['a'], 'no-objeto')).not.toThrow();
	});
	test('forma {code, field, message}: fábrica y conversión', () => {
		expect(errorValidacion('bio', 'x')).toEqual({ code: 'VALIDATION', field: 'bio', message: 'x' });
		expect(aErrorValidacion(errorCampo('clave', 'm'))).toEqual({
			code: 'VALIDATION',
			field: 'clave',
			message: 'm'
		});
	});
});

describe('CA-FUND-03-01 · ningún límite fuera de shared (barrido del repo)', () => {
	// Réplica en test del chequeo `grep-chequeos` de ci.yml: si este test
	// falla, el chequeo de CI también debe fallar. Barren backend/src y
	// frontend/src salvo shared, tests y recortes solo de muestra.
	const RAIZ = import.meta.dir + '/../../';
	const DIRS = ['backend/src', 'frontend/src'];

	const archivos = async (): Promise<string[]> => {		const lista: string[] = [];
		for (const d of DIRS) {
			const glob = new Bun.Glob('**/*.ts');
			for await (const f of glob.scan({ cwd: RAIZ + d, absolute: true })) {
				if (f.includes('/shared/') || f.endsWith('.test.ts')) continue;
				lista.push(f);
			}
		}
		return lista;
	}

	test('sin valibot con número literal (salvo minLength(1 de no-vacío))', async () => {
		const mal: string[] = [];
		for (const f of await archivos()) {
			const src = await Bun.file(f).text();
			for (const m of src.matchAll(/v\.(maxLength|minLength|maxValue|minValue)\((\d+)/g)) {
				if (m[1] === 'minLength' && m[2] === '1') continue; // no-vacío, no es límite
				mal.push(`${f}: ${m[0]})`);
			}
		}
		expect(mal).toEqual([]);
	});

	test('sin .length contra números de límite del dominio', async () => {
		// Solo presentación está permitida y con allowlist explícita acá:
		// caja.ts y detalle.ts recortan muestra (nunca validan), env.ts es
		// secreto operativo y medios/bytes y zona/geometría no son el dominio.
		const PERMITIDOS = ['features/world/caja.ts', 'features/postas/detalle.ts', 'src/env.ts'];
		const mal: string[] = [];
		for (const f of await archivos()) {
			if (PERMITIDOS.some((p) => f.endsWith(p))) continue;
			const src = await Bun.file(f).text();
			for (const m of src.matchAll(
				/\.length\s*(>=?|<=?|===?)\s*(2[0-9]|[3-9][0-9]|[0-9]{3,})\b/g
			)) {
				mal.push(`${f}: ${m[0]}`);
			}
		}
		expect(mal).toEqual([]);
	});

	test('los grupos de límites cubren el dominio (sin huérfanos ni choques)', () => {
		expect(POSTA_LIMITS.titulo).toEqual({ min: 3, max: 120 });
		expect(MENSAJE_LIMITS.cuerpo).toEqual({ min: 1, max: 1000 });
		expect(CUENTA_LIMITS.username).toEqual({ min: 3, max: 30 });
		expect(ATRIBUTO_LIMITS.set.max).toBe(20);
		expect(GRUPO_LIMITS.nombre.max).toBe(80);
		expect(CATEGORIA_LIMITS.label.max).toBe(60);
		expect(REPORTE_LIMITS.detalle.max).toBe(200);
		expect(BUSQUEDA_LIMITS.q.max).toBe(80);
		expect(MODERACION_LIMITS.motivo.max).toBe(200);
		expect(PAGINACION_LIMITS.feed).toEqual({ defecto: 20, maximo: 50 });
	});
});
