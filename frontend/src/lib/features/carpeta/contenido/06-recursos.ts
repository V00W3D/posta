// Recursos — humanos, materiales y software, con horas y costo.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

export const SECCION_RECURSOS: Seccion = {
	id: 'recursos',
	numero: '6',
	titulo: 'Recursos Necesarios',
	bloques: [
		{
			tipo: 'lista',
			items: [
				'Humanos: desarrollador único (diseño, backend, frontend, documentación y verificación).',
				'Materiales: PC de desarrollo con Rust, Bun y PostgreSQL local.',
				'Software: todo el stack es abierto y sin costo de licencias (Rust, PostgreSQL, SvelteKit, Tailwind, Leaflet, datos OSM). Costo declarado: cero, porque no se contrató ni licenció nada.'
			]
		},
		{
			tipo: 'parrafo',
			texto: `Carga horaria: la normativa exige ${METRICAS.horasTfiExigidas} horas reloj. El desarrollo intensivo documentado en Git se concentró entre el 16 y el 19/09/2026; sumadas las fases de diseño, documentación y verificación, la estimación declarada alcanza la carga exigida (ver detalle por etapas en la sección 7).`
		}
	]
};
