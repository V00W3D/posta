// Descripción — requerimientos, actores, casos de uso, alcance,
// limitaciones, cumplimiento, diseño y modelo (resumen).

import type { Seccion } from './tipos';
import { CU_ROWS } from './casos-uso';
import { HISTORIAS } from './historias';

const rangoCU = (hu: string): string => {
	const ids = CU_ROWS.filter((r) => r[1] === hu).map((r) => r[0]);
	if (ids.length === 0) return '—';
	return ids.length === 1 ? ids[0]! : `${ids[0]} a ${ids.at(-1)}`;
};

/** Símbolo exportado `SECCION_DESCRIPCION`. */
export const SECCION_DESCRIPCION: Seccion = {
	id: 'descripcion',
	numero: '6',
	title: 'Descripción del Proyecto',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Problemática y necesidad detectada' },
		{
			tipo: 'parrafo',
			texto:
				'El vacío no es funcional: audiencia, vigencia, relaciones y compraventa ya existen. La IA suele operar como recomendación o moderación externa, sobre datos que la persona no controla. Posta propone una arquitectura donde una IA local etiqueta las publicaciones y vigila los chats de compra y venta, dentro del ciclo de vida, con reglas explícitas y sin ranking.'
		},
		{ tipo: 'subtitulo', texto: 'Solución propuesta' },
		{
			tipo: 'parrafo',
			texto:
				'Posta reúne publicación por bloques en cuatro canales, audiencia declarada por el autor, ciclo de vida con resolución, red de seguimiento y vínculos, conversación en comentarios y mensajes directos, grupos con roles y moderación auditada. Una IA local etiqueta las publicaciones y vigila los chats de compra y venta, sin ranking ni telemetría. La solución se especifica en los requerimientos y el modelo de datos.'
		}
	],
	subsecciones: [
		{
			id: 'requerimientos',
			numero: '6.1',
			title: 'Requerimientos funcionales y no funcionales',
			bloques: [
				{
					tipo: 'tabla',
					id: 'req-funcionales',
					cabeza: ['Código', 'Requerimiento'],
					leyenda: 'Requerimientos funcionales.',
					rows: [
						['RF-01', 'Registro de personas, verificación, recupero, segundo factor, sesiones y baja con restauración.'],
						['RF-02', 'Nombres, biografía, foto y atributos con visibilidad propia.'],
						['RF-03', 'Creador por bloques con canal, audiencia y estilo; plantillas con campos obligatorios por canal; edición, resolución y baja.'],
						['RF-04', 'Orden cronológico con búsqueda, filtros por canal, fecha, precio y zona.'],
						['RF-05', 'Reacciones, adhesiones por verbo de canal, guardados, encuestas, comentarios con hilos y notificaciones.'],
						['RF-06', 'Seguimiento con solicitudes, cercanos, vínculos bilaterales, bloqueo y silencio.'],
						['RF-07', 'Mensajes directos con solicitud y audio; chats ligados a una publicación con cierre bilateral; grupos con roles.'],
						['RF-08', 'Precio, ofertas visibles para quien vende, mediador de acuerdos y PDF de la publicación.'],
						['RF-09', 'Fecha, asistencia con lista y recordatorio automático.'],
						['RF-10', 'Reportes con motivos cerrados, cola, suspensión, auditoría y etiquetas automáticas.'],
						['RF-11', 'Usuarios con baja lógica, restauración y cambio de rol.'],
						['RF-12', 'Términos versionados, exportación de datos y búsqueda de personas y grupos.'],
					]
				},
				{
					tipo: 'tabla',
					id: 'req-no-funcionales',
					cabeza: ['Código', 'Requerimiento'],
					leyenda: 'Requerimientos no funcionales.',
					rows: [
						['RNF-01', 'Seguridad: sesión opaca y revocable, contraseñas nunca en claro, mutaciones solo con sesión válida.'],
						['RNF-02', 'Privacidad: una sola regla de visibilidad; lo que no se puede ver se comporta como inexistente.'],
						['RNF-03', 'Validación: las mismas reglas al cargar y al mostrar; errores con mensaje claro y código estable.'],
						['RNF-04', 'Experiencia: interfaz en español, temas claro y oscuro, diseño adaptable.'],
						['RNF-05', 'Trazabilidad: cada cambio registrado con su motivo en el historial de versiones.'],
						['RNF-06', 'Operación: límites de uso, protección contra duplicados y monitoreo de salud.'],
						['RNF-07', 'Medios: imágenes reencodadas sin metadatos y deduplicadas.'],
						['RNF-08', 'Accesibilidad: contraste AA en los dos temas y navegación por teclado.']
					]
				}
			]
		},

		{
			id: 'actores-casos',
			numero: '6.2',
			title: 'Actores y casos de uso',
			bloques: [
				{
					tipo: 'tabla',
					id: 'actores',
					cabeza: ['Actor', 'Descripción'],
					leyenda: 'Actores del sistema.',
					rows: [
						['Visitante', 'lectura pública de lo que su audiencia permite'],
						['Persona registrada', 'publica, reacciona, comenta, sigue, conversa y administra su privacidad'],
						['Cuenta de empresa', 'lo anterior más una tienda con datos de negocio'],
						['Integrante de grupo', 'rol de propietario, administrador o miembro'],
						['Administrador de la plataforma', 'modera reportes, suspende, cambia roles y consulta la auditoría'],
						['Etiquetado automático', 'servicio local que etiqueta publicaciones y vigila chats de compra y venta, sin intervenir en ellos']
					]
				},
			]
		},
		{
			id: 'alcance',
			numero: '6.3',
			title: 'Alcance y limitaciones',
			bloques: [
				{
					tipo: 'tabla',
					id: 'alcance',
					cabeza: ['Módulo', 'Incluye'],
					leyenda: 'Alcance del proyecto.',
					rows: [
						['Cuenta', 'Registro, verificación, recupero, segundo factor, sesiones, exportación de datos y baja con restauración.'],
						['Publicaciones', 'Alta, detalle, edición, resolución y baja en cuatro canales; plantillas y audiencia declarada.'],
						['Red', 'Seguimiento, cercanos, vínculos bilaterales, bloqueo y silencio.'],
						['Conversación', 'Comentarios con hilos y mensajes directos con solicitud y audio.'],
						['Grupos', 'Creación, ingreso por invitación o solicitud, roles y traspaso de propiedad.'],
						['Avisos', 'Notificaciones y avisos en vivo.'],
						['Moderación', 'Reportes, cola, veredictos, suspensión, administración y auditoría.']
					]
				},
				{
					tipo: 'tabla',
					id: 'limitaciones',
					cabeza: ['Limitación', 'Efecto'],
					leyenda: 'Limitaciones declaradas.',
					rows: [
						['Agente de voz', 'Sin transcripción ni respuestas por voz.'],
						['Borradores', 'La publicación se guarda al enviar, sin borrador previo.'],
						['Federación', 'Posta es centralizada; no se conecta con ActivityPub.'],
						['Paquete instalable', 'Se ejecuta en entorno de desarrollo, sin instalador.'],
						['Listados', 'Máximo de 50 resultados por página.'],
						['Feed', 'Orden cronológico, sin ranking ni recomendación.']
					]
				}
			]
		},
		{
			id: 'modelo-resumen',
			numero: '6.4',
			title: 'Modelo de datos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El modelo tiene treinta y seis tablas en seis dominios. Las personas publican postas en cuatro canales fijos, con audiencia y ciclo de vida; el lugar del canal mercado es declarado, sin GPS ni IP. El borrado es lógico.'
				},
				{
					tipo: 'definiciones',
					items: [
						{ label: 'Identidad', text: 'users, user_names, roles, sexes, user_atributos, tokens y user_ajustes.' },
						{ label: 'Contenido', text: 'postas, posta_items, mensajes, reacciones, interacciones, reportes, vistas, etiquetas y medios.' },
						{ label: 'Social', text: 'vinculos, notificaciones, conversaciones y reputación.' },
						{ label: 'Grupos', text: 'grupos y grupo_miembros.' },
						{ label: 'Moderación', text: 'reportes, veredictos, ocultamientos y auditoría de solo inserción.' },
						{ label: 'Sistema', text: 'rate_contadores, idem_claves y jobs.' }
					]
				},
			]
		},
		{
			id: 'cumplimiento',
			numero: '6.5',
			title: 'Cumplimiento de los requisitos obligatorios de la cátedra',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La cátedra fija requisitos técnicos obligatorios para todo proyecto final. Esta tabla los ubica uno por uno y señala dónde se cumple cada uno en Posta.'
				},
				{
					tipo: 'tabla',
					id: 'cumplimiento-requisitos',
					cabeza: ['Requisito', 'Cómo se cumple en Posta'],
					leyenda: 'Requisitos técnicos obligatorios y su cumplimiento.',
					rows: [
						['Registro y ABM de usuarios', 'Alta en el registro público; listado, cambio de rol, baja lógica y restauración desde el panel de administración.'],
						['Inicio de sesión', 'Sesión opaca y revocable; contraseña verificada con Argon2id y nunca almacenada en claro; ingreso con usuario o con email.'],
						['Control de acceso por roles', 'Rol de plataforma (administrador y usuario) y, dentro de cada grupo, propietario, administrador y miembro.'],
						['Recuperación de contraseña', 'Recupero real por enlace de un solo uso con vencimiento, sin revelar si el email existe, y cierre de las sesiones abiertas.'],
						['ABM sobre dos entidades principales', 'Postas: alta, consulta, edición, baja lógica y resolución. Usuarios: alta, consulta, cambio de rol, baja y restauración. Se suman grupos y encuentros.'],
						['Persistencia relacional', 'PostgreSQL con 36 tablas, esquema versionado en migraciones y tipos derivados del esquema.'],
						['Modelo entidad-relación explícito', 'Doce diagramas DER en el anexo, uno por dominio, con tablas, claves y cardinalidades.'],
						['Claves primarias y foráneas', 'Clave primaria en todas las tablas y claves foráneas declaradas con acción de borrado explícita (cascada o nula).'],
						['Integridad de datos', 'Columnas no nulas y únicas en la base, y validación de toda entrada con esquemas antes de tocar la persistencia.'],
						['Normalización', 'Tercera forma normal: catálogos separados (roles, sexes y nombres) y sin atributos derivados; los únicos valores calculados son los contadores de vistas y de tasa, mantenidos como agregados explícitos.'],
						['Arquitectura y separación de responsabilidades', 'Backend modular por dominio con contratos, servicios y endpoints; frontend en capas núcleo (HTTP y async), dominio (tipos y reglas), features (UI y API delgada) y diseño (primitivas), con dependencias en una sola dirección.'],
						['Modularidad y reutilización', 'Un recurso por archivo, primitivas de interfaz compartidas y contratos de entrada reutilizados entre rutas.'],
						['Robustez', 'Errores tipados con código estable y mensaje claro, respuesta uniforme y auditoría de las acciones administrativas.'],
						['Reportes en pantalla', 'Panel de administración con listado de usuarios, cola de moderación y auditoría consultable.'],
						['Exportación de datos', 'CSV por tabla (postas y mensajes), JSON y ZIP de la copia completa, y la tarjeta de cada publicación en PDF.']
					]
				}
			]
		}
	]
};


