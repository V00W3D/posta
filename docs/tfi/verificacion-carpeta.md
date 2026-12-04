# Verificación de la carpeta TFI — Posta

**Documentos verificados:**
- `privado/carpeta-tfi-posta.pdf` — 67 páginas (manual técnico).
- `privado/manual-usuario-posta.pdf` — 49 páginas (guía de uso, mismo formato).

**Normas usadas:**
- `docs/tfi/1 - Guía para la Carpeta de Presentación del Proyecto PPS-TFI.pdf` (guía UTN).
- `docs/tfi/Guia-Normas-APA-7ma-edicion.pdf` (guía APA 7 descargada; es una guía de normas-apa.org, no el *Publication Manual* oficial).

**Método:** renderizado del PDF, lectura página por página, `pdftotext`, `pdftoppm` y `carpeta:verificar`.

---

## 1. Guía UTN — elementos y texto explícito

| Elemento | Texto explícito de la guía | Dónde cumple |
|---|---|---|
| Portada: título | “Título del proyecto.” | p. 1: **Posta: Red social de código abierto**. |
| Portada: autor | “Nombre del autor o integrantes del grupo.” | p. 1: **Victor Leandro Navarro**. |
| Portada: carrera | “Carrera: Tecnicatura Universitaria en Programación (TUP).” | p. 1: **Tecnicatura Universitaria en Programación (TUP) — Plan 2024**. |
| Portada: institución | “Nombre de la institución o empresa vinculante.” | p. 1: **UTN · Facultad Regional Tucumán (FRT)**. |
| Portada: tutor | “Tutor/a académico/a.” | p. 1: **Tutor: Ing. Ruth Díaz Lamberti**. |
| Portada: fecha | “Fecha de presentación.” | p. 1: **24 de noviembre de 2026**. |
| Portada: logos | “Logotipos institucionales (UTN-FRT, empresa, etc., si aplica).” | p. 1: logos UTN TUC y Posta. |
| Índice | “Lista del contenido con numeración de páginas para facilitar la lectura y navegación.” | p. 2: índice de capítulos, subsecciones y figuras con página. |
| Resumen: descripción | “Breve descripción del proyecto.” | p. 3: primer párrafo del Resumen Ejecutivo. |
| Resumen: objetivos | “Objetivos principales.” | p. 3: **Objetivos principales**. |
| Resumen: metodología | “Metodología utilizada.” | p. 3: **Metodología utilizada: Scrum**. |
| Resumen: resultados | “Resultados esperados.” | p. 3: **Resultados esperados: Aplicación operativa en el alcance declarado**. |
| Resumen: conclusiones | “Conclusiones generales.” | p. 3: **Conclusiones generales**. |
| Introducción: contexto | “Contexto y antecedentes del proyecto.” | p. 4: primer bloque de Introducción. |
| Introducción: justificación | “Justificación y relevancia del trabajo.” | p. 4: **Justificación y relevancia**. |
| Introducción: objetivos | “Objetivos generales y específicos.” | p. 4: **Objetivo general** y **Objetivos específicos**. |
| Estado del Arte: antecedentes | “Análisis de antecedentes, investigaciones y desarrollos previos relacionados con el tema del proyecto.” | pp. 5–6: **Antecedentes y soluciones existentes**. |
| Estado del Arte: comparativa | “Comparativa entre soluciones existentes y la propuesta del alumno.” | pp. 5–6: **Tabla 2 — Comparativa de soluciones según los criterios definidos**. |
| Estado del Arte: fundamentación | “Fundamentación de por qué el proyecto aporta una mejora, innovación o nueva perspectiva.” | p. 6: **Fundamentación de la propuesta**. |
| Estado del Arte: APA | “puede incluir referencias bibliográficas y tecnológicas, citadas según formato APA 7ª edición.” | pp. 5–6: citas `(Meta, 2026a)`, `(Meta, 2026b)`, `(WhatsApp, 2026)`, etc.; referencias en p. 40. |
| Descripción: problemática | “Problemática o necesidad detectada.” | p. 7: **Problemática y necesidad**. |
| Descripción: solución | “Solución propuesta.” | p. 7: **Solución propuesta**. |
| Descripción: alcance | “Alcance y limitaciones del proyecto.” | pp. 10–11: **Tabla 6 — Alcance del proyecto** y **Tabla 7 — Limitaciones declaradas**. |
| Metodología: métodos | “Descripción de los métodos, herramientas y procedimientos aplicados.” | pp. 12–25: Scrum, Planning Poker, PERT, Function Points y ceremonias. |
| Metodología: tecnologías | “Tecnologías utilizadas.” | pp. 24–25: **5.4 — Tecnologías utilizadas**. |
| Recursos humanos | “Recursos humanos: roles y responsabilidades de los integrantes del equipo.” | p. 26: **Tabla 9 — Roles de Scrum asumidos en el proyecto**. |
| Recursos materiales | “Recursos materiales: equipos, herramientas, software y otros insumos requeridos.” | p. 26: **Tabla 10 — Equipos, software y servicios utilizados**. |
| Plan: cronograma | “Cronograma detallado de tareas y actividades.” | pp. 27–33: sprint único, Planning, daily meetings, Planning Poker, PERT y Function Points. |
| Plan: etapas y entregables | “Etapas y entregables parciales.” | p. 33: **7.7 — Entregables parciales**. |
| Plan: fechas | “Fechas clave de desarrollo y revisión.” | pp. 27–28: **Tabla 11 — Ceremonias del sprint único**; pp. 28–30: **Tabla 12 — Daily meetings y avance por historia**. |
| Resultados: productos | “Descripción de los productos, entregables o logros esperados al finalizar el proyecto.” | p. 34: **Tabla 17 — Resultados esperados**. |
| Resultados: impacto | “Impacto académico, institucional o social del trabajo.” | p. 35: **8.2 — Impacto**. |
| Referencias | “Listado de todas las fuentes consultadas y citadas en el documento.” y “Utilizar formato APA 7.ª edición.” | p. 40: lista alfabética de fuentes citadas. |
| Anexos | “Documentos complementarios: gráficos, diagramas, tablas, encuestas, datos estadísticos u otros elementos de apoyo.” | pp. 41–62: **Anexo** con casos de uso, 12 DER y Gantt. |
| Claridad | “asegurarse de que toda la información sea comprensible y relevante.” | Todo el documento; secciones con títulos descriptivos y sin texto de relleno. |
| Formato uniforme | “mantener consistencia en fuente, tamaño, espaciado y numeración.” | Times New Roman 12, interlineado doble, tablas 1–22, figuras 1–4 y A1–A21. |
| Revisión final | “verificar ortografía, gramática y exactitud de los datos antes de la entrega.” | Verificación ortográfica y `carpeta:verificar` sin fallos. |
| Recursos visuales | “incorporar gráficos, diagramas o imágenes para mejorar la presentación y comprensión.” | Figuras 1–4 y A1–A21; tablas 1–22. |

