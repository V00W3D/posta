// Plan de Trabajo — Scrum de un único sprint, backlog, reportes, estimación y Gantt.

import type { Seccion } from './tipos';
import { HISTORIAS } from './historias';

const TOTAL_HORAS = HISTORIAS.reduce((n, h) => n + Number(h.horas.replace(',', '.')), 0);
const TOTAL_PP = HISTORIAS.reduce((n, h) => n + h.pp, 0);
const TOTAL_FP = HISTORIAS.reduce((n, h) => n + h.fp, 0);


/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '7',
	title: 'Plan de Trabajo',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-scrum',
			numero: '7.1',
			title: 'Método: Scrum con un único sprint de desarrollo',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El proyecto se gestionó con Scrum y un solo sprint de desarrollo, abierto desde el 16 de septiembre de 2026. El autor asumió los roles de Product Owner, Scrum Master y equipo de desarrollo.'
				},
				{
					tipo: 'tabla',
					id: 'ceremonias-scrum',
					cabeza: ['Ceremonia', 'Fecha', 'Resultado'],
					leyenda: 'Ceremonias del sprint único.',
					rows: [
						['Sprint Planning', '16/09/2026', 'Sprint Backlog con las 23 historias priorizadas y estimadas.'],
						['Daily meeting', 'Cada día hábil', 'Reporte diario con avance, impedimentos y decisiones.'],
						['Sprint Review', 'Martes y viernes desde 13/10/2026', 'Revisión del incremento con la tutora.'],
						['Sprint Retrospective', 'Martes y viernes desde 13/10/2026', 'Ajustes y acciones acordadas con la tutora.']
					],
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Las revisiones y retrospectivas las condujo la tutora los martes y viernes desde el 13/10/2026, primera reunión y fecha del cambio de identidad visual. El 16/10 no hubo reunión por enfermedad; el 20/10 se retomó con correcciones y, en la reunión siguiente, se fijaron la guía de presentación y las normas APA 7 (American Psychological Association, 2020; Universidad Tecnológica Nacional, 2026).'
				},
			]
		},
		{
			id: 'sprint-backlog',
			numero: '7.2',
			title: 'Sprint Planning y Sprint Backlog',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El Sprint Planning del 16/09 seleccionó las 23 historias del Product Backlog y las convirtió en el Sprint Backlog. Cada historia se estimó por horas de trabajo registradas y se priorizó según valor para el usuario. '
				},
			]
		},
		{
			id: 'daily-reportes',
			numero: '7.3',
			title: 'Daily meetings y reportes de avance',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cada día hábil se realizó una daily meeting breve. El reporte de avance siguió la estructura de la cátedra: periodo, estado general, avance, desvíos, impedimentos, riesgos, decisiones y próximos pasos.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La bitácora registra solo los días con trabajo efectivo; los huecos entre fechas corresponden a fines de semana o jornadas sin commit. Símbolos: ● historia cerrada, ◐ en curso, ○ iniciada.'
				},
				{
					tipo: 'tabla',
					id: 'daily-detalle',
					cabeza: ['Fecha', 'Historias', 'Estado', 'Trabajo realizado', 'Evidencia'],
					leyenda: 'Daily meetings y avance por historia.',
					rows: [
						['16/09', 'HU-01, HU-08, HU-11', '○ ○ ○', 'Esqueleto del monorepo, SvelteKit, backend y esquema inicial.', '618011c0'],
						['17/09', 'HU-01, HU-08, HU-10', '◐ ◐ ○', 'Modelo de datos, unificación de posta y autenticación inicial.', 'be5d7570'],
						['18/09', 'HU-01, HU-03', '◐ ○', 'Arquitectura por capas, bloqueantes de seguridad y tokens.', '472563a6'],
						['21/09', 'HU-01, HU-03', '◐ ◐', 'Errores tipados, salud y registro único de rutas.', '99f0d8f5'],
						['22/09', 'HU-01, HU-08, HU-11', '◐ ◐ ◐', 'Contratos OpenAPI y descripciones públicas.', '9175b88f'],
						['26/09', 'HU-01, HU-03, HU-04, HU-08, HU-11, HU-13, HU-18, HU-20', '● ● ● ◐ ◐ ○ ○ ○', 'Auth, sesiones, feed, interacción y base social.', 'd50d2a74'],
						['28/09', 'HU-05, HU-08, HU-11', '◐ ◐ ◐', 'Atributos, foto, bio y nombres editables.', 'da885e64'],
						['29/09', 'HU-05, HU-11, HU-12', '◐ ◐ ◐', 'Tarjetas, estados de UI y filtros del feed.', 'f98ccd23'],
						['30/09', 'HU-08, HU-10, HU-13, HU-18', '◐ ◐ ◐ ◐', 'Publicación, resolución y reglas sociales.', 'ef60c7ce'],
						['01/10', 'HU-20, HU-25', '◐ ◐', 'Infraestructura, respaldos y controles de calidad.', '4ce1f506'],
						['02/10', 'HU-01, HU-03', '● ●', 'Cierre de autenticación y migración del árbol.', '3711d386'],
						['03/10', 'HU-08, HU-11', '◐ ◐', 'Limpieza de barriles y ajustes de UI.', '273eea83'],
						['04/10', 'HU-11, HU-12', '◐ ◐', 'Barra de propiedades en el feed.', '3dd9c529'],
						['05/10', 'HU-08, HU-10', '◐ ◐', 'Poda de tooling y build.', '93fde6d9'],
						['06/10', 'HU-25', '◐', 'Respaldos probados y timer diario.', 'f64a9039'],
						['07/10', 'HU-16, HU-18, HU-19', '◐ ◐ ◐', 'Vínculos, chat y composer.', 'be3a7342'],
						['08/10', 'HU-05, HU-14, HU-15, HU-16, HU-20, HU-25', '● ● ◐ ◐ ◐ ◐', 'Mensajes, notificaciones y administración.', '0fdb8fc1'],
						['09/10', 'HU-02, HU-07, HU-20, HU-23', '● ● ◐ ◐', 'Push, exportación y reportes.', 'b6a59639'],
						['10/10', 'HU-23, HU-24', '◐ ◐', 'Moderación, Laya y preetiquetado.', 'ef30331f'],
						['12/10', 'HU-08, HU-11, HU-25', '◐ ◐ ◐', 'Publicación desde el feed y cola de jobs.', 'a6b967b1'],
						['13/10', 'HU-09, HU-10, HU-12, HU-15, HU-16, HU-18, HU-23, HU-24, HU-25', '◐ ● ● ● ◐ ● ● ● ●', 'Mercado, chat privado, moderación y perfil.', '892e2dd8'],
						['14/10', 'HU-06, HU-18, HU-19, HU-20', '● ● ● ●', 'Perfil, bloqueos y eventos.', '232ac3e8'],
						['15/10', 'HU-11, HU-13', '● ●', 'Feed y reacciones; identidad visual.', '1668de88'],
						['16/10', 'HU-08, HU-16, HU-17', '◐ ● ◐', 'Plantillas de canal, chats y trato.', 'c9bd8a41'],
						['17/10', 'HU-08, HU-09, HU-17', '● ● ●', 'Mercado con operación inferida y eventos.', 'fb687d79'],
						['19/10', 'HU-20', '●', 'Foto de perfil del autor en el feed.', 'ae7e0985']
					]
				},
				{
					tipo: 'tabla',
					id: 'cronologia-hu',
					cabeza: ['HU', 'Período', 'Días', 'Estado'],
					leyenda: 'Cronología de las historias según el registro de versiones.',
					rows: [
						['HU-01', '16/09–26/09', '11', 'Cerrada'],
						['HU-02', '17/09–09/10', '23', 'Cerrada'],
						['HU-03', '18/09–26/09', '9', 'Cerrada'],
						['HU-04', '26/09–26/09', '1', 'Cerrada'],
						['HU-05', '28/09–08/10', '11', 'Cerrada'],
						['HU-06', '08/10–14/10', '7', 'Cerrada'],
						['HU-07', '09/10–09/10', '1', 'Cerrada'],
						['HU-08', '16/09–17/10', '32', 'Cerrada'],
						['HU-09', '23/09–17/10', '25', 'Cerrada'],
						['HU-10', '18/09–13/10', '26', 'Cerrada'],
						['HU-11', '21/09–15/10', '25', 'Cerrada'],
						['HU-12', '07/10–13/10', '7', 'Cerrada'],
						['HU-13', '26/09–15/10', '20', 'Cerrada'],
						['HU-14', '26/09–08/10', '13', 'Cerrada'],
						['HU-15', '26/09–13/10', '18', 'Cerrada'],
						['HU-16', '26/09–16/10', '21', 'Cerrada'],
						['HU-17', '26/09–17/10', '22', 'Cerrada'],
						['HU-18', '26/09–14/10', '19', 'Cerrada'],
						['HU-19', '26/09–14/10', '19', 'Cerrada'],
						['HU-20', '26/09–19/10', '24', 'Cerrada'],
						['HU-23', '09/10–13/10', '5', 'Cerrada'],
						['HU-24', '10/10–13/10', '4', 'Cerrada'],
						['HU-25', '01/10–13/10', '13', 'Cerrada']
					]
				}
			]
		},
		{
			id: 'estimacion-pp',
			numero: '7.4',
			title: 'Planning Poker',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Planning Poker no estima horas: ordena la complejidad relativa de las historias. Cada tarjeta recibió un valor de la serie 1, 2, 3, 5 y 8; el backlog suma ' + TOTAL_PP + ' puntos, con un promedio de 3,1 por historia. La estimación se contrastó con el tiempo real de las HU para fijar el valor del punto.'
				},
				{
					tipo: 'formula',
					id: 'formula-pp',
					leyenda: 'Costo por Planning Poker.',
					html:
						'<div><em>C</em><sub>PP</sub> = <em>PP</em> × <em>H</em><sub>p</sub> × <em>T</em></div>'
				},
				{
					tipo: 'tabla',
					id: 'glosario-pp',
					cabeza: ['Símbolo', 'Significado', 'Uso'],
					leyenda: 'Glosario de Planning Poker.',
					rows: [
						['PP', 'Puntos de Planning Poker', 'Complejidad relativa asignada a cada historia.'],
						['Hp', 'Horas por punto', 'Convierte puntos de historia en esfuerzo estimado.'],
						['T', 'Tarifa horaria', 'Valor económico de una hora de trabajo.'],
						['Cpp', 'Costo por Planning Poker', 'Resultado de multiplicar puntos, horas y tarifa.']
					]
				},
				{
					tipo: 'parrafo',
					texto:
						'Con PP = ' + TOTAL_PP + ', Hp = 1,1 h por punto y T = 8 USD/h, el resultado es USD 634. El cálculo reproduce 79,2 h, muy cerca de las ' + TOTAL_HORAS.toFixed(1).replace('.', ',') + ' h registradas: la diferencia es el costo de las tareas que no quedaron dentro de una historia.'
				}
			]
		},
		{
			id: 'estimacion-pert',
			numero: '7.5',
			title: 'PERT',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'PERT obliga a declarar la incertidumbre. O es el escenario optimista (72 h), M el más probable (80,6 h) y P el pesimista (92 h); la fórmula pondera M cuatro veces porque es el valor con más evidencia. El desvío mide cuánto puede correrse el resultado si aparecen revisiones o dependencias.'
				},
				{
					tipo: 'formula',
					id: 'formula-pert',
					leyenda: 'Tiempo esperado y desvío en PERT.',
					html:
						'<div><em>E</em> = (<em>O</em> + 4<em>M</em> + <em>P</em>) / 6</div><div><em>σ</em> = (<em>P</em> − <em>O</em>) / 6</div>'
				},
				{
					tipo: 'tabla',
					id: 'glosario-pert',
					cabeza: ['Símbolo', 'Significado', 'Uso'],
					leyenda: 'Glosario de PERT.',
					rows: [
						['O', 'Escenario optimista', 'Duración si todo sale sin desvíos.'],
						['M', 'Escenario más probable', 'Duración esperada con la información disponible.'],
						['P', 'Escenario pesimista', 'Duración si aparecen revisiones o dependencias.'],
						['E', 'Tiempo esperado', 'Promedio ponderado de O, M y P.'],
						['σ', 'Desvío estándar', 'Amplitud del intervalo de incertidumbre.']
					]
				},
				{
					tipo: 'parrafo',
					texto:
						'El tiempo esperado es de 81,1 h, con σ = 3,3 h: el intervalo razonable va de 74,5 a 87,7 h. A 8 USD/h, el costo asciende a USD 649. Es el método que mejor refleja el riesgo de un proyecto individual.'
				}
			]
		},
		{
			id: 'estimacion-fp',
			numero: '7.6',
			title: 'Function Points',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Function Points mide el tamaño funcional del sistema, no las horas ni la tecnología. El backlog suma UFP = ' + TOTAL_FP + ' puntos sin ajustar; el factor VAF corrige catorce características generales del sistema entre 0,65 y 1,35. Con un ajuste neutro, AFP queda igual a UFP.'
				},
				{
					tipo: 'formula',
					id: 'formula-fp',
					leyenda: 'Puntos de función ajustados.',
					html:
						'<div><em>AFP</em> = <em>UFP</em> × <em>VAF</em></div><div><em>VAF</em> = 0,65 + 0,01 × Σ<em>F</em><sub>i</sub></div>'
				},
				{
					tipo: 'tabla',
					id: 'glosario-fp',
					cabeza: ['Símbolo', 'Significado', 'Uso'],
					leyenda: 'Glosario de Function Points.',
					rows: [
						['UFP', 'Puntos de función sin ajustar', 'Tamaño funcional del backlog.'],
						['VAF', 'Factor de ajuste', 'Corrige UFP según catorce características del sistema.'],
						['AFP', 'Puntos de función ajustados', 'Resultado de multiplicar UFP por VAF.'],
						['Fi', 'Característica general', 'Cada uno de los catorce factores de ajuste.']
					]
				},
				{
					tipo: 'parrafo',
					texto:
						'Con AFP = 180, 0,45 h por punto de función y 8 USD/h, el costo estimado es de USD 648. Los tres métodos quedan dentro de un margen del 2 %: Planning Poker, PERT y Function Points miden cosas distintas, pero coinciden en el orden de magnitud del esfuerzo.'
				}
			]
		},
		{
			id: 'entregables-parciales',
			numero: '7.7',
			title: 'Entregables parciales',
			bloques: [
				{
					tipo: 'tabla',
					id: 'entregables-parciales',
					cabeza: ['Entregable', 'Fecha', 'Estado'],
					leyenda: 'Entregables parciales del plan de trabajo.',
					rows: [
						['Modelo de datos y API base', '18/09/2026', 'Verificado'],
						['Publicación y feed', '29/09/2026', 'Verificado'],
						['Identidad, privacidad y sesiones', '30/09/2026', 'Verificado'],
						['Conversación y red', '07/10/2026', 'Verificado'],
						['Moderación y Laya', '10/10/2026', 'Verificado'],
						['Cierre técnico', '19/10/2026', 'Verificado']
					]
				}
			]
		}

	]
};
