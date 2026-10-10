// TYPE: Functional
// ROLE: Versioned legal texts and public doc factory.
// RESPONSIBILITY: Terms/privacy/rules texts, public docs and acceptance.
// DEFINES: ver marcadores por bloque.
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { nowDate } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── content.ts:  Textos legales versionados únicos (términos, privacidad, normas). ──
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

// ── make-legal-doc.ts:  Fábrica de docs legales públicos (privacidad, términos, reglas). ──
/** Un documento legal versionado según el GET. */
const LegalDocOutput = v.object({
	version: v.string(),
	vigencia: v.string(),
	aviso: v.string(),
	titulo: v.string(),
	cuerpo: v.string()
});

type LegalDocSpec = {
	slug: 'privacidad' | 'terminos' | 'normas';
	path: string;
	summary: string;
	sample: string;
	sampleText: string;
};

/** Arma contrato + app de un doc legal público (spec: slug, ruta, textos). */
export const makeLegalDoc = (spec: LegalDocSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'GET',
		summary: spec.summary,
		tags: ['legales'],
		guards: [],
		I: [],
		O: LegalDocOutput,
		cache: 'public, max-age=300',
		outcomes: { 200: 'OK' },
		examples: [
			{
				title: spec.sample,
				answers: {
					version: '1.0.0',
					vigencia: '2026-09-29',
					aviso: 'provisorio',
					titulo: spec.sampleText,
					cuerpo: '...'
				},
			}
		]
	};
	const app = defineEndpoint(Contract, async () => {
		// Contenido versionado único: la única fuente de verdad del texto legal.
		const doc = legalDoc(spec.slug)!;
		return {
			version: LEGAL_VERSION,
			vigencia: LEGAL_EFFECTIVE_DATE,
			aviso: LEGAL_NOTICE,
			titulo: doc.titulo,
			cuerpo: doc.cuerpo
		};
	});
	return { Contract, app };
};

// ── get-privacy.ts:  Endpoint GET /privacidad (public legal doc). ──
const { Contract: GetPrivacyContract, app: getPrivacy } = makeLegalDoc({
	slug: 'privacidad',
	path: '/privacidad',
	summary: 'Serve the versioned privacy policy.',
	sample: 'privacy doc',
	sampleText: 'Política de privacidad'
});

export { GetPrivacyContract, getPrivacy };

// ── get-rules.ts:  Endpoint GET /normas (public legal doc). ──
const { Contract: GetRulesContract, app: getRules } = makeLegalDoc({
	slug: 'normas',
	path: '/normas',
	summary: 'Serve the versioned community rules.',
	sample: 'community rules doc',
	sampleText: 'Normas de la comunidad'
});

export { GetRulesContract, getRules };

// ── get-terms.ts:  Endpoint GET /terminos (public legal doc). ──
const { Contract: GetTermsContract, app: getTerms } = makeLegalDoc({
	slug: 'terminos',
	path: '/terminos',
	summary: 'Serve the versioned terms of use.',
	sample: 'terms doc',
	sampleText: 'Términos de uso'
});

export { GetTermsContract, getTerms };

// ── accept-terms.ts:  Endpoint POST /me/terminos (saves the current terms acceptance). ──
/** Both checkboxes must arrive as true: partial acceptance is rejected. */
const AcceptTermsBody = v.object({
	acepta_terminos: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'acepta_terminos: tenés que aceptar los términos')
	),
	mayor_13: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'mayor_13: tenés que declarar que tenés 13 años o más')
	)
});

/** Confirmation of the stamped version. */
const AcceptTermsOutput = v.object({ aceptado: v.boolean(), version: v.string() });

/**
 * The contract removes all doubt: session write (origin + session), strict
 * body with both checkboxes, answers the stamped version, only 200 or 4xx.
 */
export const AcceptTermsContract = {
	path: '/me/terminos',
	method: 'POST',
	summary: 'Accept the current terms version for the session user.',
	tags: ['legales'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: AcceptTermsBody }],
	O: AcceptTermsOutput,
	outcomes: { 200: 'Aceptados' },
	examples: [
		{
			title: 'acceptance',
			sends: { acepta_terminos: true, mayor_13: true },
			answers: { aceptado: true, version: '1.0.0' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /me/terminos.
 * Mount it with `app.route('/', acceptTerms)`.
 */
export const acceptTerms = defineEndpoint(AcceptTermsContract, async (ctx) => {
	// El guard de sesión ya corrió: sin llamador esta línea nunca se ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Drizzle nativo: sella versión vigente + fecha sobre el usuario de la sesión.
	await orm()
		.update(users)
		.set({ termsVersion: LEGAL_VERSION, termsAt: nowDate() })
		.where(eq(users.id, ctx.user.userId));
	return { aceptado: true, version: LEGAL_VERSION };
});
