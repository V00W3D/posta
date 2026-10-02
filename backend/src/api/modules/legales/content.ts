// TYPE: Declarative/Data
// ROLE: Textos legales versionados únicos (términos, privacidad, normas).
// RESPONSIBILITY: Declarar versión, vigencia, aviso provisorio y cuerpos base.
// DEFINES: LEGALES_VERSION, LEGALES_VIGENCIA, LEGALES_AVISO, LEGALES (3 docs).
// Textos BASE simples provisorios pendientes de revisión profesional: el
// código NO inventa asesoría legal; el aviso viaja en cada respuesta.

export const LEGALES_VERSION = '1.0.0';
export const LEGALES_VIGENCIA = '2026-09-29';
export const LEGALES_AVISO =
	'Textos provisorios pendientes de revisión profesional: no constituyen asesoría legal.';

const CUERPO_TERMINOS = `Términos de uso de Posta (texto base provisorio).

1. Qué es Posta: una ciudad compartida donde cada persona publica postas desde su caja.
2. Tu cuenta es personal: cuidá tu contraseña y no prestes tu sesión.
3. Publicá lo tuyo con respeto: nada ilegal, nada que dañe a otras personas.
4. Lo que publicás sigue siendo tuyo; al publicarlo nos permitís mostrarlo en la app.
5. Podemos moderar o quitar contenido que rompa estas reglas o las Normas de la comunidad.
6. La cuenta es para mayores de 13 años (al registrarte lo declarás).
7. Podemos cambiar estos términos versionados; si cambian, te pedimos aceptar de nuevo al entrar.`;

const CUERPO_PRIVACIDAD = `Política de privacidad de Posta (texto base provisorio).

1. Guardamos lo que nos das: usuario, email, teléfono opcional, foto, bio y tus postas.
2. La contraseña se guarda con hash (Argon2); nunca en claro. La sesión viaja en cookie HttpOnly.
3. Usamos tus datos solo para que la app funcione (mostrar tu perfil, tus postas, tu caja en el mapa).
4. No vendemos tus datos. No hay rastreadores de terceros en esta versión.
5. Tu perfil público muestra solo foto, bio y atributos visibles; email y teléfono nunca son públicos.
6. Podés pedir la baja de tu cuenta; tus sesiones se revocan y tu caja se reserva 30 días.
7. Preguntas sobre tus datos: escribinos por el contacto publicado en security.txt.`;

const CUERPO_NORMAS = `Normas de la comunidad de Posta (texto base provisorio).

1. Tratá bien: nada de insultos, acoso, odio ni amenazas.
2. Nada ilegal: no publiques lo que la ley no permite (estafas, robos, contenido prohibido).
3. Publicá posta: sin spam, sin engaños, sin datos falsos a propósito.
4. Respetá lo ajeno: solo tu contenido, con permiso si es de otra persona.
5. Cuidá los datos: no publiques teléfonos, direcciones ni datos privados de terceros.
6. Si ves algo que rompe estas normas, reportalo desde la posta.
7. Romperlas puede llevar a quitar el contenido o suspender la cuenta.`;

export interface DocLegal {
	clave: 'terminos' | 'privacidad' | 'normas';
	titulo: string;
	cuerpo: string;
}

export const LEGALES: DocLegal[] = [
	{ clave: 'terminos', titulo: 'Términos de uso', cuerpo: CUERPO_TERMINOS },
	{ clave: 'privacidad', titulo: 'Política de privacidad', cuerpo: CUERPO_PRIVACIDAD },
	{ clave: 'normas', titulo: 'Normas de la comunidad', cuerpo: CUERPO_NORMAS }
];

export function docLegal(clave: DocLegal['clave']): DocLegal | undefined {
	return LEGALES.find((d) => d.clave === clave);
}