---

## 2. APA 7 — reglas explícitas y ubicación

| Regla APA (texto explícito) | Dónde cumple |
|---|---|
| “La configuración del tamaño de página en Word debe ser Tamaño Carta, que tiene las medidas de 21.59 cm x 27.94 cm (equivalente a 8 1/2 x 11 pulgadas).” | Todas las páginas: 612 × 792 pt (Carta). |
| “El tamaño de los márgenes en formato APA debe ser de 2.54 cm (equivalente a 1 pulgada) de todos los lados.” | Márgenes de 2,54 cm en el cuerpo, tablas y referencias. |
| “Times New Roman de 12 puntos.” | Texto corrido, títulos, tablas y referencias en Times New Roman 12 pt. |
| “Debes utilizar el mismo tipo y tamaño de fuente en todo el documento, incluso en los títulos y subtítulos.” | Todo el cuerpo usa Times New Roman 12; las figuras usan la excepción de fuente sin serifa. |
| “Como regla general siempre utilizaremos interlineado doble, incluyendo el resumen, texto de citas de más de 40 palabras, números de tablas y figuras, títulos y subtítulos y en la lista de referencias.” | Cuerpo, Resumen, títulos, tablas, figuras y Referencias a doble espacio. |
| “Tablas: en el cuerpo de la tabla puede utilizar interlineado sencillo, 1,5 o doble.” | Tablas 1–22 con interlineado interno simple/1,5. |
| “Figuras: el texto dentro de una imagen o de una figura pueden ser interlineado sencillo, 1,5 o doble.” | Diagramas A1–A21. |
| “Utilices alineación a la izquierda en todo el documento. Es decir, el margen derecho quedará ‘irregular’. No utilices justificación de texto.” | Todo el texto: alineación izquierda y margen derecho irregular. |
| “La primera línea de cada párrafo del texto debe tener un sangrado de ½ pulg. (1,27 cm) desde el margen izquierdo.” | Párrafos del cuerpo; excepción del resumen aplicada en p. 3. |
| “resumen/abstract: la primera línea del primer párrafo del resumen debe quedar sin sangría.” | p. 3: primer párrafo del Resumen Ejecutivo sin sangría. |
| “Para los trabajos de los estudiantes, el encabezado de la página consiste únicamente en el número de la página.” | Todas las páginas: solo número, sin logos ni título corto. |
| “La numeración debe estar ubicada en la esquina superior derecha.” | Número arriba a la derecha en las 62 páginas. |
| “El número de página debe aparecer en todas las páginas y la portada lleva el número de página 1.” | p. 1 = 1; numeración correlativa hasta p. 62. |
| “El título debe escribirse en mayúsculas y minúsculas, centrado entre los márgenes izquierdo y derecho, y posicionarse en la mitad superior de la página.” | p. 1: título centrado y en la mitad superior. |
| “La portada para trabajos académicos incluye el título del trabajo, los nombres del autor o de los autores, la afiliación del autor (nombre de la universidad), el nombre del curso y profesor/orientador para el cual se presenta el trabajo. También se debe agregar la fecha y el número de página.” | p. 1: título, autor, legajo (pedido del autor), UTN, carrera/materia, tutor y fecha. |
| “Nivel 1: Centrado • Negrita • Cada Palabra Iniciando en Mayúscula.” | Títulos de sección: Resumen, Introducción, Estado del Arte, etc., incluidos Referencias y Anexo. |
| “Nivel 2: Alineado a la izquierda • Negrita • Cada Palabra Iniciando en Mayúscula.” | Subtítulos como **Justificación y relevancia**, **Objetivo general**, etc. |
| “Nivel 3: Alineado a la izquierda • Negrita • Cursiva • Cada Palabra Iniciando en Mayúscula.” | Subtítulos internos de las secciones. |
| “número de tabla: … Utilice negrita. Numere las tablas en el orden en que se mencionan.” | Tablas 1–22, número en negrita y orden correlativo. |
| “título: debes escribir el título de la tabla en una línea con interlineado doble y debajo del número de la tabla. … Utilice cursiva.” | Todos los títulos de tabla van en la línea siguiente, en itálica y sin punto final. |
| “número de la figura: … Se debe usar negrita. Numere las figuras en el orden en que aparecen.” | Figuras 1–4 y A1–A21, en orden. |
| “título: el título de la figura debe aparece una línea debajo del número de la figura. … Utilice cursiva en el título.” | Todos los títulos de figura van debajo del número, en itálica y sin punto final. |
| “tablas y figuras: los números de tabla y figura, los títulos de tablas y figuras, así como las notas deben quedar alineados a la izquierda (sin sangría).” | Rótulos y notas de tablas/figuras alineados a la izquierda. |
| “La lista de referencias debe iniciar en una nueva página separada del texto. El título de esta página debe ser ‘Referencias’ y debe estar centrado en la parte superior de la página. La palabra Referencias debe ir en negrita.” | p. 40: Referencias en página nueva, centrada y en negrita. |
| “Todo el texto debe estar a doble espacio al igual que el resto de tu ensayo.” | p. 40: entradas a doble espacio. |
| “cada entrada en su lista de referencia debe tener una sangría francesa a media pulgada (1,27 cm) del margen izquierdo.” | p. 40: entradas con sangría francesa de 1,27 cm. |
| “Cada entradas en una lista de referencia debe incluir los cuatro elementos básicos de una referencia: el autor, fecha de publicación, título del trabajo y fuente para recuperación.” | p. 40: las nueve entradas incluyen autor, fecha, título y fuente/URL. |
| “La lista de referencias debe ser ordenada alfabéticamente por el primer apellido del autor.” | p. 40: American Psychological Association, Mastodon, Mercado Libre, Meta, Nextdoor, Universidad Tecnológica Nacional, WhatsApp, X Corp. |
| “Si su manuscrito tiene solo un apéndice, márquelo como Apéndice.” | p. 41: sección **Anexo** (un único anexo). |
| “Cada apéndice debe tener un título.” | p. 41: **Anexo** y, debajo, **Diagramas y esquemas**. |
| “Comience cada apéndice en una página separada después de las Referencias.” | p. 41: Anexo comienza después de Referencias (p. 40). |
| “Debes numerar cada tabla y figura del apéndice si es necesario para una referencia posterior; utilice el número de tabla junto con la letra del apéndice en el que está incluido la tabla (por ejemplo, Tabla A1).” | Figuras A1–A21, pp. 42–62. |
| “No inserte guiones automáticos, ni saltos manuales en tu investigación.” | Se desactivó `hyphens: auto` en el cuerpo; el texto no corta palabras con guion. |

