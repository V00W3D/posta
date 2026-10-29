// Recursos — humanos, materiales y software, con horas y costo.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

/** Símbolo exportado `SECCION_RECURSOS`. */
export const SECCION_RECURSOS: Seccion = {
	id: 'recursos',
	numero: '6',
	title: 'Recursos Necesarios',
	bloques: [
				{
			tipo: 'tabla',
			id: 'recursos-tipos',
			cabeza: ['Recurso', 'Detalle'],
			leyenda: 'Recursos humanos, materiales y de software.',
			rows: [
				['Humanos',
				'autor (diseño, backend, frontend, documentación y verificación) con revisiones registradas. Se declara el uso de un asistente de IA para codificación, siempre bajo dirección y verificación del autor.'],
				['Materiales',
				'PC de desarrollo con base de datos local.'],
				['Software',
				'todo el stack es abierto y sin costo de licencias (ver subsección 5.3). Costo declarado: cero, porque no se contrató ni licenció nada.'],
			]
		},
		{
			tipo: 'parrafo',
			texto: `Carga horaria: la normativa exige ${METRICAS.horasTfiExigidas} horas reloj. El desarrollo intensivo documentado en git tuvo actividad diaria del 16/09 al 13/10/2026, con pico entre el 24/09 y el 08/10; el detalle por etapas está en la sección 7 como estimación definitiva del autor (27 días con actividad × ~3.5 h de foco). La restricción de costo (C13) se trata en la sección 7, donde cuatro técnicas (Politi, 2025) tasan el costo total del proyecto terminado.`
		}
	]
};
