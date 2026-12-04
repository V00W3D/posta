// TYPE: Functional
// ROLE: Siembra de datos de demostración para la defensa del TFI.
// RESPONSIBILITY: Crear personas, postas por canal, reacciones, comentarios y un grupo,
//                 todo por la API real para que los datos respeten las reglas.
// MAIN OPERATION: main() recorre las altas y reporta éxito o falla de cada una.
// Uso: API=http://127.0.0.1:8093 bun scripts/demo-tfi.ts <correo-base>

/** Base de la API a sembrar. */
const API = process.env.API ?? 'http://127.0.0.1:8093';
/** Correo del dueño: las altas van a alias +demo. */
const BASE = process.argv[2] ?? 'v00w3d@gmail.com';

type Vecino = { alias: string; nombre: string; apellidos: string[]; sexo: string };

const PERSONAS: Vecino[] = [
	{ alias: 'maria_lopez', nombre: 'María', apellidos: ['López'], sexo: 'femenino' },
	{ alias: 'juan_perez', nombre: 'Juan', apellidos: ['Pérez'], sexo: 'masculino' },
	{ alias: 'lucia_gomez', nombre: 'Lucía', apellidos: ['Gómez', 'Ríos'], sexo: 'femenino' },
	{ alias: 'diego_rodriguez', nombre: 'Diego', apellidos: ['Rodríguez'], sexo: 'masculino' },
	{ alias: 'sofia_martinez', nombre: 'Sofía', apellidos: ['Martínez'], sexo: 'femenino' },
	{ alias: 'martin_ruiz', nombre: 'Martín', apellidos: ['Ruiz', 'Albornoz'], sexo: 'masculino' }
];

/** Clave única para todas las cuentas de demostración. */
const CLAVE = 'Demo#2026posta';

/** Resultado de una llamada: código y cuerpo. */
type Res = { status: number; body: unknown };

const llamar = async (ruta: string, init: RequestInit = {}, sid?: string): Promise<Res> => {
	const headers: Record<string, string> = {
		'content-type': 'application/json',
		origin: API,
		...(init.headers as Record<string, string> | undefined)
	};
	if (sid) headers.cookie = `posta_sid=${sid}`;
	const res = await fetch(`${API}${ruta}`, { ...init, headers });
	const texto = await res.text();
	let body: unknown = texto;
	try {
		body = JSON.parse(texto);
	} catch {
		/* texto plano */
	}
	const set = res.headers.get('set-cookie') ?? '';
	const m = set.match(/posta_sid=([^;]+)/);
	return { status: res.status, body, sid: m?.[1] } as Res & { sid?: string };
};

/** Cookie de sesión que devuelve el alta o el login. */
const sidDe = (r: Res): string | undefined => (r as Res & { sid?: string }).sid;

