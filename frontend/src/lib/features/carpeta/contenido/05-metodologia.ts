// Metodología — enfoque, técnicas, diseño, desarrollo e implantación.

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
						'Se trabajó por iteraciones cortas: cada unidad parte de un caso de uso, se implementa en pasos pequeños y se verifica antes de cerrarse. Una unidad termina cuando el comportamiento se comprueba en la aplicación, no cuando el código compila.'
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
						'Modelado: casos de uso por historia (46 casos en 12 historias) y modelo entidad-relación en tres dominios, normalizado hasta tercera forma normal.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Herramientas: un registro de versiones por funcionalidad y un tablero de seguimiento (sección 8).'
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
						'Uso de IA: se empleó un asistente de programación bajo dirección del autor; cada cambio se verificó en la aplicación antes de aceptarse.'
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
						'Se eligió PostgreSQL por su búsqueda en español con insensibilidad a tildes y su soporte de documentos. Las tablas se agrupan en seis dominios (identidad, contenido, social, grupos, moderación y sistema), con claves primarias, referencias explícitas y baja lógica en lugar de borrado físico. El DER está en la subsección 4.10.'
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
						'Cada cambio quedó registrado con su motivo en el historial de versiones, que permite reconstruir la evolución de cada funcionalidad.'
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

