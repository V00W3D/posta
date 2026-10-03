// TYPE: Declarative/Data
// ROLE: Textos legales versionados únicos (términos, privacidad, normas).
// RESPONSIBILITY: Declarar versión, vigencia, aviso provisorio y cuerpos base.
// DEFINES: LEGAL_VERSION, LEGAL_EFFECTIVE_DATE, LEGAL_NOTICE, LEGAL_DOCS.
// Textos BASE simples provisorios pendientes de revisión profesional: el
// código NO inventa asesoría legal; el aviso viaja en cada respuesta.

/**
 * Versión de los textos legales (viaja en cada respuesta).
 */
export const LEGAL_VERSION = '1.0.0';
/**
 * Fecha de vigencia de los textos legales.
 */
export const LEGAL_EFFECTIVE_DATE = '2026-09-29';
/**
 * Aviso de provisoriedad: textos base pendientes de revisión profesional.
 */
export const LEGAL_NOTICE =
	'Textos provisorios pendientes de revisión profesional: no constituyen asesoría legal.';

const BODY_TERMS = `Términos de uso de Posta (texto base provisorio).

1. Qué es Posta: una ciudad compartida donde cada persona publica posts desde su caja.
2. Tu cuenta es personal: cuidá tu contraseña y no prestes tu sesión.
3. Publicá lo tuyo con respeto: nada ilegal, nada que dañe a otras personas.
4. Lo que publicás sigue siendo tuyo; al publicarlo nos permitís mostrarlo en la app.
5. Podemos moderar o quitar contenido que rompa estas reglas o las Normas de la comunidad.
6. La cuenta es para mayores de 13 años (al registrarte lo declarás).
7. Podemos cambiar estos términos versionados; si cambian, te pedimos aceptar de nuevo al entrar.`;

const BODY_PRIVACY = `Política de privacidad de Posta (texto base provisorio).

1. Guardamos lo que nos das: usuario, email, teléfono opcional, foto, bio y tus posts.
2. La contraseña se guarda con hash (Argon2); nunca en claro. La sesión viaja en cookie HttpOnly.
3. Usamos tus datos solo para que la app funcione (mostrar tu perfil, tus posts, tu caja en el mapa).
4. No vendemos tus datos. No hay rastreadores de terceros en esta versión.
5. Tu perfil público muestra solo foto, bio y atributos visibles; email y teléfono nunca son públicos.
6. Podés pedir la baja de tu cuenta; tus sesiones se revocan y tu caja se reserva 30 días.
7. Preguntas sobre tus datos: escribinos por el contacto publicado en security.txt.`;

const BODY_RULES = `Normas de la comunidad de Posta (texto base provisorio).

1. Tratá bien: nada de insultos, acoso, odio ni amenazas.
2. Nada ilegal: no publiques lo que la ley no permite (estafas, robos, contenido prohibido).
3. Publicá posta: sin spam, sin engaños, sin datos falsos a propósito.
4. Respetá lo ajeno: solo tu contenido, con permiso si es de otra persona.
5. Cuidá los datos: no publiques teléfonos, direcciones ni datos privados de terceros.
6. Si ves algo que rompe estas normas, reportalo desde la posta.
7. Romperlas puede llevar a quitar el contenido o suspender la cuenta.`;

/**
 * Documento legal versionado (clave, título y cuerpo).
 */
export type LegalDoc = {
	clave: 'terminos' | 'privacidad' | 'normas'; // WIRE: claves de doc en ruta/contenido, no renombrar.
	titulo: string; // WIRE: clave JSON de respuesta, no renombrar.
	cuerpo: string; // WIRE: clave JSON de respuesta, no renombrar.
}

/**
 * Los tres documentos legales base (términos, privacidad, normas).
 */
export const LEGAL_DOCS: LegalDoc[] = [
	{ clave: 'terminos', titulo: 'Términos de uso', cuerpo: BODY_TERMS },
	{ clave: 'privacidad', titulo: 'Política de privacidad', cuerpo: BODY_PRIVACY },
	{ clave: 'normas', titulo: 'Normas de la comunidad', cuerpo: BODY_RULES }
];

/**
 * Busca un documento legal por clave.
 * @param key Clave del documento (terminos|privacidad|normas).
 * @returns El documento o undefined si no existe.
 */
/** Símbolo exportado `legalDoc`. */
export const legalDoc = (key: LegalDoc['clave']): LegalDoc | undefined => {
	return LEGAL_DOCS.find((d) => d.clave === key);
}
