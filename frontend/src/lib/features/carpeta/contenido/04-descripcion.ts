// Descripción — requerimientos, actores, casos de uso, alcance,
// limitaciones, cumplimiento, diseño y modelo (resumen).

import type { Seccion } from './tipos';
import { CU_ROWS } from './casos-uso';

// Propósito: rango de CU de una historia para la matriz (CU-01 a CU-06).
/** Símbolo exportado `rangoCU`. */
const rangoCU = (hu: string): string => {
	const ids = CU_ROWS.filter((r) => r[1] === hu).map((r) => r[0]);
	return ids.length > 1 ? `${ids[0]} a ${ids[ids.length - 1]}` : (ids[0] ?? hu);
};

/** Símbolo exportado `SECCION_DESCRIPCION`. */
export const SECCION_DESCRIPCION: Seccion = {
	id: 'descripcion',
	numero: '4',
	title: 'Descripción del Proyecto',
	bloques: [],
	subsecciones: [
		{
			id: 'requerimientos',
			numero: '4.1',
			title: 'Requerimientos funcionales y no funcionales',
			bloques: [
				{
					tipo: 'tabla',
					id: 'req-funcionales',
					cabeza: ['ID', 'Requerimiento', 'Estado'],
					leyenda: 'Requerimientos funcionales.',
					rows: [
						['RF-01', 'Registro de personas y empresas con validación', 'Cumple'],
						['RF-02', 'Login con sesión por dispositivo, rotación y detección de robo', 'Cumple'],
						['RF-03', 'Logout con revocación y gestión de sesiones activas', 'Cumple'],
						['RF-04', 'Verificación de email y teléfono con código; recupero de clave', 'Cumple'],
						['RF-05', 'Segundo factor TOTP con desafío en el login', 'Cumple'],
						['RF-06', 'Perfil: nombres, bio, foto, atributos con visibilidad y tienda de empresa', 'Cumple'],
						['RF-07', 'Publicar con creador de documentos por bloques, canal y estilo', 'Cumple'],
						['RF-08', 'Plantillas por canal con renglones obligatorios (mercado y eventos)', 'Cumple'],
						['RF-09', 'Feed cronológico paginado con búsqueda y filtros', 'Cumple'],
						['RF-10', 'Edición, resolución y baja lógica de publicaciones', 'Cumple'],
						['RF-11', 'Reacciones de emoji, adhesiones por verbo de canal y guardados', 'Cumple'],
						['RF-12', 'Encuestas y quiz dentro de una publicación', 'Cumple'],
						['RF-13', 'Comentarios con hilos, reacciones, edición y borrado propio', 'Cumple'],
						['RF-14', 'Audiencia por nivel en publicaciones, perfiles y grupos', 'Cumple'],
						['RF-15', 'Seguimiento con solicitudes, cercanos, vínculos bilaterales, bloqueo y silencio', 'Cumple'],
						['RF-16', 'Mensajes directos con solicitud, lectura, silencio y ocultamiento', 'Cumple'],
						['RF-17', 'Grupos con roles, invitaciones, solicitudes y traspaso', 'Cumple'],
						['RF-18', 'Notificaciones agrupadas con contador y entrega en tiempo real', 'Cumple'],
						['RF-19', 'Reportes con motivos cerrados, cola de moderación y suspensión', 'Cumple'],
						['RF-20', 'Auditoría de acciones administrativas', 'Cumple'],
						['RF-21', 'Juicios de Laya: veredictos de postas, señales en directos y reputación', 'Cumple'],
						['RF-22', 'Ajustes de privacidad, exportación de datos y baja con restauración', 'Cumple'],
						['RF-23', 'Búsqueda de personas y grupos; sugerencias de cuentas', 'Cumple'],
						['RF-24', 'Tarjeta para compartir y vista previa de enlaces', 'Cumple'],
						['RF-25', 'Aceptación de términos versionados', 'Cumple'],
						['RF-26', 'ABM de usuarios desde el panel de administración: baja lógica, restauración y cambio de rol', 'Cumple']
					]
				},
				{
					tipo: 'tabla',
					id: 'req-no-funcionales',
					cabeza: ['ID', 'Requerimiento', 'Estado'],
					leyenda: 'Requerimientos no funcionales.',
					rows: [
						['RNF-01', 'Mutaciones solo con sesión válida', 'Cumple'],
						['RNF-02', 'Validación en cliente y servidor', 'Cumple'],
						['RNF-03', 'Passwords con Argon2id, nunca en claro', 'Cumple'],
						['RNF-04', 'Tokens opacos con hash SHA-256 en base', 'Cumple'],
						['RNF-05', 'Errores con sobre {error:{code,message}}', 'Cumple'],
						['RNF-06', 'Interfaz en español, temas claro y oscuro, responsive', 'Cumple'],
						['RNF-07', 'Trazabilidad de desarrollo en Git', 'Cumple'],
						['RNF-08', 'Un único predicado de visibilidad; lo oculto responde 404 como lo inexistente', 'Cumple'],
						['RNF-09', 'Límites de uso e idempotencia compartidos entre instancias vía base de datos', 'Cumple'],
						['RNF-10', 'Imágenes reencodadas a WebP sin metadatos EXIF y deduplicadas por hash', 'Cumple'],
						['RNF-11', 'Observabilidad: salud, disponibilidad, métricas y contrato OpenAPI', 'Cumple']
					]
				}
			]
		},
		{
			id: 'requerimientos-hwsw',
			numero: '4.2',
			title: 'Requerimientos de hardware y software',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Mínimos para correr el sistema: el cliente es una SPA estática (cualquier hosting sirve); el servidor necesita Bun y PostgreSQL 16 en la misma red o máquina.'
				},
				{
					tipo: 'tabla',
					id: 'req-cliente',
					cabeza: ['Recurso', 'Mínimo'],
					leyenda: 'Requerimientos del cliente.',
					rows: [
						['Navegador', 'Versión vigente de Chrome, Edge, Firefox o Safari, con JavaScript activado'],
						['Pantalla', '360 px de ancho (móvil) en adelante; 1440 px recomendado para el panel admin'],
						['Red', 'Banda ancha para fotos y tiempo real; la lectura funciona con conexiones lentas'],
						['Notificaciones push', 'Navegador con Push API y Service Workers (no disponible en modo incógnito iOS)']
					]
				},
				{
					tipo: 'tabla',
					id: 'req-servidor',
					cabeza: ['Recurso', 'Mínimo'],
					leyenda: 'Requerimientos del servidor.',
					rows: [
						['CPU', '1 vCPU'],
						['Memoria', '1 GB (2 GB recomendados con seed demo y Laya en marcha)'],
						['Disco', '10 GB SSD (base + fotos locales + WAL de Postgres)'],
						['Sistema', 'Linux x86_64 con Bun 1.x y PostgreSQL 16 con extensiones de búsqueda en español'],
						['Red', 'HTTPS con certificado válido; cookies seguras para app + API en orígenes distintos']
					]
				}
			]
		},
		{
			id: 'actores-casos',
			numero: '4.3',
			title: 'Actores y casos de uso',
			bloques: [
				{
					tipo: 'tabla',
					id: 'actores',
					cabeza: ['Actor', 'Rol'],
					leyenda: 'Actores del sistema y su rol.',
					rows: [
						['Visitante', 'lectura pública de lo que su audiencia permite'],
						['Persona registrada', 'publica, reacciona, comenta, sigue, conversa y administra su privacidad'],
						['Cuenta de empresa', 'lo anterior más una tienda con datos de negocio'],
						['Integrante de grupo', 'rol de propietario, administrador o miembro'],
						['Administrador de la plataforma', 'modera reportes, suspende, cambia roles y consulta la auditoría'],
						['Laya', 'servicio local de clasificación sobre publicaciones y conversaciones, sin intervenir en ellas']
					]
				},
								{
					tipo: 'tabla',
					id: 'casos-uso',
					cabeza: ['Caso', 'Historia', 'Título'],
					leyenda: 'Casos de uso del sistema: 46 CU en 12 historias (regla 1 HU = N CU).',
					rows: CU_ROWS.map((r) => [r[0], r[1], r[2]]),
				},
				{
					tipo: 'figura',
					id: 'fig-casos-uso-cuenta',
					svg: 'usecaseA',
					leyenda: 'Casos de uso de cuenta, publicación, resolución, privacidad, reacción y comentario por HU. El admin usa la app (HU-01, HU-02) y además modera (HU-11).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-casos-uso-busqueda',
					svg: 'usecaseB',
					leyenda: 'Casos de uso de feed, vínculos, mensajes, grupos, reportes y moderación.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Cada tarjeta HU ejecuta sus N casos de uso en un flujo. Los tres críticos —cuenta, publicación y moderación— se modelan como diagramas de flujo.'
				},
				{
					tipo: 'figura',
					id: 'fig-flow-auth',
					svg: 'flowAuth',
					leyenda: 'Flujo de cuenta (HU-01): registro, verificación, login, 2FA y sesiones.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-flow-publicar',
					svg: 'flowPublicar',
					leyenda: 'Flujo de publicación (HU-02): canal, audiencia, excepto y cola de etiquetado.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-flow-moderar',
					svg: 'flowModerar',
					leyenda: 'Flujo de moderación (HU-10 y HU-11): reporte, cola, veredicto, sanción y auditoría.',
					fuente: 'Elaboración propia.'
				}
			]
		},
		{
			id: 'historias',
			numero: '4.4',
			title: 'Historias de usuario',
			bloques: [
				{
					tipo: 'tabla',
					id: 'historias-usuario',
					cabeza: ['ID', 'Historia', 'Prioridad'],
					leyenda: 'Historias de usuario.',
					rows: [
						['HU-01', 'Como visitante quiero registrarme, verificar mi cuenta e iniciar sesión (con segundo factor si lo activé).', 'Alta'],
						['HU-02', 'Como persona registrada quiero publicar en un canal con la audiencia que elijo.', 'Alta'],
						['HU-03', 'Como persona registrada quiero recorrer el feed, buscar y filtrar por canal, foto, precio y zona.', 'Alta'],
						['HU-04', 'Como persona registrada quiero reaccionar, adherir con el verbo del canal, guardar y votar encuestas.', 'Media'],
						['HU-05', 'Como persona registrada quiero comentar en hilos y reaccionar a comentarios.', 'Media'],
						['HU-06', 'Como autora quiero resolver, editar o dar de baja mi publicación.', 'Media'],
						['HU-07', 'Como persona registrada quiero seguir, pedir vínculo bilateral, bloquear o silenciar.', 'Alta'],
						['HU-08', 'Como persona registrada quiero conversar por mensaje directo aceptando antes la solicitud.', 'Alta'],
						['HU-09', 'Como integrante quiero crear grupos, invitar, cambiar roles y traspasar la propiedad.', 'Media'],
						['HU-10', 'Como persona registrada quiero reportar una posta, un perfil, un grupo o un mensaje.', 'Alta'],
						['HU-11', 'Como administradora quiero resolver reportes, suspender cuentas y consultar la auditoría.', 'Alta'],
						['HU-12', 'Como persona registrada quiero gestionar mi privacidad, exportar mis datos y darme de baja.', 'Media']
					]
				}
			]
		},
		{
			id: 'reglas',
			numero: '4.5',
			title: 'Reglas de negocio',
			bloques: [
								{
					tipo: 'tabla',
					id: 'reglas-negocio',
					cabeza: ['Regla', 'Descripción'],
					leyenda: 'Reglas de negocio.',
					rows: [
						['RN-01 Cuentas y acceso',
						'el registro valida identidad; la sesión es por dispositivo con rotación y detección de robo; el segundo factor es opcional; existen roles Admin y Usuario.'],
						['RN-02 Publicaciones',
						'cuatro canales fijos; mercado pide precio y foto, eventos aceptan fecha y lugar; la audiencia se elige por nivel; el feed es cronológico, sin ranking de recomendación.'],
						['RN-03 Zona',
						'el lugar del canal mercado es declarado (país y provincia), sin GPS ni IP.'],
						['RN-04 Red',
						'el seguimiento puede requerir solicitud; el vínculo bilateral exige aceptación mutua; el bloqueo y el silencio cortan la visibilidad; el mensaje directo exige solicitud previa.'],
						['RN-05 Grupos',
						'roles propietario, administrador y miembro; ingreso por invitación o solicitud; la propiedad se traspasa.'],
						['RN-06 Moderación',
						'motivos de reporte cerrados; cola de moderación con descarte, ocultamiento, advertencia, suspensión y baja; auditoría de solo inserción.'],
						['RN-07 Datos',
						'borrado lógico con restauración; exportación de la copia de datos; baja de cuenta reversible.'],
					]
				}
			]
		},
		{
			id: 'trazabilidad',
			numero: '4.6',
			title: 'Matriz de trazabilidad',
			bloques: [
				{
					tipo: 'tabla',
					id: 'matriz-trazabilidad',
					cabeza: ['Historia', 'Requerimientos', 'Casos de uso'],
					leyenda: 'Trazabilidad: historia, requerimientos y sus N casos de uso.',
					rows: [
						['HU-01', 'RF-01, RF-02, RF-03, RF-04, RF-05', rangoCU('HU-01')],
						['HU-02', 'RF-07, RF-08, RF-14', rangoCU('HU-02')],
						['HU-03', 'RF-09, RF-23', rangoCU('HU-03')],
						['HU-04', 'RF-11, RF-12', rangoCU('HU-04')],
						['HU-05', 'RF-13', rangoCU('HU-05')],
						['HU-06', 'RF-10', rangoCU('HU-06')],
						['HU-07', 'RF-15', rangoCU('HU-07')],
						['HU-08', 'RF-16', rangoCU('HU-08')],
						['HU-09', 'RF-17', rangoCU('HU-09')],
						['HU-10', 'RF-19', rangoCU('HU-10')],
						['HU-11', 'RF-19, RF-20, RF-26', rangoCU('HU-11')],
						['HU-12', 'RF-06, RF-22, RF-25', rangoCU('HU-12')]
					]
				}
			]
		},
		{
			id: 'alcance',
			numero: '4.7',
			title: 'Alcance y limitaciones',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Alcance: API REST completa para el ciclo de vida de la posta (alta, detalle, edición, resolución y baja), la red social (seguimiento, cercanos, vínculos, bloqueo y silencio), la conversación (comentarios, mensajes directos con audio, y grupos), las notificaciones con canal de eventos en tiempo real, la moderación y la administración; cliente web como SPA estática con panel admin en /admin; verificación de email y teléfono con código, recupero de clave, segundo factor TOTP, exportación de datos y baja con restauración. El feed se ordena por fecha de creación y no usa ranking de recomendación. Laya depende de un servicio de modelo local configurable. Limitaciones explícitas: sin agente de voz, sin borradores con endpoint, sin federación con otras redes, sin empaquetado instalable y listados paginados con un máximo de 50 resultados por página.'
				},
								{
					tipo: 'tabla',
					id: 'interesados',
					cabeza: ['Interesado', 'Poder', 'Interés', 'Trato'],
					leyenda: 'Matriz de poder e interés (Gestión, U3).',
					rows: [
						['Ruth Díaz (tutora)', 'Alto', 'Alto', 'Gestionar de cerca: revisiones y criterios de la carpeta.'],
						['Raúl Politi (segundo tutor)', 'Alto', 'Alto', 'Gestionar de cerca: criterios de Gestión y de Análisis de Datos aplicados en esta carpeta.'],
						['Tribunal de Mesa I', 'Alto', 'Bajo', 'Mantener satisfecho: carpeta + demo + defensa, sin fricción.'],
						['Autor (desarrollador y dueño del producto)', 'Alto', 'Alto', 'Ejecuta y prioriza; registra decisiones en tasks.md.'],
						['Usuarios finales (vecinos, comercios)', 'Bajo', 'Alto', 'Mantener informados: textos claros y estados honestos.'],
						['UTN FRT (institución)', 'Alto', 'Bajo', 'Cumplir normativa: 95 h, seguimiento, defensa.'],
					]
				},
				{
					tipo: 'tabla',
					id: 'supuestos',
					cabeza: ['Supuesto', 'Detalle'],
					leyenda: 'Supuestos del proyecto.',
					rows: [
						['SUP-01',
						'PostgreSQL disponible en el entorno de ejecución, con extensiones de búsqueda en español.'],
						['SUP-02',
						'desarrollo individual; el backlog y las estimaciones asumen un solo autor.'],
						['SUP-03',
						'Laya requiere un servicio de modelo local configurable y en marcha.'],
						['SUP-04',
						'costo cero de licencias; todo el stack es open source.'],
						['SUP-05',
						'el empaquetado instalable y la publicación quedan como trabajo futuro declarado.'],
					]
				}
			]
		},
		{
			id: 'cumplimiento',
			numero: '4.8',
			title: 'Matriz de cumplimiento de requisitos del TFI',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Se informa con precisión qué exige la normativa y en qué estado está, sin maquillaje: lo pendiente figura como pendiente.'
				},
				{
					tipo: 'tabla',
					id: 'matriz-cumplimiento',
					cabeza: ['Requisito', 'Evidencia', 'Estado'],
					leyenda: 'Matriz de cumplimiento.',
					rows: [
						['Sistema real y ejecutable', 'API + cliente + base en este repo', 'Cumple'],
						[
							'ABM de usuarios',
							'Alta (register), baja lógica y cambio de rol vía /admin/users',
							'Cumple'
						],
						[
							'Roles Admin/Usuario',
							'Rol modelado + control de acceso exigido en /admin/*',
							'Cumple'
						],
						[
							'CRUD de publicaciones',
							'Alta, lectura (lista + detalle), edición, resolución, baja',
							'Cumple'
						],
						['Persistencia real', 'Base de datos con 40 tablas', 'Cumple'],
						[
							'Red social con interacción entre usuarios',
							'Seguimiento, vínculos, comentarios, mensajes directos, grupos y notificaciones (Anexo B)',
							'Cumple'
						],
						[
							'Moderación y trazabilidad',
							'Reportes, cola de moderación, suspensión y auditoría de solo inserción',
							'Cumple'
						],
						['95 hs reloj', 'Estimación declarada en sección 7', 'En curso'],
						['3 seguimientos', 'Turnos por pps.tfi.tup@frt.utn.edu.ar', 'Pendiente']
					]
				}
			]
		},
		{
			id: 'diseno',
			numero: '4.9',
			title: 'Diseño y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El sistema se compone de tres contenedores reales —cliente web, API y base de datos— y un previsto —empaquetado instalable— punteado en la figura. Cada contenedor responde la pregunta de dónde se ejecuta cada responsabilidad.'
				},
				{
					tipo: 'figura',
					id: 'fig-contexto',
					svg: 'contexto',
					leyenda: 'Contexto: actores y sistemas externos.',
					fuente: 'Elaboración propia (C4 nivel 1).'
				},
				{
					tipo: 'figura',
					id: 'fig-contenedores',
					svg: 'contenedores',
					leyenda: 'Contenedores: SPA, API y base (reales); empaquetado (previsto).',
					fuente: 'Elaboración propia (C4 nivel 2).'
				},
				{
					tipo: 'parrafo',
					texto:
						'El backend se organiza por módulos con una sola dirección de dependencias. La validación es común y los endpoints no contienen ceremonia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'El trabajo async vive en el mismo proceso: un planificador corre tareas de limpieza con lock de aviso (una sola instancia ejecuta) y una cola durable en la tabla jobs atiende el etiquetado automático con reintento y backoff (al quinto fallo el trabajo queda muerto). Agentes externos usan la misma API pública mediante el CLI de primera parte (cli/posta.ts) o el servidor MCP por stdio (cli/mcp.ts): login, ver feed, publicar y responder.'
				},
				{
					tipo: 'tabla',
					id: 'capas-backend',
					cabeza: ['Capa', 'Responsabilidad'],
					leyenda: 'Capas del backend y su responsabilidad.',
					rows: [
						['Rutas', 'qué expone cada endpoint: método, ruta y acceso'],
						['Controladores', 'adaptan el pedido HTTP al servicio'],
						['Servicios', 'la lógica de cada operación'],
						['Base de datos', 'persistencia vía esquema tipado']
					]
				},
				{
					tipo: 'figura',
					id: 'fig-capas',
					svg: 'capas',
					leyenda: 'Capas del backend y dirección de dependencias.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La autenticación usa sesión opaca en cookie HttpOnly con tabla única de tokens y rotación con detección de robo que revoca la familia: en base solo viven hashes y revocar es marcar una fila. Las contraseñas usan Argon2id y el panel /admin reserva sus rutas al rol administrador. El flujo se detalla en la secuencia de registro y login.'
				},
				{
					tipo: 'figura',
					id: 'fig-flujo-auth',
					svg: 'auth',
					leyenda: 'Secuencia de login con verificación Argon2id y cookie de sesión.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-flujo-rotacion',
					svg: 'authRotacion',
					leyenda: 'Rotación de sesión con detección de robo: revoca la familia entera.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-publicar',
					svg: 'publicar',
					leyenda: 'Secuencia de publicación con verificación de zona.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-resolver',
					svg: 'resolver',
					leyenda: 'Secuencia de resolución con control de autoría.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-seq-mensajes',
					svg: 'seqMensajes',
					leyenda: 'Secuencia de mensajes (HU-08): solicitud, aceptación y encuentro.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-seq-moderacion',
						svg: 'seqModeracion',
					leyenda: 'Secuencia de moderación (HU-10 y HU-11): reporte, cola, veredicto y auditoría.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-ciclo',
					svg: 'ciclo',
					leyenda: 'Ciclo de vida de una publicación.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Los errores salen con un único sobre {error:{code,message}} y la validación ocurre en ambos lados: el cliente anticipa con las mismas reglas y el servidor decide. El frontend usa design system propio con tokens claros y tipografías del sistema (condensada para titulares, sans para texto).'
				}
			]
		},
		{
			id: 'modelo-resumen',
			numero: '4.10',
			title: 'Modelo de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Las personas publican postas en uno de cuatro canales fijos, con la audiencia que eligen y un ciclo de vida con resolución, y se relacionan mediante vínculos de seguimiento, cercanía y lazos bilaterales. El lugar es un dato declarado del canal mercado (país y provincia, sin GPS ni IP). Treinta y nueve tablas en seis dominios: identidad (roles, sexes, users, user_names, user_atributos, tokens —tabla única de sesión, verificación y recupero— y user_ajustes), contenido (postas, posta_items, mensajes —tabla única por contexto, con audio opcional en directos—, mensaje_reacciones, posta_interacciones —guardados, adhesiones y reacciones unificadas—, posta_reportes, reportes, posta_vistas, post_juicios, post_veredictos, chat_juicios, post_ocultos, poll_votos y medios), social (vinculos, notificaciones, conversaciones con lecturas y estado, usuario_reputacion), grupos (grupos, grupo_miembros), moderación (colas y auditoría de solo inserción) y sistema (rate_contadores, idem_claves, jobs). Sin tablas de borradores ni endpoints de borradores. Borrado lógico en lugar de físico.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Convenciones de las figuras: trazo 1 pt, radio 3 px, texto Figtree ≥9 pt, punteado = previsto/no implementado. PK marcadas con * y FK con flecha, cardinalidad pata de gallo.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-identidad',
					svg: 'der-identidad',
					leyenda: 'DER — dominio identidad (users, tokens, ajustes).',
					fuente: 'Elaboración propia desde backend/src/schema/.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda: 'DER — dominio contenido (postas, interacciones, reportes, vistas).',
					fuente: 'Elaboración propia desde backend/src/schema/.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-social',
					svg: 'der-social',
					leyenda: 'DER — dominios social, grupos, moderación y sistema (vínculos, conversaciones, notificaciones, reportes, veredictos, auditoría, jobs).',
					fuente: 'Elaboración propia desde backend/src/schema/.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Sin vistas ni triggers en el backend actual; la única función SQL es texto_posta (stemming en español para la búsqueda full-text). Normalización: claves primarias UUID, foráneas explícitas, atributos atómicos (1FN), dependencia total de la clave (2FN) y sin dependencias transitivas (3FN); los cuatro canales viven en un contrato versionado.'
				},
			{
				tipo: 'subtitulo',
				texto: 'El dato como activo: DIKW, ciclo de vida y calidad (Análisis de Datos, U1–U2)'
			},
			{
				tipo: 'parrafo',
				texto:
					'Posta se lee con el modelo DIKW: los datos son los bloques, reacciones y mensajes guardados; la información son los contadores, búsquedas y filtros que los agregan; el conocimiento son los juicios de Laya que explican por qué un contenido es problemático; la sabiduría es la decisión de moderación (veredicto) tomada con ese juicio más el criterio humano. Cada nivel se sostiene en el anterior: sin datos íntegros no hay juicio confiable.'
			},
			{
				tipo: 'tabla',
				id: 'ciclo-dato',
				cabeza: ['Etapa del ciclo', 'En Posta'],
				leyenda: 'Ciclo de vida del dato aplicado.',
				rows: [
					['Generación y captura', 'El usuario publica, reacciona o escribe; validación de esquema en el borde.'],
					['Recolección y almacenamiento', 'PostgreSQL: tablas de dominio con UUID, auditoría de solo inserción.'],
					['Preparación y limpieza', 'Cola de jobs: etiquetado y normalización antes de analizar (lógica ETL: extraer de la cola, transformar, cargar veredictos).'],
					['Análisis', 'Laya clasifica y juzga; los juicios son clasificaciones, no pruebas.'],
					['Uso en decisiones', 'Veredictos de moderación, reputación y alertas.'],
					['Archivo o descarte', 'Baja lógica con restauración; vencimiento por expira; nada se borra en silencio.'],
				]
			},
			{
				tipo: 'tabla',
				id: 'calidad-datos',
				cabeza: ['Dimensión', 'Cómo se garantiza'],
				leyenda: 'Calidad de datos en cinco dimensiones (Análisis de Datos, U2).',
				rows: [
					['Completitud', 'Campos exigidos por canal (mercado pide precio y foto): sin ellos no se publica.'],
					['Consistencia', 'Contratos versionados validados en borde; espejos regenerados, nunca editados a mano.'],
					['Validez', 'Esquemas con formato y rango (teléfono, fechas, montos); lo inválido se rechaza con 400.'],
					['Unicidad', 'Claves de idempotencia y UUID; sin registros duplicados por reintento.'],
					['Actualidad', 'Vencimiento y resolución: el dato viejo se marca, no se presenta como vigente.'],
				]
			},
				{
					tipo: 'figura',
					id: 'fig-verificacion',
					svg: 'verificacion',
					leyenda: 'Zona de mercado: país y provincia declarados, filtro sin acentos. Sin GPS ni IP por diseño.',
					fuente: 'Elaboración propia.'
				}
			]
		}
	]
};
