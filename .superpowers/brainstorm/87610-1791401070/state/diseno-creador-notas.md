# Creador de documentos — notas de diseño (trabajo en curso)

## Sección 1 (aprobada): modelo de bloques
- Post = `doc`: lista ordenada de bloques `{id, type, data}` en JSONB + `doc_version`.
- Tipos v1: heading, subheading, text, list (simple/enumerada), quote, divider,
  table, image, video, file, audio, date, item-ref (reservado pieza 2),
  poll (reservado pieza 4). Mención NO es bloque: se escribe con @ en el texto.
- Texto rico = estructura con marcas (bold/italic/color/size/font), NO HTML.
- Laya lee extracción a texto plano — la IA no se entera del cambio.
- `title`/`body`/`photos` se DERIVAN del doc (primer heading, texto plano,
  imágenes). Feed, búsqueda, veredictos y juicios intactos.
- Posts viejos migran solos a doc de 2-3 bloques.
- Regla de privacidad: el documento público NUNCA lleva ubicación;
  la entrega se coordina por DM (botón "Escribirle a …" en el post).

## Sección 2 (aprobada): editor
- Sin pasos ni formulario: documento editable en su lugar, como un doc.
- Formato en la selección (B/I/color/tamaño/lista/tipografía).
- Botón + con tira de iconos MUDOS (sin letras; nombre en hover / pulsación larga).
- Iconos: trazo simple, un color de marca, radio 10px como el feed.
- Bloques vivos (catálogo, encuesta) con fondo distintivo.
- Imagen/video/archivo con tamaño y posición in situ.
- Pie: Vista previa / Presentación (pieza 3) / Publicar. Borrador auto-guardado.
- Celular primero, todo táctil.
- Voz: nada de jerga interna en la UI ("Pregunta a los vecinos", no "alimenta a Laya").

## Principio global: SIN LEGACY (decisión del dueño)
- No hay usuarios, no hay nada viejo que importe. Se resetea el seed.
- Nada de migración, nada de derivación title/body/photos, nada deprecado.
- La tabla de posts nace con `doc` directo. Lo viejo se borra, no se arrastra.

## Sección 3 (aprobada): IA sobre documentos
- Laya lee extracción a texto plano del doc (juicios de posts sin cambios).
- Juicios de chats: sin cambios.
- Encuestas: votos visibles + resultado; Laya califica apoyo/rechazo.
- Doc sin texto (solo fotos) = silencio, no se inventa.
- Items: pieza 2. Presentación: pieza 3.

## Trabajo en curso anterior (título opcional, sin commitear)
- Backend OptionalTitle + post-write + validación + PostNote + PostForm a medio.
- Decidir: terminarlo como parche chico o descartarlo (el creador lo reemplaza).
