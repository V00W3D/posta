# Reglas de Documentación

Guía de estilo e ingeniería para producir documentación **precisa, mantenible, navegable e imprimible**, cubriendo dos disciplinas relacionadas pero distintas: la documentación que vive junto al código (comentarios, contratos, decisiones de arquitectura) y la documentación como producto — una sección navegable del propio stack web, versionada, con estética cuidada y capaz de generar un artefacto imprimible en PDF.

Este documento se apoya en varias guías anteriores: la Regla 21 de [arquitectura de código](./reglas-arquitectura-codigo.md) (ADRs, que acá se profundizan), la Regla 9 de [APIs REST](./reglas-api-rest.md) y la Regla 24 de [WebSockets](./reglas-websockets.md) (contratos explícitos y autodescriptivos), la Regla 22 de [manejo de errores](./reglas-manejo-de-errores.md) (errores como parte del contrato), la Regla 27 de [CI/CD y Deployment](./reglas-cicd-deployment.md) (visibilidad) y, para todo lo que hace a la estética y accesibilidad de la documentación como producto web, la guía de [frontend, UI/UX y estado](./reglas-frontend-ui-ux-estado.md) en su totalidad — la documentación **es** una interfaz, y se diseña con las mismas reglas que cualquier otra.

Es agnóstica al lenguaje de programación, al generador de sitios de documentación y al framework — la Parte B (documentación como producto) asume el uso del propio stack web (HTML, CSS y un lenguaje de programación para el cliente, sea TypeScript, JavaScript u otro) en vez de herramientas externas de generación de documentos, pero los principios de estructura, navegación e impresión aplican igual con cualquier tecnología concreta.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón concreta y documentada.

---

## Índice

**Fundamentos**

