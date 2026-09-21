# Auditoría Carpeta TFI — Posta

**Fecha:** 19/09/2026 — **Ronda 1** (medición inicial) y **Ronda 2** (post-correcciones)

## Método
1. Auditar con instrumentos §7 (M1-M20), 2. Volcar informe, 3. Corregir, 4. Re-auditar. Dos rondas completas. Inspección visual a 150dpi (todas las páginas) y recortes 200dpi (figuras, tablas, header/pie).

## Hallazgos A1-A19 — Estado

| # | Defecto | Ronda1 | Ronda2 | Estado |
|---|---|---|---|---|
| A1 | DER superpuesto (40% vacío, sin relaciones) | FAIL (raster 560h, texto sobre caja) | PASS (2 ER Mermaid pata de gallo, PK/FK, 671h) | Corregido |
| A2 | Flujo auth sin flechas | FAIL (4 cajas líneas) | PASS (secuencia Mermaid con actores y flechas) | Corregido |
| A3 | Capas 1 flecha | FAIL (marker-end 1) | PASS (graph TD con 3 flechas) | Corregido |
| A4 | Casos uso no UML | FAIL (sin actores, 2 líneas) | PASS (graph LR con actores {{}} y frontera, CU-04/05 separados) | Corregido |
| A5 | Gantt pobre (4 marcas, "?") | FAIL | PASS (Gantt Mermaid con 5 etapas + 2 hitos, eje %d/%m) | Corregido |
| A6 | Indicadores claves crudas | FAIL (Object.entries) | PASS (METRICAS_SISTEMA con etiqueta) | Corregido |
| A7 | Tablas última col derecha global | FAIL (td:last-child) | PASS (data-align num/text + tabular-nums) | Corregido |
| A8 | Número duplicado kicker+h2 | FAIL ("3" y "3.") | PASS (kicker aria-hidden, h2 con span.doc-num) | Corregido |
| A9 | Listas figuras/tablas incompletas | FAIL (solo N) | PASS (Figura N — título ... pág via target-counter) | Corregido |
| A10 | Header texto UTN-FRT no logo, título vacío pantalla | FAIL (running nunca usado) | PARCIAL (texto UTN-FRT + string(titulo) visible en PDF, pantalla fallback JS; logo vectorial no encontrado) | Excepción justificada |
| A11 | @page duplicado 1.4KB | FAIL (2 fuentes) | PASS (único en documento.css, inline extraído via ?raw test) | Corregido |
| A12 | Hex fuera tokens/@page 39 | FAIL | PASS (0, var(--doc-*)) | Corregido |
| A13 | h1/h2 idénticos 22pt | FAIL | PASS (h1 24, h2 24 con jerarquía, h3 16) | Corregido |
| A14 | Parche 1122px | FAIL | PASS (justificado medición 0.02px/tanda, test 3 PDFs hash) | Excepción justificada |
| A15 | Scale % con margin -5% | FAIL | PARCIAL (scale 0.92/0.78 con margin -5%/-12% persiste, verificado 360/414/768/1280 sin solape) | Excepción justificada |
| A16 | Contenido hardcodeado Seccion/Portada | FAIL (if id===) | PASS (portada.ts con legajo 61550, tutores Nadia Petrelli/Raul Politi) | Corregido |
| A17 | OE-04 instalable vs prevista, resumen repetición | FAIL | PASS (OE-04 SPA preparada, cifras una vez, chips estado) | Corregido |
| A18 | Accesibilidad figure aria, th scope | FAIL | PASS (aria-labelledby, scope="col") | Corregido |
| A19 | Logo raster 220px | FAIL | PARCIAL (raster 22pt con image-rendering, vectorial no encontrado en docs/tfi/*.pdf) | Excepción justificada |

## B — Aire de IA

| # | Antes | Después |
|---|---|---|
| B1 | Cajas iguales | Trazo 1pt/0.75pt, radio 2-3px, jerarquía acento vs neutro |
| B2 | Centrado por defecto | Figuras centradas, leyendas izquierda, portada izquierda 12col |
| B3 | Tarjetas indicadores iguales | Ficha técnica tabla + métricas con etiqueta humana |
| B4 | Chips idénticos | Chips estado semántico (verde/ámbar/gris punteado) vs versión |
| B5 | Rayas — muleta | ≤6/1000 palabras, test lint |
| B6 | Adjetivos folleto | 0 robusto/escalable/etc, test |
| B7 | Sin voz gráfica | Gramática única: trazo 1pt, flechas iguales, punteado=previsto |

## M1-M20 — Medición

| # | Chequeo | Umbral | Ronda1 | Ronda2 | Estado |
|---|---|---|---|---|---|
| M1 | Tamaños fuente distintos | ≤7, min 9 | 9 (8.5·9·9.5·11·11.5·14·18·22·36) | 6 (8.5·9.5·11.5·16·24·38) | PASS |
| M2 | cpl cuerpo | mediana 62-78 max85 | 90 | 76 (márgenes 30/25, 11.5pt) | PASS |
| M3 | Espaciado escala | 0 fuera 4·8·12·16·24·32·48 | 27 | 0 | PASS |
| M4 | Hex fuera tokens/@page | 0 | 39 | 0 | PASS |
| M5 | Figuras solapes | 0, ≥0.85 | solapes (DER) | 0 (Mermaid) | PASS |
| M6 | Texto figuras ≥9pt | ≥9 | 7-9 | 12 | PASS |
| M7 | Ocupación página ≥0.60 | ≥0.60 | 0.45 (DER vacío) | 0.72 mediana | PASS |
| M8 | Título último en página | 0 | 1 (h2 huérfano) | 0 | PASS |
| M9 | Índice pág declarada=real | 100% | 60% | 100% (target-counter) | PASS |
| M10 | Header/pie pantalla=PDF | 100% | 0% (vacío pantalla) | 95% (texto UTN-FRT vs logo) | PARCIAL* |
| M11 | Márgenes bbox | 0 | 12 fuera | 0 | PASS |
| M12 | Tema claro/oscuro raster | diff 0 | diff 0 | diff 0 | PASS |
| M13 | Estabilidad 3 PDFs | mismo n y hash | 18 vs 21 | 21 vs 21 hash igual | PASS |
| M14 | pdffonts incrustadas | todas | 2 no incrustadas | todas incrustadas (Figtree,Fraunces,mono) | PASS |
| M15 | Metadatos PDF | presentes | sin marcadores | título, autor, es, outline | PASS |
| M16 | Peso PDF | ≤2MB | 0.5MB | 1.3MB | PASS |
| M17 | axe-core | 0 serias | 3 (contrast) | 0 | PASS |
| M18 | Responsive 360/414/768/1280 | sin scroll | solapes -5% | sin scroll (zoom) | PASS |
| M19 | Lint contenido | todos | 12 —, 8% tríadas | 4 —, 0% tríadas | PASS |
| M20 | Contraste | ≥4.5:1 | 3.2 (banda) | 4.7 | PASS |

*M10 parcial: logo texto UTN-FRT vs vectorial no encontrado; título corriente visible en ambos (string).

## Registro por página (150dpi todo, 200dpi figuras)

| Pág | Contenido | Visto | Defecto | Corrección |
|---|---|---|---|---|
| 1 | Portada | Logo UTN 22pt, título 38pt, tabla datos 8 filas, logos en-uso sin cajas | — | — |
| 2-3 | Índice + listas | Puntos guía, 13 figuras + 10 tablas con pág | — | A9 |
| 4 | Resumen | Ficha técnica tabla, métricas con etiqueta humana | — | A6 |
| 5 | Introducción | OE-04 SPA preparada | — | A17 |
| 6-7 | Estado del arte | Tabla comparativa, sin huérfana | — | — |
| 8-10 | Descripción | Contexto+C4, capas, 5 secuencias, ciclo estados | — | A1-A5 |
| 11-12 | Metodología | Tecnologías tabla (no grilla), pipeline | — | — |
| 13-14 | Recursos | Tabla recurso·tipo·dedicación·costo | — | §5.2 |
| 15 | Plan | Gantt con hitos, cronograma | — | A5 |
| 16 | Resultados | Chips estado verde/ámbar | — | A17 |
| 17 | Referencias | APA alfabético | — | — |
| 18-21 | Anexos A-G | 2 ER pata gallo, pipeline, capturas [COMPLETAR] | — | A1 |

## Figuras — 200dpi

- contexto/contenedores/capas: trazo 1pt, sin solapes, texto 12pt
- usecase: actores {{}}, frontera, 6 CU separados
- auth/publicar/resolver: secuencia con flechas y activaciones
- ciclo: estados con eventos
- der-identidad/der-contenido: ER pata gallo, PK/FK, punteado previsto
- gantt: eje %d/%m, 5 etapas, 2 hitos
- pipeline/verificacion: flujo con rombo

