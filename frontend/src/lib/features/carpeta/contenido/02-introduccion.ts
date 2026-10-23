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
				'Marco académico: este trabajo se presenta en Metodología de Sistemas II (Mesa I) como proyecto de la materia; no es todavía el TFI, pero su aprobación habilita la inscripción a la materia TFI, donde el proyecto se somete a un mínimo de dos revisiones antes de su presentación final. Tutora: Ing. Ruth Díaz Lamberti.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Buena parte de lo que las personas comparten en línea —qué venden, qué buscan, qué organizan, qué avisan, qué opinan— se reparte hoy entre redes generalistas, grupos de mensajería y sitios de compraventa. Cada uno resuelve una parte del problema: alcance, inmediatez o transacción. Ninguno reúne en un mismo lugar publicación estructurada, control fino de la audiencia, relaciones graduadas entre personas y señales de confianza para tratar con desconocidos.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El trabajo se justifica porque el problema es real y porque su resolución ejercita de forma integrada los saberes de la carrera: modelado relacional de un grafo social, diseño de una API con contratos, autenticación y seguridad de sesiones, tiempo real, privacidad, moderación y un cliente web. Además obliga a tomar decisiones de producto verificables: feed cronológico sin ranking de recomendación, adhesiones con verbos propios de cada canal en lugar de una reacción genérica y audiencia declarada de forma explícita en cada publicación.'
		},
		{
			tipo: 'figura',
			id: 'fig-panorama',
			svg: 'contexto',
			leyenda: 'Panorama del sistema: quiénes participan y qué contiene Posta.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivo general'
		},
		{
			tipo: 'parrafo',
			texto:
				'Construir una red social funcional, con API, cliente web y base de datos propios, en la que las personas publiquen contenido estructurado por canal, se relacionen con control de privacidad, conversen en comentarios, grupos y mensajes directos, y cuenten con moderación y señales de confianza.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivos específicos'
		},
				{
			tipo: 'tabla',
			id: 'objetivos',
			cabeza: ['Objetivo', 'Descripción'],
			leyenda: 'Objetivos específicos del proyecto.',
			rows: [
				['OE-01',
				'Ofrecer cuentas de persona y de empresa con sesión opaca en cookie HttpOnly con rotación y detección de robo, verificación por código, recupero de clave, segundo factor TOTP, gestión de sesiones, exportación de datos propios y baja con restauración (verificado en la sección 9).'],
				['OE-02',
				'Permitir publicar con un creador de documentos por bloques en cuatro canales sin plantillas, con ciclo de vida (resolución, baja lógica y vencimiento) y un feed cronológico paginado con búsqueda y filtros (verificado en la sección 9).'],
				['OE-03',
				'Modelar un grafo social —seguimiento con solicitudes, cercanos, vínculos bilaterales, bloqueo y silencio— y resolver la audiencia de publicaciones, perfiles y grupos con un único predicado de visibilidad.'],
				['OE-04',
				'Habilitar la interacción con reacciones de emoji, adhesiones con verbos propios de cada canal, guardados, encuestas, comentarios con hilos y notificaciones agrupadas con entrega en tiempo real.'],
				['OE-05',
				'Habilitar la conversación privada y colectiva con mensajes directos con solicitud y aceptación, y grupos con roles, invitaciones y solicitudes.'],
				['OE-06',
				'Brindar confianza y moderación con reportes de motivos cerrados, cola de moderación con acciones y suspensión, auditoría de acciones administrativas y juicios de Laya sobre publicaciones y conversaciones.'],
				['OE-07',
				'Entregar un cliente web como SPA estática preparada para empaquetado (previsto, sin código de empaquetado en el repo), con estados de carga, error y vacío.'],
				['OE-08',
				'Sostener verificación automatizada (tests, tipos y lint) en verde sobre cada cambio.'],
				['OE-09',
				'Dotar a la aplicación de una identidad visual coherente: sistema de diseño con tokens, paleta índigo con pasteles, tema oscuro por defecto y contraste AA verificado (subsección 4.11).'],
			]
		},
		{
			tipo: 'parrafo',
			texto:
				'Dos decisiones distinguen a Posta de una red social genérica y por eso se ilustran aquí: los cuatro canales con verbos de adhesión propios en lugar de una reacción única (OE-02 y OE-04), y el catálogo real de reacciones de emoji que usa el selector de la aplicación (OE-04).'
		},
		{
			tipo: 'parrafo',
			texto:
				'Los ocho objetivos son SMART (Gestión, U2): específicos (nombran la función exacta), medibles (cada uno remite a su verificación en la sección 9), alcanzables (un autor con stack abierto), relevantes (responden al problema) y temporales (sprints S1–S4 con defensa el 23/11).'
		},
		{
			tipo: 'figura',
			id: 'fig-canales',
			svg: 'canales',
			leyenda: 'Los cuatro canales y sus verbos de adhesión: sin reacción genérica.'
		},
		{
			tipo: 'figura',
			id: 'fig-reacciones',
			svg: 'reacciones',
			leyenda: 'Muestra de 48 reacciones del catálogo real (1659 emojis, grupos 0 a 9 de emojibase-data).'
		}
	]
};