const alta = async (p: Vecino): Promise<string | undefined> => {
	const r = await llamar('/usuarios', {
		method: 'POST',
		body: JSON.stringify({
			username: p.alias,
			email: `${BASE.split('@')[0]}+${p.alias}@${BASE.split('@')[1]}`,
			password: CLAVE,
			first_name: p.nombre,
			last_names: p.apellidos,
			sex: p.sexo,
			acepta_terminos: true,
			mayor_13: true
		})
	});
	if (r.status === 201) return sidDe(r);
	if (r.status === 409) {
		const l = await llamar('/sesiones', {
			method: 'POST',
			body: JSON.stringify({ identifier: p.alias, password: CLAVE })
		});
		return l.status === 201 ? sidDe(l) : undefined;
	}
	console.error(`  alta ${p.alias}: ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
	return undefined;
};

/** Bloque de documento con título, un párrafo y, si hay, la imagen. */
const doc = (titulo: string, texto: string, imagen?: string) => {
	const bloques: Array<Record<string, unknown>> = [
		{ id: 'a1', type: 'heading', data: { text: titulo } },
		{ id: 'a2', type: 'text', data: { spans: [{ text: texto }] } }
	];
	if (imagen) bloques.push({ id: 'a3', type: 'image', data: { url: imagen } });
	return bloques;
};

/** Genera un PNG real (800x600) para las publicaciones de mercado. */
const prepararImagen = async (): Promise<Uint8Array> => {
	const sharp = (await import('sharp')).default;
	return sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 120, g: 90, b: 200 } } })
		.png()
		.toBuffer();
};

/** Sube la imagen de las publicaciones de mercado y devuelve su URL. */
const subirImagen = async (sid: string): Promise<string | undefined> => {
	const forma = new FormData();
	forma.append('archivo', new Blob([await prepararImagen()], { type: 'image/png' }), 'imagen.png');
	const res = await fetch(`${API}/medios`, { method: 'POST', headers: { origin: API, cookie: `posta_sid=${sid}` }, body: forma });
	const body = (await res.json().catch(() => ({}))) as { url?: string };
	if (!body.url) console.error(`  media: ${res.status} ${JSON.stringify(body).slice(0, 120)}`);
	return body.url;
};

type Semilla = {
	autor: string;
	canal: string;
	titulo: string;
	texto: string;
	items?: Array<{ kind: string; label?: string; data?: unknown }>;
};

const SEMILLAS: Semilla[] = [
	{ autor: 'maria_lopez', canal: 'general', titulo: 'Feria de artesanos el sábado', texto: 'En la plaza principal desde las 10. Hay puestos de cerámica y tejidos.' },
	{ autor: 'juan_perez', canal: 'general', titulo: 'Corte de agua en el barrio norte', texto: 'Avisaron que vuelve a las 18. Guarden un poco por las dudas.' },
	{ autor: 'lucia_gomez', canal: 'general', titulo: 'Clases de apoyo gratis', texto: 'Doy matemática y física los martes en la biblioteca, sin costo.' },
	{ autor: 'diego_rodriguez', canal: 'mercado', titulo: 'Vendo bicicleta rodado 26', texto: 'Usada, buen estado, cambios andando. Se puede probar.', items: [{ kind: 'attribute', label: 'precio', data: { key: 'precio', value: '95000' } }, { kind: 'attribute', label: 'moneda', data: { key: 'moneda', value: 'ARS' } }, { kind: 'attribute', label: 'operacion', data: { key: 'operacion', value: 'venta' } }] },
	{ autor: 'sofia_martinez', canal: 'mercado', titulo: 'Busco heladera usada', texto: 'Que enfríe bien, no importa el modelo. Pago en efectivo.', items: [{ kind: 'attribute', label: 'precio', data: { key: 'precio', value: '150000' } }, { kind: 'attribute', label: 'operacion', data: { key: 'operacion', value: 'compra' } }] },
	{ autor: 'martin_ruiz', canal: 'mercado', titulo: 'Electricista a domicilio', texto: 'Instalaciones y urgencias. Presupuesto sin cargo.', items: [{ kind: 'attribute', label: 'precio', data: { key: 'precio', value: '12000' } }, { kind: 'attribute', label: 'operacion', data: { key: 'operacion', value: 'servicio' } }] },
	{ autor: 'maria_lopez', canal: 'eventos', titulo: 'Peña folclórica del domingo', texto: 'Grupos en vivo y empanadas. Entrada libre, desde las 19.', items: [{ kind: 'date', label: 'fecha', data: { key: 'fecha', start: '2026-12-14' } }, { kind: 'attribute', label: 'lugar', data: { key: 'lugar', value: 'Club Central' } }] },
	{ autor: 'juan_perez', canal: 'eventos', titulo: 'Carrera del barrio 5K', texto: 'Inscripción abierta hasta el viernes. Sale de la plaza.', items: [{ kind: 'date', label: 'fecha', data: { key: 'fecha', start: '2026-12-20' } }, { kind: 'attribute', label: 'lugar', data: { key: 'lugar', value: 'Plaza principal' } }] },
	{ autor: 'lucia_gomez', canal: 'eventos', titulo: 'Taller de huerta en casa', texto: 'Tres encuentros, se lleva semillas y tierra preparada.', items: [{ kind: 'date', label: 'fecha', data: { key: 'fecha', start: '2026-12-18' } }] },
	{ autor: 'juan_perez', canal: 'global', titulo: 'Aviso del barrio', texto: 'Este canal es el muro abierto: cualquier vecino publica lo que quiera contar.' },
	{ autor: 'maria_lopez', canal: 'global', titulo: 'Se perdió un gato en la zona del parque', texto: 'Es gris con una mancha blanca en el pecho. Si lo ven, avisen por acá.' },
	{ autor: 'lucia_gomez', canal: 'global', titulo: 'Juntada para limpiar la plaza', texto: 'Sábado a la mañana, llevamos bolsas y guantes. Después hay almuerzo compartido.' },
	{ autor: 'sofia_martinez', canal: 'global', titulo: 'Cortaron la luz en la calle San Juan', texto: 'Desde las 9 sin servicio. La cooperativa dice que vuelve a la tarde.' },
	{ autor: 'admin', canal: 'sistema', titulo: 'Bienvenido a Posta', texto: 'Estas publicaciones las hace la administración de la red.' }
];

/** Publica una posta y devuelve su id. */
const publicar = async (
	s: Semilla,
	sids: Map<string, string>,
	imagen?: string
): Promise<string | undefined> => {
	const sid = sids.get(s.autor);
	if (!sid) return undefined;
	const r = await llamar(
		'/postas',
		{
			method: 'POST',
			body: JSON.stringify({
				canal: s.canal,
				doc: doc(s.titulo, s.texto, s.canal === 'mercado' ? imagen : undefined),
				items: s.items ?? []
			})
		},
		sid
	);
	const id = (r.body as { id?: string }).id;
	if (!id) console.error(`  posta ${s.titulo}: ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
	return id;
};

const main = async (): Promise<void> => {
	console.log(`sembrando en ${API}`);
	const sids = new Map<string, string>();
	for (const p of PERSONAS) {
		const sid = await alta(p);
		if (sid) sids.set(p.alias, sid);
		console.log(`  ${p.alias}: ${sid ? 'sesión' : 'sin sesión'}`);
	}
	const admin = await llamar('/sesiones', { method: 'POST', body: JSON.stringify({ identifier: 'admin', password: 'Admin1234!' }) });
	const adminSid = admin.status === 201 ? sidDe(admin) : undefined;
	if (adminSid) sids.set('admin', adminSid);

	// Idempotencia: si el título ya está en el muro, no se publica de nuevo.
	const muro = await llamar('/postas?limit=200');
	const yaEstan = new Set(
		(Array.isArray(muro.body) ? (muro.body as Array<{ doc?: unknown }>) : [])
			.map((p) => JSON.stringify(p.doc ?? ''))
	);
	const imagen = await subirImagen(sids.get('maria_lopez') ?? '');
	console.log(`  imagen: ${imagen ?? 'sin imagen'}`);
	const postas: Array<{ id: string; autor: string }> = [];
	for (const s of SEMILLAS) {
		if ([...yaEstan].some((d) => d.includes(s.titulo))) continue;
		const id = await publicar(s, sids, imagen);
		if (id) postas.push({ id, autor: s.autor });
	}
	console.log(`  postas: ${postas.length}`);

	// Reacciones cruzadas: cada posta recibe tres reacciones distintas.
	const emojis = ['❤️', '👍', '👏', '🔥', '🙌'];
	let reacciones = 0;
	for (const [i, p] of postas.entries()) {
		for (const [j, u] of PERSONAS.entries()) {
			if (u.alias === p.autor) continue;
			const sid = sids.get(u.alias);
			if (!sid) continue;
			const emoji = emojis[(i + j) % emojis.length]!;
			const r = await llamar(`/postas/${p.id}/reacciones/${encodeURIComponent(emoji)}`, { method: 'PUT' }, sid);
			if (r.status < 300) reacciones++;
			else if (i === 0) console.error(`  reacción ${r.status}: ${JSON.stringify(r.body).slice(0, 100)}`);
		}
	}
	console.log(`  reacciones: ${reacciones}`);

	const comentarios = [
		'Me sumo, avisen la hora.',
		'¿Sigue disponible?',
		'Gracias por compartir.',
		'Lo paso al grupo del barrio.'
	];
	let coment = 0;
	for (const [i, p] of postas.entries()) {
		for (const u of PERSONAS.slice(0, 3)) {
			const sid = sids.get(u.alias);
			if (!sid || u.alias === p.autor) continue;
			const r = await llamar(
				`/postas/${p.id}/comentarios`,
				{ method: 'POST', body: JSON.stringify({ cuerpo: comentarios[(i + coment) % comentarios.length] }) },
				sid
			);
			if (r.status < 300) coment++;
		}
	}
	console.log(`  comentarios: ${coment}`);

	const g = await llamar(
		'/grupos',
		{
			method: 'POST',
			body: JSON.stringify({
				slug: 'vecinos-del-barrio',
				nombre: 'Vecinos del barrio',
				bio: 'Avisos y ayuda entre vecinos.'
			})
		},
		sids.get('maria_lopez')
	);
	// 409 = el grupo ya existe de una corrida anterior: se sigue con ese slug.
	const slug = (g.body as { slug?: string }).slug ?? (g.status === 409 ? 'vecinos-del-barrio' : undefined);
	console.log(`  grupo: ${slug ?? `error ${g.status}`}`);
	if (slug) {
		let miembros = 0;
		for (const u of PERSONAS.slice(1)) {
			const r = await llamar(`/grupos/${slug}/miembros/${u.alias}`, { method: 'PUT' }, sids.get('maria_lopez'));
			if (r.status < 300) miembros++;
			else console.error(`  miembro ${u.alias}: ${r.status} ${JSON.stringify(r.body).slice(0, 100)}`);
		}
		console.log(`  miembros: ${miembros}`);
	}
	console.log('listo');
};

await main();
