// Metodología — proceso real, verificación, tecnologías y pruebas.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

/** Símbolo exportado `SECCION_METODOLOGIA`. */
export const SECCION_METODOLOGIA: Seccion = {
	id: 'metodologia',
	numero: '5',
	title: 'Metodología',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Se trabajó por iteraciones cortas entre el 16 y el 19/09/2026 (ver cronograma en la sección 7): cada unidad parte de un caso de uso definido por el autor, se investiga en el código real, se implementa en cambios pequeños y se verifica antes de cerrar. Un cambio no se considera terminado porque compila, sino cuando su necesidad, alcance, evidencia y verificación son conocidos; la no-modificación también es un resultado válido y queda registrada. Declaración de uso de IA: se usó un asistente de IA para codificación (agente de programación) bajo dirección del autor; cada cambio propuesto fue verificado contra la aplicación real antes de aceptarse y el historial Git registra las revisiones.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El control de versiones con Git es la fuente de verdad del quién, cuándo y porqué: commits en español que explican qué y por qué, historial lineal por funcionalidad y revisiones registradas como unidades de trabajo. El seguimiento académico se realiza por los turnos de pps.tfi.tup@frt.utn.edu.ar (mínimo 3 instancias; fechas en la sección 7).'
		}
	],
	subsecciones: [
		{
			id: 'tecnologias',
			numero: '5.1',
			title: 'Tecnologías y herramientas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Las tecnologías usadas y previstas, con versión, licencia y rol, se listan únicamente en el Anexo I.'
				}
			]
		},
		{
			id: 'marco-gds',
			numero: '5.3',
			title: 'Marco teórico: clases de Gestión de Desarrollo de Software',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El proyecto aplica el material de la cátedra Gestión de Desarrollo de Software (Politi, 2025). La tabla indica dónde se usa cada clase dentro de esta carpeta.'
				},
				{
					tipo: 'tabla',
					id: 'marco-gds',
					cabeza: ['Clase', 'Tema', 'Aplicación en esta carpeta'],
					leyenda: 'Clases de GDS y su aplicación.',
					rows: [
						['C1', 'Definición y características del software', 'Secciones 2 y 4: Posta como sistema real y ejecutable'],
						['C2', 'Proceso y producto de software', 'Sección 5: iteraciones y verificación; sección 8: producto entregado'],
						['C3', 'Ingeniería de requerimientos', 'Secciones 4 y 6: casos de uso y alcance'],
						['C4', 'Elementos de la propuesta', 'Estructura de esta carpeta según la guía (secciones 1 a 10)'],
						['C5', 'Metodología para la propuesta', 'Sección 5: trabajo por iteraciones cortas'],
						['C6', 'Objetivos del proyecto', 'Sección 2: objetivo general y específicos'],
						['C7', 'Alcance del proyecto', 'Sección 4: alcance y limitaciones'],
						['C8', 'Inclusiones', 'Secciones 4 y 8: alcance y resultados'],
						['C9', 'Exclusiones', 'Sección 4: limitaciones; previsto frente a implementado'],
						['C10', 'Interesados (stakeholders)', 'Portada y sección 6: autor, tutor, tribunal y usuarios'],
						['C11', 'Criterios de aceptación', 'Sección 8: resultados esperados verificables'],
						['C12', 'Supuestos', 'Secciones 5 y 7: supuestos documentados'],
						['C13', 'Restricciones', 'Sección 6: 95\u00a0h, costo cero de licencias, stack fijo'],
						['C14', 'Estimación de tiempos', 'Sección 7: PERT por etapas'],
						['C15', 'Planning póker', 'Sección 7: historias de usuario con puntos'],
						['C16', 'Métricas de software', 'Sección 7: puntos de función; sección 5: verificación como métrica'],
						['C17', 'Cronograma de hitos', 'Sección 7: cronograma y Gantt'],
						['C18-19', 'Entregables e iteraciones', 'Secciones 5 y 7: iteraciones; Anexo H: tablero'],
						['C20', 'Documentación', 'Esta carpeta, README y anexos'],
						['C21', 'Código fuente', 'Sección 5: Git con historial lineal por funcionalidad'],
						['C22', 'Reportes', 'Sección 7 y auditorías registradas del proceso'],
						['C24-25', 'Manual de usuario', 'Ayuda y normas dentro de la aplicación']
					]
				}
			]
		},
		{
			id: 'verificacion',
			numero: '5.2',
			title: 'Verificación y pruebas',
			bloques: [
				{
					tipo: 'parrafo',
					texto: `La verificación corre en dos carriles: backend (bun test + tsc --noEmit) y frontend (bun run verify = check de tipos + lint + build). Al ${METRICAS.fechaMedicion}: ${METRICAS.testsBackend} casos en 9 archivos del backend (entorno, clave de grupo, idempotencia, precio, reactores, telemetría, tiempo, tokens y visibilidad) y cero suites en el frontend, donde cada cambio se verifica contra la aplicación real con capturas leídas antes de cerrar.`
				},
				{
					tipo: 'parrafo',
					texto:
						'Qué se prueba: reglas puras del backend, entre ellas el predicado de visibilidad que decide qué ve cada audiencia. Qué no: flujos con base real (requieren PostgreSQL en marcha) ni capturas automatizadas; las del Anexo F se toman a mano sobre el entorno real. Los datos de la carpeta se verifican por otro camino: la numeración falla si una referencia apunta a una tabla o figura inexistente, y carpeta:verificar construye el PDF y controla secciones, tamaño A4, paridad entre pantalla y PDF, y encabezado y pie.'
				}
			]
		}
	]
};
