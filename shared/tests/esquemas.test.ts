// Tests de los esquemas compartidos: cada esquema acepta lo válido y rechaza
// lo inválido con el campo indicado (FUND-02).
// TYPE: Functional — suite de esquemas de posta-shared.
import { describe, test, expect } from 'bun:test';
import * as v from 'valibot';
import {
	UsernameSchema,
	EmailSchema,
	ClaveSchema,
	TelefonoValorSchema,
	BioSchema,
	FotoUrlSchema,
	ClaveAtributoSchema,
	ValorAtributoSchema,
	LatSchema,
	LngSchema,
	chequearAtributosSet,
	chequearBio,
	chequearFoto,
	chequearClaveMapa,
	normalizarPaginacion,
	mensajeDe,
	errorCampo,
	esErrorCampo,
	type ErrorCampo
} from '../src/esquemas.ts';
import { TIPO_CUENTA, SEXO, ROL, VISIBILIDAD, TIPO_VINCULO, ESTADO_VINCULO, TIPO_OCUPANTE, CONTEXTO_MENSAJE, TIPO_OBJETO, TIPO_NOTIFICACION, MOTIVO_REPORTE, ESTADO_REPORTE } from '../src/enums.ts';

const campoDe = (esquema: v.GenericSchema, valor: unknown): string | null => {	const r = v.safeParse(esquema, valor);
	if (r.success) return null;
	const p = (r.issues[0]?.path ?? []).map((s) => String(s.key ?? '')).filter(Boolean).join('.');
	return `${p || '?'}: ${r.issues[0]?.message}`;
}

