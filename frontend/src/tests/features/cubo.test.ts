import { describe, expect, it } from 'vitest';
import {
	ELEV_MAX,
	areaClicCubo,
	carasCubo,
	datoCuboVisible,
	etiquetaCubo,
	metaElev,
	opacidadCubo,
	oscurecer,
	pasoElev,
	seleccionarCubo,
	tintaCubo,
	verticesCubo
} from '$lib/features/world/cubo';

const G = String.fromCharCode(35);
const blanco = `${G}ffffff`;

describe('cubo DIS-16', () => {
	it('CA-DIS-16-02: hover eleva 35 y con movimiento reducido no anima', () => {
		expect(metaElev({ hover: true, seleccionado: false })).toBe(ELEV_MAX);
		expect(metaElev({ hover: false, seleccionado: false })).toBe(0);
		expect(ELEV_MAX).toBe(35);
		expect(pasoElev(0, 35, 0.5, true)).toBe(35);
		expect(pasoElev(0, 35, 0, false)).toBe(0);
		const medio = pasoElev(0, 35, 0.5, false);
		expect(medio).toBeGreaterThan(0);
		expect(medio).toBeLessThanOrEqual(35);
		expect(pasoElev(0, 35, 1, false)).toBe(35);
	});
	it('CA-DIS-16-03: privado no expone nombre, foto ni atributos', () => {
		const priv = { username: 'a', n_postas: 1, privada: true };
		expect(datoCuboVisible(priv, { foto_url: 'x', nombre: 'Ana', atributos: [] })).toEqual({});
		expect(tintaCubo(priv)).not.toBe(tintaCubo({ username: 'a', n_postas: 1 }));
		expect(etiquetaCubo(priv)).toBe('Cubo privado');
		expect(etiquetaCubo({ username: 'a', n_postas: 0, privada: true })).not.toContain('@');
		const baja = { username: 'a', n_postas: 1, baja: true };
		expect(datoCuboVisible(baja, { foto_url: 'x' })).toEqual({});
	});
	it('CA-DIS-16-04: seleccionar deja uno solo levantado 35 con contorno brand', () => {
		expect(seleccionarCubo(null, 'ana')).toBe('ana');
		expect(seleccionarCubo('ana', 'bea')).toBe('bea');
		expect(seleccionarCubo('ana', 'ana')).toBe(null);
		expect(seleccionarCubo('ana', null)).toBe(null);
		expect(metaElev({ hover: false, seleccionado: true })).toBe(35);
	});
	it('CA-DIS-16-05: con búsqueda activa lo que no coincide va al 35%', () => {
		expect(opacidadCubo(true, false)).toBe(0.35);
		expect(opacidadCubo(true, true)).toBe(1);
		expect(opacidadCubo(false, false)).toBe(1);
	});
	it('tintas por tipo y tres caras de la misma tinta', () => {
		const persona = tintaCubo({ username: 'a', n_postas: 0 });
		const empresa = tintaCubo({ username: 'b', n_postas: 0, tipo_cuenta: 'empresa' });
		const grupo = tintaCubo({ username: 'g', n_postas: 0, tipo: 'grupo' });
		expect(new Set([persona, empresa, grupo]).size).toBe(3);
		const caras = carasCubo(persona);
		expect(caras.tapa).toBe(persona);
		expect(caras.izquierda).not.toBe(persona);
		expect(caras.derecha).not.toBe(persona);
		expect(oscurecer(blanco, 0.12)).toBe(`${G}e0e0e0`);
		expect(oscurecer(blanco, 0.22)).toBe(`${G}c7c7c7`);
		expect(oscurecer('rojo', 0.2)).toBe('rojo');
	});
	it('vértices iso 2:1 y área de clic con elevación', () => {
		const v = verticesCubo(100, 200, 65, 32.5, 12, 35);
		expect(v.tapa).toHaveLength(4);
		expect(v.tapa[0]).toEqual({ x: 100, y: 200 - 12 - 35 - 32.5 });
		const v0 = verticesCubo(100, 200, 65, 32.5, 12, 0);
		expect(v0.tapa[0]!.y).toBeGreaterThan(v.tapa[0]!.y);
		const area = areaClicCubo(100, 200, 65, 32.5, 12, 35);
		const areaBase = areaClicCubo(100, 200, 65, 32.5, 12, 0);
		expect(area.y).toBeLessThan(areaBase.y);
		expect(area.h).toBeGreaterThan(areaBase.h);
	});
});
