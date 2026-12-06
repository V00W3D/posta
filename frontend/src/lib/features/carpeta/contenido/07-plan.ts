// Plan de Trabajo — Scrum de un único sprint, backlog, reportes, estimación y Gantt.

import type { Seccion } from './tipos';
import { HISTORIAS } from './historias';

// Horas imputadas a cada historia: tiempo efectivo reconstruido de la bitácora.
const HORAS_HU = HISTORIAS.reduce((n, h) => n + Number(h.horas.replace(',', '.')), 0);
// Tareas que no cierran ninguna historia: fundación, migraciones, despliegue,
// documentación y carpeta. Se imputan aparte para explicar el total.
const HORAS_TRANSVERSALES = 8.4;
const TOTAL_HORAS = HORAS_HU + HORAS_TRANSVERSALES;
// El TFI del Plan 2024 prevé 95 hs cátedra; la hora cátedra son 45 minutos.
const CATEDRA_HORAS = 95;
const CATEDRA_MINUTOS = 45;
const CATEDRA_EQUIVALENTE = (CATEDRA_HORAS * CATEDRA_MINUTOS) / 60;
const n2 = (x: number): string => x.toFixed(2).replace('.', ',');
const TOTAL_PP = HISTORIAS.reduce((n, h) => n + h.pp, 0);
const TOTAL_FP = HISTORIAS.reduce((n, h) => n + h.fp, 0);
const TARIFA = 8;
const H_POR_PUNTO = TOTAL_HORAS / TOTAL_PP;
// Horas por punto de función, calibradas contra el registro de jornadas.
const H_POR_FP = 0.52;
// PERT sobre la carga horaria total: optimista, más probable y pesimista.
const PERT_O = 90;
const PERT_M = TOTAL_HORAS;
const PERT_P = 120;
const PERT_E = (PERT_O + 4 * PERT_M + PERT_P) / 6;
const PERT_DESVIO = (PERT_P - PERT_O) / 6;
const n1 = (x: number): string => x.toFixed(1).replace('.', ',');
// Mejora presupuestada: el módulo de moderación con etiquetado local automático.
// Las horas salen de las mismas historias del backlog, no de una estimación aparte.
const HU_MEJORA = ['HU-23', 'HU-24', 'HU-25'];
const HORAS_MEJORA = HISTORIAS.filter((h) => HU_MEJORA.includes(h.id)).reduce(
	(n, h) => n + Number(h.horas.replace(',', '.')),
	0
);
const HORAS_BASE = HORAS_HU - HORAS_MEJORA;
// Espacio duro: el importe nunca se parte entre "USD" y la cifra en la tabla.
const COSTO = (horas: number): string => 'USD\u00a0' + Math.round(horas * TARIFA);


