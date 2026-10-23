// TYPE: Declarative/Data
// ROLE: Glosario — una sola definición por término en todo el documento.
// RESPONSIBILITY: Fijar el vocabulario (Anexo A). Si un término aparece
//                  distinto en otra sección, el glosario manda.
// DEFINES: GLOSARIO.

/** Símbolo exportado `Termino`. */
export type Termino = {
	termino: string;
	definicion: string;
}

/** Símbolo exportado `GLOSARIO`. */
export const GLOSARIO: Termino[] = [
	{
		termino: 'Posta',
		definicion:
			'Unidad de contenido de la red: un documento de bloques con canal, audiencia, estilo, regla de resolución y ciclo de vida (activa, resuelta y dada de baja).'
	},
	{
		termino: 'Red social',
		definicion:
			'Denominación del producto: red de personas que publican contenido estructurado por canal, se relacionan con audiencias graduadas y conversan en comentarios, grupos y mensajes directos.'
	},
	{
		termino: 'Canal',
		definicion:
			'Uno de los cuatro espacios fijos del feed (global, mercado, eventos y sistema); define los verbos de adhesión disponibles.'
	},
	{
		termino: 'Audiencia',
		definicion:
			'Quién puede ver una publicación, un perfil o un grupo. Una sola regla de visibilidad la resuelve en listados y detalle; lo que no se puede ver responde como inexistente.'
	},
	{
		termino: 'Vínculo',
		definicion:
			'Relación dirigida entre dos cuentas: seguimiento, cercanía, bloqueo y silencio, o lazo bilateral con aceptación (amistad, mejor amistad y pareja).'
	},
	{
		termino: 'Adhesión',
		definicion:
			'Respuesta a una publicación con un verbo propio del canal (por ejemplo «Voy», «Me interesa» o «Me sumo»). No existe una reacción genérica de aprobación.'
	},
	{
		termino: 'Laya',
		definicion:
			'Servicio local basado en un modelo de lenguaje que emite juicios estructurados sobre publicaciones (veredicto, consenso, resumen) y conversaciones directas (alerta de estafa, acuerdos y reputación). El código guarda el juicio y la interfaz lo muestra; Laya no responde mensajes ni escribe en nombre de nadie.'
	},
	{
		termino: 'Zona declarada',
		definicion:
			'País y provincia declarados por quien publica en el canal mercado; solo sirven para filtrar, nunca como posición exacta.'
	},
	{
		termino: 'Resolución',
		definicion:
			'Estado por el cual una publicación se marca resuelta (consenso, reclamo o expiración según su regla), conservando quién la resolvió.'
	},
	{
		termino: 'Intención',
		definicion:
			'Caso de uso u operación de la API (p. ej. "publicar posta", "resolver posta"). En el código equivale a un contrato con su handler: una intención = un archivo de contrato.'
	},
	{
		termino: 'Contrato',
		definicion:
			'Declaración de un endpoint: tipos de entrada/salida, método HTTP, ruta y nivel de acceso. El handler implementa el negocio que el contrato declara.'
	},
	{
		termino: 'Sesión opaca (JWT-less)',
		definicion:
			'Autenticación por tokens aleatorios cuyo hash se guarda en base de datos (tokens.token_hash, SHA-256 para tokens largos; HMAC-SHA256 para códigos de 6 dígitos), en lugar de tokens auto-contenidos firmados (JWT). Revocar es marcar revoked_at en la fila.'
	},
	{
		termino: 'Historia de usuario (HU)',
		definicion:
			'Unidad de alcance del capítulo 4: una necesidad del actor con sus requerimientos. Son 12 y cada una agrupa sus N casos de uso.'
	},
	{
		termino: 'Caso de uso (CU)',
		definicion:
			'Una interacción concreta actor-sistema dentro de una historia. Son 46 y viven dentro de su HU: 1 HU = 1 tarjeta = N CU.'
	},
	{
		termino: 'Tarjeta (HD, HU, HU-A)',
		definicion:
			'Unidad del tablero Scrum del capítulo 8: HD (tarea técnica por endpoint, 258), HU (una por historia, suma las horas y puntos de sus HD) y HU-A (flujo del panel admin, sin costo propio).'
	},
	{
		termino: 'Scrum adaptado',
		definicion:
			'Marco del capítulo 8 para equipo de una persona: sprints semanales con planificación, revisión y retrospectiva, sin dailies; el tablero vive en 8.2 a 8.5.'
	},
	{
		termino: 'Interesado',
		definicion:
			'Persona u organización que afecta o se ve afectada por el proyecto; se clasifica en la matriz de poder e interés de la subsección 4.7.'
	},
	{
		termino: 'Alcance',
		definicion:
			'Lo que el proyecto incluye y excluye, declarado en la subsección 4.7; todo cambio posterior se gestiona como riesgo.'
	},
	{
		termino: 'Supuesto',
		definicion:
			'Condición que se da por cierta para planificar (tabla de la subsección 4.7); si cae, el plan se revisa.'
	},
	{
		termino: 'Restricción',
		definicion:
			'Límite impuesto al proyecto (95 h, un autor, costo cero de licencias); no se negocia, se diseña adentro.'
	},
	{
		termino: 'Riesgo',
		definicion:
			'Evento incierto que afecta al proyecto; se registra con probabilidad, impacto y respuesta en la matriz de la subsección 9.5.'
	},
	{
		termino: 'Hito',
		definicion:
			'Punto de control verificable del cronograma, sin duración; la lista con dependencias vive en la subsección 7.4.'
	},
	{
		termino: 'Criterio de aceptación',
		definicion:
			'Condición medible que define cuándo un entregable está terminado; los CA-01 a CA-05 viven en la subsección 9.1.'
	},
	{
		termino: 'ETL',
		definicion:
			'Extraer, transformar y cargar: las tres etapas conceptuales con que la cola de jobs prepara los datos antes del análisis de Laya.'
	},
	{
		termino: 'Calidad de datos',
		definicion:
			'Completitud, consistencia, validez, unicidad y actualidad; cada dimensión indica cómo se garantiza en la subsección 4.10.'
	}
	,
	{
		termino: 'Índigo',
		definicion:
			'Nombre de la identidad visual: una sola familia cromática violeta-azulada, con un índigo como acento y pasteles de apoyo (lila, celeste, rosa y durazno), sin grises ni blancos puros.'
	},
	{
		termino: 'Token de diseño',
		definicion:
			'Valor con nombre (color, tipografía, radio o sombra) definido una sola vez y usado por todos los componentes; cambiarlo cambia la aplicación completa.'
	},
	{
		termino: 'Contraste AA',
		definicion:
			'Nivel de accesibilidad WCAG que exige una relación de luminancia de al menos 4,5 a 1 entre texto y fondo (3 a 1 para bordes y texto grande).'
	},
	{
		termino: 'Chat volátil',
		definicion:
			'Conversación ligada a una publicación que se cierra por voto bilateral: dos síes la completan y un no cancela el intento.'
	},
	{
		termino: 'Mediador de acuerdos',
		definicion:
			'Modelo local, separado de Laya, que lee una conversación y anota los términos del trato (precio, moneda, lugar y fecha) sin intervenir en ella.'
	}
];

