// Anexo A — gráficos, diagramas y esquemas del proyecto.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ANEXO`. */
export const SECCION_ANEXO: Seccion = {
	id: 'anexo-a',
	numero: '10',
	title: 'Anexo A',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Este anexo reúne los diagramas de casos de uso, los diagramas entidad-relación y el cronograma del proyecto. Los DER muestran tablas, claves y relaciones: cada vínculo indica 1:1 o 1:N, el extremo 1 queda en la tabla padre y el N en la tabla hija. Las tablas asociativas resuelven las relaciones N:N. El diccionario de datos lista todos los campos del modelo.'
		},
		{ tipo: 'figura', id: 'fig-usecase-general', svg: 'usecase-general', leyenda: 'Casos de uso generales de Posta por módulo y actor.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-identidad', svg: 'usecase-identidad', leyenda: 'Casos de uso del módulo Identidad.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-publicacion', svg: 'usecase-publicacion', leyenda: 'Casos de uso del módulo Publicación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-feed', svg: 'usecase-feed', leyenda: 'Casos de uso del módulo Feed y búsqueda.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-interaccion', svg: 'usecase-interaccion', leyenda: 'Casos de uso del módulo Interacción.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-conversacion', svg: 'usecase-conversacion', leyenda: 'Casos de uso del módulo Conversación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-red', svg: 'usecase-red', leyenda: 'Casos de uso del módulo Red y vínculos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-moderacion', svg: 'usecase-moderacion', leyenda: 'Casos de uso del módulo Moderación y auditoría.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-users', svg: 'der-identidad-users', leyenda: 'DER — identidad: usuarios y catálogos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-perfil', svg: 'der-identidad-perfil', leyenda: 'DER — identidad: perfil y ajustes.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-sesiones', svg: 'der-identidad-sesiones', leyenda: 'DER — identidad: sesiones y tokens.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-postas', svg: 'der-contenido-postas', leyenda: 'DER — contenido: publicaciones y medios.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-feed', svg: 'der-contenido-feed', leyenda: 'DER — contenido: feed, vistas y encuestas.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-mensajes', svg: 'der-contenido-mensajes', leyenda: 'DER — contenido: comentarios y reacciones.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-interaccion', svg: 'der-contenido-interaccion', leyenda: 'DER — contenido: interacciones y asistencia.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-social-conversaciones', svg: 'der-social-conversaciones', leyenda: 'DER — social: conversaciones y tratos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-social-red', svg: 'der-social-red', leyenda: 'DER — social: vínculos, avisos y reputación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-moderacion-reportes', svg: 'der-moderacion-reportes', leyenda: 'DER — moderación: reportes.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-moderacion-juicios', svg: 'der-moderacion-juicios', leyenda: 'DER — moderación: juicios y veredictos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-sistema', svg: 'der-sistema', leyenda: 'DER — sistema: contadores, auditoría y jobs.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-gantt-hu', svg: 'gantt', leyenda: 'Gantt del sprint único con las 23 historias de usuario.', fuente: 'Elaboración propia (registro de trabajo y Sprint Backlog).' }
		,
		{
			tipo: 'tabla',
			id: 'diccionario-datos',
			cabeza: ['Tabla', 'Campos'],
			leyenda: 'Diccionario de datos: todos los campos del modelo.',
			rows: [
				["acuerdo_terminos", "conversacion_id (uuid), clave (text), valor (text), mensaje_origen (uuid), actualizado_at (timestamp)"],
				["asistencias", "id (uuid), post_id (uuid), user_id (uuid), estado (text), creado_en (timestamp)"],
				["auditoria", "id (uuid), actor_id (uuid), accion (text), objeto_tipo (text), objeto_id (text), detalle (jsonb), ip (text), created_at (timestamp)"],
				["chat_juicios", "id (uuid), contexto_tipo (text), contexto_id (uuid), tipo (text), severidad (text), contenido (jsonb), juez (text), created_at (timestamp)"],
				["conversacion_estado", "conversacion_id (uuid), user_id (uuid), silenciada (boolean), oculta (boolean)"],
				["conversacion_lecturas", "conversacion_id (uuid), user_id (uuid), leido_hasta (timestamp)"],
				["conversaciones", "id (uuid), a_id (uuid), b_id (uuid), ultimo_mensaje_at (timestamp), solicitada_por (uuid), laya_on (boolean), tipo (text), posta_id (uuid), estado (text), resultado (text), intento (integer), voto_a (boolean), voto_b (boolean), puede_cerrar (boolean), cerrada_at (timestamp), created_at (timestamp)"],
				["idem_claves", "user_id (text), key (text), cuerpo (text), location (text), status (integer), huella (text), creada_ms (bigint)"],
				["jobs", "id (uuid), tipo (text), carga (jsonb), estado (text), intentos (integer), proximo_intento (timestamp), error (text), creado_en (timestamp), tomado_en (timestamp)"],
				["medios", "id (uuid), owner_id (uuid), hash (text), bytes (integer), ancho (integer), alto (integer), usado_por (text), created_at (timestamp)"],
				["mensaje_reacciones", "id (uuid), mensaje_id (uuid), user_id (uuid), emoji (text), created_at (timestamp)"],
				["mensajes", "id (uuid), contexto_tipo (text), contexto_id (uuid), author_id (uuid), cuerpo (text), media_url (text), parent_id (uuid), editado_at (timestamp), deleted (boolean), deleted_at (timestamp), created_at (timestamp)"],
				["notificaciones", "id (uuid), user_id (uuid), tipo (text), actor_id (uuid), objeto_tipo (text), objeto_id (text), agrupa_clave (text), leida_at (timestamp), created_at (timestamp)"],
				["poll_votos", "post_id (uuid), bloque_id (text), user_id (uuid), opcion (integer), creado_en (timestamp)"],
				["post_juicios", "id (uuid), posta_id (uuid), tipo (text), contenido (jsonb), juez (text), created_at (timestamp)"],
				["post_ocultos", "post_id (uuid), user_id (uuid)"],
				["post_veredictos", "posta_id (uuid), tipo (text), ganador (text), votos (integer), contenido (jsonb), actualizado_en (timestamp)"],
				["posta_interacciones", "id (uuid), posta_id (uuid), user_id (uuid), tipo (text), monto (numeric), created_at (timestamp)"],
				["posta_items", "id (uuid), posta_id (uuid), kind (text), label (text), data (jsonb), position (smallint), created_at (timestamp)"],
				["posta_reportes", "id (uuid), posta_id (uuid), reporter_id (uuid), motivo (text), estado (text), created_at (timestamp)"],
				["posta_vistas", "id (uuid), posta_id (uuid), visitante (text), created_at (timestamp)"],
				["postas", "id (uuid), author_id (uuid), canal (text), doc (jsonb), doc_version (integer), tag (text), tags (text), regla_resolucion (text), resolved (boolean), resolved_by (uuid), deleted (boolean), deleted_at (timestamp), created_at (timestamp), updated_at (timestamp), expires_at (timestamp), estilo (jsonb), vistas (integer), precio (text), lugar (text), flex_price (boolean), disponible (boolean), visibilidad (text), modo_evento (text), fecha_evento (timestamp), busqueda (tsvector)"],
				["push_suscripciones", "id (uuid), user_id (uuid), endpoint (text), p256dh (text), auth (text), created_at (timestamp)"],
				["rate_contadores", "nombre (text), clave (text), n (integer), inicio_ms (bigint)"],
				["reportes", "id (uuid), objeto_tipo (text), objeto_id (uuid), reporter_id (uuid), motivo (text), detalle (text), estado (text), resuelto_por (uuid), resuelto_at (timestamp), accion (text), created_at (timestamp)"],
				["roles", "id (uuid), name (text), created_at (timestamp)"],
				["sexes", "id (uuid), name (text), created_at (timestamp)"],
				["tokens", "id (uuid), user_id (uuid), kind (text), token_hash (text), family_id (uuid), persistente (boolean), payload (text), intentos (smallint), ip (text), user_agent (text), created_at (timestamp), last_seen_at (timestamp), expires_at (timestamp), used_at (timestamp), revoked_at (timestamp)"],
				["user_ajustes", "user_id (uuid), valores (jsonb), created_at (timestamp), updated_at (timestamp)"],
				["user_atributos", "id (uuid), user_id (uuid), clave (text), valor (text), visible (boolean), owner_tipo (text), owner_id (uuid), created_at (timestamp)"],
				["user_names", "id (uuid), user_id (uuid), kind (text), name (text), position (smallint)"],
				["users", "id (uuid), username (text), pass_hash (text), email (text), vemail (text), phone (text), vphone (text), role_id (uuid), foto_url (text), bio (text), sex_id (uuid), deleted (boolean), deleted_at (timestamp), visibilidad (text), baja_motivo (text), suspendido_hasta (timestamp), suspension_motivo (text), terminos_version (text), terminos_at (timestamp), totp_secreto (text), totp_activo (boolean), created_at (timestamp), updated_at (timestamp), busqueda (tsvector)"],
				["usuario_reputacion", "user_id (uuid), rubro (text), bien (integer), mal (integer), sin_concrecion (integer), actualizado_en (timestamp)"],
				["vinculos", "id (uuid), origen_id (uuid), destino_id (uuid), tipo (text), estado (text), created_at (timestamp)"],
			]
		}
	]
};
