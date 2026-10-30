// Metodología — enfoque, técnicas, diseño, desarrollo e implantación.

import type { Seccion } from './tipos';
import { HISTORIAS } from './historias';

/** Símbolo exportado `SECCION_METODOLOGIA`. */
export const SECCION_METODOLOGIA: Seccion = {
	id: 'metodologia',
	numero: '5',
	title: 'Metodología',
	bloques: [],
	subsecciones: [
		{
			id: 'enfoque',
			numero: '5.1',
			title: 'Enfoque metodológico',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Se trabajó por iteraciones cortas: cada unidad parte de un caso de uso, se implementa en pasos pequeños y se verifica antes de cerrarse. Una unidad termina cuando el comportamiento se comprueba en la aplicación, no cuando el código compila.'
				}
			]
		},
		{
			id: 'diseno-met',
			numero: '5.2',
			title: 'Diseño del sistema y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Tres piezas: cliente web, servicio y base de datos, más un empaquetado instalable previsto. El servicio se organiza en módulos con una sola dirección de dependencias. El detalle está en la subsección 4.6.'
				}
			]
		},
		{
			id: 'desarrollo',
			numero: '5.3',
			title: 'Desarrollo e implementación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Uso de IA: se empleó un asistente de programación bajo dirección del autor; cada cambio se verificó en la aplicación antes de aceptarse.'
				}
			]
		},
		{
			id: 'implantacion',
			numero: '5.4',
			title: 'Implantación y capacitación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La aplicación funciona en el navegador y está lista para instalarse como paquete; la publicación pública queda como trabajo futuro. La capacitación se resuelve con el manual de usuario que acompaña a esta carpeta.'
				}
			]
		}
,

		{
			id: 'historias',
			numero: '5.6',
			title: 'Historias de usuario',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Veinticinco historias agrupadas por módulo, cada una con su prioridad, su estado, su esfuerzo en horas y sus criterios de aceptación. Las horas provienen de partir el total medido de las doce historias originales según sus casos de uso; la suma se conserva en 88,1 h.'
				},
				{
					tipo: 'hu',
					id: 'hu-cards',
					leyenda: 'Historias de usuario del proyecto.',
					historias: HISTORIAS
				}
			]
		}
	]
};

