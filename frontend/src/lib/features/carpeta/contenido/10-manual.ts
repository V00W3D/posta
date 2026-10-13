// Manual de usuario — capítulo 10: guía paso a paso con el frente real.
// Capturas a 1440 px en tema claro (bun scripts/carpeta.ts capturas).

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_MANUAL`. */
export const SECCION_MANUAL: Seccion = {
			id: 'manual',
			numero: '10',
			title: 'Manual de usuario',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Guía paso a paso con el frente real: capturas a 1440 px en tema claro, con sesión de prueba (datos demo, nada personal). Procedimiento: bun scripts/carpeta.ts capturas (CDP contra headless-shell).'
				},
				{
					tipo: 'tabla',
					id: 'manual-trazabilidad',
					cabeza: ['Guía', 'Historia', 'Casos de uso'],
					leyenda: 'Trazabilidad: cada paso del manual ejecuta casos de uso del capítulo 4.',
					rows: [
						['MU-01, MU-02', 'HU-01', 'CU-01 a CU-04'],
						['MU-03, MU-14', 'HU-03', 'CU-11 a CU-13'],
						['MU-04, MU-15', 'HU-02', 'CU-07 a CU-10'],
						['MU-05, MU-13', 'HU-04, HU-05, HU-06', 'CU-14 a CU-23'],
						['MU-06', 'HU-08', 'CU-29 a CU-31'],
						['MU-07, MU-17, MU-18', 'HU-09', 'CU-32 a CU-35'],
						['MU-08, MU-12, MU-16', 'HU-07', 'CU-24 a CU-28'],
						['MU-09', 'HU-12', 'CU-41 a CU-44'],
						['MU-10, MU-20', 'HU-10, HU-11', 'CU-36 a CU-40'],
						['MU-11', 'Transversal', '—'],
						['MU-19', 'HU-01, HU-12', 'CU-05, CU-06, CU-43']
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-01 Crear cuenta' },
				{
					tipo: 'captura',
					id: 'fig-manual-registro',
					src: '/capturas/manual-registro.png',
					leyenda: 'Formulario de creación de cuenta.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-registro',
					src: '/capturas/manual-paso-registro.png',
					leyenda: 'Crear cuenta: usuario (1) y email (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Completar usuario, email, contraseña y nombre (teléfono opcional)',
						'2. Dar un email válido: ahí llega el código de verificación',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Abrir /register o tocar Crear cuenta.',
						'Elegir usuario (3 a 30 caracteres, sin espacios), email, contraseña y nombre; el teléfono es opcional.',
						'Al registrarse llega un código para verificar el email; sin esa verificación la cuenta queda limitada.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-02 Ingresar' },
				{
					tipo: 'captura',
					id: 'fig-manual-login',
					src: '/capturas/manual-login.png',
					leyenda: 'Ingreso con usuario o email y contraseña.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-manual-recupero',
					src: '/capturas/manual-recupero.png',
					leyenda: 'Recupero: se pide el enlace al email (respuesta idéntica exista o no la cuenta).',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'Abrir /login, escribir usuario o email y contraseña.',
						'Recordarme en este dispositivo deja la sesión iniciada; en una computadora compartida no se marca.',
						'Si hay segundo factor activado, pide el código de 6 dígitos tras la contraseña; ¿Olvidaste tu contraseña? inicia el recupero.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-03 Recorrer el feed' },
				{
					tipo: 'captura',
					id: 'fig-manual-feed',
					src: '/capturas/manual-feed.png',
					leyenda: 'Feed con pestañas por canal y panel de filtros.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-feed',
					src: '/capturas/manual-paso-feed.png',
					leyenda: 'Feed: buscador (1), canales (2) y publicar (3).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Buscar publicaciones, personas y grupos con tolerancia a tildes',
						'2. Cambiar de canal con las pestañas (Mercado, Eventos, Ayuda, Alertas, Sistema)',
						'3. Abrir el editor con Publicar',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Las pestañas Todo, Siguiendo, Mercado, Eventos, Ayuda, Alertas y Sistema filtran por canal.',
						'El panel Filtros combina palabras, persona, grupo, fechas, solo con fotos y zona; se aplica con Aplicar.',
						'El buscador de arriba encuentra publicaciones, personas y grupos con tolerancia a tildes.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-04 Publicar' },
				{
					tipo: 'captura',
					id: 'fig-manual-publicar',
					src: '/capturas/manual-publicar.png',
					leyenda: 'Nueva publicación: audiencia, canal y editor de bloques.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-publicar',
					src: '/capturas/manual-paso-publicar.png',
					leyenda: 'Publicar: canal (1), texto (2) y envío (3).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Elegir el canal; mercado pide precio, operación y zona',
						'2. Escribir con formato, fotos, listas y tablas',
						'3. Publicar: queda visible según la audiencia elegida',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Tocar Publicar; primero se elige quién la ve (Pública, Seguidores, Amigos, Mejores, Pareja, Grupo o Elegir).',
						'Luego el canal: mercado pide precio, operación y zona (país y provincia); eventos pide fecha y lugar.',
						'El editor acepta texto con formato, fotos, listas, tablas y notas de voz: el micrófono graba con Opus y la nota queda como bloque de audio.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-05 Ver el detalle e interactuar' },
				{
					tipo: 'captura',
					id: 'fig-manual-detalle',
					src: '/capturas/manual-detalle.png',
					leyenda: 'Detalle con comentarios, métricas y resolución.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-detalle',
					src: '/capturas/manual-paso-detalle.png',
					leyenda: 'Detalle: reacciones (1), comentar (2) y autor (3).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Reaccionar o adherir a la publicación',
						'2. Escribir un comentario en el hilo',
						'3. Abrir el perfil del autor',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Las pestañas Comentarios, Métricas y Más separan la conversación de los números.',
						'En mercado, Confirmar disponibilidad avanza la venta; la oferta de un comprador llega como comentario.',
						'La autora resuelve, edita o da de baja desde el menú de la publicación.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-06 Mensajes directos' },
				{
					tipo: 'captura',
					id: 'fig-manual-mensajes',
					src: '/capturas/manual-mensajes.png',
					leyenda: 'Bandeja con chats y solicitudes.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-mensajes',
					src: '/capturas/manual-paso-mensajes.png',
					leyenda: 'Mensajes: nuevo chat (1) y pestañas (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Tocar Nuevo para empezar una conversación',
						'2. Alternar entre Chats y Solicitudes',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Nuevo empieza una conversación buscando a la persona.',
						'La pestaña Solicitudes recibe los pedidos de chat: hay que aceptar antes de conversar.',
						'El micrófono del compositor manda notas de voz (Opus, como WhatsApp); el audio viaja como mensaje y se escucha en el hilo.',
						'Desde el menú de un chat se exporta o imprime la conversación.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-07 Grupos' },
				{
					tipo: 'captura',
					id: 'fig-manual-grupos',
					src: '/capturas/manual-grupos.png',
					leyenda: 'Grupos con acción para crear el primero.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-grupos',
					src: '/capturas/manual-paso-grupos.png',
					leyenda: 'Grupos: crear (1).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Tocar Crear grupo para organizar salidas, compras o comunidad',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Crear grupo pide nombre y descripción; la creadora queda como propietaria.',
						'Propietaria y administradoras invitan, aceptan solicitudes y cambian roles; la propiedad se traspasa.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-08 Perfil' },
				{
					tipo: 'captura',
					id: 'fig-manual-perfil',
					src: '/capturas/manual-perfil.png',
					leyenda: 'Perfil con publicaciones y datos.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-perfil',
					src: '/capturas/manual-paso-perfil.png',
					leyenda: 'Perfil: editar (1) y reacciones (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Tocar Editar perfil para cambiar nombre, foto y datos',
						'2. Reaccionar desde el perfil',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Las pestañas Publicaciones y Sobre mí separan la actividad de los datos.',
						'En perfil ajeno se sigue, se pide vínculo o se bloquea; en el propio se edita con Editar perfil.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-09 Ajustes y datos' },
				{
					tipo: 'captura',
					id: 'fig-manual-ajustes',
					src: '/capturas/manual-ajustes.png',
					leyenda: 'Ajustes por secciones con ayuda contextual.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'Perfil, Seguridad (contraseña y segundo factor), Privacidad, Avisos, Bloqueados, Apariencia y Mis datos.',
						'Mis datos exporta la copia en JSON, ZIP o CSV por tabla; Zona de peligro da de baja la cuenta (reversible).'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-10 Administración' },
				{
					tipo: 'captura',
					id: 'fig-manual-admin',
					src: '/capturas/manual-admin.png',
					leyenda: 'Panel admin: usuarios, reportes y auditoría.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-admin',
					src: '/capturas/manual-paso-admin.png',
					leyenda: 'Administración: usuarios, reportes y auditoría.',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Gestionar usuarios: suspender, restaurar y cambiar rol',
						'2. Resolver la cola de reportes',
						'3. Consultar la auditoría',
					]
				},
				{
					tipo: 'lista',
					items: [
						'Solo rol administrador: /admin con Usuarios, Reportes y Auditoría.',
						'Los reportes se resuelven con descarte, ocultamiento, advertencia, suspensión o baja; todo queda en auditoría.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-11 Avisos' },
				{
					tipo: 'captura',
					id: 'fig-manual-notificaciones',
					src: '/capturas/manual-notificaciones.png',
					leyenda: 'Avisos agrupados por semana, con filtro sin leer.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-notificaciones',
					src: '/capturas/manual-paso-notificaciones.png',
					leyenda: 'Avisos: campana con contador (1), pestañas y marcar todo como leído.',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Tocar la campana para abrir los avisos',
						'2. Filtrar por Sin leer o marcar todo como leído'
					]
				},
				{
					tipo: 'lista',
					items: [
						'La campana muestra el contador de sin leer; cada aviso lleva a su objeto (mensaje, comentario o reporte).',
						'El engranaje abre las preferencias de avisos.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-12 Solicitudes' },
				{
					tipo: 'captura',
					id: 'fig-manual-solicitudes',
					src: '/capturas/manual-solicitudes.png',
					leyenda: 'Solicitudes pendientes con aceptar y rechazar.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-solicitudes',
					src: '/capturas/manual-paso-solicitudes.png',
					leyenda: 'Solicitudes: aceptar (1) o rechazar cada pedido.',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Revisar cada solicitud pendiente',
						'2. Aceptar o rechazar; al aceptar se crea el vínculo'
					]
				},
				{
					tipo: 'lista',
					items: [
						'Las solicitudes llegan por seguimiento, invitación a grupo o conversación pendiente.',
						'Rechazar no avisa a la otra parte; bloquear evita nuevos pedidos.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-13 Guardados' },
				{
					tipo: 'captura',
					id: 'fig-manual-guardados',
					src: '/capturas/manual-guardados.png',
					leyenda: 'Guardados con estrella y acceso al feed.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-guardados',
					src: '/capturas/manual-paso-guardados.png',
					leyenda: 'Guardados: lista privada (1) con la publicación guardada.',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Abrir Guardados desde el lateral',
						'2. Quitar con la estrella cuando ya no hace falta'
					]
				},
				{
					tipo: 'lista',
					items: [
						'Cualquier publicación se guarda con su estrella y queda en esta lista privada.',
						'Solo la ve su dueña: sirve de archivo personal antes de compartir o para releer.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-14 Buscar con palabras y filtros' },
				{
					tipo: 'captura',
					id: 'fig-manual-buscar',
					src: '/capturas/manual-buscar.png',
					leyenda: 'Búsqueda «monitor»: resultado con etiquetas y panel de filtros.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-buscar',
					src: '/capturas/manual-paso-buscar.png',
					leyenda: 'Buscar: caja superior (1) y panel FILTROS (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Escribir en la caja superior o abrir /feed?q=palabra',
						'2. Afinar con FILTROS: palabras, persona, grupo, fechas o solo con fotos',
						'3. Tocar Aplicar; Quitar filtros vuelve al feed completo'
					]
				},
				{
					tipo: 'lista',
					items: [
						'La búsqueda cubre publicaciones, personas y grupos desde la misma caja.',
						'Las tarjetas del resultado traen sus etiquetas automáticas: sirven de atajo para buscar por tema.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-15 Publicar desde el feed' },
				{
					tipo: 'captura',
					id: 'fig-manual-post-nueva',
					src: '/capturas/manual-post-nueva.png',
					leyenda: 'Modal Publicar del feed: audiencia, canal y editor con formato.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Tocar el botón Publicar del encabezado (abre el modal sin salir del feed)',
						'2. Elegir quién la ve: Pública, Seguidores, Amigos, Mejores, Pareja o Grupo',
						'3. Elegir canal (Mercado, Eventos, Ayuda, Alertas) y escribir con formato, fotos o audio',
						'4. Tocar Publicar; el borrador se conserva si se sale a mitad de camino'
					]
				},
				{
					tipo: 'lista',
					items: [
						'A diferencia de antes, no hay página separada: se publica sin salir del feed.',
						'En Mercado conviene foto y precio en el texto: la tarjeta genera etiquetas sola.'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-16 Visitar un perfil y seguir' },
				{
					tipo: 'captura',
					id: 'fig-manual-perfil-ajeno',
					src: '/capturas/manual-perfil-ajeno.png',
					leyenda: 'Perfil ajeno privado: solicitud pendiente y publicaciones ocultas.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-perfil-ajeno',
					src: '/capturas/manual-paso-perfil-ajeno.png',
					leyenda: 'Perfil ajeno: estado Solicitado (1) y botón Mensaje (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Abrir /user/nombre desde la búsqueda o tocando un autor',
						'2. Tocar Seguir; si la cuenta es privada queda Solicitado hasta que acepte',
						'3. Mensaje abre una conversación directa sin necesidad de seguir'
					]
				},
				{
					tipo: 'lista',
					items: [
						'Las cuentas privadas no muestran publicaciones ni seguidos a quien no aceptaron.',
						'Quien recibe la solicitud la acepta o rechaza desde Avisos o Solicitudes (MU-11 y MU-12).'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-17 Crear un grupo' },
				{
					tipo: 'captura',
					id: 'fig-manual-grupo-nuevo',
					src: '/capturas/manual-grupo-nuevo.png',
					leyenda: 'Formulario de grupo: nombre, @slug, descripción, foto y tipo.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Abrir /grupos/nuevo desde la sección Grupos',
						'2. Poner nombre y @slug único (minúsculas, sin espacios)',
						'3. Elegir tipo: Público se ve y se pide unirse; Cerrado u Oculto restringen',
						'4. Crear: quien crea queda administradora del grupo'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-18 Moverse dentro del grupo' },
				{
					tipo: 'captura',
					id: 'fig-manual-grupo-detalle',
					src: '/capturas/manual-grupo-detalle.png',
					leyenda: 'Grupo Club de lectura: solapas, miembros y publicar como grupo.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-grupo-detalle',
					src: '/capturas/manual-paso-grupo-detalle.png',
					leyenda: 'Grupo: publicar como grupo (1) y lista de miembros (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Publicar como grupo firma la tarjeta con el grupo en vez del usuario',
						'2. Miembros muestra quién está y con qué rol; la admin invita y modera',
						'3. Acerca de reúne reglas y descripción para visitas nuevas'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-19 Seguridad, sesiones y datos' },
				{
					tipo: 'captura',
					id: 'fig-manual-seguridad',
					src: '/capturas/manual-seguridad.png',
					leyenda: 'Seguridad: contraseña, email, teléfono, sesiones y segundo factor.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-seguridad',
					src: '/capturas/manual-paso-seguridad.png',
					leyenda: 'Seguridad: contraseña (1) y segundo factor (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. La contraseña se cambia desde Mi cuenta; al cambiarla se cierran las demás sesiones',
						'2. El segundo factor pide un código de 6 dígitos de la app autenticadora en cada ingreso',
						'3. Cada email o teléfono nuevo se verifica con código antes de quedar activo'
					]
				},
				{
					tipo: 'captura',
					id: 'fig-manual-sesiones',
					src: '/capturas/manual-sesiones.png',
					leyenda: 'Sesiones abiertas: este dispositivo y botón para cerrar cada una.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-sesiones',
					src: '/capturas/manual-paso-sesiones.png',
					leyenda: 'Sesiones: la actual marcada (1) y Cerrar las demás (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Revisar /sesiones si llega un aviso de ingreso desconocido',
						'2. Cerrar una por una o todas juntas con Cerrar las demás',
						'3. La lista muestra dispositivo y último uso de cada sesión'
					]
				},
				{
					tipo: 'captura',
					id: 'fig-manual-datos',
					src: '/capturas/manual-datos.png',
					leyenda: 'Mis datos: descarga de la copia y dar de baja la cuenta.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-datos',
					src: '/capturas/manual-paso-datos.png',
					leyenda: 'Datos: pedir la copia con la contraseña actual (1).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Pedir la copia con la contraseña: baja perfil, publicaciones, mensajes y guardados',
						'2. El enlace dura 24 horas y solo sirve para esa cuenta; una copia por día',
						'3. Dar de baja elimina la cuenta en 30 días; volver a entrar en ese plazo la restaura'
					]
				},
				{ tipo: 'subtitulo', texto: 'MU-20 Administración: reportes y auditoría' },
				{
					tipo: 'captura',
					id: 'fig-manual-admin-reportes',
					src: '/capturas/manual-admin-reportes.png',
					leyenda: 'Reportes: denuncia por spam pendiente con vista previa.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-paso-admin-reportes',
					src: '/capturas/manual-paso-admin-reportes.png',
					leyenda: 'Reportes: solapa con contador (1) y motivo (2).',
					fuente: 'Captura anotada 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Cada denuncia agrupa objeto, vista previa, motivo frecuente y cantidad',
						'2. Al abrirla se resuelve: se descarta, se borra el contenido o se sanciona al autor',
						'3. Todo veredicto queda firmado en auditoría con administradora y fecha'
					]
				},
				{
					tipo: 'captura',
					id: 'fig-manual-admin-auditoria',
					src: '/capturas/manual-admin-auditoria.png',
					leyenda: 'Auditoría: evento de moderación con actor, acción, IP y fecha.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'lista',
					items: [
						'1. Filtrar por acción, administradora y rango de fechas',
						'2. Nada se borra: la auditoría es solo lectura y prueba cada decisión del equipo'
					]
				},
			]
};