---

## 3. Resultado de la verificación

- **62 páginas**, sin páginas en blanco.
- Portada con legajo 61550 por pedido explícito del autor y fecha de presentación 24/11/2026.
- Sin logos en el encabezado: solo número de página.
- Primera línea del Resumen Ejecutivo sin sangría.
- Referencias con sangría francesa y logos alineados a la derecha, sin bordes.
- Tablas 1–22 y figuras 1–4 + A1–A21, sin saltos.
- `carpeta:verificar`: **PASÓ**.
- `bun run check`: **0 errores, 0 warnings**.

## 4. Observación sobre los iconos de Referencias

La guía APA descargada no menciona iconos ni logos dentro de la lista de referencias. No hay una frase que los prohíba; tampoco forman parte de los cuatro elementos de una entrada. Se conservaron por pedido explícito, alineados a la derecha y sin borde, sin alterar el texto APA de cada entrada.


---

## 5. Actualización del 18/11/2026 — grupos, horas y manual de usuario

- **Módulo Grupos restaurado.** Historias HU-21 y HU-22, casos de uso CU-32 a CU-35 y la figura A8 de casos de uso vuelven a la carpeta y a la aplicación. La migración `0067_restore_groups.sql` recrea `grupos`, `grupo_miembros`, `postas.grupo_id` y `users.tipo_cuenta`; `GET /grupos` responde 200 contra la base migrada.
- **Carga horaria.** 25 historias suman 92,6 h imputadas más 8,4 h de tareas transversales: 101,0 h declaradas, por encima del mínimo de 95 h. La sección 7.4 explica el origen de cada hora y las secciones 7.5 a 7.7 contrastan el total con Planning Poker (79 puntos, 1,28 h por punto), PERT (E = 102,3 h; σ = 5,0) y Function Points (195 UFP × 0,52 h).
- **Manual de usuario.** Se regeneró con la misma portada APA 7, índice con paginación, numeración propia de figuras (1 a 32) y capturas rotuladas como Figura. Incluye MU-07, MU-17 y MU-18 con las capturas del módulo de grupos, y la tabla de trazabilidad MU → HU → CU corregida.
- **Numeración por documento.** `mapaDe(secciones)` reemplazó el mapa global: cada PDF numera sus propias tablas y figuras, de modo que el manual no hereda la numeración del manual técnico.

