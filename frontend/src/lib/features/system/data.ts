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

/** Un paso de un flujo: qué part does qué, con su file como evidencia. */
export type Step = { part: string; does: string; file: string };

/** Un flujo de punta a punta: la cadena que atraviesa el sistema. */
export type Flow = { id: string; name: string; story: string; steps: Step[] };

/** Los flujos que explican cómo respira el proyecto. */
export const FLOWS: Flow[] = [
	{
		id: 'login',
		name: 'Entrar',
		story: 'Tocás "entrar" y el sistema te reconoce sin jamás decirle a nadie quién falló.',
		steps: [
			{
				part: 'Contrato',
				does: 'Declara qué entra (identidad + clave) y responde opaco por seguridad.',
				file: 'backend/src/api/modules/auth/login.ts'
			},
			{
				part: 'Sesión',
				does: 'Verifica el hash, abre la sesión única y escribe la cookie.',
				file: 'backend/src/api/modules/auth/session-svc.ts'
			},
			{
				part: 'Borde',
				does: 'Todo error sale con el mismo sobre: código, mensaje, request_id.',
				file: 'backend/src/api/errors/on-error.ts'
			}
		]
	},
	{
		id: 'publicar',
		name: 'Publicar una posta',
		story: 'Escribís, elegís quién la ve y nace: valida, stores, avisa y despierta.',
		steps: [
			{
				part: 'Validación',
				does: 'Precio, visibilidad, ocultos: todo lo que puede estar mal se frena acá.',
				file: 'backend/src/api/modules/posts/post-validation.ts'
			},
			{
				part: 'Escritura',
				does: 'Guarda la posta, sus bloques vivos y marca el uso de medios.',
				file: 'backend/src/api/modules/posts/post-write.ts'
			},
			{
				part: 'Aviso',
				does: 'Notifica a quienes corresponde, agrupando para no spamear.',
				file: 'backend/src/api/modules/social/notifications-svc.ts'
			}
		]
	},
	{
		id: 'reaccion',
		name: 'Reaccionar y juzgar',
		story: 'Tu reacción suma, y si la posta está en juicio tu toque también vota.',
		steps: [
			{
				part: 'Reacción',
				does: 'Suma o resta tu emoji, cuenta y dice si es la tuya.',
				file: 'backend/src/api/modules/social/post-react.ts'
			},
			{
				part: 'Juicio',
				does: 'Si hay juicio abierto, tu toque queda registrado como voto.',
				file: 'backend/src/api/modules/posts/post-judge.ts'
			}
		]
	},
	{
		id: 'vinculo',
		name: 'Pedir un vínculo',
		story: 'De seguir a amigos, a mejores, a pareja: cada nivel exige el anterior en ambos lados.',
		steps: [
			{
				part: 'Lazos',
				does: 'La cadena estricta: mejor exige amistad mutua, pareja exige mejor mutuo.',
				file: 'backend/src/api/modules/social/bonds-svc.ts'
			},
			{
				part: 'Visibilidad',
				does: 'Una sola tabla de reglas decide quién ve cada nivel, en SQL y en TS igual.',
				file: 'backend/src/api/modules/posts/visibility.ts'
			}
		]
	}
];

/** Dominios de datos: cada file, qué stores. */
export const DOMAINS: Array<{ file: string; stores: string }> = [
	{ file: 'backend/src/schema/auth.ts', stores: 'Personas, nombres, sesiones y códigos.' },
	{ file: 'backend/src/schema/posts.ts', stores: 'Postas, bloques, votos, vistos y mensajes.' },
	{ file: 'backend/src/schema/social.ts', stores: 'Vínculos, conversaciones y notificaciones.' },
	{ file: 'backend/src/schema/groups.ts', stores: 'Grupos y membresías con roles.' },
	{ file: 'backend/src/schema/moderation.ts', stores: 'Reportes, sanciones y auditoría.' },
	{ file: 'backend/src/schema/system.ts', stores: 'Contadores, idempotencia y catálogos.' }
];
