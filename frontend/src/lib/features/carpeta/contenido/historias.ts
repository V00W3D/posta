// Historias de usuario — una tarjeta por historia, con sus casos de uso.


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
		titulo: 'Cuenta, acceso y sesiones',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '13,7',
		criterios: [
			'Como visitante, quiero crear una cuenta con usuario, email y clave, para entrar a la comunidad.',
			'Como persona registrada, quiero verificar mi email y mi teléfono con un código, para confirmar que soy yo.',
			'Como persona registrada, quiero iniciar y cerrar sesión, para usar la aplicación desde mis dispositivos.',
			'Como persona registrada, quiero activar un segundo factor, para proteger mi cuenta.',
			'Como persona registrada, quiero ver mis sesiones abiertas y cerrarlas, para cortar accesos que no reconozco.',
			'Como persona que olvidó su clave, quiero recuperarla por email, para volver a entrar.'
		]
	},
	{
		id: 'HU-02',
		titulo: 'Publicación por canales',
		modulo: 'Publicación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '2,2',
		criterios: [
			'Como autor, quiero publicar en un canal, para que mi contenido llegue al espacio correcto.',
			'Como autor, quiero elegir la audiencia, para decidir quién ve lo que publico.',
			'Como autor, quiero excluir personas o grupos, para no mostrarle algo a quien no corresponde.',
			'Como vendedor, quiero publicar en mercado con precio y lugar, para ofrecer lo que vendo.'
		]
	},
	{
		id: 'HU-03',
		titulo: 'Feed, búsqueda y filtros',
		modulo: 'Contenido',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '1,2',
		criterios: [
			'Como lector, quiero recorrer el feed por fecha, para ver lo más reciente primero.',
			'Como lector, quiero buscar por texto, autor y canal, para encontrar algo puntual.',
			'Como lector, quiero filtrar por contenido, precio y fecha, para acotar lo que veo.',
			'Como autor, quiero una tarjeta pública de mi publicación, para compartirla fuera de la aplicación.'
		]
	},
	{
		id: 'HU-04',
		titulo: 'Reacciones, adhesiones y guardados',
		modulo: 'Interacción',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '10,6',
		criterios: [
			'Como lector, quiero reaccionar con un emoji, para expresar mi respuesta.',
			'Como interesado, quiero adherir con el verbo del canal, para anotarme sin escribir.',
			'Como lector, quiero guardar una publicación, para volver a encontrarla.',
			'Como autor, quiero una encuesta dentro de mi publicación, para consultar a la audiencia.'
		]
	},
	{
		id: 'HU-05',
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
		id: 'HU-06',
		titulo: 'Resolución, edición y baja',
		modulo: 'Publicación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,1',
		criterios: [
			'Como autor, quiero marcar mi publicación como resuelta, para cerrar el ciclo.',
			'Como autor, quiero editar mi publicación, para corregir o ampliar lo que escribí.',
			'Como autor, quiero dar de baja mi publicación, para retirarla de circulación.'
		]
	},
	{
		id: 'HU-07',
		titulo: 'Perfil, seguimiento y vínculos',
		modulo: 'Red',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '16,0',
		criterios: [
			'Como persona, quiero seguir y dejar de seguir a otra, para armar mi red.',
			'Como persona, quiero marcar a alguien como cercano, para ordenar mis contactos.',
			'Como persona, quiero pedir y responder vínculos, para declarar relaciones con acuerdo.',
			'Como persona, quiero bloquear o silenciar, para cuidar lo que veo y lo que me llega.',
			'Como visitante, quiero ver un perfil con su red y sus contadores, para conocer a alguien.',
			'Como persona, quiero recibir avisos de mi red, para enterarme de lo que pasa.'
		]
	},
	{
		id: 'HU-08',
		titulo: 'Mensajes directos y encuentros',
		modulo: 'Conversación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '5,3',
		criterios: [
			'Como persona, quiero escribir un mensaje directo, para hablar en privado.',
			'Como destinatario, quiero aceptar o rechazar una conversación, para decidir con quién hablo.',
			'Como parte de un trato, quiero pactar un encuentro, para acordar lugar y momento.'
		]
	},
	{
		id: 'HU-09',
		titulo: 'Grupos y solicitudes',
		modulo: 'Grupos',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '7,5',
		criterios: [
			'Como persona, quiero crear un grupo, para reunir a una comunidad.',
			'Como miembro, quiero invitar y solicitar el ingreso, para sumar gente.',
			'Como administrador, quiero cambiar roles de miembros, para ordenar el grupo.',
			'Como dueño, quiero traspasar la propiedad y salir, para dejar el grupo en buenas manos.'
		]
	},
	{
		id: 'HU-10',
		titulo: 'Reportes desde la aplicación',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '0,9',
		criterios: [
			'Como persona, quiero reportar una publicación, un perfil, un grupo o un mensaje, para avisar de un problema.',
			'Como persona, quiero ver el estado de mis reportes, para saber en qué quedaron.'
		]
	},
	{
		id: 'HU-11',
		titulo: 'Administración, moderación y auditoría',
		modulo: 'Administración',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '11,4',
		criterios: [
			'Como administrador, quiero resolver reportes con un veredicto, para decidir cada caso.',
			'Como administrador, quiero suspender y restaurar cuentas, para frenar conductas dañinas.',
			'Como administrador, quiero cambiar roles y consultar la auditoría, para controlar lo actuado.'
		]
	},
	{
		id: 'HU-12',
		titulo: 'Ajustes, privacidad y datos',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '13,1',
		criterios: [
			'Como persona, quiero ajustar mi privacidad y mis contactos, para decidir quién me ve.',
			'Como persona, quiero cambiar mi clave, email y teléfono, para mantener mis datos al día.',
			'Como persona, quiero exportar una copia de mis datos, para llevármelos.',
			'Como persona, quiero dar de baja mi cuenta, para irme de la aplicación.'
		]
	}
];
