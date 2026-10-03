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
		termino: 'Posta (nombre propio) / posta (común)',
		definicion:
			'Posta es el sistema. Una posta, en minúscula, es la unidad de contenido: una publicación con título, categoría, ubicación opcional, regla de resolución y ciclo de vida (activa, resuelta y dada de baja).'
	},
	{
		termino: 'Cartelera hiperlocal verificada',
		definicion:
			'Única denominación del producto: el listado de postas activas de una comunidad, donde cada ubicación publicada fue validada contra una zona del catálogo.'
	},
	{
		termino: 'Zone verificada',
		definicion:
			'Área geográfica publicada contra la que se valida la ubicación de una posta. El piloto usa el límite del departamento Capital (relación OSM 3486117).'
	},
	{
		termino: 'Resolución',
		definicion:
			'Estado por el cual una posta se marca resuelta (consenso, reclamo o expiración según su regla), conservando quién la resolvió.'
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
	}
];
