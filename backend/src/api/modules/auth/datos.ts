// TYPE: Functional
// ROLE: Ficha privada de la cuenta: mis datos, todos editables menos la clave.
// RESPONSIBILITY: Leer y escribir identidad (usuario, nombres, sexo), foto y bio.
// DEFINES: ver marcadores por bloque.
import { SexSchema, UsernameSchema, checkBio } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { sexes, userNames, users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { and, eq, ne } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { checkNames, namesOf, photoDef, runSaveField } from '../world/profile.ts';

/** Guard: la sesión ya está resuelta cuando el handler corre. */
const yo = (ctx: { user?: { userId: string } | null }): string => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return ctx.user.userId;
};

// ── datos.ts:  GET /me/datos (todos los campos, sin la clave). ──
/** Contrato: la ficha completa de mi cuenta. */
export const FichaCuentaContract = {
	path: '/me/datos',
	method: 'GET',
	summary: 'Every field of my account except the password.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({}),
	examples: [{ title: 'ficha', answers: { username: 'juan', sexo: 'masculino' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /me/datos.
 * Mount it with `app.route('/', leerFicha)`.
 */
const leerDatos = async (id: string): Promise<Record<string, unknown>> => {
	const [fila] = await orm()
		.select({
			username: users.username,
			email: users.email,
			emailVerificado: users.vemail,
			tipoCuenta: users.tipoCuenta,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			alta: users.createdAt,
			visibilidad: users.visibilidad,
			sexo: sexes.name
		})
		.from(users)
		.leftJoin(sexes, eq(sexes.id, users.sexId))
		.where(eq(users.id, id))
		.limit(1);
	if (!fila) throw new HTTPException(404, { message: 'No encontrado' });
	const nombres = await namesOf(id);
	return {
		username: fila.username,
		email: fila.email,
		email_verificado: fila.emailVerificado != null,
		tipo_cuenta: fila.tipoCuenta,
		foto_url: fila.fotoUrl,
		bio: fila.bio,
		alta: fila.alta,
		visibilidad: fila.visibilidad,
		sexo: fila.sexo,
		nombres
	};
};

/**
 * Ready Hono app answering GET /me/datos.
 * Mount it with `app.route('/', leerFicha)`.
 */
export const leerFicha = defineEndpoint(FichaCuentaContract, async (ctx) => leerDatos(yo(ctx)));

// ── datos.ts:  PATCH /me/datos (identidad, foto y bio). ──
/** Cuerpo: cada campo es opcional; lo que no viene no se toca. */
const DatosBody = v.object({
	username: v.optional(v.unknown()),
	sexo: v.optional(v.unknown()),
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown()),
	bio: v.optional(v.unknown()),
	foto_url: v.optional(v.unknown())
});

/** Contrato: edita mi identidad; los nombres van siempre los tres juntos. */
export const GuardarDatosContract = {
	path: '/me/datos',
	method: 'PATCH',
	summary: 'Edit my username, sex, names, photo and bio.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: DatosBody }],
	O: v.looseObject({}),
	examples: [{ title: 'cambia el usuario', sends: { username: 'juan_perez' }, answers: { username: 'juan_perez' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/datos.
 * Mount it with `app.route('/', guardarDatos)`.
 */
export const guardarDatos = defineEndpoint(GuardarDatosContract, async (ctx) => {
	const id = yo(ctx);
	const raw = ctx.body as Record<string, unknown>;
	const toca = (k: string): boolean => k in raw;

	if (!['username', 'sexo', 'first_name', 'middle_names', 'last_names', 'bio', 'foto_url'].some(toca)) {
		throw new HTTPException(400, { message: 'Datos inválidos: cuerpo: no hay nada que cambiar' });
	}

	if (toca('username')) {
		const nombre = String(raw['username'] ?? '').trim().toLowerCase();
		const parsed = v.safeParse(UsernameSchema, nombre);
		if (!parsed.success) throw new HTTPException(400, { message: 'Datos inválidos: username no es válido' });
		const [repetido] = await orm()
			.select({ id: users.id })
			.from(users)
			.where(and(eq(users.username, nombre), ne(users.id, id)))
			.limit(1);
		if (repetido) throw new HTTPException(409, { message: 'Ese usuario ya está tomado' });
		await orm().update(users).set({ username: nombre }).where(eq(users.id, id));
	}

	if (toca('sexo')) {
		const parsed = v.safeParse(SexSchema, String(raw['sexo'] ?? ''));
		if (!parsed.success) throw new HTTPException(400, { message: 'Datos inválidos: sexo no es válido' });
		const [catalogo] = await orm()
			.select({ id: sexes.id })
			.from(sexes)
			.where(eq(sexes.name, parsed.output))
			.limit(1);
		if (!catalogo) throw new HTTPException(400, { message: 'Datos inválidos: sexo no es válido' });
		await orm().update(users).set({ sexId: catalogo.id }).where(eq(users.id, id));
	}

	if (toca('first_name') || toca('middle_names') || toca('last_names')) {
		if (!(toca('first_name') && toca('middle_names') && toca('last_names'))) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: nombres: first_name, middle_names y last_names van juntos'
			});
		}
		const n = checkNames(raw);
		await orm().delete(userNames).where(eq(userNames.userId, id));
		const filas = [
			{ userId: id, kind: 'first', name: n.first, position: 1 },
			...n.middles.map((name, i) => ({ userId: id, kind: 'additional', name, position: i + 2 })),
			...n.lasts.map((name, i) => ({ userId: id, kind: 'last', name, position: i + 1 }))
		];
		await orm().insert(userNames).values(filas);
	}

	if (toca('bio')) {
		const bio = checkBio(raw['bio']);
		await orm().update(users).set({ bio }).where(eq(users.id, id));
	}

	if (toca('foto_url')) {
		await runSaveField(id, photoDef, raw['foto_url']);
	}

	return leerDatos(id);
});
