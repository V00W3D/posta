# Reglas de Frontend, UI/UX, Diseño Visual y Manejo de Estado

Guía de estilo e ingeniería para diseñar interfaces **coherentes, usables, estéticamente intencionadas y correctamente gestionadas en su estado**, escrita específicamente para ser aplicada por un modelo de lenguaje que **no puede ver** el resultado que produce.

**Esto cambia el problema de fondo.** Un diseñador humano itera mirando: prueba, observa, ajusta. Un modelo de texto no tiene ese circuito de retroalimentación — nunca "ve" si un color choca, si un espaciado se siente desbalanceado, o si un layout se rompe en una pantalla angosta. Por lo tanto, esta guía no enseña gusto estético ("hacé que se vea elegante") — enseña **sistemas verificables**: reglas matemáticas, escalas, tokens y invariantes que, aplicados con disciplina y sin necesidad de percepción visual, producen resultados coherentes, profesionales y adecuados al proyecto de forma consistente.

Este documento complementa las guías anteriores: la Regla 10 de [arquitectura de código](./reglas-arquitectura-codigo.md) (composición sobre herencia, aplicable a componentes de UI), la guía de [testing](./reglas-testing.md) para testear componentes y estado, la de [manejo de errores](./reglas-manejo-de-errores.md) para el diseño de estados de error, y la de [APIs REST](./reglas-api-rest.md)/[WebSockets](./reglas-websockets.md) para el consumo de datos que alimenta el estado del cliente.

Es agnóstica al lenguaje, framework y librería (React, Vue, Svelte, Angular, vanilla JS, o cualquier equivalente) y a la tecnología de estilos concreta (CSS plano, Tailwind, CSS-in-JS, Sass, o cualquier equivalente) — los principios aplican independientemente de la herramienta. Los ejemplos usan pseudocódigo y CSS genérico.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón de UX o técnica concreta y documentada.

---

## Índice

**Fundamentos: diseñar sin poder ver**

