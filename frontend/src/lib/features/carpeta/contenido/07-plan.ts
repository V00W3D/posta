// Plan de Trabajo — Scrum de un único sprint, backlog, reportes, Gantt e hitos.

import type { Seccion } from './tipos';
import { HISTORIAS } from './historias';
import { METRICAS } from './metricas';

const MODULOS = [...new Set(HISTORIAS.map((h) => h.modulo))];
const resumenModulo = MODULOS.map((modulo) => {
	const hs = HISTORIAS.filter((h) => h.modulo === modulo);
	const horas = hs.reduce((n, h) => n + Number(h.horas.replace(',', '.')), 0);
	const altas = hs.filter((h) => h.prioridad === 'Alta').length;
	return [modulo, String(hs.length), `${horas.toFixed(1).replace('.', ',')} h`, `${altas} de ${hs.length}`];
});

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
						'El proyecto se gestionó con Scrum y un solo sprint de desarrollo, del 16 de septiembre al 14 de octubre de 2026. El autor asumió los roles de Product Owner, Scrum Master y equipo de desarrollo. No hubo sprints sucesivos: todas las historias se planificaron y trabajaron dentro de ese sprint único.'
				},
				{
					tipo: 'tabla',
					id: 'ceremonias-scrum',
					cabeza: ['Ceremonia', 'Fecha', 'Resultado'],
					leyenda: 'Ceremonias del sprint único.',
					rows: [
						['Sprint Planning', '16/09/2026', 'Sprint Backlog con las 23 historias priorizadas y estimadas.'],
						['Daily meeting', 'Cada día hábil', 'Reporte diario con avance, impedimentos y decisiones.'],
						['Sprint Review', '14/10/2026', 'Demostración del incremento y verificación contra criterios de aceptación.'],
						['Sprint Retrospective', '14/10/2026', 'Lecciones aprendidas y acciones de mejora.']
					],
					fuente: 'Elaboración propia.'
				}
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
						'El Sprint Planning del 16/09 seleccionó las 23 historias del Product Backlog y las convirtió en el Sprint Backlog. Cada historia se estimó por horas de trabajo registradas y se priorizó según valor para el usuario. El detalle de las tarjetas está en la sección 5.6; la tabla siguiente resume el compromiso por módulo.'
				},
				{
					tipo: 'tabla',
					id: 'sprint-backlog-resumen',
					cabeza: ['Módulo', 'Historias', 'Horas', 'Prioridad alta'],
					leyenda: 'Sprint Backlog resumido por módulo.',
					rows: resumenModulo,
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Criterio de Done: comportamiento verificado en la aplicación, criterios de aceptación cumplidos, controles estáticos en verde y evidencia registrada. Una historia no se cerró por compilar, sino por funcionar.'
				}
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
						'Cada día hábil se realizó una daily meeting breve. El reporte de avance siguió la estructura de la cátedra (Gestión de Desarrollo de Software, 2025): periodo, estado general, avance, desvíos, impedimentos, riesgos, decisiones y próximos pasos. Los reportes se conservaron como bitácora del sprint y se usaron para ajustar el trabajo del día siguiente.'
				},
				{
					tipo: 'tabla',
					id: 'estructura-reporte',
					cabeza: ['Campo', 'Contenido'],
					leyenda: 'Estructura del reporte diario de avance.',
					rows: [
						['Periodo', 'Fecha y alcance del día.'],
						['Estado general', 'Verde, amarillo o rojo según avance y bloqueos.'],
						['Avance', 'Historias y tareas completadas, con evidencia.'],
						['Desvíos', 'Diferencia entre lo planificado y lo realizado.'],
						['Impedimentos', 'Errores, dependencias o problemas que frenaron el trabajo.'],
						['Decisiones', 'Acción tomada y responsable.'],
						['Próximos pasos', 'Trabajo comprometido para el día siguiente.']
					],
					fuente: 'Elaboración propia a partir de la teoría de reportes de la cátedra.'
				},
				{
					tipo: 'tabla',
					id: 'bitacora-sprint',
					cabeza: ['Fecha', 'Objetivo', 'Resultado', 'Impedimento o decisión'],
					leyenda: 'Bitácora diaria del sprint único.',
					rows: [
						['16/09', 'Sprint Planning y modelo de datos', 'Backlog y esquema inicial', 'Alcance amplio: se priorizó por módulos'],
						['17/09', 'API de cuentas y sesiones', 'Alta, login y verificación', 'Errores de validación corregidos antes de cerrar'],
						['18/09', 'Cliente web y feed', 'Navegación y publicación inicial', 'Ajustes de estados de carga y error'],
						['22/09', 'Publicación por canales', 'Cuatro canales y audiencia', 'Se limitó el alcance a campos obligatorios por canal'],
						['26/09', 'Reacciones y guardados', 'Interacción completa', 'Duplicados de reacción resueltos con operación idempotente'],
						['30/09', 'Identidad y privacidad', 'Sesiones, 2FA y ajustes', 'Recupero y verificación probados con casos límite'],
						['03/10', 'Mensajes directos', 'Solicitud, aceptación y encuentros', 'Conversaciones no deseadas requirieron solicitud previa'],
						['06/10', 'Red y vínculos', 'Seguimiento, cercanos y bloqueos', 'Reglas de visibilidad unificadas en un solo predicado'],
						['08/10', 'Moderación y Laya', 'Reportes, veredictos y auditoría', 'Latencia del modelo local: juicios asincrónicos'],
						['10/10', 'Audio, eventos y notificaciones', 'Notas de voz y avisos', 'Permisos del dispositivo y reintentos de push'],
						['13/10', 'Carpeta y revisión final', 'PDF, manual y verificación', 'Paginación y figuras ajustadas al formato APA'],
						['14/10', 'Sprint Review y Retrospective', 'Incremento aceptado', 'Cierre del sprint único y trabajo futuro declarado']
					],
					fuente: 'Elaboración propia a partir del registro de versiones.'
				}
			]
		},
		{
			id: 'estimacion',
			numero: '7.4',
			title: 'Esfuerzo y costo',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El esfuerzo estimado es de 95 h. A la tarifa de referencia de 8 USD/h, el costo es USD 760. Una estimación por tres valores, aplicada por etapa, arroja 99 h, equivalentes a USD 792.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-etapas',
					cabeza: ['Etapa', 'Horas'],
					leyenda: 'Esfuerzo por etapa.',
					rows: [
						['1. Modelo y base', '20'],
						['2. Servicio', '30'],
						['3. Interfaz', '25'],
						['4. Calidad y auditoría', '12'],
						['5. Carpeta y defensa', '8'],
						['Total', '95']
					]
				}
			]
		},
		{
			id: 'gantt-seguimiento',
			numero: '7.5',
			title: 'Gantt, hitos y seguimiento',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La {{figura:fig-gantt-hu}} muestra las veintitrés historias dentro del sprint único. Cada barra indica el tramo en que se trabajó la historia; la trazabilidad se conserva con el registro de versiones.'
				},
				{
					tipo: 'figura',
					id: 'fig-gantt-hu',
					svg: 'gantt',
					leyenda: 'Gantt del sprint único: 23 historias de usuario (16/09–14/10/2026).',
					fuente: 'Elaboración propia (registro de trabajo y Sprint Backlog).'
				},
				{
					tipo: 'tabla',
					id: 'etapas-cronograma',
					cabeza: ['Etapa', 'Inicio', 'Fin', 'Días'],
					leyenda: 'Etapas dentro del sprint único.',
					rows: [
						['Modelo y base', '16/09/2026', '17/09/2026', '2'],
						['API backend', '17/09/2026', '18/09/2026', '2'],
						['Cliente web', '16/09/2026', '18/09/2026', '3'],
						['Calidad y auditoría', '18/09/2026', '19/09/2026', '2'],
						['Carpeta y defensa', '19/09/2026', '13/10/2026', '25']
					],
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'tabla',
					id: 'hitos',
					cabeza: ['Hito', 'Fecha', 'Depende de'],
					leyenda: 'Hitos verificables y sus dependencias.',
					rows: [
						['Modelo de datos operativo', '17/09/2026', '—'],
						['API con autenticación y visibilidad', '18/09/2026', 'Modelo de datos'],
						['Feed y publicación en cuatro canales', '29/09/2026', 'API con autenticación'],
						['Moderación con Laya y auditoría', '06/10/2026', 'Feed y publicación'],
						['Carpeta PDF completa', '13/10/2026', 'Todo lo anterior'],
						['Defensa oral en Mesa I', '23/11/2026', 'Carpeta aprobada por tutores']
					]
				},
				{
					tipo: 'tabla',
					id: 'tablero-seguimiento',
					cabeza: ['Indicador', 'Valor al 14/10', 'Semáforo'],
					leyenda: 'Tablero de seguimiento del sprint.',
					rows: [
						['Avance del sprint', '23 de 23 historias cerradas', 'Verde'],
						['Presupuesto ejecutado', `95 h de 99 h PERT (96 %)`, 'Verde'],
						['Riesgos materializados', '1 de 4 (cambio de alcance, gestionado con migración)', 'Amarillo']
					]
				},
				{
					tipo: 'parrafo',
					texto: `Total: 95 h reloj definitivas (27 días × ~3,5 h de foco), en línea con la exigencia normativa de ${METRICAS.horasTfiExigidas} h.`
				}
			]
		}
	]
};
