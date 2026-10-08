// Capa curada del mapa del sistema: lo que ningún endpoint puede decir solo.
// El role de cada módulo, qué tables toca y qué screens lo muestran.

/** Un módulo del backend: qué es, qué stores, dónde se ve. */
export type Module = {
	id: string;
	name: string;
	role: string;
	tables: string[];
	screens: string[];
	prefix: string;
};

/** Los 10 módulos: el proyecto explicado por responsabilidad. */
export const MODULES: Module[] = [
	{
		id: 'auth',
		name: 'Identidad',
		role: 'Quién sos: registro, login, sesiones con cookie, recuperación, verificación y tus ajustes privados.',
		tables: ['users', 'user_names', 'tokens', 'post_ocultos'],
		screens: ['/login', '/register', '/verify', '/sesiones', '/ajustes', '/cuenta'],
		prefix: 'backend/src/api/modules/auth'
	},
	{
		id: 'posts',
		name: 'Postas',
		role: 'El corazón: publicar, reaccionar, veredictos por juicio, mensajes, vistos y encuentros.',
		tables: ['postas', 'post_ocultos', 'poll_votos', 'posta_items', 'mensajes'],
		screens: ['/feed', '/postas', '/guardados', '/memoria'],
		prefix: 'backend/src/api/modules/posts'
	},
	{
		id: 'social',
		name: 'Vínculos',
		role: 'Gente con gente: seguir, amistad, mejores, pareja, bloques, notificaciones y mensajes directos.',
		tables: ['users', 'conversaciones', 'mensajes'],
		screens: ['/solicitudes', '/notificaciones', '/mensajes', '/user', '/bloqueados'],
		prefix: 'backend/src/api/modules/social'
	},
	{
		id: 'groups',
		name: 'Grupos',
		role: 'Lugares con roles: crear, invitar, aceptar o rechazar miembros, administrar roles.',
		tables: ['users'],
		screens: ['/grupos', '/grupo'],
		prefix: 'backend/src/api/modules/groups'
	},
	{
		id: 'world',
		name: 'Mundo',
		role: 'Lo público: perfiles ajenos, atributos visibles, tiendas y nombres.',
		tables: ['users', 'user_atributos'],
		screens: ['/user', '/memoria'],
		prefix: 'backend/src/api/modules/world'
	},
	{
		id: 'media',
		name: 'Medios',
		role: 'Fotos, audios y PDFs: subida, firma, miniaturas y uso por posta.',
		tables: ['posta_items'],
		screens: ['/feed', '/postas'],
		prefix: 'backend/src/api/modules/media'
	},
	{
		id: 'admin',
		name: 'Moderación',
		role: 'Orden interno: reportes, cola, sanciones, auditoría y categorías.',
		tables: ['users', 'postas'],
		screens: ['/admin'],
		prefix: 'backend/src/api/modules/admin'
	},
	{
		id: 'legales',
		name: 'Legales',
		role: 'Reglas del juego: términos, normas, privacidad y tu exportación de datos.',
		tables: ['users'],
		screens: ['/terminos', '/normas', '/privacidad'],
		prefix: 'backend/src/api/modules/legales'
	},
	{
		id: 'events',
		name: 'Tiempo real',
		role: 'El cable vivo: un websocket por usuario que despierta a la app cuando algo pasa.',
		tables: [],
		screens: ['/notificaciones', '/mensajes'],
		prefix: 'backend/src/api/modules/events'
	},
	{
		id: 'health',
		name: 'Salud',
		role: 'Signos vitales: raíz, readiness, métricas y (solo dev) este mapa del sistema.',
		tables: [],
		screens: ['/system'],
		prefix: 'backend/src/api/modules/health'
	}
];

/** Sonda ejecutable: un request real contra el backend dev. {id} se resuelve del feed. */
export type Probe = { method: string; path: string };

/** Pregunta de tribunal con su respuesta completa y corta. */
export type QA = { q: string; a: string };

/** Un paso: qué part does qué, por qué así, su file, su carril y su rama de fallo. */
export type Step = {
	part: string;
	does: string;
	why: string;
	file: string;
	kind: 'act' | 'check' | 'store' | 'end';
	lane: 'front' | 'back' | 'db';
	live?: 'login' | 'postform' | 'feedcard' | 'follow';
	marks?: string[];
	probe?: Probe;
	fail?: { label: string; note: string };
};

