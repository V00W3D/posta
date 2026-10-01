// TYPE: Functional
// ROLE: Tests UI-46 — tarjeta de tienda y contadores de red del perfil.
// RESPONSIBILITY: Verificar horario de hoy, dirección al mapa y contadores visibles.
// MAIN OPERATION: Lee tienda.ts + markup de EmpresaTienda y +page.svelte y afirma el contrato UI-46.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { abreviaturaHoy, indiceLineaHoy, textoContadores, urlMapaPara } from '../lib/features/world/tienda';

const PERFIL = readFileSync(new URL('../routes/user/[username]/+page.svelte', import.meta.url), 'utf8');
const TIENDA = readFileSync(new URL('../lib/features/world/EmpresaTienda.svelte', import.meta.url), 'utf8');

const SABADO = new Date('2026-10-03T12:00:00Z'); // sábado
const HORARIO = 'lun a vie 9:00-18:00\nsab 9:00-13:00';

describe('CA-UI-46-01: los contadores coinciden con lo que el visor puede ver', () => {
	it('textoContadores arma "42 postas · 318 seguidores · 120 seguidos"', () => {
		expect(textoContadores(42, 318, 120)).toBe('42 postas · 318 seguidores · 120 seguidos');
	});

	it('ausentes valen 0 (cuenta privada: el perfil trae 0/0 del backend)', () => {
		expect(textoContadores(null, null, null)).toBe('0 postas · 0 seguidores · 0 seguidos');
	});

	it('el perfil muestra n_seguidores/n_seguidos (contarRed con visor: sin bloqueadas ni bajas)', () => {
		expect(PERFIL).toContain('perfil.n_seguidores');
		expect(PERFIL).toContain('perfil.n_seguidos');
	});

	it('seguidores y seguidos son clicables y abren las listas (UI-26)', () => {
		expect(PERFIL).toContain("redAbierta = 'seguidores'");
		expect(PERFIL).toContain("redAbierta = 'seguidos'");
		expect(PERFIL).toContain('<RedModal');
	});
});

describe('CU-UI-46-01: tarjeta de tienda de la empresa', () => {
	it('la pestaña Sobre mí muestra EmpresaTienda solo para empresas', () => {
		expect(PERFIL).toContain('<EmpresaTienda atributos={perfil.atributos} />');
		expect(PERFIL).toContain('{#if esEmpresa}');
	});

	it('sin datos de tienda no se renderiza nada', () => {
		expect(TIENDA).toContain('{#if ficha.length > 0}');
	});

	it('resalta la línea del horario de hoy', () => {
		expect(abreviaturaHoy(SABADO)).toBe('sab');
		expect(indiceLineaHoy(HORARIO, SABADO)).toBe(1);
		expect(indiceLineaHoy('lun a vie 9:00-18:00', SABADO)).toBe(-1);
		expect(indiceLineaHoy(null, SABADO)).toBe(-1);
		expect(TIENDA).toContain('· Hoy');
	});

	it('la dirección lleva al mapa con esa búsqueda', () => {
		expect(urlMapaPara('Av. Mitre 500')).toBe('/mapa?q=Av.%20Mitre%20500');
		expect(urlMapaPara('  ')).toBeNull();
		expect(TIENDA).toContain('urlMapa');
	});

	it('muestra rubro, dirección, horario y contacto', () => {
		expect(TIENDA).toContain("'rubro'");
		expect(TIENDA).toContain("'horario'");
		expect(TIENDA).toContain("'contacto'");
	});
});
