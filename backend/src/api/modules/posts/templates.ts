// TYPE: Functional
// ROLE: Templates.
// RESPONSIBILITY: Schema per channel and template view.
// Split from api/modules/posts (ex common.ts).


import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, RESPONSE_TYPES, isResponseType, isCanalVerb, isResponseAmount, type ResponseType, type ReportStatus, type ReportReason, type ReportObject } from '../../../contracts/index.ts';
import { postItems, postMessages, postViews, posts } from '../../../schema/posts.ts';
import { CANAL_TEMPLATES, isCanal } from '../../../contracts/canales.ts';
import { groups } from '../../../schema/groups.ts';
import { messageReactions, postInteractions, type InteractionType } from '../../../schema/social.ts';
import { reports } from '../../../schema/moderation.ts';
import { roles, userAttributes, users } from '../../../schema/auth.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../../../api/modules/social/index.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

/**
 * Esquema de plantilla de un canal (renglones con kind, key y required).
 * @param canal Slug de canal.
 * @returns Esquema (vacío si no hay plantilla).
 * @throws HTTPException 500 si el esquema guardado está corrupto.
 */
/** Símbolo exportado `templateSchemaOf`. */
export const templateSchemaOf = async (
	canal: string
): Promise<Array<{ kind: string; key: string; required: boolean }>> => {
	return isCanal(canal) ? CANAL_TEMPLATES[canal] : [];
};


/**
 * Plantilla de un canal (canal + esquema parseado).
 * @param slug Slug de canal.
 * @returns Canal y esquema.
 * @throws HTTPException 404 si no existe o está inactiva.
 */
/** Símbolo exportado `viewTemplate`. */
export const viewTemplate = async (canal: string): Promise<{ canal: string; esquema: unknown }> => {
	if (!isCanal(canal)) throw new HTTPException(404, { message: 'No encontrado' });
	return { canal, esquema: await templateSchemaOf(canal) };
}

