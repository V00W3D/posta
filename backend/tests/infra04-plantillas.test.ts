// TYPE: Functional
// ROLE: Tests de INFRA-04 (plantillas: texto con datos, sin marcadores, falta dato tira).
// RESPONSIBILITY: Verificar CA-INFRA-04-01 sin DB ni red.
// MAIN OPERATION: cada plantilla renderiza y sin marcadores; falta dato tira.

import { describe, expect, test } from 'bun:test';
import { PLANTILLAS, renderPlantilla, type PlantillaClave } from '../src/modules/notificar/plantillas.ts';

const DATOS: Record<PlantillaClave, Record<string, string>> = {
	verificar_email: { codigo: '123456' },
	verificar_telefono: { codigo: '654321' },
	recovery: { enlace: '/account-recovery/reset?token=ABC123' },
	email_cambiado: {},
	sesion_nueva: { detalle: 'Chrome' }
};

describe('INFRA-04 plantillas', () => {
	test('CA-INFRA-04-01 cada plantilla produce texto con sus datos y sin marcadores', () => {
		for (const clave of Object.keys(PLANTILLAS) as PlantillaClave[]) {
			const r = renderPlantilla(clave, DATOS[clave]!);
			expect(r.asunto.length).toBeGreaterThan(0);
			expect(r.texto.length).toBeGreaterThan(0);
			for (const v of Object.values(DATOS[clave]!)) expect(r.texto).toContain(v);
			expect(r.texto).not.toMatch(/\{\{|\}\}|\$\{|undefined/);
			// sesion_nueva sin detalle opcional también rinde
			if (clave === 'sesion_nueva') {
				const sin = renderPlantilla(clave, {});
				expect(sin.texto).not.toMatch(/\{\{|\}\}|\$\{|undefined/);
			}
		}
	});
	test('CA-INFRA-04-01 falta un dato requerido tira (error de programación)', () => {
		expect(() => renderPlantilla('verificar_email', {})).toThrow('falta «codigo»');
		expect(() => renderPlantilla('verificar_telefono', {})).toThrow('falta «codigo»');
		expect(() => renderPlantilla('recovery', {})).toThrow('falta «enlace»');
		expect(() => renderPlantilla('no_existe' as PlantillaClave, {})).toThrow('desconocida');
	});
});
