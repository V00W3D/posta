import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	armarRegistro,
	carasVistaPrevia,
	describirErrorRegistro,
	fuerzaRegistro,
	inicialVistaPrevia,
	RETRASO_VISTA_PREVIA_MS,
	sugerirUsuario,
	tintaVistaPrevia
} from '$lib/features/auth/register';
import { carasCubo, tintaCubo } from '$lib/features/world/cubo';
import { ApiError } from '$lib/core/http';

const crudo = {
	username: '  juan_perez ',
	email: ' juan@posta.com ',
	password: 'Fuerte1!x',
	firstName: ' Juan ',
	middleNames: 'Carlos, Andrés',
	lastNames: 'Pérez, Gómez, ',
	phone: ' +54 381 1234567 ',
	sex: 'masculino',
	tipoCuenta: 'persona' as const,
	aceptaTerminos: true,
	mayor13: true
};

describe('armarRegistro', () => {
	it('recorta, omite vacíos y manda apellidos como arreglo sin vacíos', () => {
		expect(armarRegistro(crudo)).toEqual({
			username: 'juan_perez',
			email: 'juan@posta.com',
			password: 'Fuerte1!x',
			first_name: 'Juan',
			middle_names: ['Carlos', 'Andrés'],
			last_names: ['Pérez', 'Gómez'],
			phone: '+54 381 1234567',
			sex: 'masculino',
			tipo_cuenta: 'persona',
			acepta_terminos: true,
			mayor_13: true
		});
	});

	it('omite phone cuando viene vacío', () => {
		const r = armarRegistro({ ...crudo, phone: '   ' });
		expect(r).not.toHaveProperty('phone');
	});
});

describe('describirErrorRegistro', () => {
	it('409 por username va junto al campo con mensaje de ocupado', () => {
		const r = describirErrorRegistro(new ApiError('choca', 409, 'conflicto', undefined, 'username'));
		expect(r.campo).toBe('username');
		expect(r.mensaje).toMatch(/ocupado/);
	});

	it('409 por email va junto al campo', () => {
		const r = describirErrorRegistro(new ApiError('choca', 409, 'conflicto', undefined, 'email'));
		expect(r.campo).toBe('email');
	});

	it('429 pide esperar e intentar de nuevo', () => {
		const r = describirErrorRegistro(new ApiError('límite', 429));
		expect(r.mensaje).toMatch(/esperá e intentá de nuevo/);
	});

	it('400 con field marca el campo', () => {
		const r = describirErrorRegistro(new ApiError('clave débil', 400, 'invalido', undefined, 'password'));
		expect(r.campo).toBe('password');
		expect(r.mensaje).toBe('clave débil');
	});
});

describe('sugerirUsuario', () => {
	it('agrega _2 a la base (caso del spec: maria → maria_2)', () => {
		expect(sugerirUsuario('maria')).toBe('maria_2');
	});

	it('sanea @, mayúsculas y espacios antes de sugerir', () => {
		expect(sugerirUsuario(' @Maria Perez ')).toBe('maria_perez_2');
	});

	it('incrementa el sufijo si ya termina en número', () => {
		expect(sugerirUsuario('maria_2')).toBe('maria_3');
	});

	it('con base vacía sugiere a partir de usuario', () => {
		expect(sugerirUsuario('   ')).toBe('usuario_2');
	});
});

describe('fuerzaRegistro', () => {
	it('sin 8 caracteres no hay veredicto (nivel 0)', () => {
		expect(fuerzaRegistro('Ab1!')).toEqual({ nivel: 0, etiqueta: '' });
	});

	it('mapea los 4 tramos: Débil / Aceptable / Buena / Muy buena', () => {
		expect(fuerzaRegistro('abcdefgh')).toEqual({ nivel: 1, etiqueta: 'Débil' });
		expect(fuerzaRegistro('abcdefgH')).toEqual({ nivel: 2, etiqueta: 'Aceptable' });
		expect(fuerzaRegistro('abcdefH1')).toEqual({ nivel: 3, etiqueta: 'Buena' });
		expect(fuerzaRegistro('abcdefH1!')).toEqual({ nivel: 4, etiqueta: 'Muy buena' });
	});

	it('informa sin bloquear: una clave fuerte igual puede fallar el esquema', () => {
		expect(fuerzaRegistro('abcdefH1!').nivel).toBe(4);
	});
});

describe('vista previa en vivo (UI-02)', () => {
	it('CA-UI-02-01: «maria» da inicial «M»; el retraso es 150 ms', () => {
		expect(inicialVistaPrevia('maria')).toBe('M');
		expect(RETRASO_VISTA_PREVIA_MS).toBe(150);
	});

	it('CA-UI-02-01: username aún no válido deja el cubo neutro con «?»', () => {
		expect(inicialVistaPrevia('')).toBe('?');
		expect(inicialVistaPrevia('ab')).toBe('?');
		expect(inicialVistaPrevia('maria!')).toBe('?');
	});

	it('CA-UI-02-02: empresa cambia la tinta respecto de persona', () => {
		expect(tintaVistaPrevia('empresa')).not.toBe(tintaVistaPrevia('persona'));
	});

	it('CA-UI-02-03: la vista previa usa el mismo dibujo del mapa (tintaCubo/carasCubo)', () => {
		expect(tintaVistaPrevia('persona')).toBe(
			tintaCubo({ username: '', tipo_cuenta: 'persona', n_postas: 0 })
		);
		expect(tintaVistaPrevia('empresa')).toBe(
			tintaCubo({ username: '', tipo_cuenta: 'empresa', n_postas: 0 })
		);
		expect(carasVistaPrevia('persona')).toEqual(carasCubo(tintaVistaPrevia('persona')));
	});

	it('CA-UI-02-04: la página llama a la canónica /auth/register y ofrece la sugerencia clicable', () => {
		const api = readFileSync(
			new URL('../../../lib/features/auth/api.ts', import.meta.url),
			'utf8'
		);
		expect(api).toContain("'/auth/register'");
		const pagina = readFileSync(
			new URL('../../../routes/register/+page.svelte', import.meta.url),
			'utf8'
		);
		expect(pagina).toContain('sugerencia');
		expect(pagina).toContain('@{sugerencia}');
	});

	it('CA-UI-02-05: describirErrorRegistro mapea field del servidor al campo', () => {
		const r = describirErrorRegistro(new ApiError('x', 400, 'invalido', undefined, 'acepta_terminos'));
		expect(r.campo).toBeNull();
	});

	it('CA-UI-02-06: el botón solo se deshabilita mientras envía', () => {
		const pagina = readFileSync(
			new URL('../../../routes/register/+page.svelte', import.meta.url),
			'utf8'
		);
		expect(pagina).toMatch(/disabled=\{cargando\}/);
		expect(pagina).not.toMatch(/disabled=\{[a-zA-Z]*error/i);
	});

	it('CA-UI-02-07: ORDEN_CAMPOS sigue el orden visual del formulario', () => {
		const pagina = readFileSync(
			new URL('../../../routes/register/+page.svelte', import.meta.url),
			'utf8'
		);
		const orden = [...pagina.matchAll(/data-campo="(\w+)"/g)].map((m) => m[1]);
		const esperados = ['username', 'email', 'phone', 'password', 'firstName', 'lastNames'];
		let ultimo = -1;
		for (const campo of esperados) {
			const i = orden.indexOf(campo, ultimo + 1);
			expect(i).toBeGreaterThan(ultimo);
			ultimo = i;
		}
		expect(pagina).toContain('onsubmit={registrar}');
	});
});
