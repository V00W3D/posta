// TYPE: Functional
// ROLE: Post style.
// RESPONSIBILITY: Normalize borde/intensidad/textura/fuente/tinta with 400.
// Split from api/modules/posts (ex common.ts).


import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, RESPONSE_TYPES, isResponseType, isCategoryVerb, isResponseAmount, type ResponseType, type ReportStatus, type ReportReason, type ReportObject } from '../../../contracts/index.ts';
import { categories, templates, postItems, postMessages, postViews, posts } from '../../../schema/posts.ts';
import { groups } from '../../../schema/groups.ts';
import { messageReactions, postInteractions, type InteractionType } from '../../../schema/social.ts';
import { reports } from '../../../schema/moderation.ts';
import { roles, userAttributes, users } from '../../../schema/auth.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../../../api/modules/social/index.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// ---- estilo (era services/estilo.ts) ----


// Normaliza el posta con defaults; fuera de lista es 400.
/**
 * Normaliza el estilo del posta con defaults (borde, intensidad, textura, fuente, tinta).
 * @param v Valor crudo a normalizar.
 * @returns Estilo normalizado.
 * @throws HTTPException 400 si algún campo está fuera de lista.
 */
/** Símbolo exportado `normalizeStyle`. */
export const normalizeStyle = (v: unknown): Record<string, unknown> => {
	const badField = (c: string): HTTPException =>
		new HTTPException(400, { message: 'Datos inválidos: ' + `estilo.${c} inválido` });
	const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
	const get = (k: string): string | undefined =>
		typeof o[k] === 'string' ? (o[k] as string) : undefined;
	const borde = get('borde') ?? 'recto';
	if (!['recto', 'spikes', 'waves', 'torn'].includes(borde))
		throw badField('borde: vale recto, spikes, waves o torn');
	const intensidad = typeof o['intensidad'] === 'number' ? (o['intensidad'] as number) : 1;
	if (![1, 2, 3].includes(intensidad)) throw badField('intensidad: vale 1, 2 o 3');
	const textura = get('textura') ?? 'papel';
	if (!['papel', 'kraft', 'cuadriculado'].includes(textura))
		throw badField('textura: vale papel, kraft o cuadriculado');
	const fuente = get('fuente') ?? 'texto';
	if (!['display', 'texto', 'mono'].includes(fuente))
		throw badField('fuente: vale display, texto o mono');
	const tinta = get('tinta') ?? 'auto';
	if (!['auto', 'marfil', 'arena', 'celeste', 'menta', 'rosa', 'lila'].includes(tinta)) {
		throw badField('tinta: vale auto, marfil, arena, celeste, menta, rosa o lila');
	}
	return { borde, intensidad, textura, fuente, tinta };
}

