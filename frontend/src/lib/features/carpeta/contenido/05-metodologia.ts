// Metodología — espejo de la sección 7 de FLUXX, con el marco GDS como base.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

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
						'Se trabajó por iteraciones cortas entre el 16 y el 19/09/2026 (ver cronograma en la sección 7): cada unidad parte de un caso de uso definido por el autor, se investiga en el código real, se implementa en cambios pequeños y se verifica antes de cerrar. Un cambio no se considera terminado porque compila, sino cuando su necesidad, alcance, evidencia y verificación son conocidos; la no-modificación también es un resultado válido y queda registrada.'
				}
			]
		},
		{
			id: 'marco-gds',
			numero: '5.2',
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
						['C2', 'Proceso y producto de software', 'Sección 5: iteraciones y verificación; sección 9: producto entregado'],
						['C3', 'Ingeniería de requerimientos', 'Secciones 4 y 6: casos de uso y alcance'],
						['C4', 'Elementos de la propuesta', 'Estructura de esta carpeta según la guía (secciones 1 a 12)'],
						['C5', 'Metodología para la propuesta', 'Sección 5: trabajo por iteraciones cortas'],
						['C6', 'Objetivos del proyecto', 'Sección 2: objetivo general y específicos SMART'],
						['C7', 'Alcance del proyecto', 'Sección 4: alcance y limitaciones'],
						['C8', 'Inclusiones', 'Secciones 4 y 8: alcance y resultados'],
						['C9', 'Exclusiones', 'Sección 4: limitaciones; previsto frente a implementado'],
						['C10', 'Interesados (stakeholders)', 'Subsección 4.7: matriz de poder e interés; portada y sección 6'],
						['C11', 'Criterios de aceptación', 'Subsección 9.1: CA-01 a CA-05 tras la tabla de objetivos'],
						['C12', 'Supuestos', 'Subsección 4.7: SUP-01 a SUP-05 junto al alcance'],
						['C13', 'Restricciones', 'Sección 6: 95 h, costo cero de licencias, stack fijo'],
						['C14', 'Estimación de tiempos', 'Sección 7: PERT, póker, puntos de función y análoga; esfuerzo, duración y costo'],
						['C15', 'Planning póker', 'Sección 7: historias de usuario con puntos'],
						['C16', 'Métricas de software', 'Sección 7: puntos de función; sección 5: verificación como métrica'],
						['C17', 'Cronograma de hitos', 'Sección 7: cronograma, Gantt, hitos con dependencias y tablero semáforo'],
						['C18-19', 'Entregables e iteraciones', 'Secciones 5 y 7: iteraciones; capítulo 8: tablero'],
						['C20', 'Documentación', 'Esta carpeta, README y anexos'],
						['C21', 'Código fuente', 'Sección 5: Git con historial lineal por funcionalidad'],
						['C22', 'Reportes', 'Sección 7 y auditorías registradas del proceso'],
						['C24-25', 'Manual de usuario', 'Ayuda y normas dentro de la aplicación']
					]
				}
			]
		},
		{
			id: 'tecnicas',
			numero: '5.3',
			title: 'Técnicas y herramientas utilizadas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Modelado del sistema: diagrama de contexto y de contenedores (C4 niveles 1 y 2), diagramas de flujo de los procesos críticos (cuenta, publicación, moderación), diagramas de secuencia (registro y login, publicación, resolución, mensajes, moderación), ciclo de vida de la publicación, casos de uso por historia (46 CU en 12 HU) y modelo entidad-relación en tres dominios normalizado hasta tercera forma normal.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Herramientas: Obsidian como bitácora metodológica y tablero del proyecto (ver sección 8), Git con historial lineal por funcionalidad, y el pipeline propio de la carpeta (diagramas versionados y PDF verificable). Las tecnologías usadas y previstas, con versión, licencia y rol, se listan únicamente en el Anexo C.'
				}
			]
		},
		{
			id: 'diseno-met',
			numero: '5.4',
			title: 'Diseño del sistema y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Tres contenedores reales (cliente web, API y base de datos) y un previsto (empaquetado instalable). El backend se organiza por módulos con una sola dirección de dependencias: rutas, controladores, servicios y base de datos vía esquema tipado. El detalle y las figuras están en la subsección 4.9.'
				}
			]
		},
		{
			id: 'desarrollo',
			numero: '5.5',
			title: 'Desarrollo e implementación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Declaración de uso de IA: se usó un asistente de IA para codificación (agente de programación) bajo dirección del autor; cada cambio propuesto fue verificado contra la aplicación real antes de aceptarse y el historial Git registra las revisiones. El seguimiento académico se realiza por los turnos de pps.tfi.tup@frt.utn.edu.ar (mínimo 3 instancias; fechas en la sección 7).'
				}
			]
		},
		{
			id: 'base-datos',
			numero: '5.6',
			title: 'Base de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El sistema gestor elegido fue PostgreSQL, por su soporte de tipos (tsvector para búsqueda en español, JSONB para documentos de publicación) y su diccionario en español con insensibilidad a tildes. Se implementaron 36 tablas en seis dominios (identidad, contenido, social, grupos, moderación y sistema), con claves primarias y foráneas y borrado lógico en lugar de físico. La única pieza SQL fuera de tablas es la función texto_posta (stemming en español para la búsqueda full-text): el resto de la lógica vive en servicios tipados. El diccionario completo y el DER están en la subsección 4.10.'
				}
			]
		},
		{
			id: 'versiones',
			numero: '5.7',
			title: 'Gestión de versiones y colaboración',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Durante todo el desarrollo se empleó Git como control de versiones y fuente de verdad del quién, cuándo y porqué: commits que explican qué y por qué, historial lineal por funcionalidad y revisiones registradas como unidades de trabajo. Esta combinación permitió mantener la trazabilidad de cada cambio y documentar los avances.'
				}
			]
		},
		{
			id: 'pruebas',
			numero: '5.8',
			title: 'Pruebas e integración',
			bloques: [
				{
					tipo: 'parrafo',
					texto: `La verificación corre en dos carriles: backend (bun test + tsc --noEmit) y frontend (bun run verify = check de tipos + lint + build). Al ${METRICAS.fechaMedicion}: ${METRICAS.testsBackend} casos en 10 archivos del backend (entorno, clave de grupo, idempotencia, precio, cola, reactores, telemetría, tiempo, tokens y visibilidad) y cero suites en el frontend, donde cada cambio se verifica contra la aplicación real con capturas leídas antes de cerrar.`
				},
				{
					tipo: 'parrafo',
					texto:
						'Los datos de la carpeta se verifican por otro camino: la numeración falla si una referencia apunta a una tabla o figura inexistente, y carpeta:verificar construye el PDF y controla secciones, tamaño A4, paridad entre pantalla y PDF, y encabezado y pie.'
				},
				{
					tipo: 'tabla',
					id: 'alcance-pruebas',
					cabeza: ['Alcance', 'Detalle'],
					leyenda: 'Qué cubren las pruebas y qué queda fuera.',					rows: [
						['Qué se prueba', 'reglas puras del backend, entre ellas el predicado de visibilidad que decide qué ve cada audiencia'],
						['Qué no', 'flujos con base real (requieren PostgreSQL en marcha) ni capturas automatizadas; las de la subsección 9.6 se toman a mano sobre el entorno real']
					]
				},
				{
					tipo: 'figura',
					id: 'fig-pipeline',
					svg: 'pipeline',
					leyenda: 'Pipeline de verificación: test, tipos, lint y build.',
					fuente: 'Elaboración propia.'
				}
			]
		},
		{
			id: 'implantacion',
			numero: '5.9',
			title: 'Implantación y capacitación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El cliente web es una SPA estática lista para empaquetar; el empaquetado instalable y la publicación están pendientes. La capacitación se resuelve dentro de la aplicación: ayuda y normas visibles en cada flujo, sin manual externo.'
				}
			]
		}
	]
};