---

## 6. Actualización del 02/12/2026 — carpeta alineada a la guía y a los criterios

Se descargó el material completo del Departamento TUP (`Estudios/CURSADO/TUP/PPS-TFI - Recursos UTN FRT/`)
y se contrastó la carpeta contra dos documentos que antes no estaban: el deck
*Criterios generales PPS-TFI* y la *Guía para la Carpeta*, además del modelo FLUXX.

### Numeración de secciones

El modelo FLUXX numera **1 Portada · 2 Índice · 3 Resumen … 12 Anexo**. La carpeta
numeraba el cuerpo 1–10 (Resumen = 1), de modo que “8. Recursos Necesarios” de la
guía caía sobre “8. Resultados Esperados”. Ahora las secciones usan la numeración
de la guía y el índice lista Portada (p. 1) e Índice (p. 2) antes del capítulo 3.

| Antes | Ahora |
| --- | --- |
| 1 Resumen Ejecutivo | 3 Resumen Ejecutivo |
| 2 Introducción | 4 Introducción |
| 3 Estado del Arte | 5 Estado del Arte |
| 4 Descripción (4.1–4.4) | 6 Descripción (6.1–6.5) |
| 5 Metodología (5.1–5.4) | 7 Metodología (7.1–7.4) |
| 6 Recursos Necesarios | 8 Recursos Necesarios |
| 7 Plan de Trabajo (7.1–7.8) | 9 Plan de Trabajo (9.1–9.9) |
| 8 Resultados Esperados (8.1–8.4) | 10 Resultados Esperados (10.1–10.4) |
| 9 Referencias | 11 Referencias |
| 10 Anexo | 12 Anexo |

