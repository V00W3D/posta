// TYPE: Functional
// ROLE: Templates.
// RESPONSIBILITY: Schema per category and template view.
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

/**
 * Esquema de plantilla de una categoría (renglones con kind, key y required).
 * @param categoria Slug de categoría.
 * @returns Esquema (vacío si no hay plantilla).
 * @throws HTTPException 500 si el esquema guardado está corrupto.
 */
/** Símbolo exportado `templateSchemaOf`. */
export const templateSchemaOf = async (
	categoria: string
): Promise<Array<{ kind: string; key: string; required: boolean }>> => {
	const rows = await orm()
		.select({ esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema') })
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(eq(categories.slug, categoria))
		.limit(1);
	const r = rows[0];
	if (!r) return [];
	try {
		const v = JSON.parse(r.esquema);
		return Array.isArray(v) ? v : [];
	} catch {
		throw new HTTPException(500, { message: 'Error interno del servidor' });
	}
}


/**
 * Plantilla de una categoría (categoría + esquema parseado).
 * @param slug Slug de categoría.
 * @returns Categoría y esquema.
 * @throws HTTPException 404 si no existe o está inactiva.
 */
/** Símbolo exportado `viewTemplate`. */
export const viewTemplate = async (slug: string): Promise<{ categoria: string; esquema: unknown }> => {
	const rows = await orm()
		.select({
			categoria: categories.slug,
			esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema')
		})
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(and(eq(categories.slug, slug), eq(categories.active, true)))
		.limit(1);
	const r = rows[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}

