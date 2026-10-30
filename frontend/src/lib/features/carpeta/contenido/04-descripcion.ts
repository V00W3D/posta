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
						['RF-26', 'ABM de usuarios desde el panel de administración: baja lógica, restauración y cambio de rol', 'Cumple'],
						['RF-27', 'Chats volátiles ligados a una publicación, con voto bilateral de cierre', 'Cumple'],
						['RF-28', 'Mediador de acuerdos: precio, moneda, lugar y fecha extraídos del chat', 'Cumple'],
						['RF-29', 'Ofertas de mercado visibles para quien vende', 'Cumple'],
						['RF-30', 'PDF de una publicación con el render real de la interfaz', 'Cumple'],
						['RF-31', 'Fecha de evento y recordatorio automático 24 horas antes', 'Cumple'],
						['RF-32', 'Asistencia a eventos con lista de asistentes y confirmación', 'Cumple'],
						['RF-33', 'Canal público en vivo con anuncios de nuevas publicaciones', 'Cumple']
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
						['RNF-03', 'Las contraseñas nunca se guardan en claro', 'Cumple'],
						['RNF-04', 'La sesión es un identificador opaco y revocable', 'Cumple'],
						['RNF-05', 'Los errores se informan con un mensaje claro y un código estable', 'Cumple'],
						['RNF-06', 'Interfaz en español, temas claro y oscuro, responsive', 'Cumple'],
						['RNF-07', 'Trazabilidad de desarrollo en Git', 'Cumple'],
						['RNF-08', 'Una sola regla de visibilidad: lo que no se puede ver se comporta como inexistente', 'Cumple'],
						['RNF-09', 'Límites de uso y protección contra envíos duplicados', 'Cumple'],
						['RNF-10', 'Imágenes reencodadas a WebP sin metadatos EXIF y deduplicadas por hash', 'Cumple'],
						['RNF-11', 'Monitoreo de salud, disponibilidad y métricas de uso', 'Cumple'],
						['RNF-12', 'Identidad visual coherente y contraste AA en los temas oscuro y claro', 'Cumple']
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
						'Mínimos: la interfaz corre en cualquier hosting estático; el servicio requiere Bun y PostgreSQL 16 en la misma red o máquina.'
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
						'Alcance: publicaciones con alta, detalle, edición, resolución y baja; seguimiento, cercanos, vínculos, bloqueo y silencio; comentarios, mensajes directos y grupos; notificaciones en tiempo real; moderación y administración; verificación por código, recupero de clave, segundo factor, exportación de datos y baja con restauración. El feed se ordena por fecha y no usa ranking. Limitaciones: sin agente de voz, sin borradores, sin federación, sin paquete instalable y listados de hasta 50 resultados.'
				},
								{
					tipo: 'tabla',
					id: 'interesados',
					cabeza: ['Interesado', 'Poder', 'Interés', 'Trato'],
					leyenda: 'Matriz de poder e interés.',
					rows: [
						['Ruth Díaz (tutora)', 'Alto', 'Alto', 'Gestionar de cerca: revisiones y criterios de la carpeta.'],
						['Raúl Politi (segundo tutor)', 'Alto', 'Alto', 'Gestionar de cerca: criterios de estimación y de datos.'],
						['Tribunal de Mesa I', 'Alto', 'Bajo', 'Mantener informado: carpeta, demostración y defensa.'],
						['Autor', 'Alto', 'Alto', 'Ejecuta, prioriza y registra las decisiones.'],
						['Usuarios finales (vecinos, comercios)', 'Bajo', 'Alto', 'Mantener informados: textos claros y estados explícitos.'],
						['UTN FRT (institución)', 'Alto', 'Bajo', 'Cumplir la normativa.'],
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
						'Estado de cada requisito de la guía.'
				},
				{
					tipo: 'tabla',
					id: 'matriz-cumplimiento',
					cabeza: ['Requisito', 'Evidencia', 'Estado'],
					leyenda: 'Matriz de cumplimiento.',
					rows: [
						['Sistema real y ejecutable', 'Aplicación en funcionamiento', 'Cumple'],
						[
							'ABM de usuarios',
							'Alta, baja lógica y cambio de rol desde el panel de administración',
							'Cumple'
						],
						[
							'Roles Admin/Usuario',
							'Rol modelado con acceso restringido al panel de administración',
							'Cumple'
						],
						[
							'CRUD de publicaciones',
							'Alta, lectura (lista + detalle), edición, resolución, baja',
							'Cumple'
						],
						['Persistencia real', 'Base de datos con 36 tablas', 'Cumple'],
						[
							'Red social con interacción entre usuarios',
							'Seguimiento, vínculos, comentarios, mensajes directos, grupos y notificaciones',
							'Cumple'
						],
						[
							'Moderación y trazabilidad',
							'Reportes, cola de moderación, suspensión y auditoría de solo inserción',
							'Cumple'
						],
						['95 hs reloj', 'Estimación declarada en sección 7', 'En curso']
					]
				}
			]
		},
		{
			id: 'diseno',
			numero: '4.9',
			title: 'Diseño del sistema',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Posta se organiza en tres piezas: cliente web, servicio y base de datos. Todo pasa por el servicio, que decide qué se puede ver según la audiencia declarada en cada publicación.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La sesión es un identificador opaco que el servidor puede revocar; las contraseñas nunca se guardan en claro. El acceso administrativo está separado del acceso común.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La interfaz mantiene un mismo criterio de jerarquía, espaciado y color, con tema oscuro y claro a elección.'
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
						'Las personas publican postas en uno de cuatro canales fijos, con la audiencia que eligen y un ciclo de vida con resolución, y se relacionan mediante vínculos de seguimiento, cercanía y lazos bilaterales. El lugar es un dato declarado del canal mercado (país y provincia, sin GPS ni IP). Treinta y nueve tablas en seis dominios: identidad (roles, sexes, users, user_names, user_atributos, tokens —tabla única de sesión, verificación y recupero— y user_ajustes), contenido (postas, posta_items, mensajes —tabla única por contexto, con audio opcional en directos—, mensaje_reacciones, posta_interacciones —guardados, adhesiones y reacciones unificadas—, posta_reportes, reportes, posta_vistas, post_juicios, post_veredictos, chat_juicios, post_ocultos, poll_votos y medios), social (vinculos, notificaciones, conversaciones con lecturas y estado, usuario_reputacion), grupos (grupos, grupo_miembros), moderación (colas y auditoría de solo inserción) y sistema (rate_contadores, idem_claves, jobs). Sin borradores guardados. Borrado lógico en lugar de físico.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Convenciones: PK con *, FK con flecha y cardinalidad pata de gallo.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-identidad',
					svg: 'der-identidad',
					leyenda: 'DER — dominio identidad (users, tokens, ajustes).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-contenido',
					svg: 'der-contenido',
					leyenda: 'DER — dominio contenido (postas, interacciones, reportes, vistas).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-der-social',
					svg: 'der-social',
					leyenda: 'DER — dominios social, grupos, moderación y sistema (vínculos, conversaciones, notificaciones, reportes, veredictos, auditoría, jobs).',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Normalización hasta tercera forma normal: claves únicas, referencias explícitas y atributos atómicos.'
				},
			{
				tipo: 'subtitulo',
				texto: 'El dato como activo: ciclo de vida y calidad'
			},
			{
				tipo: 'parrafo',
				texto:
					'El dato se lee en cuatro niveles: los datos son los bloques, reacciones y mensajes; la información, los contadores y filtros que los agregan; el conocimiento, los juicios de Laya sobre un contenido; y la decisión, el veredicto de moderación tomado con ese juicio y el criterio humano.'
			},
			{
				tipo: 'tabla',
				id: 'ciclo-dato',
				cabeza: ['Etapa del ciclo', 'En Posta'],
				leyenda: 'Ciclo de vida del dato aplicado.',
				rows: [
					['Generación y captura', 'La persona publica, reacciona o escribe; el dato se valida al ingresar.'],
					['Almacenamiento', 'Tablas de dominio con auditoría de solo inserción.'],
					['Preparación y limpieza', 'Etiquetado y normalización automáticos antes del análisis.'],
					['Análisis', 'Laya clasifica; el juicio orienta, no prueba.'],
					['Uso en decisiones', 'Veredictos de moderación, reputación y alertas.'],
					['Archivo o descarte', 'Baja lógica con restauración y vencimiento declarado.'],
				]
			},
			{
				tipo: 'tabla',
				id: 'calidad-datos',
				cabeza: ['Dimensión', 'Cómo se garantiza'],
				leyenda: 'Calidad del dato en cinco dimensiones.',
				rows: [
					['Completitud', 'Campos exigidos por canal: sin precio y foto no se publica en mercado.'],
					['Consistencia', 'Las mismas reglas se aplican al cargar y al mostrar: un dato inválido no entra al sistema.'],
					['Validez', 'Formatos y rangos definidos (teléfono, fechas, montos): lo inválido se rechaza al publicar.'],
					['Unicidad', 'Cada publicación y cada mensaje tienen identidad propia: reintentar no duplica.'],
					['Actualidad', 'Vencimiento y resolución: el dato viejo se marca, no se presenta como vigente.'],
				]
			}
		]
	}
	]
};


