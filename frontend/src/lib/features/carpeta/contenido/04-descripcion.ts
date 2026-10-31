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
					cabeza: ['Área', 'Requerimiento'],
					leyenda: 'Requerimientos funcionales.',
					rows: [
						['Cuenta', 'Registro de personas, verificación, recupero, segundo factor, sesiones y baja con restauración'],
						['Perfil', 'Nombres, biografía, foto y atributos con visibilidad propia'],
						['Publicación', 'Creador por bloques con canal, audiencia y estilo; plantillas con campos obligatorios por canal; edición, resolución y baja'],
						['Feed', 'Orden cronológico con búsqueda, filtros por canal, fecha, precio y zona'],
						['Interacción', 'Reacciones, adhesiones por verbo de canal, guardados, encuestas, comentarios con hilos y notificaciones'],
						['Red', 'Seguimiento con solicitudes, cercanos, vínculos bilaterales, bloqueo y silencio'],
						['Conversación', 'Mensajes directos con solicitud y audio; chats ligados a una publicación con cierre bilateral'],
						['Compraventa', 'Precio, ofertas visibles para quien vende, mediador de acuerdos y PDF de la publicación'],
						['Eventos', 'Fecha, asistencia con lista y recordatorio automático'],
						['Moderación', 'Reportes con motivos cerrados, cola, suspensión, auditoría y juicios de Laya'],
						['Administración', 'Usuarios con baja lógica, restauración y cambio de rol'],
						['Acceso', 'Términos versionados, exportación de datos y búsqueda de personas']
					]
				},
				{
					tipo: 'tabla',
					id: 'req-no-funcionales',
					cabeza: ['Categoría', 'Requerimiento'],
					leyenda: 'Requerimientos no funcionales.',
					rows: [
						['Seguridad', 'Sesión opaca y revocable, contraseñas nunca en claro, mutaciones solo con sesión válida'],
						['Privacidad', 'Una sola regla de visibilidad; lo que no se puede ver se comporta como inexistente'],
						['Validación', 'Las mismas reglas al cargar y al mostrar; errores con mensaje claro y código estable'],
						['Experiencia', 'Interfaz en español, temas claro y oscuro, diseño adaptable'],
						['Trazabilidad', 'Cada cambio registrado con su motivo en el historial de versiones'],
						['Operación', 'Límites de uso, protección contra duplicados y monitoreo de salud'],
						['Medios', 'Imágenes reencodadas sin metadatos y deduplicadas'],
						['Accesibilidad', 'Contraste AA en los dos temas y navegación por teclado']
					]
				},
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
								{
					tipo: 'tabla',
					id: 'casos-uso',
					cabeza: ['Módulo', 'Historias', 'Casos de uso'],
					leyenda: 'Cobertura por módulo.',
					rows: [...new Set(HISTORIAS.map((h) => h.modulo))].map((modulo) => {
						const hs = HISTORIAS.filter((h) => h.modulo === modulo);
						const cus = CU_ROWS.filter((r) => hs.some((h) => h.id === r[1]));
						return [modulo, String(hs.length), String(cus.length)];
					}),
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
			id: 'reglas',
			numero: '4.3',
			title: 'Reglas de negocio',
			bloques: [
								{
					tipo: 'tabla',
					id: 'reglas-negocio',
					cabeza: ['Regla', 'Descripción'],
					leyenda: 'Reglas de negocio.',
					rows: [
						['RN-01 Cuentas y acceso',
						'el registro valida identidad; la sesión es por dispositivo con rotación y detección de robo; el segundo factor es opcional; existen roles Admin y Usuario.'],
						['RN-02 Publicaciones',
						'cuatro canales fijos; mercado pide precio y foto, eventos aceptan fecha y lugar; la audiencia se elige por nivel; el feed es cronológico, sin ranking de recomendación.'],
						['RN-03 Zona',
						'el lugar del canal mercado es declarado (país y provincia), sin GPS ni IP.'],
						['RN-04 Red',
						'el seguimiento puede requerir solicitud; el vínculo bilateral exige aceptación mutua; el bloqueo y el silencio cortan la visibilidad; el mensaje directo exige solicitud previa.'],
						['RN-06 Moderación',
						'motivos de reporte cerrados; cola de moderación con descarte, ocultamiento, advertencia, suspensión y baja; auditoría de solo inserción.'],
						['RN-07 Datos',
						'borrado lógico con restauración; exportación de la copia de datos; baja de cuenta reversible.'],
					]
				}
			]
		},
		{
			id: 'alcance',
			numero: '4.4',
			title: 'Alcance y limitaciones',
			bloques: [
				{
					tipo: 'definiciones',
					items: [
						{
							label: 'Alcance',
							text: 'publicaciones con alta, detalle, edición, resolución y baja; seguimiento, cercanos, vínculos, bloqueo y silencio; comentarios y mensajes directos; notificaciones; moderación y administración; verificación, recupero de clave, segundo factor, exportación de datos y baja con restauración.'
						},
						{
							label: 'Limitaciones',
							text: 'sin agente de voz, sin borradores, sin federación, sin paquete instalable y listados de hasta 50 resultados. El feed se ordena por fecha y no usa ranking.'
						}
					]
				}
			]
		},
		{
			id: 'modelo-resumen',
			numero: '4.5',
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
					tipo: 'parrafo',
					texto:
						'Convenciones: PK con *, FK con flecha y cardinalidad pata de gallo.'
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
				{
					tipo: 'parrafo',
					texto:
						'Normalización hasta tercera forma normal: claves únicas, referencias explícitas y atributos atómicos.'
				},
			{
				tipo: 'subtitulo',
				texto: 'El dato como activo: ciclo de vida y calidad'
			},
			{
				tipo: 'parrafo',
				texto:
					'El dato se lee en cuatro niveles: los datos son los bloques, reacciones y mensajes; la información, los contadores y filtros que los agregan; el conocimiento, los juicios de Laya sobre un contenido; y la decisión, el veredicto de moderación tomado con ese juicio y el criterio humano.'
			},
			{
				tipo: 'tabla',
				id: 'ciclo-dato',
				cabeza: ['Etapa del ciclo', 'En Posta'],
				leyenda: 'Ciclo de vida del dato aplicado.',
				rows: [
					['Generación y captura', 'La persona publica, reacciona o escribe; el dato se valida al ingresar.'],
					['Almacenamiento', 'Tablas de dominio con auditoría de solo inserción.'],
					['Preparación y limpieza', 'Etiquetado y normalización automáticos antes del análisis.'],
					['Análisis', 'Laya clasifica; el juicio orienta, no prueba.'],
					['Uso en decisiones', 'Veredictos de moderación, reputación y alertas.'],
					['Archivo o descarte', 'Baja lógica con restauración y vencimiento declarado.'],
				]
			},

		]
	}
	]
};