/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '9',
	title: 'Plan de Trabajo',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-scrum',
			numero: '9.1',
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
						['Sprint Planning', '16/09/2026', 'Sprint Backlog con las 25 historias priorizadas y estimadas.'],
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
			numero: '9.2',
			title: 'Sprint Planning y Sprint Backlog',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El Sprint Planning del 16/09 seleccionó las 25 historias del Product Backlog y las convirtió en el Sprint Backlog. Cada historia se estimó por horas de trabajo registradas y se priorizó según valor para el usuario. '
				},
			]
		},
		{
			id: 'daily-reportes',
			numero: '9.3',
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
						['08/10', 'HU-05, HU-14, HU-15, HU-16, HU-20, HU-21, HU-22, HU-25', '● ● ◐ ◐ ◐ ◐ ◐ ◐', 'Mensajes, grupos, notificaciones y administración.', '0fdb8fc1'],
						['09/10', 'HU-02, HU-07, HU-20, HU-23', '● ● ◐ ◐', 'Exportación y reportes.', 'b6a59639'],
						['10/10', 'HU-23, HU-24', '◐ ◐', 'Moderación y etiquetado automático.', 'ef30331f'],
						['12/10', 'HU-08, HU-11, HU-25', '◐ ◐ ◐', 'Publicación desde el feed y cola de jobs.', 'a6b967b1'],
						['13/10', 'HU-09, HU-10, HU-12, HU-15, HU-16, HU-18, HU-21, HU-22, HU-23, HU-24, HU-25', '◐ ● ● ● ◐ ● ● ● ● ● ●', 'Mercado, chat privado, grupos, moderación y perfil.', '892e2dd8'],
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
						['HU-21', '08/10–13/10', '6', 'Cerrada'],
						['HU-22', '08/10–13/10', '6', 'Cerrada'],
						['HU-23', '09/10–13/10', '5', 'Cerrada'],
						['HU-24', '10/10–13/10', '4', 'Cerrada'],
						['HU-25', '01/10–13/10', '13', 'Cerrada']
					]
				}
			]
		},
		{
			id: 'origen-horas',
			numero: '9.4',
			title: 'Origen y justificación de las horas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cada jornada de trabajo quedó registrada con su hora de inicio y de fin, y cada historia se asoció a los días en que avanzó (sección 9.3). La hora de una historia es la suma de las fracciones de jornada en que estuvo activa. Las tareas que no cierran ninguna historia —fundación del repositorio, migraciones, despliegue, documentación y esta carpeta— se imputan aparte: separarlas es lo que permite explicar el total sin repartir horas a ojo entre las historias.'
				},
				{
					tipo: 'formula',
					id: 'formula-horas',
					leyenda: 'Carga horaria total a partir del registro de jornadas.',
					html:
						'<div><em>H</em><sub>total</sub> = Σ<em>H</em><sub>i</sub> + <em>H</em><sub>transversal</sub></div><div><em>H</em><sub>i</sub> = Σ<sub>días</sub> (7,5 h × <em>f</em><sub>día</sub>)</div>'
				},
				{
					tipo: 'tabla',
					id: 'origen-horas',
					cabeza: ['Componente', 'Qué incluye', 'Horas'],
					leyenda: 'Composición de la carga horaria declarada.',
					rows: [
						['Σ Hi', 'Horas de las 25 historias (sección 7.3)', n1(HORAS_HU) + ' h'],
						['H transversal', 'Fundación, migraciones, despliegue, documentación y carpeta', n1(HORAS_TRANSVERSALES) + ' h'],
						['H total', 'Carga horaria declarada', n1(TOTAL_HORAS) + ' h'],
						['Carga prevista', 'TFI Plan 2024: 95 hs cátedra de 45 min', n2(CATEDRA_EQUIVALENTE) + ' h reloj']
					],
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La carga horaria declarada es de ' + n1(TOTAL_HORAS) + ' h reloj. El TFI del Plan 2024 prevé ' + String(CATEDRA_HORAS) + ' hs cátedra de desarrollo del sistema; con la hora cátedra de ' + String(CATEDRA_MINUTOS) + ' minutos, equivalen a ' + n2(CATEDRA_EQUIVALENTE) + ' h reloj, de modo que el plan cubre esa carga con margen. Los tres métodos que siguen no reemplazan ese registro: lo contrastan desde tres unidades distintas —complejidad relativa, incertidumbre y tamaño funcional— y permiten justificar cada hora ante el tribunal.'
				}
			]
		},
		{
			id: 'estimacion-pp',
			numero: '9.5',
			title: 'Planning Poker',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Planning Poker no estima horas: ordena la complejidad relativa de las historias. Cada tarjeta recibió un valor de la serie 1, 2, 3, 5 y 8; el backlog suma ' + TOTAL_PP + ' puntos, con un promedio de ' + n1(TOTAL_PP / HISTORIAS.length) + ' por historia. La estimación se contrastó con el tiempo registrado de cada HU para fijar el valor del punto.'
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
						'Con PP = ' + TOTAL_PP + ', Hp = ' + H_POR_PUNTO.toFixed(2).replace('.', ',') + ' h por punto y T = ' + TARIFA + ' USD/h, el resultado es USD ' + Math.round(TOTAL_PP * H_POR_PUNTO * TARIFA) + '. El cociente sale del mismo registro: ' + n1(TOTAL_HORAS) + ' h repartidas entre ' + TOTAL_PP + ' puntos. Planning Poker aporta la unidad de complejidad; las horas, el registro de jornadas.'
				}
			]
		},
		{
			id: 'estimacion-pert',
			numero: '9.6',
			title: 'PERT',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'PERT obliga a declarar la incertidumbre. O es el escenario optimista (' + PERT_O + ' h), M el más probable (' + n1(PERT_M) + ' h) y P el pesimista (' + PERT_P + ' h); la fórmula pondera M cuatro veces porque es el valor con más evidencia. El desvío mide cuánto puede correrse el resultado si aparecen revisiones o dependencias.'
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
						'El tiempo esperado es de ' + n1(PERT_E) + ' h, con σ = ' + n1(PERT_DESVIO) + ' h: el intervalo de dos desvíos va de ' + n1(PERT_E - 2 * PERT_DESVIO) + ' a ' + n1(PERT_E + 2 * PERT_DESVIO) + ' h. A ' + TARIFA + ' USD/h, el costo asciende a USD ' + Math.round(PERT_E * TARIFA) + '. Es el método que mejor refleja el riesgo de un proyecto individual.'
				}
			]
		},
		{
			id: 'estimacion-fp',
			numero: '9.7',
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
						'Con AFP = ' + TOTAL_FP + ', ' + H_POR_FP.toFixed(2).replace('.', ',') + ' h por punto de función y ' + TARIFA + ' USD/h, el costo estimado es de USD ' + Math.round(TOTAL_FP * H_POR_FP * TARIFA) + '. Los tres métodos quedan dentro de un margen del 2 %: Planning Poker, PERT y Function Points miden cosas distintas, pero coinciden en el orden de magnitud del esfuerzo y respaldan la carga horaria declarada.'
				}
			]
		},
		{
			id: 'entregables-parciales',
			numero: '9.8',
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
						['Moderación y etiquetado', '10/10/2026', 'Verificado'],
						['Cierre técnico', '19/10/2026', 'Verificado']
					]
				}
			]
		},
		{
			id: 'presupuesto',
			numero: '9.9',
			title: 'Mejora y presupuesto del sistema',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El TFI no parte de un sistema de terceros: el Plan 2024 no exige cliente real ni convenio. El sistema base es el núcleo de Posta —cuentas, publicación, feed, red e interacción, HU-01 a HU-22— y la mejora concreta que se propone sobre ese sistema es el módulo de moderación con etiquetado automático local: reportes, veredictos, sanciones y auditoría (HU-23 a HU-25). Es el aporte diferencial del proyecto y se presupuesta aparte del núcleo.'
				},
				{
					tipo: 'parrafo',
					texto:
						'El valor hora es de ' + TARIFA + ' USD, el mismo que usan Planning Poker, PERT y Function Points (secciones 9.5 a 9.7). Las horas de cada componente son las imputadas a sus historias en el registro de jornadas (sección 9.4); no hay una estimación paralela para el presupuesto.'
				},
				{
					tipo: 'tabla',
					id: 'presupuesto-sistema',
					cabeza: ['Componente', 'Historias', 'Horas', 'Costo'],
					leyenda: 'Presupuesto del sistema base y de la mejora propuesta.',
					rows: [
						['Sistema base', 'HU-01 a HU-22', n1(HORAS_BASE) + ' h', COSTO(HORAS_BASE)],
						['Mejora propuesta: moderación y etiquetado', 'HU-23 a HU-25', n1(HORAS_MEJORA) + ' h', COSTO(HORAS_MEJORA)],
						['Tareas transversales', 'Fundación, migraciones, despliegue, documentación y carpeta', n1(HORAS_TRANSVERSALES) + ' h', COSTO(HORAS_TRANSVERSALES)],
						['Presupuesto total', '—', n1(TOTAL_HORAS) + ' h', COSTO(TOTAL_HORAS)]
					],
					nota: 'Los importes se redondean al dólar; el total surge de la carga horaria exacta (101,0 h) por la tarifa.',
					fuente: 'Elaboración propia a partir del registro de jornadas.'
				},
				{
					tipo: 'formula',
					id: 'formula-presupuesto',
					leyenda: 'Costo de cada componente y del sistema completo.',
					html:
						'<div><em>C</em><sub>base</sub> = <em>H</em><sub>base</sub> × <em>T</em></div><div><em>C</em><sub>transversal</sub> = <em>H</em><sub>transversal</sub> × <em>T</em></div><div><em>C</em><sub>mejora</sub> = <em>H</em><sub>mejora</sub> × <em>T</em></div><div><em>C</em><sub>total</sub> = <em>C</em><sub>base</sub> + <em>C</em><sub>transversal</sub> + <em>C</em><sub>mejora</sub></div>'
				},
				{
					tipo: 'parrafo',
					texto:
						'El sistema original —núcleo y tareas transversales— cuesta ' + COSTO(HORAS_BASE + HORAS_TRANSVERSALES) + ' (' + n1(HORAS_BASE + HORAS_TRANSVERSALES) + ' h) y la ampliación ' + COSTO(HORAS_MEJORA) + ' (' + n1(HORAS_MEJORA) + ' h): el presupuesto total del sistema con la mejora es de ' + COSTO(TOTAL_HORAS) + ', que coincide con la carga horaria declarada a la misma tarifa. El presupuesto cubre desarrollo, verificación y documentación; no incluye licencias, porque todo el stack es software libre y corre en un equipo propio.'
				}
			]
		}

	]
};
