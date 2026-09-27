---
name: verificar-carpeta-pdf
description: Generar el PDF de la carpeta TFI de Posta y auditarlo página por página (tamaño A4, márgenes, encabezado y pie, índice, figuras, tablas, contraste, estabilidad). Usar después de cambiar contenido, estilos o diagramas de la carpeta, o cuando se pida revisar la impresión o el diseño del documento.
---

# Verificar la carpeta TFI (PDF)

Requisitos: Chromium de Playwright y poppler (`pdfinfo`, `pdftotext`, `pdftoppm`, `pdffonts`).

## 1. Generar y auditar con los scripts

```bash
cd frontend
bun run carpeta:diagramas   # si cambiaron diagramas
bun run carpeta:pdf         # genera static/carpeta-tfi-posta.pdf
bun run carpeta:verificar   # sale con código distinto de 0 si algo falla
```

Si los scripts cambiaron respecto de esta skill, mandan ellos; pero lo que sigue se hace siempre.

## 2. Mirar el PDF de verdad

Los scripts no reemplazan la vista. El defecto típico (texto que pisa una caja, un diagrama sin flechas, una página casi vacía) lo detecta una persona mirando.

```bash
pdftoppm -r 150 -png static/carpeta-tfi-posta.pdf /tmp/carpeta-pag
```

- Abrí **cada página** y anotá qué ves, literalmente (por ejemplo: «el texto de la nota pisa el borde de la caja user_tokens»). «Se ve bien» no es una observación.
- Recortá a 200 dpi cada figura, cada tabla, el encabezado y el pie, y mirá esos recortes aparte.
- Miradas obligatorias: portada, índice, primera página de cada sección, una página con tabla partida, una con cada figura y la última.

## 3. Umbrales

| Chequeo | Debe cumplirse |
|---|---|
| Tamaño de página | Todas 595,28 × 841,89 pt (A4), tolerancia 0,5 (`pdfinfo -f 1 -l 999`) |
| Márgenes | Todo el texto dentro de los márgenes; nada desplazado a los lados |
| Encabezado y pie | En todas las páginas menos la portada; logo (no texto) a la izquierda, título corriente a la derecha, «Página N de M» |
| Índice y listas | La página declarada coincide con la página real de cada título |
| Tipografía | Nada por debajo de 9 pt (8,5 pt en encabezado y pie), también dentro de las figuras |
| Contraste | Todo texto ≥ 4,5:1 sobre su fondo |
| Cortes | Sin títulos al final de página, sin filas de tabla partidas, sin figuras separadas de su leyenda, sin páginas casi vacías fuera del final de cada sección |
| Fuentes | Todas incrustadas (`pdffonts`), solo las familias esperadas |
| Texto | `pdftotext` sin `undefined`, `[object`, `NaN`; solo quedan los `[COMPLETAR]` legítimos |
| Estabilidad | Tres generaciones seguidas dan el mismo número de páginas y el mismo texto por página |
| Tema | Con la app en tema claro y en oscuro, las hojas salen idénticas |

## 4. Informe

Al cerrar, dejá una tabla con cada chequeo (umbral, medido, estado), el registro por página y las excepciones con su razón. Si algo quedó en rojo sin razón escrita, la tarea no está terminada.
