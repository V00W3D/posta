// Historias de usuario — 25 tarjetas agrupadas por módulo real.
// Cada tarjeta describe el resultado visible, la interfaz, el servicio y los datos.

/** Historia de usuario con su estado, prioridad, módulo y lentes de implementación. */
export type Historia = {
	id: string;
	titulo: string;
	modulo: string;
	prioridad: 'Alta' | 'Media' | 'Baja';
	estado: 'Backlog' | 'Por hacer' | 'En curso' | 'Terminada';
	horas: string;
	pp: number;
	fp: number;
	actor: string;
	objetivo: string;
	criterios: string[];
	interfaz: string[];
	servicio: string[];
	datos: string[];
	reglas: string[];
};

/** Símbolo exportado HISTORIAS. */
export const HISTORIAS: Historia[] = [
	{
		id: 'HU-01',
		titulo: 'Registro con términos',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,5',
		pp: 3,
		fp: 10,
		actor: 'Visitante',
		objetivo: 'Crear una cuenta y dejar constancia de la versión de términos aceptada.',
		criterios: [
			'Puedo registrarme con usuario, email y clave, y recibo un error claro si el usuario o el email ya existen.',
			'Puedo leer los términos vigentes, aceptarlos y ver la versión y la fecha que quedaron registradas.',
			'Al terminar quedo dentro de la aplicación con una sesión iniciada.'
		],
		interfaz: [
			'Formulario con validación en línea, estados de envío y errores junto al campo que los origina.',
			'Enlace a los términos versionados y confirmación visible de la aceptación.',
			'Redirección al feed o al paso de verificación de contacto.'
		],
		servicio: [
			'Comprueba la unicidad de usuario y email sin distinguir mayúsculas y aplica la política de clave.',
			'Crea la cuenta, asigna el rol inicial y guarda la aceptación de términos.',
			'Emite la sesión y deja preparada la verificación de email o teléfono.'
		],
		datos: [
			'users: usuario, email, clave derivada, rol, términos y fechas.',
			'tokens: sesión inicial; roles: rol por defecto.',
			'user_names y user_atributos se completan al continuar el perfil.'
		],
		reglas: [
			'Sin términos vigentes aceptados no se crea la cuenta.',
			'Usuario y email no se reutilizan cambiando mayúsculas ni espacios.'
		]
	},
	{
		id: 'HU-02',
		titulo: 'Verificación de contacto',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '2,5',
		pp: 2,
		fp: 6,
		actor: 'Persona registrada',
		objetivo: 'Confirmar que el email o el teléfono pertenecen a la persona que creó la cuenta.',
		criterios: [
			'Puedo pedir un código para email o teléfono y sé cuál de los dos está pendiente.',
			'Puedo introducir el código, corregir un error y ver el estado de verificación.',
			'Puedo pedir un código nuevo sin duplicar la verificación anterior.'
		],
		interfaz: [
			'Pantalla con el contacto pendiente, el botón de envío y el estado de espera.',
			'Campo de código con intentos restantes y mensaje específico para código vencido.',
			'Indicador de contacto verificado en el perfil.'
		],
		servicio: [
			'Genera un código de un solo uso, lo asocia a la cuenta y lo envía por el canal elegido.',
			'Valida código, vencimiento e intentos; marca el contacto como verificado.',
			'Invalida códigos anteriores al emitir uno nuevo.'
		],
		datos: [
			'tokens: tipo de verificación, hash, vencimiento, intentos y fecha de uso.',
			'users: email y teléfono de contacto; estado derivado de la verificación.'
		],
		reglas: [
			'El código no se guarda en claro y no se puede reutilizar.',
			'Un código vencido o agotado no bloquea la cuenta: habilita un nuevo envío.'
		]
	},
	{
		id: 'HU-03',
		titulo: 'Sesión y segundo factor',
		modulo: 'Identidad',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,5',
		pp: 3,
		fp: 10,
		actor: 'Persona registrada',
		objetivo: 'Entrar, mantener la sesión y proteger la cuenta con un segundo factor.',
		criterios: [
			'Puedo iniciar y cerrar sesión desde mis dispositivos y elegir si la sesión persiste.',
			'Puedo activar TOTP y resolver el desafío de login sin perder el acceso.',
			'Puedo ver mis familias de sesión y cerrar las que no reconozco.'
		],
		interfaz: [
			'Formulario de acceso con error distinto para credenciales, suspensión y segundo factor.',
			'Pantalla de activación TOTP con código de prueba y confirmación.',
			'Lista de sesiones con dispositivo, último uso y acción de cierre.'
		],
		servicio: [
			'Valida credenciales, crea una sesión opaca y la agrupa en una familia con rotación.',
			'Activa y verifica TOTP; exige el desafío cuando la cuenta lo tiene activo.',
			'Revoca una sesión o una familia completa y actualiza el último uso.'
		],
		datos: [
			'tokens: hash de sesión, familia, persistencia, vencimiento, IP, agente y revocación.',
			'users: secreto TOTP y bandera de segundo factor.'
		],
		reglas: [
			'Una sesión revocada no vuelve a servir aunque el token no haya vencido.',
			'El cierre de una familia no afecta a las demás sesiones del usuario.'
		]
	},
	{
		id: 'HU-04',
		titulo: 'Recuperación de clave',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '2,4',
		pp: 2,
		fp: 5,
		actor: 'Persona que olvidó su clave',
		objetivo: 'Recuperar el acceso sin exponer la cuenta ni dejar sesiones abiertas.',
		criterios: [
			'Puedo pedir un correo de recupero y recibo la misma respuesta exista o no la cuenta.',
			'Puedo restablecer la clave con un token vigente y confirmar la nueva clave.',
			'Al terminar, las sesiones anteriores quedan cerradas.'
		],
		interfaz: [
			'Formulario de solicitud con mensaje neutro y estado de envío.',
			'Pantalla de nueva clave con requisitos y confirmación.',
			'Aviso de cierre de sesiones y acceso al login.'
		],
		servicio: [
			'Emite un token de recupero de un solo uso y vencimiento corto.',
			'Valida el token, cambia la clave y revoca las familias de sesión.',
			'Registra el evento sin revelar si el email existe.'
		],
		datos: [
			'tokens: recupero, hash, vencimiento y uso.',
			'users: nueva clave derivada; tokens: revocación de sesiones.'
		],
		reglas: [
			'El token de recupero no sirve para iniciar sesión.',
			'La respuesta de solicitud no revela la existencia de la cuenta.'
		]
	},
	{
		id: 'HU-05',
		titulo: 'Privacidad y ajustes',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,0',
		pp: 5,
		fp: 11,
		actor: 'Persona registrada',
		objetivo: 'Decidir qué parte del perfil se muestra y mantener los datos personales al día.',
		criterios: [
			'Puedo elegir si mi perfil es público, visible para seguidores o privado.',
			'Puedo editar nombres, biografía, foto y atributos, y decidir qué atributos se ven.',
			'Puedo guardar los cambios y ver el resultado como lo vería otra persona.'
		],
		interfaz: [
			'Formulario de perfil con vista previa y control de visibilidad por atributo.',
			'Selector de privacidad con explicación de cada nivel.',
			'Indicadores de guardado y error sin perder lo escrito.'
		],
		servicio: [
			'Normaliza y valida los campos; reemplaza nombres y atributos de forma atómica.',
			'Persiste la visibilidad del perfil y de cada atributo.',
			'Recalcula la vista pública según el nivel elegido.'
		],
		datos: [
			'users: nombres, biografía, foto y visibilidad.',
			'user_names: partes del nombre; user_atributos: clave, valor y visibilidad.',
			'user_ajustes: preferencias de privacidad y avisos.'
		],
		reglas: [
			'Un atributo oculto no se muestra ni se cuenta en el perfil público.',
			'La privacidad del perfil no cambia el acceso a las publicaciones ya restringidas.'
		]
	},
	{
		id: 'HU-06',
		titulo: 'Credenciales y contacto',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '2,8',
		pp: 2,
		fp: 6,
		actor: 'Persona registrada',
		objetivo: 'Cambiar clave o datos de contacto sin perder la trazabilidad de la cuenta.',
		criterios: [
			'Puedo cambiar la clave pidiendo la actual y confirmando la nueva.',
			'Puedo cambiar email o teléfono y quedan pendientes de verificación.',
			'Recibo un aviso claro si el cambio afecta el acceso o la verificación.'
		],
		interfaz: [
			'Formulario de clave con requisitos, confirmación y errores específicos.',
			'Edición de email y teléfono con estado pendiente y acción de verificar.',
			'Mensajes de éxito que indican qué cambió.'
		],
		servicio: [
			'Comprueba la clave actual y deriva la nueva con la política vigente.',
			'Valida unicidad del nuevo contacto y reinicia su verificación.',
			'Registra el cambio y conserva la sesión actual.'
		],
		datos: [
			'users: clave, email, teléfono y marcas de verificación.',
			'tokens: verificación pendiente del nuevo contacto.'
		],
		reglas: [
			'No se puede cambiar la clave sin conocer la actual.',
			'Un contacto nuevo no se considera verificado por haber estado asociado antes a otra cuenta.'
		]
	},
	{
		id: 'HU-07',
		titulo: 'Exportación y baja',
		modulo: 'Identidad',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,5',
		pp: 5,
		fp: 12,
		actor: 'Persona registrada',
		objetivo: 'Llevarse una copia de los datos y abandonar la cuenta con posibilidad de restaurarla.',
		criterios: [
			'Puedo pedir y descargar una copia de mis datos en un formato legible.',
			'Puedo dar de baja la cuenta con confirmación explícita.',
			'Durante 30 días puedo restaurar la cuenta y recuperar el acceso.'
		],
		interfaz: [
			'Sección de datos con explicación de qué incluye la copia y botón de descarga.',
			'Confirmación de baja con consecuencias y palabra de seguridad.',
			'Estado de la cuenta durante el plazo de restauración.'
		],
		servicio: [
			'Reúne perfil, publicaciones, relaciones, mensajes y actividad en una exportación.',
			'Marca la baja como voluntaria y fija el vencimiento de restauración.',
			'Restaura la cuenta si el plazo sigue vigente; bloquea el acceso mientras está de baja.'
		],
		datos: [
			'users: baja, motivo y fecha; tokens: revocación de sesiones.',
			'Tablas de contenido, relaciones, conversaciones y moderación para la copia.'
		],
		reglas: [
			'La baja no borra físicamente el contenido durante el plazo de restauración.',
			'La restauración solo la puede pedir la misma persona dentro de los 30 días.'
		]
	},
	{
		id: 'HU-08',
		titulo: 'Publicación por canales y eventos',
		modulo: 'Publicación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '1,6',
		pp: 1,
		fp: 3,
		actor: 'Autor',
		objetivo: 'Publicar contenido estructurado en el canal correcto y con la audiencia elegida.',
		criterios: [
			'Puedo elegir canal, audiencia y exclusiones antes de publicar.',
			'Puedo armar la publicación por bloques y completar los campos obligatorios del canal.',
			'Puedo publicar eventos con fecha, lugar y asistencia, y ver la publicación en el feed.'
		],
		interfaz: [
			'Editor por bloques con menú de inserción, formato, medios y vista previa.',
			'Plantilla del canal activo: mercado pide precio y foto; eventos piden fecha y lugar.',
			'Selector de audiencia y exclusiones con resumen antes de publicar.'
		],
		servicio: [
			'Valida bloques, campos obligatorios, audiencia y medios antes de persistir.',
			'Crea la publicación y sus bloques en una sola operación; asigna canal y ciclo de vida.',
			'Registra la audiencia y prepara la vista pública.'
		],
		datos: [
			'posts: autor, canal, audiencia, resolución y estado.',
			'posta_items: bloques, orden, tipo y contenido; media: archivos y metadatos.',
			'asistencias: eventos, persona y confirmación.'
		],
		reglas: [
			'Un campo obligatorio del canal no se puede omitir aunque el bloque esté vacío.',
			'La audiencia declarada se aplica al publicar, no solo al mostrar el formulario.'
		]
	},
	{
		id: 'HU-09',
		titulo: 'Mercado con precio y lugar',
		modulo: 'Publicación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '1,4',
		pp: 1,
		fp: 2,
		actor: 'Persona que ofrece o busca un bien',
		objetivo: 'Publicar una operación de mercado con precio, foto y lugar declarado, sin usar GPS.',
		criterios: [
			'Puedo publicar en mercado con precio, foto y país/provincia declarados.',
			'Puedo generar una oferta visible para quien vende y consultar su estado.',
			'Puedo descargar una tarjeta PDF de la publicación para compartirla.'
		],
		interfaz: [
			'Plantilla de mercado con precio, moneda, foto y lugar declarado.',
			'Acciones de oferta y mediador visibles según el rol de la persona.',
			'Vista pública con botón de descarga de la tarjeta PDF.'
		],
		servicio: [
			'Valida precio, foto y lugar; infiere si la operación es venta o búsqueda cuando el texto lo permite.',
			'Guarda la oferta y la conversación asociada al trato.',
			'Genera la tarjeta pública en PDF con los datos visibles de la publicación.'
		],
		datos: [
			'posts: canal mercado, campos de precio, foto y zona.',
			'deal_terms: condiciones del trato; conversations: conversación asociada.',
			'media: foto del bien; reports si la publicación se reporta.'
		],
		reglas: [
			'El lugar es declarado por la persona; no se infiere por GPS ni por IP.',
			'Una oferta no cambia el precio publicado: queda como propuesta visible para quien vende.'
		]
	},
	{
		id: 'HU-10',
		titulo: 'Ciclo de vida de la posta',
		modulo: 'Publicación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,1',
		pp: 3,
		fp: 7,
		actor: 'Autor',
		objetivo: 'Editar, resolver o retirar una publicación sin romper su historial.',
		criterios: [
			'Puedo editar mi publicación y ver la versión vigente en el detalle.',
			'Puedo marcarla como resuelta y distinguirla de las que siguen abiertas.',
			'Puedo darla de baja y dejar de verla en el feed, conservando el registro.'
		],
		interfaz: [
			'Acciones de editar, resolver y dar de baja visibles solo para el autor.',
			'Estado de la publicación en la tarjeta y en el detalle.',
			'Confirmación antes de una baja y aviso de resolución.'
		],
		servicio: [
			'Verifica autoría y estado antes de permitir cada cambio.',
			'Actualiza el contenido o el estado y conserva la trazabilidad.',
			'Marca la baja de forma lógica para que deje de aparecer sin borrar datos.'
		],
		datos: [
			'posts: estado, resolución, baja lógica y fechas.',
			'posta_items: bloques editables; audit_log: cambios administrativos.'
		],
		reglas: [
			'Solo el autor puede editar, resolver o dar de baja su publicación.',
			'Una publicación resuelta no se puede volver a abrir desde el flujo normal.'
		]
	},
	{
		id: 'HU-11',
		titulo: 'Feed y búsqueda',
		modulo: 'Feed',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '1,2',
		pp: 1,
		fp: 2,
		actor: 'Visitante o persona registrada',
		objetivo: 'Recorrer el contenido público y encontrar publicaciones por texto, autor o canal.',
		criterios: [
			'Puedo recorrer el feed en orden cronológico y abrir el detalle de una publicación.',
			'Puedo buscar por texto, autor y canal y obtener resultados coherentes.',
			'Puedo ver solo lo que mi audiencia permite, sin contenido oculto por bloqueo o moderación.'
		],
		interfaz: [
			'Feed con estados de carga, vacío y error; tarjetas con canal y autor.',
			'Buscador con filtros por texto, autor y canal.',
			'Detalle con contenido completo y acciones disponibles según permisos.'
		],
		servicio: [
			'Compone la lista cronológica y aplica la regla única de visibilidad.',
			'Busca por texto y atributos de autor, canal y fecha.',
			'Resuelve el detalle y excluye contenido oculto o eliminado.'
		],
		datos: [
			'posts, posta_items, media y users para el feed.',
			'post_ocultos, links y post_veredictos para la visibilidad.',
			'users.busqueda para búsqueda full-text.'
		],
		reglas: [
			'El feed no reordena por popularidad ni por recomendación.',
			'Un contenido que no se puede ver se comporta como inexistente, también en la búsqueda.'
		]
	},
	{
		id: 'HU-12',
		titulo: 'Filtros y tarjeta pública',
		modulo: 'Feed',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '1,0',
		pp: 1,
		fp: 1,
		actor: 'Persona que busca o comparte contenido',
		objetivo: 'Acotar el feed y compartir una publicación fuera de la aplicación.',
		criterios: [
			'Puedo filtrar por contenido, precio, fecha y zona sin perder el orden cronológico.',
			'Puedo abrir una tarjeta pública de la publicación y descargarla como PDF.',
			'La tarjeta respeta la audiencia y no expone datos privados.'
		],
		interfaz: [
			'Panel de filtros con valores activos y acción de limpiar.',
			'Vista de tarjeta pública con autor, canal, contenido y fecha.',
			'Botón de descarga y estado de generación del PDF.'
		],
		servicio: [
			'Combina filtros sin alterar el orden por fecha de creación.',
			'Resuelve la publicación para la tarjeta aplicando visibilidad y exclusión de datos privados.',
			'Genera el PDF con el diseño público de la publicación.'
		],
		datos: [
			'posts: canal, fecha, precio y zona; posta_items: contenido.',
			'users: autor visible; media: imágenes incluidas.'
		],
		reglas: [
			'Un filtro nunca muestra contenido que la persona no puede ver.',
			'La tarjeta pública no incluye email, teléfono ni atributos ocultos.'
		]
	},
	{
		id: 'HU-13',
		titulo: 'Reacciones y adhesiones',
		modulo: 'Interacción',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,5',
		pp: 5,
		fp: 12,
		actor: 'Lector o interesado',
		objetivo: 'Responder a una publicación con una reacción o con el verbo propio del canal.',
		criterios: [
			'Puedo reaccionar con un emoji y quitarlo sin dejar duplicados.',
			'Puedo adherir con el verbo del canal y ver quiénes adhirieron.',
			'El contador se actualiza sin recargar la página.'
		],
		interfaz: [
			'Selector acotado de reacciones y estado de la elegida.',
			'Botón de adhesión con el verbo del canal y lista de participantes.',
			'Contadores y aviso de error si la operación no se guarda.'
		],
		servicio: [
			'Registra la interacción de forma idempotente por persona y publicación.',
			'Agrupa reacciones y adhesiones para el contador y la lista.',
			'Publica el cambio en vivo para las vistas abiertas.'
		],
		datos: [
			'posta_interacciones: tipo, autor y publicación.',
			'mensaje_reacciones para reacciones a mensajes; contadores derivados.'
		],
		reglas: [
			'Una persona no puede duplicar la misma reacción en la misma publicación.',
			'Quitar una reacción no elimina las demás reacciones de la publicación.'
		]
	},
	{
		id: 'HU-14',
		titulo: 'Guardados y encuestas',
		modulo: 'Interacción',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,1',
		pp: 5,
		fp: 11,
		actor: 'Lector o autor',
		objetivo: 'Guardar publicaciones para después y consultar a la audiencia con una encuesta.',
		criterios: [
			'Puedo guardar y quitar una publicación y encontrarla en mi lista.',
			'Puedo votar una sola vez en una encuesta y ver los resultados.',
			'Puedo crear una encuesta con opciones y cerrarla al resolver la publicación.'
		],
		interfaz: [
			'Acción de guardado con estado visible y lista de guardados.',
			'Encuesta con opciones, voto único y resultados actualizados.',
			'Indicador de voto emitido y total de participantes.'
		],
		servicio: [
			'Guarda la relación persona-publicación y la devuelve en la lista.',
			'Registra el voto una sola vez y calcula resultados agregados.',
			'Valida opciones y cierra la votación cuando la publicación se resuelve.'
		],
		datos: [
			'posta_interacciones: guardados; poll_votos: opción y persona.',
			'posta_items: bloque de encuesta y opciones.',
			'posts: estado para cerrar la votación.'
		],
		reglas: [
			'Un voto no se puede cambiar después de emitido.',
			'Los resultados no muestran quién votó qué.'
		]
	},
	{
		id: 'HU-15',
		titulo: 'Comentarios en hilos',
		modulo: 'Conversación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '3,1',
		pp: 3,
		fp: 7,
		actor: 'Lector',
		objetivo: 'Conversar sobre una publicación con respuestas ordenadas y sin perder el contexto.',
		criterios: [
			'Puedo comentar y responder a un comentario dentro de su hilo.',
			'Puedo reaccionar a un comentario y editarlo o borrarlo si es mío.',
			'El hilo conserva el orden y muestra las respuestas bajo el comentario padre.'
		],
		interfaz: [
			'Caja de comentario con envío y error visible.',
			'Árbol de respuestas con acciones de reacción, edición y baja.',
			'Confirmación de borrado y estado vacío del hilo.'
		],
		servicio: [
			'Crea el comentario y lo vincula a la publicación y al padre.',
			'Valida autoría para editar o borrar y conserva el hilo.',
			'Actualiza reacciones y contadores sin recargar.'
		],
		datos: [
			'mensajes: publicación, autor, padre, contenido y baja lógica.',
			'mensaje_reacciones: reacción por mensaje y persona.'
		],
		reglas: [
			'Solo el autor puede editar o borrar su comentario.',
			'Borrar un comentario no borra las respuestas: quedan visibles bajo el padre.'
		]
	},
	{
		id: 'HU-16',
		titulo: 'Mensajes directos',
		modulo: 'Conversación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '3,8',
		pp: 3,
		fp: 8,
		actor: 'Persona registrada',
		objetivo: 'Hablar en privado con otra persona y decidir con quién se mantiene la conversación.',
		criterios: [
			'Puedo abrir una conversación y enviar mensajes de texto o audio.',
			'Puedo aceptar, rechazar o silenciar una conversación recibida.',
			'Puedo cerrar una conversación y dejar de recibir mensajes nuevos.'
		],
		interfaz: [
			'Bandeja con conversaciones, estado y último mensaje.',
			'Vista de chat con envío, audio, estados de entrega y error.',
			'Solicitud pendiente con acciones de aceptar, rechazar y silenciar.'
		],
		servicio: [
			'Crea la conversación con estado pendiente y valida la relación entre las personas.',
			'Guarda mensajes, audios y lecturas; actualiza el estado de la conversación.',
			'Cierra la conversación de forma bilateral cuando corresponde.'
		],
		datos: [
			'conversations: participantes, estado y cierre.',
			'mensajes: autor, contenido, audio y fechas; conversation_reads: lectura.',
			'conversation_state: silencio y estado por persona.'
		],
		reglas: [
			'Una conversación no deseada no permite enviar mensajes hasta ser aceptada.',
			'El cierre bilateral impide nuevos mensajes para ambas partes.'
		]
	},
	{
		id: 'HU-17',
		titulo: 'Encuentros',
		modulo: 'Conversación',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '1,8',
		pp: 2,
		fp: 3,
		actor: 'Parte de un trato',
		objetivo: 'Coordinar lugar y momento de un encuentro y confirmar la asistencia.',
		criterios: [
			'Puedo pactar lugar y momento dentro de una conversación de trato.',
			'Puedo confirmar o cancelar mi asistencia y ver la del otro lado.',
			'El encuentro queda asociado a la conversación y no se pierde al recargar.'
		],
		interfaz: [
			'Formulario de lugar y fecha dentro del chat de trato.',
			'Confirmación de asistencia con estado por persona.',
			'Recordatorio visible en la conversación.'
		],
		servicio: [
			'Valida fecha, lugar y participantes antes de guardar el encuentro.',
			'Guarda la confirmación de cada parte y calcula el estado del encuentro.',
			'Emite el aviso correspondiente a la otra parte.'
		],
		datos: [
			'deal_terms: condiciones y encuentro del trato.',
			'conversations: vínculo con la conversación; notifications: aviso.'
		],
		reglas: [
			'Un encuentro no se considera confirmado si falta una de las partes.',
			'Cancelar no borra el encuentro: cambia su estado.'
		]
	},
	{
		id: 'HU-18',
		titulo: 'Seguimiento y cercanos',
		modulo: 'Red',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '6,0',
		pp: 5,
		fp: 13,
		actor: 'Persona registrada',
		objetivo: 'Armar una red de personas y separar los contactos cercanos del resto.',
		criterios: [
			'Puedo seguir y dejar de seguir a otra persona; si la cuenta es privada, la solicitud queda pendiente.',
			'Puedo marcar y desmarcar a alguien como cercano.',
			'Puedo ver mi lista de seguidos, seguidores y cercanos.'
		],
		interfaz: [
			'Botón de seguir/dejar de seguir con estado de solicitud.',
			'Acción de cercano y marca visible en el perfil.',
			'Listas de red con contadores y estados vacíos.'
		],
		servicio: [
			'Crea o elimina la relación de seguimiento según la privacidad de la cuenta.',
			'Gestiona la solicitud pendiente y la aceptación.',
			'Marca el contacto cercano y actualiza contadores.'
		],
		datos: [
			'links: origen, destino, tipo de vínculo y estado.',
			'users: visibilidad del perfil; notifications: aviso de solicitud.'
		],
		reglas: [
			'Una cuenta privada no recibe seguidores sin aceptación.',
			'Marcar como cercano no crea un vínculo bilateral.'
		]
	},
	{
		id: 'HU-19',
		titulo: 'Vínculos y bloqueos',
		modulo: 'Red',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '6,0',
		pp: 5,
		fp: 13,
		actor: 'Persona registrada',
		objetivo: 'Declarar relaciones con acuerdo mutuo y controlar lo que se ve y lo que llega.',
		criterios: [
			'Puedo pedir un vínculo bilateral y responder una solicitud recibida.',
			'Puedo bloquear o silenciar a una persona y revertirlo.',
			'El bloqueo corta la visibilidad y el silencio oculta sus avisos sin bloquear el perfil.'
		],
		interfaz: [
			'Solicitud de vínculo con estados pendiente, aceptado y rechazado.',
			'Acciones de bloquear y silenciar con confirmación.',
			'Indicadores de vínculo y bloqueo en el perfil.'
		],
		servicio: [
			'Crea la solicitud y exige aceptación de ambas partes para el vínculo.',
			'Registra bloqueo o silencio y actualiza la visibilidad.',
			'Filtra publicaciones, mensajes y avisos según el estado.'
		],
		datos: [
			'links: vínculo bilateral y estado.',
			'user_ajustes: silencio; post_ocultos: exclusiones; notifications: avisos.'
		],
		reglas: [
			'El vínculo bilateral no existe hasta que ambas partes aceptan.',
			'El silencio no impide ver el perfil; el bloqueo sí corta la interacción.'
		]
	},
	{
		id: 'HU-20',
		titulo: 'Perfil y avisos de red',
		modulo: 'Red',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '4,0',
		pp: 3,
		fp: 9,
		actor: 'Visitante o persona registrada',
		objetivo: 'Conocer a alguien desde su perfil y enterarse de lo que pasa en la red.',
		criterios: [
			'Puedo ver un perfil con su red, sus contadores y solo los datos que su visibilidad permite.',
			'Puedo recibir avisos de seguimiento, vínculos y actividad relevante.',
			'Puedo marcar un aviso como leído y conservar el historial.'
		],
		interfaz: [
			'Perfil público con foto, bio, red y contadores.',
			'Centro de avisos con no leídos, agrupación y acción de marcar leído.',
			'Avisos en vivo sin recargar la página.'
		],
		servicio: [
			'Compone el perfil aplicando visibilidad y bloqueos.',
			'Crea avisos por seguimiento, vínculo, reacción o moderación.',
			'Marca lecturas y emite el aviso en vivo.'
		],
		datos: [
			'users, user_names, user_atributos: perfil.',
			'links: red y contadores; notifications: avisos.',
			'push_subscriptions: avisos fuera de la pestaña.'
		],
		reglas: [
			'Un perfil privado no expone su red ni sus contadores a quien no tiene acceso.',
			'Un aviso leído no desaparece: cambia de estado.'
		]
	},
	{
		id: 'HU-21',
		titulo: 'Creación e ingreso a grupos',
		modulo: 'Grupos',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '5,0',
		pp: 4,
		fp: 8,
		actor: 'Persona',
		objetivo: 'Crear un grupo con su propia parcela y sumar gente por invitación o solicitud.',
		criterios: [
			'Puedo crear un grupo con nombre y @slug único y quedo como propietario.',
			'Puedo invitar a una persona o recibir su solicitud de ingreso y decidir si entra.',
			'El grupo tiene su propia página con publicaciones firmadas por el grupo.'
		],
		interfaz: [
			'Listado Mis grupos con la acción de crear el primero.',
			'Formulario con nombre, @slug, descripción, foto y tipo de grupo.',
			'Página del grupo con solapas de publicaciones, miembros y acerca de.'
		],
		servicio: [
			'Valida el slug único sin distinguir mayúsculas y reserva el nombre en la parcela del grupo.',
			'Registra la membresía del creador con rol propietario y estado activo.',
			'Resuelve invitación, solicitud y aceptación con la misma decisión de membresía.'
		],
		datos: [
			'grupos: slug, nombre, bio, foto, tipo, visibilidad y creador.',
			'grupo_miembros: grupo, persona, rol y estado.',
			'postas.grupo_id y búsqueda full-text del nombre del grupo.'
		],
		reglas: [
			'Un @slug pertenece a un solo grupo, sin importar mayúsculas.',
			'El creador no puede quedar sin membresía activa.',
			'El ingreso es por invitación o por solicitud aprobada; nunca automático en grupos privados.'
		]
	},
	{
		id: 'HU-22',
		titulo: 'Roles y propiedad del grupo',
		modulo: 'Grupos',
		prioridad: 'Media',
		estado: 'Terminada',
		horas: '4,0',
		pp: 3,
		fp: 7,
		actor: 'Propietario y administrador',
		objetivo: 'Ordenar el grupo con roles y dejar la propiedad en buenas manos al salir.',
		criterios: [
			'Como administrador puedo cambiar el rol de un miembro entre administrador y miembro.',
			'Como propietario puedo traspasar la propiedad y salir del grupo.',
			'Como administrador puedo quitar a un miembro, con confirmación previa.'
		],
		interfaz: [
			'Lista de miembros con su rol actual y el menú de acciones permitidas.',
			'Confirmación explícita antes de expulsar o de traspasar la propiedad.',
			'Aviso en la campana cuando cambia un rol o se cierra el grupo.'
		],
		servicio: [
			'Comprueba que quien actúa sea propietario o administrador del grupo.',
			'Traspasa la propiedad en una sola operación y deja al anterior dueño como miembro.',
			'Registra cada cambio de rol y cada baja en el historial de la membresía.'
		],
		datos: [
			'grupo_miembros: rol owner, admin o miembro; estado activo, invitado o solicitud.',
			'notificaciones: aviso por cambio de rol, ingreso o cierre del grupo.'
		],
		reglas: [
			'Solo el propietario traspasa la propiedad; un administrador no puede ascenderse a propietario.',
			'Al cerrar el grupo se purgan sus avisos y sus membresías.',
			'El último propietario no puede salir sin traspasar antes la propiedad.'
		]
	},
	{
		id: 'HU-23',
		titulo: 'Reportar y seguir reportes',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '1,4',
		pp: 1,
		fp: 2,
		actor: 'Persona registrada',
		objetivo: 'Avisar de un contenido problemático y saber en qué quedó el reporte.',
		criterios: [
			'Puedo reportar una publicación, un perfil o un mensaje con un motivo cerrado.',
			'Puedo ver el estado de mis reportes sin acceder al detalle de moderación.',
			'Recibo una confirmación y no puedo duplicar el mismo reporte abierto.'
		],
		interfaz: [
			'Acción de reportar con motivos cerrados y comentario opcional.',
			'Lista de reportes propios con estado y fecha.',
			'Confirmación de envío y aviso de reporte duplicado.'
		],
		servicio: [
			'Valida el objeto reportado y el motivo; crea el reporte.',
			'Evita duplicados abiertos de la misma persona sobre el mismo objeto.',
			'Expone el estado del reporte sin revelar notas internas.'
		],
		datos: [
			'reports: objeto, motivo, autor, estado y fechas.',
			'post_reports: reportes de publicaciones; audit_log: acciones.'
		],
		reglas: [
			'Un reporte cerrado no se reabre: se crea uno nuevo.',
			'El reportante no ve la identidad del moderador ni las notas internas.'
		]
	},
	{
		id: 'HU-24',
		titulo: 'Veredictos y sanciones',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '7,4',
		pp: 8,
		fp: 16,
		actor: 'Administrador de la plataforma',
		objetivo: 'Resolver reportes con un veredicto y aplicar la sanción que corresponda.',
		criterios: [
			'Puedo revisar la cola de reportes y ver el juicio de Laya como insumo, no como prueba.',
			'Puedo emitir un veredicto y suspender o restaurar una cuenta.',
			'Cada acción queda auditada y el reporte cambia de estado.'
		],
		interfaz: [
			'Cola de moderación con reporte, contenido y juicio de Laya.',
			'Formulario de veredicto con motivo y acción.',
			'Confirmación de suspensión y restauración con estado visible.'
		],
		servicio: [
			'Reúne reportes, contenido y juicios sin alterar el contenido original.',
			'Registra el veredicto y aplica ocultamiento, advertencia, suspensión o baja.',
			'Restaura cuentas o contenido cuando la sanción lo permite.'
		],
		datos: [
			'post_juicios y chat_juicios: clasificación de Laya.',
			'post_veredictos, reports: decisión y estado.',
			'users.suspendido_hasta, audit_log: sanción y trazabilidad.'
		],
		reglas: [
			'El juicio de Laya orienta la decisión; no la reemplaza.',
			'Una suspensión temporal no inicia sesión hasta que vence o se restaura.'
		]
	},
	{
		id: 'HU-25',
		titulo: 'Roles y auditoría',
		modulo: 'Moderación',
		prioridad: 'Alta',
		estado: 'Terminada',
		horas: '4,0',
		pp: 3,
		fp: 11,
		actor: 'Administrador de la plataforma',
		objetivo: 'Administrar permisos y revisar lo actuado sin poder borrar el registro.',
		criterios: [
			'Puedo cambiar el rol de una cuenta y ver el cambio reflejado en sus permisos.',
			'Puedo consultar la auditoría de solo inserción con fecha, actor y acción.',
			'Puedo buscar por cuenta o tipo de acción y distinguir acciones administrativas.'
		],
		interfaz: [
			'Lista de cuentas con rol actual y acción de cambio.',
			'Tabla de auditoría con filtros y detalle de la acción.',
			'Confirmación antes de un cambio de rol.'
		],
		servicio: [
			'Valida que el cambio de rol no deje la plataforma sin administrador.',
			'Registra la acción con actor, objetivo, motivo y fecha.',
			'Expone la auditoría en solo lectura y sin edición.'
		],
		datos: [
			'roles y users: rol vigente.',
			'audit_log: actor, acción, objetivo y fecha; jobs: tareas administrativas.'
		],
		reglas: [
			'La auditoría no se edita ni se borra desde la aplicación.',
			'Un administrador no puede quitarse a sí mismo el último rol administrativo.'
		]
	}
];

/** Una sola figura APA con todas las historias agrupadas por módulo. */
export const FIGURAS_HU = (): import('./tipos').Bloque[] => [
	{
		tipo: 'hu',
		id: 'hu-historias',
		leyenda: 'Historias de usuario por módulo.',
		historias: HISTORIAS
	}
];
