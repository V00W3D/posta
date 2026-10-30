// Metodología — espejo de la sección 7 de FLUXX, con el marco GDS como base.

import type { Seccion } from './tipos';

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
			id: 'tecnicas',
			numero: '5.2',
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
						'Herramientas: Obsidian como bitácora metodológica y tablero del proyecto (ver sección 8), un registro de versiones con historial por funcionalidad, y la carpeta verificable que acompaña al proyecto. Las herramientas usadas y previstas, con su licencia y su rol, se detallan en esta misma sección.'
				}
			]
		},
		{
			id: 'diseno-met',
			numero: '5.3',
			title: 'Diseño del sistema y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Tres piezas: cliente web, servicio y base de datos, más un empaquetado instalable previsto. El servicio se organiza en módulos con una sola dirección de dependencias. El detalle está en la subsección 4.9.'
				}
			]
		},
		{
			id: 'desarrollo',
			numero: '5.4',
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
			numero: '5.5',
			title: 'Base de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El sistema gestor elegido fue PostgreSQL, por su soporte de tipos (tsvector para búsqueda en español, JSONB para documentos de publicación) y su diccionario en español con insensibilidad a tildes. Se modelaron las tablas en seis dominios (identidad, contenido, social, grupos, moderación y sistema), con claves primarias, referencias entre tablas y baja lógica en lugar de borrado físico. El diccionario completo y el DER están en la subsección 4.10.'
				}
			]
		},
		{
			id: 'versiones',
			numero: '5.6',
			title: 'Gestión de versiones y colaboración',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Durante todo el desarrollo se llevó un registro de versiones como fuente de verdad del quién, cuándo y por qué: cada cambio quedó identificado, con su motivo, y el historial permitió reconstruir la evolución de cada funcionalidad. Ese registro es la base de la trazabilidad que se presenta en el capítulo 8.'
				}
			]
		},
		{
			id: 'implantacion',
			numero: '5.7',
			title: 'Implantación y capacitación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La aplicación funciona en el navegador y está lista para instalarse como paquete; la publicación pública queda como trabajo futuro. La capacitación se resuelve con el manual de usuario que acompaña a esta carpeta.'
				}
			]
		}
	]
};

