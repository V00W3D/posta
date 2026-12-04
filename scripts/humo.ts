// TYPE: Functional
// ROLE: Prueba de humo end-to-end contra una instancia viva de la API.
// RESPONSIBILITY: Recorrer el flujo real (publicar, comentar, reaccionar,
//   seguir, guardar, grupo, moderar) y verificar que los bordes rechacen lo
//   que deben rechazar. Un 2xx donde se espera un error es una falla.
// MAIN OPERATION: bun scripts/humo.ts  (requiere backend en :8081 con datos demo)
// DEFINES: nada (solo uso CLI).

const API = process.env.HUMO_API ?? 'http://127.0.0.1:8081';
const ORIGEN = process.env.HUMO_ORIGEN ?? 'http://localhost:1420';

type Sesion = { cookie: string; nombre: string };

let fallos = 0;
let pasos = 0;

const ok = (nombre: string, detalle = ''): void => {
	pasos += 1;
	console.log(`  ok   ${nombre}${detalle ? ` — ${detalle}` : ''}`);
};
const falla = (nombre: string, detalle: string): void => {
	fallos += 1;
	pasos += 1;
	console.log(`  FALLA ${nombre} — ${detalle}`);
};

/** Envía una petición y devuelve status + cuerpo decodificado. */
const pedir = async (
	sesion: Sesion | null,
	metodo: string,
	ruta: string,
	cuerpo?: unknown
): Promise<{ status: number; cuerpo: any; texto: string }> => {
	const r = await fetch(API + ruta, {
		method: metodo,
		headers: {
			'Content-Type': 'application/json',
			Origin: ORIGEN,
			...(sesion ? { Cookie: sesion.cookie } : {})
		},
		body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
	});
	const texto = await r.text();
	let decodificado: any = null;
	try {
		decodificado = texto ? JSON.parse(texto) : null;
	} catch {
		decodificado = null;
	}
	return { status: r.status, cuerpo: decodificado, texto };
};

/** Paso del flujo: exige 2xx y devuelve el cuerpo. */
const exige = async (
	nombre: string,
	fn: () => Promise<{ status: number; cuerpo: any; texto: string }>
): Promise<any> => {
	const r = await fn();
	if (r.status >= 200 && r.status < 300) {
		ok(nombre, `→ ${r.status}`);
		return r.cuerpo;
	}
	falla(nombre, `→ ${r.status} ${r.texto.slice(0, 110)}`);
	return null;
};

/** Paso de borde: exige el status de rechazo esperado. */
const rechaza = async (
	nombre: string,
	esperado: number | number[],
	fn: () => Promise<{ status: number; cuerpo: any; texto: string }>
): Promise<void> => {
	const r = await fn();
	const validos = Array.isArray(esperado) ? esperado : [esperado];
	if (validos.includes(r.status)) ok(`${nombre} (${r.status})`);
	else falla(nombre, `→ ${r.status}, esperaba ${validos.join('|')} ${r.texto.slice(0, 90)}`);
};

const cookieDe = async (identificador: string, clave: string): Promise<Sesion | null> => {
	const r = await fetch(API + '/sesiones', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Origin: ORIGEN },
		body: JSON.stringify({ identifier: identificador, password: clave })
	});
	if (!r.ok) {
		falla(`login ${identificador}`, `→ ${r.status}`);
		return null;
	}
	return { cookie: (r.headers.get('set-cookie') ?? '').split(';')[0]!, nombre: identificador.split('@')[0]! };
};

const TEXTO = [
	{ id: 'a1', type: 'heading', data: { text: 'Publicación de la prueba de humo' } },
	{ id: 'a2', type: 'text', data: { spans: [{ text: 'Contenido generado por scripts/humo.ts.' }] } }
];

const admin = await cookieDe('admin@posta.local', process.env.HUMO_CLAVE_ADMIN ?? 'Admin1234!');
const vecino = await cookieDe('anonimo@posta.local', process.env.HUMO_CLAVE_VECINO ?? 'Anonimo1234!');
if (!admin || !vecino) {
	console.log('\nNo se pudo iniciar sesión: revisá los datos demo (SEED_DEMO_USERS=1).');
	process.exit(1);
}

console.log('Flujo completo');
const posta = await exige('publicar en global', () => pedir(vecino, 'POST', '/postas', { canal: 'global', doc: TEXTO }));
const postaId: string | null = posta?.id ?? null;

