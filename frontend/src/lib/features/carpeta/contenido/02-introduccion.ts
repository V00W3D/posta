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
				'Trabajo presentado en Metodología de Sistemas II (Mesa I). El formato de esta carpeta sigue la guía institucional y el manual APA (American Psychological Association, 2020; Universidad Tecnológica Nacional, 2026).'
		},
		{
			tipo: 'parrafo',
			texto:
				'Lo que las personas comparten en línea se reparte entre redes generalistas, grupos de mensajería y sitios de compraventa. Cada uno resuelve una parte: alcance, inmediatez o transacción. Ninguno reúne publicación estructurada, audiencia elegida, relaciones graduadas y señales de confianza.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El proyecto integra los contenidos de la carrera —modelado de datos, servicios, sesiones y seguridad, tiempo real, privacidad, moderación y cliente web— y fija tres decisiones de producto: feed cronológico sin ranking, adhesiones propias de cada canal y audiencia declarada en cada publicación.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Justificación y relevancia'
		},
		{
			tipo: 'parrafo',
			texto:
				'La propuesta aporta una alternativa concreta a dos extremos: la red generalista que decide por el usuario y el grupo de mensajería que no estructura el contenido. Posta hace explícitas la audiencia, la vigencia y las reglas de cada canal, y reúne en un solo sistema la publicación, la conversación, la compraventa y la moderación.'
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
		},
		{
			tipo: 'parrafo',
			texto:
				'Dos decisiones distinguen a Posta: cuatro canales con verbos de adhesión propios en lugar de una reacción única, y un catálogo acotado de reacciones.'
		},
	]
};

