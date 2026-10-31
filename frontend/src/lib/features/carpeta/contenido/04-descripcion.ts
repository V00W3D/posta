// Descripción — requerimientos, actores, casos de uso, alcance,
// limitaciones, cumplimiento, diseño y modelo (resumen).

import type { Seccion } from './tipos';
import { CU_ROWS } from './casos-uso';
import { HISTORIAS } from './historias';

const rangoCU = (hu: string): string => {
	const ids = CU_ROWS.filter((r) => r[1] === hu).map((r) => r[0]);
	if (ids.length === 0) return '—';
	return ids.length === 1 ? ids[0]! : `${ids[0]} a ${ids.at(-1)}`;
};

/** Símbolo exportado `SECCION_DESCRIPCION`. */
export const SECCION_DESCRIPCION: Seccion = {
	id: 'descripcion',
	numero: '4',
	title: 'Descripción del Proyecto',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Problemática y necesidad detectada' },
		{
			tipo: 'parrafo',
			texto:
				'El vacío no es funcional: audiencia, vigencia, relaciones y compraventa ya existen. La IA suele operar como recomendación o moderación externa, sobre datos que la persona no controla. Posta propone una arquitectura donde Laya, un juez local, clasifica y emite juicios dentro del ciclo de vida, con reglas explícitas y sin ranking.'
		},
		{ tipo: 'subtitulo', texto: 'Solución propuesta' },
		{
			tipo: 'parrafo',
			texto:
				'Posta reúne publicación por bloques en cuatro canales, audiencia declarada por el autor, ciclo de vida con resolución, red de seguimiento y vínculos, conversación en comentarios y mensajes directos, y moderación auditada. Laya clasifica contenido y emite juicios dentro de publicación, conversación y moderación, sin ranking ni telemetría. La solución se especifica en los requerimientos y el modelo de datos.'
		}
	],
	subsecciones: [
		{
			id: 'requerimientos',
			numero: '4.1',
			title: 'Requerimientos funcionales y no funcionales',
			bloques: [
				{
					tipo: 'tabla',
					id: 'req-funcionales',
					cabeza: ['Código', 'Requerimiento'],
					leyenda: 'Requerimientos funcionales.',
					rows: [
						['RF-01', 'Registro de personas, verificación, recupero, segundo factor, sesiones y baja con restauración.'],
						['RF-02', 'Nombres, biografía, foto y atributos con visibilidad propia.'],
						['RF-03', 'Creador por bloques con canal, audiencia y estilo; plantillas con campos obligatorios por canal; edición, resolución y baja.'],
						['RF-04', 'Orden cronológico con búsqueda, filtros por canal, fecha, precio y zona.'],
						['RF-05', 'Reacciones, adhesiones por verbo de canal, guardados, encuestas, comentarios con hilos y notificaciones.'],
						['RF-06', 'Seguimiento con solicitudes, cercanos, vínculos bilaterales, bloqueo y silencio.'],
						['RF-07', 'Mensajes directos con solicitud y audio; chats ligados a una publicación con cierre bilateral.'],
						['RF-08', 'Precio, ofertas visibles para quien vende, mediador de acuerdos y PDF de la publicación.'],
						['RF-09', 'Fecha, asistencia con lista y recordatorio automático.'],
						['RF-10', 'Reportes con motivos cerrados, cola, suspensión, auditoría y juicios de Laya.'],
						['RF-11', 'Usuarios con baja lógica, restauración y cambio de rol.'],
						['RF-12', 'Términos versionados, exportación de datos y búsqueda de personas.']
					]
				},
				{
					tipo: 'tabla',
					id: 'req-no-funcionales',
					cabeza: ['Código', 'Requerimiento'],
					leyenda: 'Requerimientos no funcionales.',
					rows: [
						['RNF-01', 'Seguridad: sesión opaca y revocable, contraseñas nunca en claro, mutaciones solo con sesión válida.'],
						['RNF-02', 'Privacidad: una sola regla de visibilidad; lo que no se puede ver se comporta como inexistente.'],
						['RNF-03', 'Validación: las mismas reglas al cargar y al mostrar; errores con mensaje claro y código estable.'],
						['RNF-04', 'Experiencia: interfaz en español, temas claro y oscuro, diseño adaptable.'],
						['RNF-05', 'Trazabilidad: cada cambio registrado con su motivo en el historial de versiones.'],
						['RNF-06', 'Operación: límites de uso, protección contra duplicados y monitoreo de salud.'],
						['RNF-07', 'Medios: imágenes reencodadas sin metadatos y deduplicadas.'],
						['RNF-08', 'Accesibilidad: contraste AA en los dos temas y navegación por teclado.']
					]
				}
			]
		},

		{
			id: 'actores-casos',
			numero: '4.2',
			title: 'Actores y casos de uso',
			bloques: [
				{
					tipo: 'tabla',
					id: 'actores',
					cabeza: ['Actor', 'Descripción'],
					leyenda: 'Actores del sistema.',
					rows: [
						['Visitante', 'lectura pública de lo que su audiencia permite'],
						['Persona registrada', 'publica, reacciona, comenta, sigue, conversa y administra su privacidad'],
						['Administrador de la plataforma', 'modera reportes, suspende, cambia roles y consulta la auditoría'],
						['Laya', 'servicio local de clasificación sobre publicaciones y conversaciones, sin intervenir en ellas']
					]
				},
				{ tipo: 'figura', id: 'fig-usecase-general', svg: 'usecase-general', leyenda: 'Casos de uso generales de Posta por módulo y actor.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-identidad', svg: 'usecase-identidad', leyenda: 'Casos de uso del módulo Identidad.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-publicacion', svg: 'usecase-publicacion', leyenda: 'Casos de uso del módulo Publicación.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-feed', svg: 'usecase-feed', leyenda: 'Casos de uso del módulo Feed y búsqueda.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-interaccion', svg: 'usecase-interaccion', leyenda: 'Casos de uso del módulo Interacción.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-conversacion', svg: 'usecase-conversacion', leyenda: 'Casos de uso del módulo Conversación.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-red', svg: 'usecase-red', leyenda: 'Casos de uso del módulo Red y vínculos.', fuente: 'Elaboración propia.' },
				{ tipo: 'figura', id: 'fig-usecase-moderacion', svg: 'usecase-moderacion', leyenda: 'Casos de uso del módulo Moderación y auditoría.', fuente: 'Elaboración propia.' }
			]
		},
		{
			id: 'alcance',
			numero: '4.3',
			title: 'Alcance y limitaciones',
			bloques: [
				{
					tipo: 'tabla',
					id: 'alcance',
					cabeza: ['Módulo', 'Incluye'],
					leyenda: 'Alcance del proyecto.',
					rows: [
						['Cuenta', 'Registro, verificación, recupero, segundo factor, sesiones, exportación de datos y baja con restauración.'],
						['Publicaciones', 'Alta, detalle, edición, resolución y baja en cuatro canales; plantillas y audiencia declarada.'],
						['Red', 'Seguimiento, cercanos, vínculos bilaterales, bloqueo y silencio.'],
						['Conversación', 'Comentarios con hilos y mensajes directos con solicitud y audio.'],
						['Avisos', 'Notificaciones y avisos en vivo.'],
						['Moderación', 'Reportes, cola, veredictos, suspensión, administración y auditoría.']
					]
				},
				{
					tipo: 'tabla',
					id: 'limitaciones',
					cabeza: ['Limitación', 'Efecto'],
					leyenda: 'Limitaciones declaradas.',
					rows: [
						['Agente de voz', 'Sin transcripción ni respuestas por voz.'],
						['Borradores', 'La publicación se guarda al enviar, sin borrador previo.'],
						['Federación', 'Posta es centralizada; no se conecta con ActivityPub.'],
						['Paquete instalable', 'Se ejecuta en entorno de desarrollo, sin instalador.'],
						['Listados', 'Máximo de 50 resultados por página.'],
						['Feed', 'Orden cronológico, sin ranking ni recomendación.']
					]
				}
			]
		},
		{
			id: 'modelo-resumen',
			numero: '4.4',
			title: 'Modelo de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El modelo tiene treinta y siete tablas en cinco dominios. Las personas publican postas en cuatro canales fijos, con audiencia y ciclo de vida; el lugar del canal mercado es declarado, sin GPS ni IP. El borrado es lógico.'
				},
				{
					tipo: 'definiciones',
					items: [
						{ label: 'Identidad', text: 'users, user_names, roles, sexes, user_atributos, tokens y user_ajustes.' },
						{ label: 'Contenido', text: 'postas, posta_items, mensajes, reacciones, interacciones, reportes, vistas, juicios y medios.' },
						{ label: 'Social', text: 'vinculos, notificaciones, conversaciones y reputación.' },
						{ label: 'Moderación', text: 'reportes, veredictos, ocultamientos y auditoría de solo inserción.' },
						{ label: 'Sistema', text: 'rate_contadores, idem_claves y jobs.' }
					]
				},
				{
					tipo: 'figura',
					id: 'fig-der-identidad',
					svg: 'der-identidad',
					leyenda: 'DER — dominio identidad (users, tokens, ajustes).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda: 'DER — dominio contenido (postas, interacciones, reportes, vistas).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-social',
					svg: 'der-social',
					leyenda: 'DER — dominios social, moderación y sistema (vínculos, conversaciones, notificaciones, reportes, veredictos, auditoría, jobs).',
					fuente: 'Elaboración propia.'
				},

		]
	}
	]
};