if (postaId) {
	await exige('comentar la posta', () => pedir(vecino, 'POST', `/postas/${postaId}/comentarios`, { cuerpo: 'Comentario de la prueba' }));
	await exige('reaccionar con corazón', () => pedir(vecino, 'PUT', `/postas/${postaId}/reacciones/${encodeURIComponent('❤️')}`));
	await exige('guardar la posta', () => pedir(vecino, 'PUT', `/me/guardados/${postaId}`));
	await exige('aparece en el tablero', async () => {
		const r = await pedir(admin, 'GET', '/postas?limit=50');
		return r.cuerpo?.some?.((p: { id: string }) => p.id === postaId)
			? { status: 200, cuerpo: null, texto: '' }
			: { status: 404, cuerpo: null, texto: 'no está en el tablero' };
	});
}

await exige('seguir a otro usuario', () => pedir(vecino, 'PUT', '/me/seguidos/admin'));
await exige('el seguido recibe aviso', async () => {
	const r = await pedir(admin, 'GET', '/notificaciones');
	return r.status === 200 && Array.isArray(r.cuerpo) && r.cuerpo.length > 0
		? r
		: { ...r, status: 404, texto: 'sin notificaciones' };
});

const slug = `humo-${Date.now()}`;
await exige('crear un grupo', () => pedir(admin, 'POST', '/grupos', { slug, nombre: 'Grupo de humo' }));
await exige('unirse al grupo', () => pedir(vecino, 'PUT', `/grupos/${slug}/miembros/anonimo`, {}));
await exige('el grupo lista su gente', () => pedir(admin, 'GET', `/grupos/${slug}/miembros`));

if (postaId) {
	await exige('admin reporta la posta del vecino', () =>
		pedir(admin, 'POST', '/reportes/objetos', { objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
	);
	await rechaza('reportar lo propio', 400, () =>
		pedir(vecino, 'POST', '/reportes/objetos', { objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
	);
}
console.log('\nBordes (todo esto debe rechazarse)');
const doc = [{ id: 'a1', type: 'text', data: { spans: [{ text: 'x' }] } }];
const sinSesion = null;
await rechaza('publicar sin sesión', 401, () => pedir(sinSesion, 'POST', '/postas', { canal: 'global', doc }));
await rechaza('publicar con documento vacío', 400, () => pedir(admin, 'POST', '/postas', { canal: 'global', doc: [] }));
await rechaza('publicar en canal inexistente', 400, () => pedir(admin, 'POST', '/postas', { canal: 'inventado', doc }));
await rechaza('mercado sin precio', 400, () => pedir(admin, 'POST', '/postas', { canal: 'mercado', doc }));
await rechaza('comentar una posta inexistente', 404, () =>
	pedir(admin, 'POST', '/postas/00000000-0000-0000-0000-000000000000/comentarios', { cuerpo: 'hola' })
);
await rechaza('reacción con emoji inválido', 400, () =>
	pedir(admin, 'PUT', `/postas/${postaId ?? '00000000-0000-0000-0000-000000000000'}/reacciones/no-es-emoji`)
);
await rechaza('seguirse a sí mismo', 400, () => pedir(admin, 'PUT', '/me/seguidos/admin'));
await rechaza('seguir a quien no existe', 404, () => pedir(admin, 'PUT', '/me/seguidos/nadie-existe-9999'));
await rechaza('rol inválido', 400, () =>
	pedir(admin, 'PATCH', '/admin/usuarios/00000000-0000-0000-0000-000000000000/rol', { role: 'dios' })
);
await rechaza('panel admin sin sesión', 401, () => pedir(sinSesion, 'GET', '/admin/usuarios'));
await rechaza('panel admin con usuario común', 403, () => pedir(vecino, 'GET', '/admin/usuarios'));
await rechaza('buscar grupos sin término', 400, () => pedir(admin, 'GET', '/grupos'));

const intentos: number[] = [];
for (let i = 0; i < 7; i += 1) {
	// Identidad descartable: si usara una cuenta real, la prueba dejaría a esa
	// cuenta bloqueada para el resto de la demostración.
	intentos.push(
		(await pedir(null, 'POST', '/sesiones', { identifier: 'limite-de-humo@posta.local', password: 'clave-mala' })).status
	);
}
await exige('cerrar sesión', () => pedir(vecino, 'DELETE', '/sesiones/actual'));

if (intentos.includes(429)) ok(`el login repetido se corta (${intentos.at(-1)})`);
else falla('el login repetido nunca se corta', intentos.join(','));

// El cupo es por identificador: el bloqueo de una cuenta no puede dejar afuera
// a las demás (pasaba cuando no hay proxy y todas las IP valen "unknown").
await exige('otra cuenta sigue pudiendo entrar tras el bloqueo', () =>
	pedir(null, 'POST', '/sesiones', { identifier: 'admin@posta.local', password: process.env.HUMO_CLAVE_ADMIN ?? 'Admin1234!' })
);

console.log(fallos === 0 ? `\nHUMO OK — ${pasos} comprobaciones` : `\nFALLOS: ${fallos} de ${pasos}`);
process.exitCode = fallos === 0 ? 0 : 1;

export {};