1. [La documentación es parte del contrato, no un anexo](#1-la-documentación-es-parte-del-contrato-no-un-anexo)
2. [Documentación desactualizada es peor que ninguna](#2-documentación-desactualizada-es-peor-que-ninguna)
3. [Escribí para quien no tiene el contexto que vos tenés ahora](#3-escribí-para-quien-no-tiene-el-contexto-que-vos-tenés-ahora)
4. [Una sola fuente de verdad por cada hecho documentado](#4-una-sola-fuente-de-verdad-por-cada-hecho-documentado)

**Parte A — Documentación como código**

5. [Comentarios: el porqué, nunca el qué](#5-comentarios-el-porqué-nunca-el-qué)
6. [Un comentario necesario puede ser señal de refactor pendiente](#6-un-comentario-necesario-puede-ser-señal-de-refactor-pendiente)
7. [Documentación de funciones: el contrato mínimo](#7-documentación-de-funciones-el-contrato-mínimo)
8. [Documentación de módulos: propósito y límite público](#8-documentación-de-módulos-propósito-y-límite-público)
9. [README: estructura mínima esperable](#9-readme-estructura-mínima-esperable)
10. [ADRs: formato y ciclo de vida](#10-adrs-formato-y-ciclo-de-vida)
11. [Contratos de API documentados desde el código, no en paralelo](#11-contratos-de-api-documentados-desde-el-código-no-en-paralelo)
12. [Los errores posibles son parte del contrato documentado](#12-los-errores-posibles-son-parte-del-contrato-documentado)
13. [Changelog y versionado semántico de lo que cambia](#13-changelog-y-versionado-semántico-de-lo-que-cambia)
14. [Docs-as-code: mismo pipeline, mismo review que el código](#14-docs-as-code-mismo-pipeline-mismo-review-que-el-código)
15. [Detección automatizada de documentación desincronizada](#15-detección-automatizada-de-documentación-desincronizada)

**Parte B — La documentación como producto web**

16. [La documentación web es una interfaz más](#16-la-documentación-web-es-una-interfaz-más)
17. [Arquitectura de la ruta de documentación](#17-arquitectura-de-la-ruta-de-documentación)
18. [Separación de contenido y presentación](#18-separación-de-contenido-y-presentación)
19. [Generación estática vs. renderizado dinámico](#19-generación-estática-vs-renderizado-dinámico)
20. [Tabla de contenidos y navegación jerárquica consistente](#20-tabla-de-contenidos-y-navegación-jerárquica-consistente)
21. [Búsqueda dentro de la documentación](#21-búsqueda-dentro-de-la-documentación)
22. [CSS de impresión como ciudadano de primera clase](#22-css-de-impresión-como-ciudadano-de-primera-clase)
23. [Tipografía y layout para lectura larga](#23-tipografía-y-layout-para-lectura-larga)
24. [Referencias cruzadas y anclas estables](#24-referencias-cruzadas-y-anclas-estables)
25. [Consistencia visual con el sistema de diseño del producto](#25-consistencia-visual-con-el-sistema-de-diseño-del-producto)
26. [Versionado de la documentación misma](#26-versionado-de-la-documentación-misma)
27. [Accesibilidad del documento](#27-accesibilidad-del-documento)
28. [Exportación a PDF desde la misma fuente web](#28-exportación-a-pdf-desde-la-misma-fuente-web)
29. [Multi-audiencia dentro de la misma ruta](#29-multi-audiencia-dentro-de-la-misma-ruta)

**Cierre**

30. [La documentación debe ser predecible](#30-la-documentación-debe-ser-predecible)
31. [Checklist previo a publicar documentación nueva](#31-checklist-previo-a-publicar-documentación-nueva)

---

## 1. La Documentación es Parte del Contrato, no un Anexo

* Mismo principio que la Regla 22 de la guía de manejo de errores exige para errores, generalizado: la documentación de un endpoint, una función pública, un módulo o un flujo de negocio es **parte de lo que se entrega**, no una tarea posterior y opcional que "si sobra tiempo, se hace".
* Un cambio de comportamiento sin el cambio de documentación correspondiente no está terminado — mismo criterio que aplicaría a un cambio de código sin sus tests correspondientes (ver la guía de [testing](./reglas-testing.md)).

---

## 2. Documentación Desactualizada es Peor que Ninguna

* La ausencia de documentación es un problema conocido — quien la necesita sabe que tiene que investigar por otra vía. La documentación **incorrecta** es un problema invisible: alguien la lee, confía en ella, y actúa sobre información falsa sin saber que lo es.
* Ante la duda entre documentar algo con riesgo de que quede desactualizado sin control, o no documentarlo y dejar el código como única fuente de verdad, preferí lo segundo — y resolvé el riesgo de desactualización con mecanismos que lo detecten (Regla 15), no evitando documentar.

---

## 3. Escribí para Quien no Tiene el Contexto que Vos Tenés Ahora

* Quien escribe la documentación tiene, en el momento de escribirla, todo el contexto reciente del problema — quien la lee después (incluido el propio autor, meses más tarde) no lo tiene. Escribí asumiendo ese vacío: explicitá supuestos, evitá jerga interna no explicada, y no des por sentado "obviamente se entiende por qué" de una decisión que, sin el contexto del momento, no es obvia en absoluto.
* Esto es la misma disciplina que la Regla 10 de la guía de manejo de errores exige para el contexto de un log de error — diagnosticar sin tener que reproducir la situación, aplicado ahora a entender sin tener que reconstruir el razonamiento original.

---

## 4. Una Sola Fuente de Verdad por Cada Hecho Documentado

* Mismo principio que la Regla 4 de la guía de bases de datos (normalización) y la Regla 37 de la guía de frontend (fuente única de verdad en estado), aplicado a documentación: un mismo hecho (una URL de endpoint, un valor de configuración, un paso de un proceso) se documenta en **un solo lugar**, y todo lo demás lo referencia — nunca se copia el mismo dato en dos documentos que hay que recordar mantener sincronizados manualmente.
* Cuando la misma información parece necesitar aparecer en dos lugares (un README de módulo y una guía general del proyecto, por ejemplo), uno de los dos contiene el detalle real y el otro solo lo referencia con un link — nunca ambos lo duplican con sus propias palabras.

---

## 5. Comentarios: el Porqué, Nunca el Qué

* Un comentario nunca describe **qué** hace una línea de código cuando el código ya lo dice con claridad — describe **por qué** se tomó esa decisión, cuando esa razón no es evidente desde el código mismo (una restricción externa, un caso límite no obvio, una decisión de trade-off).

```text
❌ // incrementa el contador en 1
   contador = contador + 1

✅ // se compensa el índice basado en 0 de la librería externa X,
   // que reporta el primer elemento como "0" pero el negocio lo trata como "elemento 1"
   contador = contador + 1
```

* Un comentario que describe el qué se desactualiza en silencio en cuanto el código cambia (nadie lo revisa porque "ya se entendía") — un comentario que describe el porqué sigue siendo válido incluso si el código que lo rodea cambia de forma, mientras la razón de fondo no cambie.

---

## 6. Un Comentario Necesario Puede ser Señal de Refactor Pendiente

* Cuando un bloque de código requiere un comentario extenso para explicar qué hace (no por qué, sino qué), es señal de que el código podría reescribirse de forma más clara — nombres de variables/funciones más descriptivos, o descomponer el bloque en funciones con nombres que documenten su propósito por sí solos — en vez de compensar la falta de claridad con prosa alrededor.
* Esto no elimina la necesidad de comentarios (Regla 5 sigue aplicando para el porqué) — elimina la necesidad de comentarios que solo existen para traducir código difícil de leer a lenguaje natural.

---

## 7. Documentación de Funciones: el Contrato Mínimo

* Toda función/método de la interfaz pública de un módulo (ver Regla 8) documenta, como mínimo: qué hace (una oración, no una reformulación línea por línea de su cuerpo), sus parámetros y qué representa cada uno, qué devuelve, y qué errores puede producir bajo qué condiciones (Regla 12).
* Documentá explícitamente los efectos secundarios relevantes (si modifica algo fuera de su propio ámbito, si depende de un estado externo) — mismo principio que la Regla 13 de la guía de arquitectura de código (funciones puras por defecto, efectos aislados): si una función tiene un efecto secundario, eso es precisamente lo que más necesita quedar explícito para quien la invoca sin leer su implementación completa.
* Una función privada/interna de un módulo, usada solo dentro de su propia implementación, no necesita el mismo nivel de documentación formal que su interfaz pública — documentar exhaustivamente cada función interna es el mismo exceso que comentar qué hace cada línea (Regla 5).

---

## 8. Documentación de Módulos: Propósito y Límite Público

* Todo módulo documenta, en un punto de entrada identificable (un archivo `README` del módulo, o el comentario de más alto nivel de su punto de entrada): qué responsabilidad de negocio cubre, cuál es su límite público (ver Regla 5 de la guía de arquitectura de código) y qué explícitamente **no** hace — esto último es tan valioso como lo que sí hace, para evitar que otro módulo le delegue una responsabilidad que no le corresponde.
* Documentá las dependencias externas relevantes que el módulo asume (otro servicio, una tabla específica, una configuración) — quien lee la documentación de un módulo debería poder entender de qué depende sin tener que rastrear las importaciones del código.

---

## 9. README: Estructura Mínima Esperable

Todo proyecto (y todo módulo lo suficientemente independiente como para tener el suyo propio) tiene un README con, como mínimo y en este orden:

```text
1. Qué es esto (una o dos oraciones, sin asumir contexto previo)
2. Cómo correrlo/instalarlo localmente (pasos concretos, no "instalar las dependencias habituales")
3. Cómo correr los tests (ver la guía de testing)
4. Estructura del proyecto, si no es evidente por sí sola
5. Cómo contribuir / a quién consultar ante dudas
6. Links a documentación más profunda (arquitectura, ADRs, la ruta de documentación de la Parte B)
```

* Un README que abre con detalles de implementación antes que con "qué es esto" obliga a quien llega por primera vez a inferir el propósito general a partir de detalles — invertí siempre el orden: contexto general primero, detalle después.

---

## 10. ADRs: Formato y Ciclo de Vida

* Profundizando la Regla 21 de la guía de arquitectura de código: un ADR (*Architecture Decision Record*) documenta una decisión de diseño con impacto duradero, en un formato breve y consistente — título, contexto (qué problema motivó la decisión), decisión tomada, alternativas consideradas y por qué se descartaron, y consecuencias (qué se gana, qué costo o restricción se acepta a cambio).
* Un ADR se escribe **en el momento de tomar la decisión**, no reconstruido después de forma retrospectiva — la reconstrucción posterior pierde precisamente el contexto y las alternativas reales que se evaluaron, que es lo más valioso del registro.
* Un ADR nunca se edita para reflejar una decisión posterior que lo reemplaza — se marca como *superseded* (reemplazado) y se crea un ADR nuevo que referencia al anterior; el historial de decisiones, incluidas las que ya no aplican, es información válida sobre cómo evolucionó el sistema y por qué.

---

## 11. Contratos de API Documentados desde el Código, no en Paralelo

* La documentación de un contrato de API (endpoints REST — ver Regla 9 de esa guía, o eventos de WebSocket — ver Regla 24 de esa guía) se genera a partir de definiciones formales versionadas junto al código (OpenAPI, AsyncAPI, o el estándar equivalente al protocolo), no se escribe a mano en un documento separado que describe el contrato "de memoria".
* Un documento de contrato escrito a mano en paralelo al código real es exactamente el escenario que la Regla 2 advierte: se desincroniza en silencio en cuanto el código cambia y nadie actualiza el documento en el mismo commit.
* Cuando la generación automática no es viable, al menos validá contra el código real de forma automatizada (Regla 15) — un test de contrato que falla si la documentación y la implementación divergen.

---

## 12. Los Errores Posibles son Parte del Contrato Documentado

* Mismo principio que la Regla 22 de la guía de manejo de errores: la documentación de una función, endpoint o evento incluye explícitamente qué errores puede producir y bajo qué condiciones — no solo su forma de éxito.
* Un consumidor de esa función/endpoint/evento debe poder anticipar sus fallos posibles leyendo la documentación, sin necesidad de leer la implementación o descubrirlo por prueba y error en producción.

---

## 13. Changelog y Versionado Semántico de lo que Cambia

* Todo proyecto que otros consumen (una librería, una API pública, una aplicación con releases) mantiene un changelog legible por humanos, organizado por versión, que distingue explícitamente: cambios incompatibles (*breaking*), funcionalidad nueva, y correcciones — no un log crudo de mensajes de commit sin curar.
* La versión asignada a cada release sigue una convención semántica explícita y consistente (mayor.menor.parche, o la que el ecosistema del proyecto use) — mismo principio de predictibilidad que exige la Regla 8 de la guía de APIs REST para la evolución de contratos, aplicado al versionado del artefacto completo.

---

## 14. Docs-as-Code: Mismo Pipeline, Mismo Review que el Código

* La documentación (técnica, de arquitectura, y la ruta de producto de la Parte B) vive en el mismo repositorio y bajo el mismo control de versiones que el código al que describe — nunca en una herramienta externa desconectada (una wiki aparte, un documento compartido sin historial) que nadie recuerda actualizar junto al cambio de código correspondiente.
* Un cambio de documentación relevante pasa por el mismo proceso de revisión (code review) que un cambio de código — mismo criterio que la Regla 4 de la guía de CI/CD exige para el propio pipeline: sin revisión, un error de documentación se propaga sin que nadie lo note hasta que alguien confía en información incorrecta.

---

## 15. Detección Automatizada de Documentación Desincronizada

* Cuando sea posible, verificá la vigencia de la documentación de forma automatizada, como parte del pipeline (Regla 14 de la guía de CI/CD): un linter de links rotos, un test que ejecuta los ejemplos de código embebidos en la documentación y falla si ya no compilan o no corren, un test de contrato (Regla 11) que compara la especificación documentada contra el comportamiento real.
* Esto convierte la Regla 2 ("documentación desactualizada es peor que ninguna") de una aspiración a una propiedad verificable — un pipeline que puede fallar por documentación rota es lo que efectivamente evita que se desactualice sin que nadie lo note.

---

## 16. La Documentación Web es una Interfaz Más

* La ruta de documentación (`/docs`, `/carpeta`, o el nombre que el proyecto use) no es un artefacto aparte del producto — es una interfaz del mismo sistema, y se diseña con exactamente las mismas reglas que cualquier otra pantalla: tokens de diseño, jerarquía visual, accesibilidad y estados de carga/error de la guía de [frontend, UI/UX y estado](./reglas-frontend-ui-ux-estado.md) completa.
* Tratarla como "solo contenido, no necesita tanto cuidado de diseño" es el error que produce la brecha estética entre el producto y su documentación que el usuario percibe de inmediato al navegar de uno a otro.

---

## 17. Arquitectura de la Ruta de Documentación

* Estructurá el contenido como una jerarquía explícita y predecible (secciones → subsecciones → páginas), reflejada tanto en la organización de archivos/contenido como en la URL — una URL de documentación debería poder inferirse de la misma forma que la Regla 31 de la guía de APIs REST exige para endpoints: quien conoce una parte de la estructura puede razonablemente anticipar el resto.
* Separá, dentro de esa jerarquía, el contenido versionado junto al producto (que cambia con cada release, ver Regla 26) del contenido atemporal (guías conceptuales, glosario) que no depende de una versión específica — mezclar ambos sin distinción dificulta saber si una página describe el comportamiento actual o uno de una versión anterior.

---

## 18. Separación de Contenido y Presentación

* El contenido de la documentación (el texto, la estructura semántica) vive separado de su capa de renderizado — escrito en un formato de marcado simple (Markdown, MDX, o equivalente) que un motor de la aplicación transforma en la interfaz final, en vez de HTML con estilos entremezclados escrito a mano página por página.
* Esta separación es lo que permite, más adelante, generar múltiples salidas desde la misma fuente (la vista web interactiva y el documento imprimible de la Regla 28) sin mantener dos copias del contenido — instancia directa de la Regla 4 (una sola fuente de verdad) aplicada a la propia documentación.

---

## 19. Generación Estática vs. Renderizado Dinámico

* Preferí generar la documentación como contenido estático en tiempo de build cuando su contenido no depende de datos que cambian en tiempo real (que es el caso habitual: guías, referencias, conceptos) — es más rápido de servir, más simple de cachear, y no depende de que un servidor esté disponible para poder leerse.
* Reservá el renderizado dinámico del lado del servidor o cliente para lo que genuinamente lo necesita (contenido que depende del usuario autenticado, una referencia de API generada a partir del estado actual desplegado) — no lo apliques por defecto a contenido que podría resolverse en build time con menor complejidad operativa.

---

## 20. Tabla de Contenidos y Navegación Jerárquica Consistente

* Toda página extensa expone una tabla de contenidos navegable (igual función que el índice de estas mismas guías) generada a partir de la estructura semántica real del documento (sus encabezados), no mantenida a mano en paralelo — mismo riesgo de desincronización que la Regla 2 advierte si se mantiene manualmente.
* La navegación global (el menú lateral de secciones) refleja la jerarquía definida en la Regla 17 de forma consistente en todas las páginas — la posición de una sección en el menú no debería cambiar entre una página y otra de la misma documentación.

---

## 21. Búsqueda Dentro de la Documentación

* Toda documentación con más de un puñado de páginas ofrece una búsqueda funcional sobre su contenido completo, no solo sobre títulos de sección — una persona que busca una respuesta puntual raramente conoce de antemano en qué sección del árbol de navegación se encuentra.
* El índice de búsqueda se genera a partir del mismo contenido fuente (Regla 18) en tiempo de build cuando la documentación es estática (Regla 19) — evitá depender de un servicio de búsqueda externo pesado cuando el volumen de contenido no lo justifica; un índice generado localmente suele ser suficiente y más simple de operar.

---

## 22. CSS de Impresión Como Ciudadano de Primera Clase

* La hoja de estilos de impresión (`@media print` o el mecanismo equivalente) no es un ajuste menor al final del proyecto — se diseña con la misma intención que la versión de pantalla, porque el objetivo explícito del usuario (Regla 2 de la guía de frontend: definir el contexto del proyecto) incluye producir un documento imprimible real, no solo una captura aproximada de la pantalla.
* Ocultá explícitamente en impresión los elementos que no tienen sentido en papel (navegación, botones interactivos, controles de tema) y agregá los que sí lo tienen y no existen en pantalla (numeración de página, encabezado/pie con el título del documento, la URL completa de un link visible junto al texto del link, ya que en papel no se puede hacer clic).

```css
@media print {
  nav, .toc-sidebar, button, .no-print { display: none; }

  a[href^="http"]::after {
    content: " (" attr(href) ")";
    font-size: 0.85em;
    color: var(--color-text-muted);
  }

  h1, h2 { break-after: avoid; }   /* nunca un título solo al final de una página */
  table, figure { break-inside: avoid; }
}
```

* Controlá explícitamente los saltos de página: un título de sección nunca queda solo al final de una página con su contenido en la siguiente (`break-after: avoid` o equivalente), y una tabla o figura no se corta a la mitad entre dos páginas cuando puede evitarse.

---

## 23. Tipografía y Layout Para Lectura Larga

* La documentación extensa es, ante todo, un documento de lectura continua — aplicá con más rigor todavía las Reglas 19-21 de la guía de frontend (máximo dos tipografías, longitud de línea 45-75 caracteres, interlineado 1.4-1.6) que en el resto del producto, donde puede haber más pantallas de interacción breve y menos de lectura sostenida.
* El ancho máximo de la columna de texto en pantalla se mantiene angosto (siguiendo la longitud de línea legible) incluso en monitores anchos — dejar que el texto se estire al ancho completo de una pantalla grande produce líneas demasiado largas para una lectura cómoda, sin importar cuánto espacio disponible haya.

---

## 24. Referencias Cruzadas y Anclas Estables

* Todo encabezado de sección genera una ancla estable y predecible (un slug derivado de su texto) que no cambia salvo que el encabezado mismo cambie de forma significativa — un link a una sección específica de la documentación debería seguir funcionando después de ediciones menores al resto de la página.
* Las referencias cruzadas entre páginas de documentación usan esas anclas explícitamente (mismo principio que la Regla 4: no repitas el contenido referenciado, linkealo) — y, cuando el pipeline lo permite (Regla 15), verificá automáticamente que esos links sigan resolviendo a un destino válido.

---

## 25. Consistencia Visual con el Sistema de Diseño del Producto

* La documentación reutiliza los mismos tokens de diseño (Regla 6 de la guía de frontend: color, tipografía, espaciado, radios) que el resto del producto — no un tema visual paralelo elegido "porque es más apto para documentación", que es exactamente la brecha estética que la Regla 16 advierte.
* Cuando la documentación necesita elementos que el producto no tiene (bloques de código con resaltado de sintaxis, admoniciones tipo "nota"/"advertencia", tablas de referencia), esos componentes nuevos se construyen sobre los mismos tokens existentes, como una extensión del sistema de diseño — no como componentes con su propia paleta y escala inventadas desde cero.

---

## 26. Versionado de la Documentación Misma

* Cuando el producto tiene múltiples versiones soportadas simultáneamente (una API con clientes en distintas versiones, una librería con varias versiones activas), la documentación versionada (Regla 17) permite navegar explícitamente entre versiones, con la versión actual claramente indicada por defecto.
* Una página de documentación de una versión anterior se marca visualmente como tal (no solo mediante la URL) — alguien que llega desde un link externo antiguo o un resultado de búsqueda desactualizado debe poder notar de inmediato que no está viendo el comportamiento vigente.

---

## 27. Accesibilidad del Documento

* La ruta de documentación cumple el mismo estándar de accesibilidad que el resto del producto (Reglas 30-32 de la guía de frontend: navegación completa por teclado, texto alternativo, contraste verificado) — es, con frecuencia, la superficie por la que llegan usuarios nuevos evaluando el producto, y una documentación inaccesible transmite la misma señal de descuido que cualquier otra parte inaccesible del sistema.
* Los bloques de código incluyen, cuando corresponde, una forma de copiarlos accesible por teclado, y el contraste de los tokens de resaltado de sintaxis (Regla 25) se verifica igual que cualquier otro par texto/fondo (Regla 10 de la guía de frontend).

---

## 28. Exportación a PDF desde la Misma Fuente Web

* El documento imprimible no se mantiene como un artefacto separado construido con otra herramienta — se genera a partir de la misma fuente de contenido (Regla 18) y la misma hoja de estilos de impresión (Regla 22), ya sea mediante la función de impresión nativa del navegador o mediante un renderizador headless que procesa la misma página con esos mismos estilos.
* Verificá el resultado exportado como parte del proceso (Regla 15): al menos una revisión periódica de que el PDF generado conserva la tabla de contenidos, los saltos de página correctos y las referencias cruzadas funcionando como enlaces internos del propio PDF cuando el formato lo soporta.
* Esto evita el problema más común de la documentación imprimible mantenida aparte: dos fuentes de verdad (Regla 4) que divergen en cuanto alguien actualiza una sin actualizar la otra.

---

## 29. Multi-Audiencia Dentro de la Misma Ruta

* Cuando la misma ruta de documentación sirve tanto a usuarios finales del producto como a desarrolladores/integradores técnicos, esa distinción de audiencia es explícita en la estructura de navegación (Regla 17) — secciones claramente separadas, no contenido mezclado que obliga a cada lector a filtrar mentalmente qué parte le corresponde.
* El tono y nivel de detalle técnico se ajustan deliberadamente por audiencia (mismo principio que la Regla 2 de la guía de frontend: definir para quién se diseña, antes de escribir) — una guía de usuario final no debería asumir vocabulario de implementación, y una referencia técnica no debería diluirse explicando conceptos básicos que su audiencia ya conoce.

---

## 30. La Documentación Debe Ser Predecible

* Quien aprendió a navegar o a escribir una parte de la documentación debería poder inferir razonablemente cómo está organizada o cómo se escribe cualquier otra — misma estructura de README (Regla 9), mismo formato de ADR (Regla 10), misma jerarquía de navegación (Regla 17) en toda la documentación del proyecto.
* Mismo costo de inconsistencia señalado en todas las guías anteriores, aplicado ahora a documentación: cada excepción no justificada obliga a reaprender "cómo se documenta esto en particular" en el momento en que más se necesita la respuesta rápida, no menos.

---

## 31. Checklist Previo a Publicar Documentación Nueva

1. ¿El cambio de comportamiento que motivó este documento ya está reflejado, o la documentación describe un estado que todavía no existe en el código?
2. ¿Algún comentario nuevo explica el qué en vez del porqué, cuando el código ya es suficientemente claro por sí solo?
3. ¿La función/endpoint documentada especifica sus errores posibles, no solo su camino exitoso?
4. ¿Esta información ya existe en otro documento del proyecto — se está referenciando esa fuente, o duplicándola con otras palabras?
5. ¿Un ADR nuevo (si aplica) registra las alternativas consideradas y por qué se descartaron, no solo la decisión final?
6. ¿La documentación de contrato de API se generó desde la definición formal versionada, o se escribió a mano en paralelo al código?
7. ¿Este cambio de documentación pasó por el mismo review que pasaría un cambio de código equivalente?
8. ¿La página nueva sigue la jerarquía de navegación existente, o introduce una estructura ad hoc no alineada con el resto?
9. ¿Los estilos de impresión de esta página nueva fueron verificados (saltos de página, ocultamiento de elementos interactivos), no solo su vista en pantalla?
10. ¿La tipografía y el ancho de línea de contenido extenso respetan los límites de legibilidad, o se dejó el texto estirado al ancho completo del contenedor?
11. ¿Esta página es accesible por teclado y su contraste fue verificado, igual que cualquier otra pantalla del producto?
12. ¿Un link interno o una referencia cruzada nueva apunta a un ancla estable que un test de links rotos pueda verificar?

---

## Principio Final

Documentar no es escribir sobre el sistema después de construirlo — es construir, junto con el sistema, la explicación de por qué es como es y de cómo se usa, con el mismo cuidado de diseño, la misma disciplina de revisión y la misma exigencia de que siga siendo cierto con el paso del tiempo.

```text
Contrato explícito + Una sola fuente de verdad + Docs-as-code + Diseño consistente + Verificación automatizada
```

### Regla de Oro

> **Una documentación que nadie revisa cuando el código cambia no está describiendo el sistema — está describiendo un sistema que ya no existe, con la autoridad falsa de parecer vigente.**

La documentación debe ser **precisa, mantenida con la misma disciplina que el código, navegable, accesible e imprimible sin perder nada en el camino** — no simplemente "un conjunto de páginas que alguien escribió una vez".