/** Un flujo: cadena principal, veredicto y lo que el tribunal va a preguntar. */
export type Flow = { id: string; name: string; story: string; verdict: string; moduleId: string; tag: string; steps: Step[]; qa: QA[] };

/** Los flujos que explican cómo respira el proyecto, con defensa incluida. */
export const FLOWS: Flow[] = [
	{
		id: 'login',
		name: 'Entrar',
		story: 'El sistema te reconoce sin decirle a nadie qué falló.',
		verdict: 'Identidad probada, sesión única en cookie, error opaco.',
		moduleId: 'auth',
		tag: 'auth',
		steps: [
			{
				part: 'App',
				does: 'Pide identidad + clave, nada más.',
				why: 'El mortal no gestiona tokens: el navegador stores la cookie.',
				file: 'frontend/src/routes/login/+page.svelte',
				kind: 'act',
				lane: 'front',
				live: 'login'
			},
			{
				part: 'Contrato',
				does: 'Valida forma y responde opaco: 401 idéntico falle quien falle.',
				why: 'Un 401 distinto por caso enumera cuentas; opaco cierra eso.',
				file: 'backend/src/api/modules/auth/login.ts',
				kind: 'check',
				marks: ['opaque', '401'],
				lane: 'back',
				probe: { method: 'POST', path: '/auth/login' },
				fail: { label: '401 opaco', note: 'Mismo código y mensaje: imposible saber si existe el usuario.' }
			},
			{
				part: 'Sesión',
				does: 'Verifica hash, abre sesión única, escribe cookie HttpOnly.',
				why: 'Sesión única expulsa sesiones viejas: robo de cookie no convive.',
				file: 'backend/src/api/modules/auth/session-svc.ts',
				kind: 'store',
				marks: ['cookie', 'HttpOnly'],
				lane: 'db',
				probe: { method: 'GET', path: '/auth/me' },
			},
			{
				part: 'Feed',
				does: 'Entrás a tu mundo, no a un dashboard.',
				why: 'El producto es el feed, no la cuenta: la sesión es medio, no fin.',
				file: 'frontend/src/routes/feed/+page.svelte',
				kind: 'end',
				lane: 'front'
			}
		],
		qa: [
			{
				q: '¿Por qué el error no dice si el usuario existe?',
				a: 'Porque distinguir “no existe” de “clave mal” permite enumerar cuentas. El contrato login es opaco: 401 idéntico en ambos casos.'
			},
			{
				q: '¿Por qué cookie y no token JWT en localStorage?',
				a: 'HttpOnly la deja fuera del alcance de JS: un XSS no la roba. El usuario es mortal: cero gestión de tokens.'
			}
		]
	},
	{
		id: 'publicar',
		name: 'Publicar',
		story: 'Escribís, elegís quién la ve y nace: valida, stores, avisa.',
		verdict: 'Nada malformado llega al disco; nada nace sin avisar.',
			moduleId: 'posts',
		tag: 'posts',
		steps: [
			{
				part: 'App',
				does: 'Componés bloques vivos: texto, foto, precio, encuesta.',
				why: 'La posta es documento versionado, no formulario: cada bloque valida solo.',
				file: 'frontend/src/lib/features/posts/PostForm.svelte',
				kind: 'act',
				lane: 'front',
				live: 'postform'
			},
			{
				part: 'Validación',
				does: 'Precio, visibilidad y ocultos se frenan antes de tocar disco.',
				why: 'Validar en el contrato, no en el handler: el error sale con campo y 400 siempre.',
				file: 'backend/src/api/modules/posts/post-validation.ts',
				kind: 'check',
				marks: ['priceIssue', '400'],
				lane: 'back',
				probe: { method: 'POST', path: '/postas' },
				fail: { label: '400 + campo', note: 'Cada dato inválido nombra su campo: el cliente marca sin adivinar.' }
			},
			{
				part: 'Escritura',
				does: 'Guarda posta + bloques y marca uso de medios, todo o nada.',
				why: 'Idempotente por clave: reintentar publicar nunca duplica.',
				file: 'backend/src/api/modules/posts/post-write.ts',
				kind: 'store',
				marks: ['notify', 'media'],
				lane: 'db',
				probe: { method: 'GET', path: '/postas?limit=1' },
			},
			{
				part: 'Aviso',
				does: 'Notifica agrupando: un aviso por causa, no por evento.',
				why: 'Sin agrupar, una posta popular spamea; groupKey colapsa el ruido.',
				file: 'backend/src/api/modules/social/notifications-svc.ts',
				kind: 'end',
				marks: ['groupKey', 'agrupa'],
				lane: 'back',
			}
		],
		qa: [
			{
				q: '¿Qué impide publicar dos veces con doble clic?',
				a: 'La clave de idempotencia: el segundo POST con la misma clave devuelve la posta ya creada, no una nueva.'
			},
			{
				q: '¿Dónde se decide quién puede verla?',
				a: 'En LEVEL_RULES, una sola tabla: la misma regla corre en SQL (feed) y en TS (detalle). Hay test de paridad.'
			}
		]
	},
	{
		id: 'reaccion',
		name: 'Reaccionar',
		story: 'Tu toque suma; si hay juicio abierto, también vota.',
		verdict: 'Un toque, un efecto contado, cero doble voto.',
			moduleId: 'social',
		tag: 'posts',
		steps: [
			{
				part: 'App',
				does: 'Elegís emoji sobre la posta.',
				why: 'Reaccionar es el gesto más barato: un toque, sin pantallas.',
				file: 'frontend/src/lib/features/world/FeedCard.svelte',
				kind: 'act',
				lane: 'front',
				live: 'feedcard'
			},
			{
				part: 'Reacción',
				does: 'Suma o resta tu emoji con conteo exacto.',
				why: 'El conteo sale de filas, no de caché: nunca deriva.',
				file: 'backend/src/api/modules/social/post-react.ts',
				kind: 'act',
				marks: ['emoji', 'countsOf'],
				lane: 'back',
				probe: { method: 'GET', path: '/postas/{id}' },
				fail: { label: 'ya reaccionó', note: 'Repetir el mismo emoji es idempotente: no suma dos veces.' }
			},
			{
				part: '¿Juicio?',
				does: 'Si hay juicio abierto, el toque se registra como voto.',
				why: 'Votar donde ya estás (la posta) en vez de ir a una urna: participación real.',
				file: 'backend/src/api/modules/posts/post-judge.ts',
				kind: 'check',
				marks: ['juicio', 'veredicto'],
				lane: 'db',
				fail: { label: 'sin juicio', note: 'Sin juicio abierto el toque solo suma: el camino feliz no paga el costo.' }
			}
		]
		,
		qa: [
			{
				q: '¿Un usuario puede votar dos veces?',
				a: 'No: el voto es único por (juicio, usuario). El segundo toque cambia o quita, nunca duplica.'
			}
		]
	},
	{
		id: 'vinculo',
		name: 'Vínculo',
		story: 'Cada nivel exige el anterior, en ambos lados.',
		verdict: 'Sin atajos: seguir > amigos > mejores > pareja.',
			moduleId: 'social',
		tag: 'social',
		steps: [
			{
				part: 'App',
				does: 'Pedís subir de nivel con alguien.',
				why: 'El vínculo se pide, no se toma: siempre hay un aceptante.',
				file: 'frontend/src/lib/features/world/FollowButton.svelte',
				kind: 'act',
				lane: 'front',
				live: 'follow'
			},
			{
				part: 'Cadena',
				does: 'Mejor exige amistad mutua; pareja exige mejor mutuo.',
				why: 'Sin cadena estricta, cualquiera salta a “pareja” sin historia: el nivel pierde sentido.',
				file: 'backend/src/api/modules/social/bonds-svc.ts',
				kind: 'check',
			marks: ['amistad', 'mutuo'],
				lane: 'back',
			probe: { method: 'GET', path: '/solicitudes' },
				fail: { label: '422 eslabón', note: 'Falta el nivel previo: el error dice cuál, no solo “no”.' }
			},
			{
				part: 'Visibilidad',
				does: 'LEVEL_RULES decide quién ve cada nivel, igual en SQL y TS.',
				why: 'Dos implementaciones que divergen filtran de más o de menos: la paridad se testea.',
				file: 'backend/src/api/modules/posts/visibility.ts',
				kind: 'end',
			marks: ['LEVEL_RULES', 'canSee'],
				lane: 'db',
			probe: { method: 'GET', path: '/feed' },
			}
		],
		qa: [
			{
				q: '¿Por qué bilateral y no unilateral?',
				a: 'Porque “mejores” o “pareja” de un solo lado es una etiqueta, no un vínculo. La bilateralidad lo hace mutuo y verificable.'
			},
			{
				q: '¿Cómo garantizan que SQL y TS no divergen?',
				a: 'Un test de paridad recorre los 9 niveles y exige el mismo veredicto en visibleTo (SQL) y canSee (TS).'
			}
		]
	}
];

