// Historias de usuario — 25 tarjetas agrupadas por módulo real.
// Las horas provienen de partir el total medido de cada historia original
// (HU-01 a HU-12) según sus casos de uso; la suma se conserva en 88,1 h.

/** Historia de usuario con su estado, prioridad, módulo y criterios de aceptación. */
export type Historia = {
	id: string;
	titulo: string;
	modulo: string;
	prioridad: 'Alta' | 'Media' | 'Baja';
	estado: 'Backlog' | 'Por hacer' | 'En curso' | 'Terminada';
	horas: string;
	criterios: string[];
};

/** Símbolo exportado `HISTORIAS`. */
export const HISTORIAS: Historia[] = [
	{
		id: 'HU-01',
		titulo: 'Registro con términos',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,5',
		criterios: [
			'Como visitante, quiero crear una cuenta con usuario, email y clave, para entrar a la comunidad.',
			'Como visitante, quiero aceptar la versión vigente de los términos, para dejar constancia de mi consentimiento.'
		]
	},
	{
		id: 'HU-02',
		titulo: 'Verificación de contacto',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '2,5',
		criterios: [
			'Como persona registrada, quiero pedir un código para mi email o teléfono, para confirmar que soy yo.',
			'Como persona registrada, quiero confirmar el código y ver el estado de verificación, para saber qué canal está validado.'
		]
	},
	{
		id: 'HU-03',
		titulo: 'Sesión y segundo factor',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,5',
		criterios: [
			'Como persona registrada, quiero iniciar y cerrar sesión, para usar la aplicación desde mis dispositivos.',
			'Como persona registrada, quiero activar TOTP y resolver el desafío de login, para proteger mi cuenta.',
			'Como persona registrada, quiero ver mis familias de sesión y cerrar las que no reconozco.'
		]
	},
	{
		id: 'HU-04',
		titulo: 'Recuperación de clave',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '2,2',
		criterios: [
			'Como persona que olvidó su clave, quiero pedir un correo de recupero, para volver a entrar.',
			'Como persona con token vigente, quiero restablecer la clave y cerrar las sesiones abiertas.'
		]
	},
	{
		id: 'HU-05',
		titulo: 'Privacidad y ajustes',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,0',
		criterios: [
			'Como persona, quiero ajustar quién ve mi perfil y mis datos, para decidir mi exposición.',
			'Como persona, quiero editar mi bio, foto y nombres, para mantener mi identidad al día.'
		]
	},
	{
		id: 'HU-06',
		titulo: 'Credenciales y contacto',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '2,6',
		criterios: [
			'Como persona, quiero cambiar mi clave pidiendo la actual, para cuidar el acceso.',
			'Como persona, quiero cambiar email o teléfono y quedar pendiente de verificación, para no perder trazabilidad.'
		]
	},
	{
		id: 'HU-07',
		titulo: 'Exportación y baja',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,5',
		criterios: [
			'Como persona, quiero pedir y descargar una copia de mis datos, para llevármelos.',
			'Como persona, quiero dar de baja mi cuenta con confirmación, para irme y poder restaurarla en 30 días.'
		]
	},
	{
		id: 'HU-08',
		titulo: 'Publicación por canales',
		modulo: 'Publicación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '1,2',
		criterios: [
			'Como autor, quiero publicar en un canal, para que mi contenido llegue al espacio correcto.',
			'Como autor, quiero elegir audiencia y exclusiones, para decidir quién lo ve.'
		]
	},
	{
		id: 'HU-09',
		titulo: 'Mercado con precio y lugar',
		modulo: 'Publicación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '1,0',
		criterios: [
			'Como cuenta de empresa, quiero publicar en mercado con precio, foto y lugar declarado, para ofrecer un bien sin GPS.'
		]
	},
	{
		id: 'HU-10',
		titulo: 'Ciclo de vida de la posta',
		modulo: 'Publicación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,1',
		criterios: [
			'Como autor, quiero marcar mi publicación como resuelta, para cerrar el ciclo.',
			'Como autor, quiero editarla o darla de baja, para corregir o retirarla de circulación.'
		]
	},
	{
		id: 'HU-11',
		titulo: 'Feed y búsqueda',
		modulo: 'Feed',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '0,7',
		criterios: [
			'Como visitante, quiero recorrer el feed cronológico y abrir el detalle, para leer lo público.',
			'Como persona, quiero buscar por texto, autor y canal, para encontrar contenido.'
		]
	},
	{
		id: 'HU-12',
		titulo: 'Filtros y tarjeta pública',
		modulo: 'Feed',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '0,5',
		criterios: [
			'Como persona, quiero filtrar por contenido, precio y fecha, para acotar lo que veo.',
			'Como autor, quiero una tarjeta pública de mi publicación, para compartirla fuera de la aplicación.'
		]
	},
	{
		id: 'HU-13',
		titulo: 'Reacciones y adhesiones',
		modulo: 'Interacción',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,5',
		criterios: [
			'Como lector, quiero reaccionar con un emoji, para expresar mi respuesta.',
			'Como interesado, quiero adherir con el verbo del canal, para anotarme sin escribir.'
		]
	},
	{
		id: 'HU-14',
		titulo: 'Guardados y encuestas',
		modulo: 'Interacción',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,1',
		criterios: [
			'Como lector, quiero guardar y quitar publicaciones, para volver a encontrarlas.',
			'Como autor, quiero una encuesta con resultados y voto único, para consultar a la audiencia.'
		]
	},
	{
		id: 'HU-15',
		titulo: 'Comentarios en hilos',
		modulo: 'Conversación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,1',
		criterios: [
			'Como lector, quiero comentar y responder en hilo, para conversar sobre una publicación.',
			'Como lector, quiero reaccionar a un comentario, para responder sin repetir.',
			'Como autor de un comentario, quiero editarlo o borrarlo, para corregirme.'
		]
	},
	{
		id: 'HU-16',
		titulo: 'Mensajes directos',
		modulo: 'Conversación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '3,8',
		criterios: [
			'Como persona, quiero abrir una conversación y enviar mensajes, para hablar en privado.',
			'Como destinatario, quiero aceptar, rechazar o silenciar una conversación, para decidir con quién hablo.'
		]
	},
	{
		id: 'HU-17',
		titulo: 'Encuentros',
		modulo: 'Conversación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '1,5',
		criterios: [
			'Como parte de un trato, quiero pactar lugar y momento, para coordinar el encuentro.',
			'Como asistente, quiero confirmar o cancelar mi asistencia, para avisar si voy.'
		]
	},
	{
		id: 'HU-18',
		titulo: 'Seguimiento y cercanos',
		modulo: 'Red',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '6,0',
		criterios: [
			'Como persona, quiero seguir y dejar de seguir a otra, para armar mi red.',
			'Como persona, quiero marcar a alguien como cercano, para ordenar mis contactos.'
		]
	},
	{
		id: 'HU-19',
		titulo: 'Vínculos y bloqueos',
		modulo: 'Red',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '6,0',
		criterios: [
			'Como persona, quiero pedir y responder un vínculo bilateral, para declarar relaciones con acuerdo.',
			'Como persona, quiero bloquear o silenciar, para cuidar lo que veo y lo que me llega.'
		]
	},
	{
		id: 'HU-20',
		titulo: 'Perfil y avisos de red',
		modulo: 'Red',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '4,0',
		criterios: [
			'Como visitante, quiero ver un perfil con su red y sus contadores, para conocer a alguien.',
			'Como persona, quiero recibir y marcar avisos de mi red, para enterarme de lo que pasa.'
		]
	},
	{
		id: 'HU-21',
		titulo: 'Creación e ingreso a grupos',
		modulo: 'Grupos',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '4,2',
		criterios: [
			'Como persona, quiero crear un grupo con su parcela, para reunir a una comunidad.',
			'Como miembro, quiero invitar y solicitar el ingreso, para sumar gente.'
		]
	},
	{
		id: 'HU-22',
		titulo: 'Roles y propiedad de grupos',
		modulo: 'Grupos',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,3',
		criterios: [
			'Como administrador, quiero cambiar roles de miembros, para ordenar el grupo.',
			'Como dueño, quiero traspasar la propiedad y salir, para dejar el grupo en buenas manos.'
		]
	},
	{
		id: 'HU-23',
		titulo: 'Reportar y seguir reportes',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '0,9',
		criterios: [
			'Como persona, quiero reportar una posta, perfil, grupo o mensaje, para avisar de un problema.',
			'Como persona, quiero ver el estado de mis reportes, para saber en qué quedaron.'
		]
	},
	{
		id: 'HU-24',
		titulo: 'Veredictos y sanciones',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '7,4',
		criterios: [
			'Como administrador, quiero resolver reportes con un veredicto, para decidir cada caso.',
			'Como administrador, quiero suspender y restaurar cuentas, para frenar conductas dañinas.'
		]
	},
	{
		id: 'HU-25',
		titulo: 'Roles y auditoría',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,0',
		criterios: [
			'Como administrador, quiero cambiar roles de cuenta, para administrar permisos.',
			'Como administrador, quiero consultar la auditoría de solo inserción, para controlar lo actuado.'
		]
	}
];

/** Tablas APA por módulo: una tabla por módulo, con prioridad y horas visibles. */
export const TABLAS_HU = (): import('./tipos').Bloque[] => {
	const modulos = [...new Set(HISTORIAS.map((h) => h.modulo))];
	return modulos.map((modulo) => {
		const filas = HISTORIAS.filter((h) => h.modulo === modulo);
		const slug = modulo
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase();
		return {
			tipo: 'tabla',
			id: `hu-${slug}`,
			cabeza: ['Historia', 'Prioridad y estado', 'Horas', 'Criterios de aceptación'],
			leyenda: `Historias de usuario del módulo ${modulo}.`,
			rows: filas.map((h) => [
				`${h.id} — ${h.titulo}`,
				`${h.prioridad} · ${h.estado}`,
				`${h.horas} h`,
				h.criterios.join(' ')
			]),
			fuente: 'Elaboración propia.'
		};
	});
};
