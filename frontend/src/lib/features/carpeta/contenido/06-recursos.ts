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
				'Autor: diseño, servicio, interfaz, documentación y verificación. Se declara el uso de un asistente de IA para programación, siempre bajo dirección y verificación del autor.'],
				['Materiales',
				'Equipo de desarrollo con base de datos local.'],
				['Software',
				'Herramientas abiertas y sin costo de licencias.'],
			]
		},
		{
			tipo: 'parrafo',
			texto: `Carga horaria: ${METRICAS.horasTfiExigidas} horas reloj exigidas por la normativa. El detalle del esfuerzo está en la sección 7.`
		}
	]
};