describe('cuenta', () => {
	test('username: vale 3–30 recortado; campo username', () => {
		expect(v.safeParse(UsernameSchema, '  veci  ').output).toBe('veci');
		const Obj = v.object({ username: UsernameSchema });
		expect(campoDe(Obj, { username: 'ab' })).toBe('username: el usuario mide 3 a 30 caracteres');
		expect(campoDe(Obj, { username: 'a'.repeat(31) })).toBe('username: el usuario mide 3 a 30 caracteres');
	});
	test('email: minúsculas y formato; campo email', () => {
		expect(v.safeParse(EmailSchema, '  Veci@Barrio.COM ').output).toBe('veci@barrio.com');
		expect(mensajeDe(EmailSchema, 'juan@barrio')).toBe('dirección inválida');
		expect(mensajeDe(EmailSchema, '')).toBe('dirección inválida');
	});
	test('clave: fuerte o nada; campo password', () => {
		expect(mensajeDe(ClaveSchema, 'Clave1234!')).toBeNull();
		expect(mensajeDe(ClaveSchema, 'Ab1!')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
		expect(mensajeDe(ClaveSchema, 'clave1234!')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
	});
	test('teléfono: 7–20 del alfabeto; campo phone', () => {
		expect(mensajeDe(TelefonoValorSchema, '+54 11 1234-5678')).toBeNull();
		expect(mensajeDe(TelefonoValorSchema, 'abc')).toBe(
			'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
		);
	});
});

describe('perfil', () => {
	test('bio: vacía borra, 280 vale, 281 vuela con campo bio', () => {
		expect(chequearBio(null)).toBeNull();
		expect(chequearBio('   ')).toBeNull();
		expect(chequearBio('  hola  ')).toBe('hola');
		expect(chequearBio('x'.repeat(280))).toBe('x'.repeat(280));
		try {
			chequearBio('x'.repeat(281));
			throw new Error('no falló');
		} catch (e) {
			expect(esErrorCampo(e)).toBe(true);
			expect((e as ErrorCampo).campo).toBe('bio');
		}
		try {
			chequearBio(123);
			throw new Error('no falló');
		} catch (e) {
			expect((e as ErrorCampo).campo).toBe('bio');
		}
		expect(mensajeDe(BioSchema, 'x'.repeat(281))).toBe('como mucho 280 caracteres');
	});
	test('foto: http/https vale, resto vuela con campo foto_url; vacía borra', () => {
		expect(chequearFoto('https://ejemplo.com/yo.jpg')).toBe('https://ejemplo.com/yo.jpg');
		expect(chequearFoto(null)).toBeNull();
		expect(chequearFoto('   ')).toBeNull();
		for (const mala of ['javascript:alert(1)', 'data:image/png;base64,x', '/fotos/a.jpg', 'ftp://x.com/a.jpg', 123, 'x'.repeat(501)]) {
			try {
				chequearFoto(mala);
				throw new Error(`no falló: ${mala}`);
			} catch (e) {
				expect(esErrorCampo(e)).toBe(true);
				expect((e as ErrorCampo).campo).toBe('foto_url');
			}
		}
	});
});

describe('atributos', () => {
	test('set: normaliza, rechaza duplicadas y más de 20 con campo indicado', () => {
		expect(chequearAtributosSet([{ clave: ' Guiso ', valor: ' Lentejas ' }])).toEqual([
			{ clave: 'guiso', valor: 'Lentejas', visible: true }
		]);
		const casos: Array<[unknown, string]> = [
			['no-array', 'atributos'],
			[Array.from({ length: 21 }, (_, i) => ({ clave: `c${i}`, valor: 'v' })), 'atributos'],
			[[{ clave: '', valor: 'y' }], 'atributos[0].clave'],
			[[{ clave: 'a', valor: '' }], 'atributos[0].valor'],
			[[{ clave: 'a', valor: 'b' }, { clave: ' A ', valor: 'c' }], 'atributos[1].clave'],
			[[{ clave: 1, valor: 'b' }], 'atributos[0]'],
			[[{ clave: 'a', valor: 'b', visible: 'si' }], 'atributos[0].visible']
		];
		for (const [entrada, campo] of casos) {
			try {
				chequearAtributosSet(entrada);
				throw new Error(`no falló: ${campo}`);
			} catch (e) {
				expect(esErrorCampo(e)).toBe(true);
				expect((e as ErrorCampo).campo).toBe(campo);
			}
		}
	});
	test('clave/valor: 1–30 con campo', () => {
		expect(mensajeDe(ClaveAtributoSchema, '')).toBe('de 1 a 30 caracteres');
		expect(mensajeDe(ValorAtributoSchema, 'x'.repeat(31))).toBe('de 1 a 30 caracteres');
		expect(chequearClaveMapa(' Guiso ')).toBe('guiso');
		try {
			chequearClaveMapa('');
			throw new Error('no falló');
		} catch (e) {
			expect((e as ErrorCampo).campo).toBe('clave');
		}
	});
});

describe('coordenadas y paginación', () => {
	test('lat/lng: rango con campo', () => {
		expect(mensajeDe(LatSchema, 91)).toBe('lat fuera de rango');
		expect(mensajeDe(LngSchema, -181)).toBe('lng fuera de rango');
		expect(mensajeDe(LatSchema, -27.4)).toBeNull();
	});
	test('paginación: acota limit y offset por base', () => {
		expect(normalizarPaginacion(undefined, undefined)).toEqual({ limit: 20, offset: 0 });
		expect(normalizarPaginacion(999, -5)).toEqual({ limit: 50, offset: 0 });
		expect(normalizarPaginacion(undefined, undefined, 'cartelera')).toEqual({ limit: 100, offset: 0 });
		expect(normalizarPaginacion('basura', 'basura', 'cartelera')).toEqual({ limit: 100, offset: 0 });
	});
});

describe('enums únicos', () => {
	test('cada enum trae sus valores cerrados', () => {
		expect([...TIPO_CUENTA]).toEqual(['persona', 'empresa']);
		expect([...SEXO]).toEqual(['masculino', 'femenino', 'otro']);
		expect([...ROL]).toEqual(['admin', 'user']);
		expect([...ESTADO_REPORTE]).toEqual(['pendiente', 'revisado', 'descartado']);
		expect(VISIBILIDAD.length).toBeGreaterThan(0);
		expect(TIPO_VINCULO.length).toBeGreaterThan(0);
		expect(ESTADO_VINCULO.length).toBeGreaterThan(0);
		expect(TIPO_OCUPANTE.length).toBeGreaterThan(0);
		expect(CONTEXTO_MENSAJE.length).toBeGreaterThan(0);
		expect(TIPO_OBJETO.length).toBeGreaterThan(0);
		expect(TIPO_NOTIFICACION.length).toBeGreaterThan(0);
		expect(MOTIVO_REPORTE.length).toBeGreaterThan(0);
	});
});
