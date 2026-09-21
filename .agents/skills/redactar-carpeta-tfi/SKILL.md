---
name: redactar-carpeta-tfi
description: Redactar o corregir el contenido de la carpeta de presentación del TFI de Posta (documento académico en frontend/src/lib/features/carpeta/contenido). Usar cuando se agregue, reescriba o revise texto, tablas, figuras o referencias de la carpeta, o cuando se pida formalizar, enriquecer o quitar ambigüedades de la documentación de la tesis.
---

# Redactar la carpeta TFI

## Fuentes de verdad

1. **La guía de la facultad**: `docs/tfi/_extracto.md` resume los 12 elementos y su orden (portada, índice, resumen ejecutivo, introducción, estado del arte, descripción del proyecto, metodología, recursos, plan de trabajo, resultados esperados, referencias, anexos). El orden y los títulos de esas secciones no se cambian. La guía no fija tipografía ni márgenes; ese formato es decisión propia y debe ser uniforme.
2. **El repositorio**: cada afirmación técnica se verifica en el código antes de escribirla.
3. **`contenido/metricas.ts`**: única fuente de cifras. No repitas números a mano en el texto.

## Veracidad

- Nada que el repo no haga. Lo no implementado se escribe como *previsto*, *diseñado* o *trabajo futuro*, con el mismo cuidado que lo implementado.
- Estado a respetar: sin ABM ni panel de administración; sin edición de postas; sin agente de IA (Candle); sin Tauri (no hay `src-tauri/`); sin login en el cliente. Nunca «instalable», nunca «JWT».
- Datos que no están en el repo (legajo, tutor/a, fechas, horas reales, correos) se dejan como `[COMPLETAR: qué falta]`. Las horas no se deducen de `git` ni se calibran para llegar a 95.
- El uso de asistentes de IA en el desarrollo se describe con exactitud, con el `[COMPLETAR]` de confirmación acordado con el alumno.

## Estilo

- Español académico rioplatense, en tercera persona impersonal o primera del plural («se implementó», «se optó por»). Sin voseo, sin segunda persona, sin preguntas retóricas, sin emojis.
- Títulos con solo la inicial en mayúscula, salvo los de las secciones obligatorias si la guía los capitaliza.
- Oraciones de 26 palabras en promedio o menos. Rayas (—) como máximo 6 cada 1000 palabras y nunca dos pares en una misma oración.
- Sin adjetivos de folleto («robusto», «escalable», «potente», «moderno», «innovador», «sin fricción») ni tríadas de adjetivos.
- Comillas angulares «», espacio de no separación entre número y unidad (`95 h`, `11 endpoints`), rangos con raya corta (16–19/09), fechas `dd/mm/aaaa`.
- Cada cifra, definición o lista aparece **una sola vez**; el resto remite por referencia cruzada («ver 4.4»).

## Glosario (usar siempre igual)

- **Posta** (nombre propio del sistema) y **posta** (unidad de contenido, en minúscula).
- **Cartelera hiperlocal verificada**: única denominación del producto.
- **Zona verificada**, **resolución** (estado en que una posta se marca resuelta).
- En el documento no usar «intención», «handler» ni «dueño»: decir «caso de uso» u «operación» y «autor». (En el código, «intención» es jerga interna válida.)

## Tablas, figuras y citas

- Numeración automática de tablas y figuras (la leyenda guarda solo el texto) y referencias cruzadas por id; nada de «Tabla 7» escrito a mano.
- Tabla: leyenda arriba, máximo 6 columnas, columnas numéricas alineadas a la derecha.
- Figura: leyenda abajo con fuente; cada figura responde una pregunta que el texto plantea. Convención única: **línea punteada = previsto, no implementado**.
- Citas en texto en APA 7 (Autor, año). URL y fecha de consulta solo en Referencias, ordenadas alfabéticamente. No cites lo que no pudiste verificar; sin estadísticas inventadas.

## Dónde se escribe

Todo texto va en `frontend/src/lib/features/carpeta/contenido/*.ts` como datos tipados; los componentes `.svelte` no contienen texto de la tesis. Al terminar: `bun run verify` (incluye los tests de contenido), luego la skill `verificar-carpeta-pdf`.