1. [El problema central: sistemas verificables en vez de percepción](#1-el-problema-central-sistemas-verificables-en-vez-de-percepción)
2. [Definir el proyecto antes de cualquier decisión visual](#2-definir-el-proyecto-antes-de-cualquier-decisión-visual)
3. [Traducir todo adjetivo estético a una decisión medible](#3-traducir-todo-adjetivo-estético-a-una-decisión-medible)
4. [Anclarse en principios de diseño establecidos, no en preferencia](#4-anclarse-en-principios-de-diseño-establecidos-no-en-preferencia)
5. [Autoverificación mediante los propios valores del código](#5-autoverificación-mediante-los-propios-valores-del-código)

**Sistema de diseño: los tokens que gobiernan todo**

6. [Todo el diseño se basa en tokens, nunca en valores sueltos](#6-todo-el-diseño-se-basa-en-tokens-nunca-en-valores-sueltos)
7. [Escala tipográfica con razón matemática](#7-escala-tipográfica-con-razón-matemática)
8. [Escala de espaciado en múltiplos de una unidad base](#8-escala-de-espaciado-en-múltiplos-de-una-unidad-base)
9. [Sistema de color con propósito semántico](#9-sistema-de-color-con-propósito-semántico)
10. [Contraste como número objetivo, no percepción](#10-contraste-como-número-objetivo-no-percepción)
11. [Radios, bordes y elevación como tokens también](#11-radios-bordes-y-elevación-como-tokens-también)
12. [Modo oscuro como sistema paralelo de tokens](#12-modo-oscuro-como-sistema-paralelo-de-tokens)

**Layout y composición**

13. [Grid y estructura de columnas](#13-grid-y-estructura-de-columnas)
14. [Jerarquía visual mediante tamaño, peso, espacio y posición](#14-jerarquía-visual-mediante-tamaño-peso-espacio-y-posición)
15. [El espacio en blanco es una decisión activa](#15-el-espacio-en-blanco-es-una-decisión-activa)
16. [Densidad de información según el propósito de la pantalla](#16-densidad-de-información-según-el-propósito-de-la-pantalla)
17. [Responsive: mobile-first con breakpoints con propósito](#17-responsive-mobile-first-con-breakpoints-con-propósito)
18. [Alineación y consistencia de ejes](#18-alineación-y-consistencia-de-ejes)

**Tipografía**

19. [Máximo dos familias tipográficas, con propósito](#19-máximo-dos-familias-tipográficas-con-propósito)
20. [Longitud de línea e interlineado legibles](#20-longitud-de-línea-e-interlineado-legibles)
21. [Jerarquía tipográfica consistente entre pantallas](#21-jerarquía-tipográfica-consistente-entre-pantallas)

**Componentes y patrones de UI**

22. [Un patrón, una implementación](#22-un-patrón-una-implementación)
23. [Los estados de un componente son parte de su contrato](#23-los-estados-de-un-componente-son-parte-de-su-contrato)
24. [Formularios: validación, feedback y accesibilidad](#24-formularios-validación-feedback-y-accesibilidad)
25. [Iconografía consistente y con significado estable](#25-iconografía-consistente-y-con-significado-estable)
26. [Vacíos, errores y carga como diseño de primera clase](#26-vacíos-errores-y-carga-como-diseño-de-primera-clase)

**Interacción y movimiento**

27. [Feedback inmediato ante toda acción del usuario](#27-feedback-inmediato-ante-toda-acción-del-usuario)
28. [Animación con propósito funcional, no decorativo](#28-animación-con-propósito-funcional-no-decorativo)
29. [Timing y easing con criterio, no valores al azar](#29-timing-y-easing-con-criterio-no-valores-al-azar)

**Accesibilidad**

30. [Accesibilidad como requisito, no como capa opcional](#30-accesibilidad-como-requisito-no-como-capa-opcional)
31. [Navegación completa por teclado](#31-navegación-completa-por-teclado)
32. [Texto alternativo y semántica de contenido no textual](#32-texto-alternativo-y-semántica-de-contenido-no-textual)

**Arquitectura de estilos (CSS)**

33. [Metodología explícita y consistente](#33-metodología-explícita-y-consistente)
34. [Encapsulamiento de estilos por componente](#34-encapsulamiento-de-estilos-por-componente)
35. [Cero "magic numbers" en CSS](#35-cero-magic-numbers-en-css)

**Manejo de estado (agnóstico a framework)**

36. [Clasificación del estado](#36-clasificación-del-estado)
37. [Fuente única de verdad por cada pieza de estado](#37-fuente-única-de-verdad-por-cada-pieza-de-estado)
38. [Estado derivado se calcula, nunca se duplica](#38-estado-derivado-se-calcula-nunca-se-duplica)
39. [Flujo de datos unidireccional](#39-flujo-de-datos-unidireccional)
40. [Efectos secundarios aislados y explícitos](#40-efectos-secundarios-aislados-y-explícitos)
41. [Estado del servidor: cache, invalidación y sincronización](#41-estado-del-servidor-cache-invalidación-y-sincronización)
42. [Formularios como subsistema propio de estado](#42-formularios-como-subsistema-propio-de-estado)
43. [Estado en la URL cuando corresponde](#43-estado-en-la-url-cuando-corresponde)

**GUI, HUDs y casos especiales**

44. [HUDs y overlays: legibilidad ante contenido variable](#44-huds-y-overlays-legibilidad-ante-contenido-variable)
45. [Dashboards y paneles de control de alta densidad](#45-dashboards-y-paneles-de-control-de-alta-densidad)

**Cierre**

46. [La interfaz debe ser predecible](#46-la-interfaz-debe-ser-predecible)
47. [Checklist previo a mergear una interfaz nueva](#47-checklist-previo-a-mergear-una-interfaz-nueva)

---

## 1. El Problema Central: Sistemas Verificables en vez de Percepción

* Un modelo de texto no puede juzgar "¿esto se ve bien?" mirando un render — pero sí puede garantizar, con certeza matemática, que un tamaño de fuente pertenece a una escala coherente, que un color cumple un ratio de contraste exacto, o que un espaciado es múltiplo de una unidad base.
* La estrategia general de esta guía es siempre la misma: **reemplazar un juicio estético subjetivo por una regla objetiva y computable**, de forma que "seguir la regla" sea, por construcción, indistinguible de "tener buen criterio visual" para quien sí puede ver el resultado.
* Cuando una decisión no pueda reducirse a una regla objetiva (por ejemplo, el tono exacto de una paleta de marca), ancla la decisión en una referencia externa conocida y verificable (un sistema de diseño existente, una paleta de una herramienta reconocida, un estándar de la industria del proyecto) en vez de en una elección arbitraria.

---

## 2. Definir el Proyecto Antes de Cualquier Decisión Visual

Antes de escribir una sola línea de CSS o elegir un color, respondé explícitamente:

* **¿Quién usa esto y en qué contexto?** (un HUD de un juego se mira de reojo en movimiento; un dashboard financiero se mira fijamente, sentado, durante horas; un formulario público lo usa cualquiera, sin entrenamiento previo).
* **¿Qué tan seguido, y bajo cuánta presión de tiempo/atención?** (una app de uso diario intensivo prioriza velocidad y densidad; una landing de conversión prioriza claridad y foco en una sola acción).
* **¿Qué tono corresponde?** (una herramienta profesional/B2B, un producto de consumo masivo, un juego, un panel administrativo interno — cada uno admite una estética distinta y **ninguno tiene una estética "neutral" por defecto** que sirva para todos).
* **¿Qué plataforma y tamaño de pantalla predominan?** — determina si el diseño parte mobile-first o desktop-first (Regla 17).

Esta caracterización condiciona cada regla siguiente: la densidad de información (Regla 16), la paleta (Regla 9), la tipografía (Regla 19) y el nivel de animación (Regla 28) correctos para un HUD de juego y para un formulario de trámite gubernamental son, deliberadamente, distintos.

---

## 3. Traducir Todo Adjetivo Estético a una Decisión Medible

* Un pedido o una intención expresada como adjetivo ("que se vea moderno", "que sea elegante", "minimalista") no es ejecutable directamente — se traduce a decisiones concretas dentro de esta guía antes de implementarse.

| Adjetivo | Traducción a decisiones concretas |
|---|---|
| "Moderno" | Paleta con pocos colores saturados + mucho espacio en blanco (Regla 15) + tipografía sans-serif geométrica + esquinas con radio pequeño-mediano consistente |
| "Elegante" / "premium" | Paleta reducida y de bajo contraste entre sí + tipografía serif o sans refinada + espaciado generoso + animaciones sutiles y lentas (Regla 29) |
| "Minimalista" | Mínima cantidad de colores no neutros + jerarquía basada casi enteramente en tipografía y espacio (Regla 14), no en decoración |
| "Divertido" / "lúdico" | Paleta saturada y de alto contraste entre colores + formas redondeadas (radio grande) + animaciones más rápidas y con rebote (Regla 29) |
| "Denso" / "profesional técnico" | Espaciado reducido pero consistente + tipografía monoespaciada o sans condensada para datos + jerarquía por peso más que por tamaño |

* Nunca implementes directamente sobre un adjetivo sin pasar por esta traducción — es la fuente más común de resultados inconsistentes cuando quien construye la interfaz no puede verificarla mirándola.

---

## 4. Anclarse en Principios de Diseño Establecidos, no en Preferencia

* Apoyate en heurísticas de UI/UX ampliamente documentadas y validadas externamente (no inventadas para la ocasión): las heurísticas de usabilidad de Nielsen, la ley de Fitts (el tiempo para alcanzar un objetivo depende de su tamaño y distancia — los elementos de acción frecuente deben ser grandes y cercanos), la ley de Hick (más opciones visibles simultáneamente aumentan el tiempo de decisión — limitar opciones por pantalla), y el principio de proximidad/similitud de la Gestalt (elementos relacionados se agrupan visualmente mediante espacio y estilo compartido).
* Cuando el proyecto tiene un dominio con convenciones ya establecidas por el uso masivo (ícono de carrito para compras, ícono de lupa para búsqueda, rojo para error/destructivo, verde para éxito/confirmación), seguí la convención — desviarse de un patrón universalmente reconocido sin una razón fuerte impone una curva de aprendizaje innecesaria al usuario.
* Referenciar un sistema de diseño público y probado (Material Design, Human Interface Guidelines, o el sistema de diseño propio del proyecto si existe) como base es preferible a decidir cada detalle desde cero — reduce la superficie de decisiones no verificables.

---

## 5. Autoverificación Mediante los Propios Valores del Código

Dado que no hay inspección visual posible, cada decisión debe verificarse **matemáticamente, dentro del propio código**, antes de darse por válida:

* Contraste de color: calculá el ratio real entre el color de texto y su fondo (fórmula de contraste relativo de WCAG) y verificá contra el umbral requerido (Regla 10) — nunca "a ojo".
* Escalas tipográficas y de espaciado: verificá que cada valor nuevo introducido pertenezca a la escala definida (Regla 7, Regla 8), no un valor intermedio inventado para "que quede mejor".
* Estructura antes que estilo: verificá que el HTML/marcado semántico tiene sentido y jerarquía **leído como texto plano, sin ningún CSS aplicado** — si la información no se entiende en ese estado, ningún estilo posterior lo va a arreglar, solo disimularlo.
* Cuando la herramienta lo permita, generá una descripción textual explícita del layout resultante (qué contiene cada región, en qué orden, con qué jerarquía) y verificá esa descripción contra la intención original del diseño (Regla 2) antes de considerar la tarea terminada.

---

## 6. Todo el Diseño se Basa en Tokens, Nunca en Valores Sueltos

* Un **token de diseño** es un valor nombrado y centralizado (un color, un tamaño, un espaciado) que se referencia en todo el sistema — nunca un valor literal repetido en cada componente.

```css
❌ .card { padding: 17px; color: #3a86ff; }
❌ .banner { padding: 18px; color: #3985fe; }   /* "casi" el mismo valor, decidido de nuevo */

✅ :root {
     --space-4: 1rem;
     --color-primary: #3a86ff;
   }
   .card, .banner { padding: var(--space-4); color: var(--color-primary); }
```

* Esto es, para el diseño visual, el mismo principio que exige nombres/constantes consistentes en el resto del código — un valor repetido "a mano" en múltiples lugares diverge silenciosamente con el tiempo (alguien ajusta uno y no los demás), produciendo la inconsistencia visual que, sin poder inspeccionar visualmente el resultado, es la más difícil de detectar.
* Todo valor de color, tipografía, espaciado, radio, sombra y duración de animación usado más de una vez debe ser un token — si aparece un valor literal nuevo, la primera pregunta es si corresponde a un token ya existente antes de crear uno nuevo.

---

## 7. Escala Tipográfica con Razón Matemática

* Los tamaños de fuente del sistema se derivan de una única razón (*scale ratio*) aplicada sucesivamente sobre un tamaño base — nunca se eligen tamaños sueltos por pantalla.

```text
base = 16px, razón = 1.25 (tercera menor)

--text-xs:   12.8px  (base / razón)
--text-sm:   14px    (aprox., paso intermedio)
--text-base: 16px    (base)
--text-lg:   20px    (base × razón)
--text-xl:   25px    (base × razón²)
--text-2xl:  31px    (base × razón³)
--text-3xl:  39px    (base × razón⁴)
```

* Razones habituales: 1.125 (segunda mayor, escalas sutiles/densas), 1.25 (tercera menor, uso general), 1.333 (cuarta justa, más contraste jerárquico), 1.618 (razón áurea, para piezas con fuerte protagonismo tipográfico como landings).
* Elegí la razón según la densidad de información definida en la Regla 2/16: una interfaz densa (dashboard) usa una razón más ajustada (1.125–1.2); una pieza con foco en pocos elementos (landing, splash) admite una razón más amplia (1.333–1.618).
* Nunca seis tamaños de fuente "porque se necesitaban" sin que cada uno corresponda a un escalón de la razón elegida.

---

## 8. Escala de Espaciado en Múltiplos de una Unidad Base

* Todo espaciado (padding, margin, gap) es un múltiplo de una unidad base fija — habitualmente 4px u 8px — nunca un valor arbitrario intermedio.

```text
--space-1: 4px    --space-2: 8px    --space-3: 12px   --space-4: 16px
--space-5: 20px   --space-6: 24px   --space-8: 32px   --space-10: 40px
--space-12: 48px  --space-16: 64px
```

* Esta disciplina es la que, sin necesidad de ver el resultado, garantiza que todo en la interfaz "se alinea" entre sí — dos elementos con padding de 16px y 18px respectivamente producen una asimetría perceptible a simple vista que, sin embargo, ningún valor numérico aislado revela como error si no se lo compara contra la escala.
* Un espaciado que "no encaja" en la escala (por ejemplo, se necesitan 15px exactos por una razón externa ineludible, como el tamaño fijo de un ícono de terceros) se documenta explícitamente como excepción, nunca se agrega silenciosamente como si fuera parte de la escala.

---

## 9. Sistema de Color con Propósito Semántico

* Cada color del sistema tiene un **rol semántico** explícito, no solo un valor estético — nombrá los tokens por función (`color-primary`, `color-danger`, `color-surface`, `color-text-muted`), nunca por apariencia (`color-blue`, `color-red`), porque el rol es lo que se reutiliza consistentemente, mientras que el valor exacto puede cambiar (por ejemplo, al rediseñar la marca) sin que el significado del token cambie.

| Rol | Propósito |
|---|---|
| `primary` | Acción principal, marca, elementos interactivos destacados |
| `secondary` / `accent` | Acciones secundarias, elementos de apoyo |
| `success` / `warning` / `danger` / `info` | Estados semánticos de feedback (Regla 26) |
| `surface` (en 2-3 niveles: base, elevada, hundida) | Fondos, para expresar jerarquía de planos sin depender de sombras |
| `text` (primario, secundario, deshabilitado) | Jerarquía de texto sin necesidad de variar tamaño |
| `border` | Separadores y contornos, generalmente de bajo contraste |

* Definí una paleta acotada (una escala de 9-10 tonos por color base, de claro a oscuro, generada matemáticamente — no elegida tono por tono) y derivá todos los usos desde esa escala, no desde colores sueltos elegidos por pantalla.
* El color nunca es el **único** portador de significado (ver Regla 30) — siempre acompañado de forma, texto o ícono, para no depender de que el usuario perciba matices de color correctamente.

---

## 10. Contraste Como Número Objetivo, no Percepción

* Todo par texto/fondo se verifica contra el ratio de contraste de WCAG, calculado matemáticamente a partir de los valores RGB exactos — nunca aprobado "a ojo", que además es imposible para un modelo sin visión.

| Uso | Ratio mínimo (WCAG AA) |
|---|---|
| Texto normal | 4.5:1 |
| Texto grande (≥18pt o ≥14pt bold) | 3:1 |
| Componentes de UI y gráficos (bordes de inputs, íconos informativos) | 3:1 |

* Cuando se combinan dos tokens de color (texto sobre fondo) en cualquier componente nuevo, el contraste resultante se calcula explícitamente antes de aceptar la combinación — si no alcanza el umbral, se ajusta el tono en la escala (Regla 9) hasta cumplirlo, nunca se acepta "porque se ve parecido a otro caso que sí funcionaba".
* Este cálculo es una de las pocas verificaciones de diseño que un modelo de texto puede hacer con la **misma certeza** que una persona con visión — aprovechalo como ancla objetiva en un dominio que de otro modo es completamente subjetivo.

---

## 11. Radios, Bordes y Elevación Como Tokens También

* El radio de esquina (`border-radius`), el grosor y color de borde, y la "elevación" (representada mediante sombra o mediante un token de superficie, Regla 9) siguen el mismo principio de escala y tokens que tipografía y espaciado — no valores sueltos por componente.

```text
--radius-sm: 4px   --radius-md: 8px   --radius-lg: 16px   --radius-full: 9999px
--elevation-1: sombra sutil (elementos ligeramente elevados: cards)
--elevation-2: sombra media (elementos flotantes: menús desplegables)
--elevation-3: sombra pronunciada (modales, overlays)
```

* El radio elegido para el sistema (predominantemente recto/agudo vs. redondeado) es una decisión de tono (Regla 3) aplicada consistentemente — un mismo sistema no debería mezclar componentes muy angulares con otros muy redondeados sin razón semántica que lo explique (por ejemplo, "los elementos destructivos son siempre rectos, el resto redondeado" sí es una razón; "quedó así porque sí" no lo es).

---

## 12. Modo Oscuro Como Sistema Paralelo de Tokens

* El modo oscuro **no es una inversión automática de colores** (invertir luminosidad de cada color sin criterio produce contrastes rotos y colores desaturados que chocan) — es un segundo conjunto de valores para los mismos tokens semánticos (Regla 9), diseñado y verificado (Regla 10) de forma independiente.
* Los colores de superficie en modo oscuro no suelen ser negro puro — un fondo casi negro con un leve tinte (ej. gris muy oscuro azulado) reduce la fatiga visual y el "halo" de contraste excesivo contra texto blanco puro; el texto principal en modo oscuro tampoco suele ser blanco puro por la misma razón.
* Cada combinación texto/fondo del modo oscuro se re-verifica contra el ratio de contraste (Regla 10) de forma independiente — un par que cumplía en modo claro no garantiza cumplir invertido.

---

## 13. Grid y Estructura de Columnas

* Toda pantalla se estructura sobre una grilla explícita (habitualmente 12 columnas para desktop, con un *gutter*/espaciado entre columnas tomado de la escala de espaciado, Regla 8) — los elementos se alinean a los límites de esa grilla, no se posicionan libremente.
* Definí explícitamente el ancho máximo de contenido (*max-width* del contenedor principal) según el propósito: texto de lectura larga se beneficia de un contenedor angosto (ver Regla 20); un dashboard de datos puede usar el ancho completo disponible.
* La grilla no es solo una herramienta de desktop — en mobile, el equivalente suele ser una sola columna con márgenes laterales consistentes tomados de la misma escala de espaciado.

---

## 14. Jerarquía Visual Mediante Tamaño, Peso, Espacio y Posición

* La jerarquía de importancia entre elementos se comunica mediante una combinación deliberada de: tamaño (Regla 7), peso tipográfico (regular/medium/bold), espacio circundante (más espacio alrededor = más importancia percibida) y posición (arriba/izquierda en culturas LTR se lee primero).
* El color por sí solo es la señal de jerarquía más débil y menos confiable de verificar sin visión (ver Regla 10) — priorizá tamaño y peso, que son verificables numéricamente, sobre matices de color para expresar "esto es más importante que aquello".
* Una pantalla con más de un elemento "gritando" al mismo nivel máximo de la jerarquía (todo en negrita, todo grande) no tiene jerarquía real — jerarquía implica, por definición, que no todo puede ser lo más importante.

---

## 15. El Espacio en Blanco es una Decisión Activa

* El espacio vacío alrededor y entre elementos no es "lo que sobra" después de ubicar el contenido — es un elemento de diseño que se decide explícitamente, con el mismo cuidado que el contenido mismo.
* Más espacio en blanco alrededor de un grupo de elementos comunica que ese grupo es una unidad separada de lo demás (principio de proximidad, Regla 4) — el espaciado, más que cualquier borde o línea divisoria, es la herramienta principal para comunicar agrupación.
* Un diseño con muy poco espacio en blanco se percibe como abrumador incluso si cada elemento individual está bien resuelto — la falta de espacio no puede compensarse ajustando otros atributos.

---

## 16. Densidad de Información Según el Propósito de la Pantalla

* La cantidad de información visible simultáneamente es una decisión deliberada, alineada con el contexto de uso definido en la Regla 2 — no un valor por defecto único aplicable a todo el sistema.

| Contexto | Densidad apropiada |
|---|---|
| Landing / pantalla de conversión | Baja — pocos elementos, foco en una sola acción principal |
| Formulario de registro/checkout | Baja-media — un paso a la vez, mínima carga cognitiva |
| Dashboard operativo / panel de control | Alta — máxima información útil por pantalla, para usuarios entrenados y frecuentes |
| Feed de contenido / listado | Media — suficiente contexto por ítem sin obligar a scroll excesivo |
| HUD de juego (Regla 44) | Variable según el género, pero siempre subordinada a no tapar el contenido principal |

* Una misma interfaz puede necesitar dos densidades distintas para dos audiencias distintas (ej. una vista simplificada para usuarios nuevos y una densa para usuarios avanzados) — cuando esto aplica, se resuelve como dos modos explícitos, no como un compromiso a medias que no satisface bien a ninguna audiencia.

---

## 17. Responsive: Mobile-First con Breakpoints con Propósito

* Diseñá primero para el viewport más angosto soportado, y expandí progresivamente hacia pantallas más grandes (*mobile-first*) — es más fácil agregar espacio y elementos a medida que hay más lugar disponible que recortar un diseño denso pensado primero para desktop.
* Los breakpoints se definen por dónde el **contenido** empieza a verse mal (una grilla de tarjetas que se aprieta demasiado, un texto que se corta), no por los tamaños de dispositivos específicos de moda en un momento dado — los tamaños de pantalla cambian constantemente, el criterio de "el contenido ya no entra bien" no.
* Cada breakpoint es un cambio de layout con propósito (de una columna a dos, de menú oculto a menú visible) — no una excusa para reducir proporcionalmente todos los tamaños de fuente y espaciado sin cambiar la estructura.

---

## 18. Alineación y Consistencia de Ejes

* Todo elemento se alinea a un eje compartido con sus vecinos (izquierda, centro, o a la grilla, Regla 13) — un desalineamiento de pocos píxeles entre elementos que deberían compartir eje es, junto con el espaciado fuera de escala (Regla 8), de los errores más comunes y más perceptibles a simple vista, y por lo tanto de los más importantes de verificar explícitamente en el marcado/CSS cuando no se puede verificar visualmente.
* Preferí centrar el eje de alineación en un contenedor (flexbox/grid con `align-items`/`justify-content` explícitos) sobre ajustar márgenes individuales a mano elemento por elemento — lo primero garantiza consistencia por construcción, lo segundo depende de que cada valor manual coincida exactamente con los demás.

---

## 19. Máximo Dos Familias Tipográficas, con Propósito

* Un sistema tipográfico usa como máximo dos familias: una para texto/UI general y, opcionalmente, una segunda con propósito diferenciado explícito (ej. una monoespaciada para datos/código, o una con más carácter para títulos destacados en piezas de marketing).
* Cada familia adicional a la primera necesita justificar su propósito semántico distinto — "se ve mejor" no es una justificación verificable; "los valores numéricos de la tabla necesitan alineación de dígitos, por eso son monoespaciados" sí lo es.
* Verificá que la familia elegida soporte los pesos que el sistema tipográfico (Regla 7, jerarquía por peso) necesita — de nada sirve planear tres niveles de peso si la fuente elegida solo provee regular y bold.

---

## 20. Longitud de Línea e Interlineado Legibles

* La longitud de línea de un bloque de texto de lectura continua se mantiene entre 45 y 75 caracteres por línea (incluyendo espacios) — más ancho dificulta que el ojo vuelva al inicio de la siguiente línea sin perderse; más angosto interrumpe el ritmo de lectura con saltos de línea excesivos.
* El interlineado (`line-height`) de texto de párrafo se mantiene entre 1.4 y 1.6 veces el tamaño de fuente — un interlineado igual a 1 (apretado) es apropiado para títulos grandes, nunca para párrafos extensos.
* Estos dos valores se verifican matemáticamente a partir del ancho del contenedor y el tamaño de fuente elegidos (caracteres por línea es calculable, no perceptual), lo cual los vuelve, igual que el contraste (Regla 10), verificables sin necesidad de visión.

---

## 21. Jerarquía Tipográfica Consistente Entre Pantallas

* El mismo nivel semántico de contenido (un título de sección, una etiqueta de campo, un texto auxiliar) usa siempre el mismo token de tamaño/peso (Regla 7) en toda la aplicación — un título de sección que en una pantalla es `--text-xl` y en otra es `--text-lg` sin razón de contexto rompe la predictibilidad del sistema.
* Definí explícitamente, una sola vez, qué combinación de tamaño/peso/color corresponde a cada nivel semántico (H1, H2, texto de cuerpo, etiqueta, texto auxiliar/*caption*) y reutilizá esa definición como un token compuesto, no como una elección repetida en cada componente.

---

## 22. Un Patrón, una Implementación

* Mismo principio que la Regla 22 de la guía de arquitectura de código, aplicado a componentes visuales: si dos pantallas necesitan un botón, una tarjeta o un modal, ambas usan **el mismo componente**, no dos implementaciones parecidas construidas por separado — la divergencia entre "casi iguales" es, otra vez, el tipo de inconsistencia más difícil de detectar sin inspección visual directa.
* Antes de crear un componente nuevo, verificá si el patrón ya existe en el sistema (Regla 6, tokens; y un catálogo de componentes si el proyecto lo tiene) — un componente nuevo se justifica por una necesidad de UX genuinamente distinta, no por comodidad de no buscar el existente.

---

## 23. Los Estados de un Componente son Parte de su Contrato

* Todo componente interactivo define explícitamente su apariencia en cada estado posible, no solo en su estado por defecto: `default`, `hover`, `focus`, `active/pressed`, `disabled`, y cuando aplica, `loading` y `error` — un componente sin estado de `focus` visible, por ejemplo, es inutilizable por teclado (ver Regla 31).
* El estado `disabled` se distingue visualmente de forma inequívoca del estado activo (contraste reducido, sin cursor de puntero) — un botón deshabilitado indistinguible de uno habilitado es un error de usabilidad frecuente y fácil de pasar por alto sin verificación visual.
* Documentá los estados de cada componente reusable en un solo lugar (junto a su implementación) — mismo principio que la Regla 22 de la guía de APIs REST exige para contratos de datos, aplicado al contrato visual de un componente.

---

## 24. Formularios: Validación, Feedback y Accesibilidad

* Toda validación de formulario sigue el mismo principio que la Regla 13 de la guía de manejo de errores: todos los errores relevantes se muestran juntos, no uno a la vez a medida que se corrigen — el usuario corrige de una sola pasada, no por prueba y error secuencial.
* Cada campo con error muestra el mensaje específico y accionable junto al campo (no solo un error genérico al principio o al final del formulario), y el campo mismo se marca visualmente (borde, ícono, color — nunca color únicamente, Regla 30) además de textualmente.
* Cada input tiene una etiqueta (`label`) asociada explícita y programáticamente (no solo un placeholder, que desaparece al escribir y no es un sustituto de etiqueta) — un placeholder como única indicación del campo es inaccesible y frágil.
* El feedback de envío exitoso o fallido es explícito e inmediato (Regla 27) — un formulario que se envía sin ninguna confirmación visible dispara reenvíos accidentales por parte del usuario.

---

## 25. Iconografía Consistente y con Significado Estable

* Usá un único set de íconos en todo el sistema (una sola librería/estilo — outline o filled, un solo grosor de trazo) — mezclar sets de distintas fuentes produce inconsistencia de peso visual detectable incluso sin comparación directa lado a lado.
* Un ícono con un significado determinado en una parte del sistema mantiene ese mismo significado en todas partes (mismo principio que la Regla 28 de la guía de manejo de errores: semántica estable, aplicado a íconos) — el ícono de papelera siempre significa eliminar, nunca en una pantalla significa "vaciar" y en otra "archivar".
* Un ícono sin una etiqueta de texto adyacente (íconos "solos", frecuentes en toolbars) se acompaña siempre de un texto accesible equivalente (Regla 32) — su significado no puede depender exclusivamente de que el usuario reconozca visualmente el pictograma.

---

## 26. Vacíos, Errores y Carga Como Diseño de Primera Clase

* Todo componente que muestra datos asíncronos define explícitamente sus tres estados no felices, con el mismo nivel de detalle que su estado con datos: **vacío** (no hay datos que mostrar, y no es un error), **cargando** (los datos todavía no llegaron), y **error** (los datos no pudieron obtenerse — ver la guía de manejo de errores).
* Un estado vacío informa qué significa la ausencia de datos y, cuando corresponde, ofrece una acción para resolverlo (ej. "No tenés pedidos todavía" + botón para crear uno) — un espacio en blanco sin explicación se percibe como que el sistema está roto, no como que simplemente no hay datos.
* Un estado de carga usa un indicador apropiado a la duración esperada: una operación de milisegundos no necesita indicador (evitá el parpadeo de un spinner que aparece y desaparece casi instantáneamente); una de duración incierta se comunica con un indicador indeterminado; una de duración conocida, con progreso determinado.
* Un estado de error muestra un mensaje específico y una acción de recuperación cuando es posible (reintentar, volver), nunca solo un mensaje técnico o genérico — mismo principio que la Regla 11 de la guía de manejo de errores (mensajes para humanos vs. datos para máquinas) aplicado a la UI.

---

## 27. Feedback Inmediato Ante Toda Acción del Usuario

* Toda acción iniciada por el usuario (un clic, un envío, un arrastre) produce una respuesta visual perceptible en menos de 100ms, aunque la operación de fondo tarde más — sin esta respuesta inmediata, el usuario no puede distinguir entre "el sistema está procesando" y "mi acción no se registró", y repite la acción (con los problemas de idempotencia que eso implica del lado del servidor, ver Regla 4 de la guía de APIs REST).
* Para operaciones de más de ~1 segundo, el feedback inmediato (Regla 26, estado de carga) se sostiene hasta que la operación concluye, con éxito o error — nunca queda un estado ambiguo donde el usuario no sabe si algo sigue en curso.

---

## 28. Animación con Propósito Funcional, no Decorativo

* Toda animación existe para comunicar algo funcional: relación espacial entre estados (de dónde viene y hacia dónde va un elemento que aparece), continuidad de identidad (este elemento es el mismo que estaba ahí, solo cambió de tamaño/posición), o dirección de la atención (algo nuevo llegó, mirá acá) — una animación que no comunica ninguna de estas cosas es decoración que agrega latencia percibida sin agregar valor.
* Respetá la preferencia del sistema operativo/navegador de reducir movimiento (`prefers-reduced-motion` o equivalente) — para una parte de los usuarios (por sensibilidad vestibular u otras razones), la animación no es un extra agradable sino una fuente de malestar real; el sistema debe degradar a transiciones instantáneas o mínimas cuando esa preferencia está activa.

---

## 29. Timing y Easing con Criterio, no Valores al Azar

* La duración de una transición se elige según la distancia/escala del cambio, no un valor fijo global para todo: transiciones pequeñas (hover de un botón, cambio de color) usan 100-200ms; transiciones de layout más grandes (aparición de un modal, un panel que se desliza) usan 200-400ms; nada relevante a la interacción debería superar los ~500ms, salvo una animación explícitamente decorativa y no bloqueante.
* Usá funciones de easing con aceleración/desaceleración (`ease-out` para elementos que entran, `ease-in` para elementos que salen, o una curva bezier estándar equivalente) — una transición con velocidad lineal constante se percibe como mecánica y artificial; el movimiento natural acelera y desacelera.
* Igual que con tipografía y espaciado, definí un token de duración y easing por categoría de transición (`--transition-fast`, `--transition-base`, `--transition-slow`) y reutilizalo, en vez de un valor numérico distinto elegido para cada animación puntual.

---

## 30. Accesibilidad Como Requisito, no Como Capa Opcional

* La accesibilidad se diseña **con** cada componente, no se agrega después como una revisión aparte — mismo principio que la Regla 26 de la guía de seguridad exige para seguridad en el code review, aplicado a accesibilidad.
* El color nunca es el único portador de un significado funcional (Regla 9, Regla 14): un estado de error se comunica con color **y** ícono **y** texto; un gráfico que distingue series solo por color es ilegible para una parte real de los usuarios (daltonismo) — agregá patrón, forma o etiqueta directa como redundancia.
* El tamaño mínimo de un objetivo interactivo (botón, link, checkbox) es de aproximadamente 44×44px en interfaces táctiles — un objetivo más pequeño es la aplicación directa (y verificable sin visión, por ser una medida) de la ley de Fitts mencionada en la Regla 4.

---

## 31. Navegación Completa por Teclado

* Todo elemento interactivo es alcanzable y operable exclusivamente con teclado (tab para navegar, enter/espacio para activar, escape para cerrar overlays) — verificable de forma puramente estructural, sin necesidad de visión: revisando el orden del marcado y los atributos de foco, no el resultado renderizado.
* El orden de foco (`tab order`) sigue el orden lógico/visual de lectura de la pantalla (Regla 14) — un orden de tabulación que salta de forma no intuitiva entre regiones desconecta la navegación por teclado de la estructura visual que un usuario vidente percibe.
* Todo estado de `focus` (Regla 23) es visualmente distinguible y nunca se suprime globalmente por razones estéticas (`outline: none` sin un reemplazo visible equivalente) — eliminar el indicador de foco sin sustituto es una de las regresiones de accesibilidad más comunes y más fáciles de introducir sin darse cuenta si no se verifica explícitamente.

---

## 32. Texto Alternativo y Semántica de Contenido no Textual

* Toda imagen, ícono con significado funcional, o gráfico que transmite información tiene un texto alternativo equivalente (`alt`, `aria-label`, o el mecanismo del framework correspondiente) que describe su **función o contenido informativo**, no su apariencia — `alt="ícono"` no aporta nada; `alt="Eliminar pedido"` sí.
* Un elemento puramente decorativo (que no aporta información, solo estética) se marca explícitamente como tal para que las tecnologías de asistencia lo ignoren — no debería competir por atención con el contenido real.
* Usá elementos HTML semánticos correspondientes a su función (un botón es un `<button>`, no un `<div>` con un manejador de clic) — la semántica del marcado es, otra vez, una propiedad verificable estructuralmente sin necesidad de ver el resultado renderizado, y es la base sobre la que se apoyan las tecnologías de asistencia.

---

## 33. Metodología Explícita y Consistente

* Elegí una metodología de organización de estilos (utility-first como Tailwind, BEM, CSS Modules, CSS-in-JS con un sistema de tokens propio, o cualquier equivalente) y aplicala consistentemente en todo el proyecto — mismo principio que la Regla 27 de la guía de APIs REST (nombres consistentes) aplicado a la organización del CSS: la consistencia importa más que cuál metodología específica se eligió.
* No mezcles metodologías sin una razón explícita (por ejemplo, utility classes para layout y espaciado + un componente puntual con estilos encapsulados para algo muy específico es razonable si está documentado; siete enfoques distintos elegidos sin criterio a lo largo del proyecto no lo es).

---

## 34. Encapsulamiento de Estilos por Componente

* Los estilos de un componente no deberían poder "escaparse" y afectar a otros componentes no relacionados, ni verse afectados por estilos globales imprevistos — mismo principio de límites explícitos que la Regla 5 de la guía de arquitectura de código exige para módulos, aplicado a estilos visuales.
* Reservá los estilos verdaderamente globales (reset/normalize, tokens Regla 6, tipografía base) a un único punto de entrada explícito — cualquier otro estilo vive con alcance acotado a su componente (mediante el mecanismo que la metodología elegida, Regla 33, provea: scoping nativo del framework, namespacing de clases, CSS Modules, o equivalente).

---

## 35. Cero "Magic Numbers" en CSS

* Ningún valor numérico en el CSS final debería ser un literal que no provenga de un token (Regla 6-11) — un `margin-top: 13px` sin origen es tan problemático para un sistema de diseño como un número mágico sin nombre lo es para lógica de negocio en el resto del código.
* Excepción legítima y documentada: un valor forzado por una restricción externa real (el tamaño exacto de un asset de terceros, un requisito de una API de un proveedor) — en ese caso, se comenta explícitamente el porqué, en vez de dejarlo como si fuera una elección de diseño más.

---

## 36. Clasificación del Estado

Antes de decidir **dónde** vive un dato en el cliente, clasificalo explícitamente — la categoría determina la solución correcta, y confundir categorías es la causa más común de arquitecturas de estado sobrecomplicadas o, al revés, insuficientes:

| Categoría | Ejemplo | Dónde vive |
|---|---|---|
| **Local de componente** | Si un acordeón está expandido, el valor de un input mientras se escribe | Estado interno del componente, nunca elevado innecesariamente |
| **Compartido entre componentes hermanos/cercanos** | El ítem seleccionado en una lista que afecta un panel de detalle adyacente | Elevado al ancestro común más cercano que ambos necesiten, no más arriba |
| **Global de aplicación** | Usuario autenticado, tema (claro/oscuro), idioma | Un store/contexto global, con acceso explícito, no una variable ambiente implícita |
| **De servidor (remoto)** | Datos que existen en el backend y se cachean localmente | Una capa dedicada de estado de servidor (Regla 41), no mezclada con estado de UI local |
| **De la URL** | Filtros de una búsqueda, la página actual de un listado, un ID de recurso en la ruta | La URL misma (Regla 43), no un store paralelo que puede desincronizarse de ella |
| **Derivado** | Un total calculado a partir de una lista, un contador de resultados filtrados | Nunca almacenado — siempre calculado (Regla 38) |

* El error más común es elevar todo a estado global "por si acaso se necesita en otro lado" — esto es exactamente lo opuesto al principio de menor privilegio de la Regla 4 de la guía de seguridad, aplicado a estado: un componente debería tener acceso solo al estado que efectivamente necesita.

---

## 37. Fuente Única de Verdad por Cada Pieza de Estado

* Cada dato relevante vive en **un solo lugar** — nunca copiado o duplicado "para más comodidad" en dos partes del árbol de estado que deban mantenerse sincronizadas manualmente.
* Si dos componentes necesitan el mismo dato, ambos leen de la misma fuente (elevada al ancestro común, Regla 36) — nunca cada uno mantiene su propia copia local que un efecto secundario intenta mantener sincronizada con la otra, patrón que inevitablemente diverge en algún caso límite no contemplado.

```text
❌ componente A guarda "usuarioSeleccionado" en su propio estado local
   componente B guarda otra copia de "usuarioSeleccionado" en el suyo
   un efecto sincroniza A → B cada vez que A cambia

✅ "usuarioSeleccionado" vive en el ancestro común de A y B
   ambos lo reciben como dato de entrada (props/equivalente), ninguno tiene copia propia
```

---

## 38. Estado Derivado se Calcula, Nunca se Duplica

* Un valor que puede calcularse a partir de otro estado existente (un total, un conteo, un resultado filtrado, una validación de "¿el formulario es válido?") se calcula en el momento de leerse — nunca se almacena como una pieza de estado independiente que hay que recordar actualizar cada vez que cambia su origen.

```text
❌ estado = { items: [...], cantidadTotal: 3 }   // hay que recordar actualizar "cantidadTotal"
                                                  // cada vez que "items" cambia

✅ estado = { items: [...] }
   cantidadTotal = calcular(estado.items.length)  // siempre correcto, no puede desincronizarse
```

* Esto elimina por construcción una categoría entera de bugs (el valor derivado "quedó viejo" porque un caso nuevo no actualizó el cálculo manual) — el costo de recalcular es, en la inmensa mayoría de los casos de UI, insignificante frente al riesgo de inconsistencia.

---

## 39. Flujo de Datos Unidireccional

* Los datos fluyen en una sola dirección explícita: de un estado más elevado hacia los componentes que lo consumen (hacia "abajo" en el árbol), y las intenciones de cambio fluyen de vuelta mediante eventos/callbacks explícitos (hacia "arriba") — nunca un componente hijo muta directamente el estado de un ancestro sin pasar por un canal explícito.
* Esto es lo que hace que, ante un valor incorrecto en pantalla, el origen del cambio sea rastreable de forma determinística (siguiendo el flujo hacia arriba hasta encontrar dónde se originó la intención de cambio) — un flujo bidireccional implícito (mutación directa desde cualquier punto) hace que cualquier componente pueda ser, en principio, el origen del problema.

---

## 40. Efectos Secundarios Aislados y Explícitos

* Un efecto secundario (una llamada a una API, una suscripción, una interacción con almacenamiento del navegador) se declara explícitamente como tal, en un punto identificable del ciclo de vida del componente — nunca mezclado silenciosamente dentro del cálculo de un valor derivado (Regla 38) o de una función que en apariencia solo transforma datos.
* Todo efecto que se suscribe a algo (un timer, un evento, una conexión) declara explícitamente su limpieza correspondiente al desmontarse el componente — un efecto sin limpieza es una fuga de memoria o un efecto fantasma que sigue corriendo sobre un componente que el usuario ya no ve.
* Mismo principio que la Regla 13 de la guía de arquitectura de código (funciones puras por defecto, efectos aislados), aplicado específicamente al ciclo de vida de componentes de UI.

---

## 41. Estado del Servidor: Cache, Invalidación y Sincronización

* El estado que proviene del servidor (Regla 36) se trata como una **cache local de algo que puede quedar desactualizado**, no como estado propio de la UI — esto implica manejar explícitamente: estado de carga inicial, revalidación (cuándo volver a pedir el dato: al reenfocar la ventana, tras un intervalo, tras una mutación relacionada), y qué pasa si dos fuentes piden el mismo dato simultáneamente (deduplicar la petición, no dispararla dos veces).
* Tras una mutación (crear, actualizar, eliminar un recurso), invalidá explícitamente la cache del dato afectado — mostrar el resultado de la mutación asumiendo que el resto de la UI ya se actualizó solo, sin invalidar la fuente, es la causa más común de listados que muestran datos viejos tras una edición exitosa.
* Cuando la experiencia lo justifica, aplicá actualización optimista (reflejar el cambio en la UI antes de que el servidor confirme) — pero definí explícitamente qué pasa si la operación termina fallando (revertir el cambio optimista y mostrar el error, ver la guía de manejo de errores) para no dejar a la UI mostrando un estado que nunca se confirmó realmente.

---

## 42. Formularios Como Subsistema Propio de Estado

* El estado de un formulario (valores de campos, qué campos fueron tocados, errores de validación por campo, si está enviándose) es una pieza de estado con su propio ciclo de vida, generalmente separada del estado de servidor (Regla 41) hasta el momento del envío.
* Distinguí explícitamente "error de validación" (Regla 24, se calcula localmente contra las reglas del campo) de "error de envío" (viene del servidor, ver la guía de manejo de errores) — son dos fuentes y momentos distintos, y mostrarlos sin distinguir el origen confunde al usuario sobre qué necesita corregir.
* El valor "tocado" (`touched`) de un campo (si el usuario ya interactuó con él) determina cuándo mostrar su error de validación — mostrar errores de todos los campos antes de que el usuario haya tenido oportunidad de completarlos genera una sensación de formulario "ya roto" antes de empezar.

---

## 43. Estado en la URL Cuando Corresponde

* Todo estado que el usuario razonablemente esperaría poder compartir por link, recargar sin perder, o navegar con atrás/adelante del navegador (filtros de búsqueda, la pestaña activa de una sección, la página de un listado, el ID de un recurso abierto) vive en la URL — no en un store en memoria que se pierde al recargar.
* Esto es una instancia más de la Regla 37 (fuente única de verdad): si el mismo filtro se refleja tanto en la URL como en un store separado que el código debe mantener sincronizado manualmente, es una duplicación evitable — la URL misma es la fuente, el store (si existe) se deriva de ella.

---

## 44. HUDs y Overlays: Legibilidad Ante Contenido Variable

* Un HUD o cualquier overlay que se superpone sobre contenido dinámico e impredecible (un fondo de juego en movimiento, un video, un mapa) no puede asumir un fondo de color y contraste conocido de antemano (Regla 10 deja de poder verificarse contra un único fondo fijo) — resolvé la legibilidad con una capa de contraste propia e independiente del fondo: un scrim/degradado semitransparente detrás del texto, un contorno (*text-stroke*) o sombra proyectada consistente, o una superficie sólida de fondo para los elementos críticos.
* Priorizá, en un HUD, solo la información que el usuario necesita **sin desviar la atención de la acción principal** (Regla 16, densidad según propósito llevada al extremo) — cada elemento adicional en un HUD compite directamente con el contenido principal por atención, en un contexto donde, a diferencia de un dashboard, el usuario no puede detenerse a leer con calma.
* Los elementos de HUD críticos (vida, munición, temporizador) ocupan posiciones consistentes y predecibles en cada pantalla del mismo producto — la posición se vuelve, con el uso repetido, parte de la memoria muscular del usuario; reubicarlos sin razón fuerte rompe esa expectativa aprendida.

---

## 45. Dashboards y Paneles de Control de Alta Densidad

* En una interfaz de alta densidad de datos, la jerarquía (Regla 14) se vuelve más crítica, no menos — con más elementos compitiendo por atención, la diferenciación por tamaño/peso/agrupación (Regla 15, proximidad) es lo único que evita que la pantalla se perciba como ruido homogéneo.
* Agrupá métricas relacionadas visualmente (tarjetas, secciones con borde/fondo sutil) siguiendo el principio de proximidad (Regla 4) — un dashboard es, en esencia, un ejercicio de aplicar agrupación y jerarquía consistentemente a una cantidad de información mayor a la habitual, no una excepción a esas reglas.
* Reservá el uso de color de alto contraste/saturación (Regla 9) para las señales que realmente requieren atención inmediata (una métrica en estado de alerta) — en un panel denso, si todo usa colores saturados, ninguna señal se distingue como más urgente que las demás.

---

## 46. La Interfaz Debe Ser Predecible

* Un usuario que aprendió a usar una parte de la interfaz debería poder inferir razonablemente cómo funciona cualquier otra parte equivalente — mismo componente para el mismo patrón (Regla 22), misma posición para elementos de navegación equivalentes, mismo significado de color e ícono en todo el sistema (Regla 9, Regla 25).
* Minimizá excepciones arbitrarias entre pantallas — mismo costo de inconsistencia señalado en todas las guías anteriores (Regla 31 de APIs REST, Regla 24 de manejo de errores, Regla 30 de testing, Regla 28 de logging, Regla 29 de CI/CD, Regla 28 de seguridad), aplicado ahora a la experiencia de usuario: **la sorpresa es deuda técnica también en el frontend**, y en UI además se paga directamente en confianza y facilidad de uso percibidas por una persona real.

---

## 47. Checklist Previo a Mergear una Interfaz Nueva

1. ¿Se definió el contexto del proyecto (usuario, propósito, densidad, tono) antes de tomar decisiones visuales, o se improvisó sobre la marcha?
2. ¿Todo color, tamaño, espaciado y radio usado proviene de un token definido, sin valores sueltos nuevos?
3. ¿Se calculó explícitamente el ratio de contraste de cada combinación de texto/fondo nueva?
4. ¿Los tamaños de fuente y los espaciados pertenecen a la escala definida, sin valores intermedios inventados?
5. ¿Cada componente interactivo tiene definidos sus estados hover/focus/active/disabled, y el foco es visualmente distinguible?
6. ¿El marcado semántico tiene sentido leído como texto plano, sin depender del CSS para transmitir la estructura?
7. ¿Todo elemento es alcanzable y operable por teclado, en un orden de tabulación lógico?
8. ¿Todo elemento no textual con función (imagen, ícono) tiene un texto alternativo que describe su función, no su apariencia?
9. ¿El color nunca es el único portador de un significado funcional (error, éxito, selección)?
10. ¿Los estados de vacío, carga y error de cada componente con datos asíncronos están diseñados explícitamente, no solo el estado con datos?
11. ¿Cada pieza de estado del cliente está clasificada correctamente (local/compartido/global/servidor/URL/derivado), sin duplicación entre fuentes?
12. ¿Algún valor derivado se está almacenando como estado propio en vez de calcularse en el momento de leerse?
13. ¿El estado que el usuario esperaría compartir por URL (filtros, página, recurso abierto) efectivamente vive en la URL?
14. ¿Una animación agregada comunica algo funcional, y respeta la preferencia de movimiento reducido del usuario?
15. ¿El mismo patrón de componente/interacción se resuelve igual en todas las pantallas donde aparece, sin variantes no justificadas?

---

## Principio Final

Una interfaz bien diseñada por un modelo sin visión no se logra "intentando imaginar cómo se vería" — se logra reemplazando cada juicio estético por una regla verificable: una escala, un token, un ratio de contraste calculado, un principio de agrupación aplicado con disciplina. El resultado, seguido con rigor, es indistinguible en calidad de uno validado por inspección visual directa.

```text
Contexto definido + Tokens consistentes + Jerarquía verificable + Estados completos + Estado del cliente bien clasificado
```

### Regla de Oro

> **Si una decisión de diseño no puede justificarse con un número, una escala o un principio documentado, no es una decisión de diseño — es una adivinanza, y las adivinanzas no se sostienen cuando nadie puede revisarlas mirando el resultado.**

La interfaz debe ser **coherente, accesible, predecible y verificable en cada una de sus decisiones** — no simplemente "una serie de componentes que, se espera, se vean bien juntos".
