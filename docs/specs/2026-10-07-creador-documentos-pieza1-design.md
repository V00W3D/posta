# Creador de documentos — pieza 1: modelo + editor

Fecha: 2026-10-07. Estado: diseño aprobado por el dueño (secciones 1–3).

Doctrina aplicable: AGENTS.md global — prohibido legacy/deprecado/dead code,
sin emojis en UI, Svelte 5 runes, sin try/catch, verificación visual real.
`reglas-api-rest.md:230` contradice al global y debe corregirse (gana el global).

## 1. Modelo de documento

- La posta guarda `doc`: lista ordenada de bloques `{id, type, data}` en JSONB,
  más `doc_version` (entero, arranca en 1) para evolucionar el formato.
- Tipos v1: `heading`, `subheading`, `text`, `list` (simple/enumerada), `quote`,
  `divider`, `table`, `image`, `video`, `file`, `audio`, `date`.
  Reservados (piezas 2 y 4): `item-ref`, `poll`.
- La mención a vecinos NO es bloque: se escribe con @ dentro del texto.
- Texto rico = estructura con marcas (bold/italic/color/size/font), nunca HTML.
- Sin legacy: la tabla nace con `doc`. Se resetea el seed. Nada de migración,
  nada de columnas derivadas title/body/photos, nada deprecado.

## 2. Editor

- Documento editable en su lugar, sin pasos ni formulario.
- Formato sobre la selección (negrita, cursiva, color, tamaño, lista, tipografía).
- Botón + con tira de iconos mudos (nombre en hover / pulsación larga).
- Iconos: trazo simple, un color de marca, radio 10px como el feed.
- Imagen/video/archivo con tamaño y posición in situ.
- Pie: Vista previa / Presentación (pieza 3) / Publicar. Borrador auto-guardado.
- Celular primero, todo táctil. Cero jerga interna en la UI.

## 3. IA sobre documentos

- Laya lee extracción a texto plano del doc. Juicios de chats sin cambios.
- Doc sin texto (solo fotos) = silencio, no se inventa.
- Encuestas (pieza 4) con votos + resultado; Laya califica apoyo/rechazo.
- Regla de privacidad: el documento público NUNCA lleva ubicación; la entrega
  se coordina por DM (el post lleva "Escribirle a …" como puerta de entrada).

## 4. Alcance explícito (no entra en pieza 1)

- Pieza 2: catálogo de ítems por usuario (entidades, cita en posts, vidriera
  en perfil, nombre y ubicación por definir).
- Pieza 3: presentación y plantillas (orientación, tamaño, carrusel, temas).
- Pieza 4: bloque encuesta (votos, cierre, resultados, cable a Laya).
- Trabajo previo a medio hacer (título opcional, sin commitear): muere con el
  formulario viejo, no se termina como parche.
