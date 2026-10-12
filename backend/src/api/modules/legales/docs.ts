// TYPE: Functional
// ROLE: Versioned legal texts and public doc factory.
// RESPONSIBILITY: Terms/privacy/rules texts, public docs and acceptance.
// DEFINES: ver marcadores por bloque.
import { LEGAL_EFFECTIVE_DATE, LEGAL_NOTICE, LEGAL_VERSION, legalDoc, type LegalDoc } from './content.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { nowDate } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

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

// ── get-privacy.ts:  Endpoint GET /legales/privacidad (public legal doc). ──
const { Contract: GetPrivacyContract, app: getPrivacy } = makeLegalDoc({
	slug: 'privacidad',
	path: '/legales/privacidad',
	summary: 'Serve the versioned privacy policy.',
	sample: 'privacy doc',
	sampleText: 'Política de privacidad'
});

export { GetPrivacyContract, getPrivacy };

// ── get-rules.ts:  Endpoint GET /legales/normas (public legal doc). ──
const { Contract: GetRulesContract, app: getRules } = makeLegalDoc({
	slug: 'normas',
	path: '/legales/normas',
	summary: 'Serve the versioned community rules.',
	sample: 'community rules doc',
	sampleText: 'Normas de la comunidad'
});

export { GetRulesContract, getRules };

// ── get-terms.ts:  Endpoint GET /legales/terminos (public legal doc). ──
const { Contract: GetTermsContract, app: getTerms } = makeLegalDoc({
	slug: 'terminos',
	path: '/legales/terminos',
	summary: 'Serve the versioned terms of use.',
	sample: 'terms doc',
	sampleText: 'Términos de uso'
});

export { GetTermsContract, getTerms };

// ── accept-terms.ts:  Endpoint POST /me/aceptaciones (saves the current terms acceptance). ──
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
	path: '/me/aceptaciones',
	method: 'POST',
	summary: 'Accept the current terms version for the session user.',
	tags: ['legales'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: AcceptTermsBody }],
	O: AcceptTermsOutput,
	outcomes: { 201: 'Aceptados' },
	examples: [
		{
			title: 'acceptance',
			sends: { acepta_terminos: true, mayor_13: true },
			answers: { aceptado: true, version: '1.0.0' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /me/aceptaciones.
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
