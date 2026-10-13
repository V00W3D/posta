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
			'Uno de los seis espacios fijos del feed (global, mercado, eventos, ayuda, alertas y sistema); define los verbos de adhesión disponibles.'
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
			'Respuesta a una publicación con un verbo propio del canal (por ejemplo «Voy», «Me interesa» o «Confirmar»). No existe una reacción genérica de aprobación.'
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
	}
];
