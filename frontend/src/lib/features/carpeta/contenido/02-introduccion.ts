// Introducción — contexto, problema, justificación y objetivos medibles.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_INTRODUCCION`. */
export const SECCION_INTRODUCCION: Seccion = {
	id: 'introduccion',
	numero: '2',
	title: 'Introducción',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Las plataformas existentes cubren audiencia, vigencia, relaciones y compraventa. La inteligencia artificial, cuando aparece, se concentra en recomendación o moderación externa; no forma parte del ciclo de vida de la publicación.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Posta explora esa integración: un sistema cliente-servidor donde Laya clasifica contenido y emite juicios dentro de publicación, conversación y moderación, con reglas explícitas de audiencia y sin ranking.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Justificación y relevancia'
		},
		{
			tipo: 'parrafo',
			texto:
				'La relevancia no está en sumar funciones que ya existen, sino en probar una arquitectura donde la IA participa del ciclo de vida con el juicio a la vista. Esa integración es la que se documenta y se verifica.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivo general'
		},
		{
			tipo: 'parrafo',
			texto:
				'Construir una red social funcional en la que las personas publiquen contenido estructurado por canal, se relacionen con control de privacidad, conversen en comentarios y mensajes directos, y cuenten con moderación y señales de confianza.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivos específicos'
		},
		{
			tipo: 'lista',
			items: [
				'Cuentas con verificación, recupero, segundo factor, sesiones y baja con restauración.',
				'Publicación por bloques en cuatro canales, con audiencia y ciclo de vida.',
				'Feed cronológico con búsqueda y filtros.',
				'Red de seguimiento, cercanos y vínculos bilaterales.',
				'Reacciones, adhesiones, guardados, encuestas, comentarios y notificaciones.',
				'Mensajes directos con solicitud y aceptación.',
				'Moderación con reportes, cola, auditoría y juicios de Laya.',
				'Aplicación web con estados de carga, error y vacío.'
			]
		}
	]
};