Las referencias cruzadas en el texto (“sección 7.3”, “sección 5.3”) se actualizaron
con la misma renumeración.

### Secciones nuevas

- **6.5 Cumplimiento de los requisitos obligatorios de la cátedra.** Quince
  requisitos del deck (ABM de usuarios, login, roles, recupero, CRUD sobre dos
  entidades, persistencia relacional, DER, PK/FK, integridad, 3FN, arquitectura,
  modularidad, robustez, reportes en pantalla y exportación) con la evidencia de
  cada uno en Posta. Cierra el punto que el deck marca como excluyente: reportes
  con exportación.
- **9.9 Mejora y presupuesto del sistema.** Mejora concreta propuesta (moderación
  con juicio local de Laya, HU-23 a HU-25), valor hora de 8 USD, costo del sistema
  original (USD 706 · 88,2 h), costo de la ampliación (USD 102 · 12,8 h) y
  presupuesto total (USD 808 · 101,0 h). Todos los importes se derivan de las horas
  registradas por historia, no de una estimación aparte.

### Correcciones verificadas

- **Modelo de datos:** decía “treinta y nueve tablas”; el esquema real tiene **36**
  (contadas sobre `backend/src/schema/*.ts`).
- **Portada:** la línea de materia decía “Metodología de Sistemas II — Proyecto Final
  TFI”. Ahora dice **Trabajo Final Integrador (TFI) — Plan 2024** y agrega
  “Institución vinculante: no corresponde (TFI sin cliente real ni convenio)”,
  que es lo que pide la guía para el Plan 2024.
- **Índice:** los capítulos muestran su número y el número de página de Portada e
  Índice. Se corrigió el ancho de la columna de numeración, que pegaba “10” al
  título.

### Estado

- `carpeta:verificar`: **PASÓ** (68 páginas, Carta 612×792, secciones presentes,
  sin `undefined`/`NaN`, filas de tablas completas).
- `bun run check`: 1 error **preexistente** en `src/routes/crear-cuenta/+page.svelte`
  (`accountType` falta en el objeto que arma el registro); no lo introduce la carpeta.
