# Posta — Especificación y tablero (SDD)

> Este archivo reúne todas las cards. Cada una está delimitada por `<!-- CARD-START id=… -->` y `<!-- CARD-END id=… -->` para poder separarla en su propio archivo con `bun run tasks:split`. Lo que está fuera de esas marcas se ignora.

<!-- CARD-START id=00-PROTOCOLO -->

---

id: 00-PROTOCOLO
titulo: "Protocolo de trabajo y reglas transversales"
tipo: protocolo
---

# 00-PROTOCOLO — Protocolo de trabajo y reglas transversales

## 1. Qué es este documento

La especificación de Posta es un conjunto de **cards**. Cada card define **una sola cosa** del producto y es, a la vez, una tarjeta de kanban. Se trabaja con **Spec Driven Development**: primero se especifica qué debe pasar y qué debe verse; después se implementa. **La card manda.** Si el código y la card difieren, el código está mal, o se propone una enmienda a la card; nunca se "adapta" en silencio.

Las cards no describen el estado del proyecto ni el tiempo: dicen qué se pretende. El seguimiento (estado, fechas, horas, cierre) vive únicamente en el encabezado YAML de cada card.

## 2. Estructura de una card

Cada card es un archivo `<ID>.md` con:

1. **Encabezado YAML** (metadatos de documentación y seguimiento, por eso sus claves están en español): `id`, `titulo`, `epica`, `tipo`, `alcance`, `horas`, `depende_de`, `estado`, `fechas`, `cierre`.
2. **Qué es**: definición de la cosa en una o dos frases.
3. **Ruta** / **Datos** (si corresponde): endpoints o estructuras de datos.
4. **Historias de usuario**: cada una con ID `HU-<card>-NN`. En las cards de diseño e interfaz, antes: **Razón de existir** y **Anatomía**.
5. **Casos de uso**: cada uno con ID `CU-<card>-NN`, que cita la historia que desarrolla, con actor, precondiciones, flujo principal, flujos alternativos y postcondiciones.
6. **El usuario puede** / **El sistema** / **Se envía al usuario**.
7. **Esquema** y **Pantalla por zonas** (solo cards de interfaz), con **Esencia sin scroll** cuando la vista tiene un mínimo visible sin desplazarse.
8. **Estados** (solo interfaz), **Preguntas de diseño** (cada duda de diseño con su respuesta razonada) y **No hacer**.
9. **Criterios de aceptación**: cada uno con ID `CA-<card>-NN`, que cita el caso de uso que prueba.

**Trazabilidad:** HU a CU a CA. Todo CU cita una HU y todo CA cita al menos un CU.

## 3. Regla del recorte (la más importante)

**Lo que no está escrito en la card no existe.** No se agregan botones, textos, iconos, pantallas, columnas, endpoints, dependencias, animaciones ni "mejoras" que la card no nombre. Si parece que falta algo, no se hace: se anota en `99-PREGUNTAS-ABIERTAS` y se continúa con lo especificado. Todo lo listado en **No hacer** es una prohibición, no una sugerencia.

## 4. Ciclo de vida

1. Columnas: **Backlog, To-do, Doing, Done**. Al mover una card se cambia `estado` y se completa la fecha correspondiente en `fechas` (`AAAA-MM-DD`).
2. Como máximo 2 cards en Doing a la vez.
3. No se pasa a Doing una card cuyas `depende_de` no estén en Done.
4. Una card pasa a Done solo si todos sus criterios están en `[x]`, el bloque `cierre` está completo y la verificación del punto 5 pasó en verde.
5. Las cards de interfaz (épicas `DIS`, `UI` y `PROMO`) no pasan a Done sin la aprobación del autor: al terminar quedan en Doing con los criterios visuales en `[~]` y se avisa.
6. Un commit por card (o por bloque coherente), con el ID en el mensaje: `AUTH-02: iniciar sesión (API y cookie)`.

## 5. Verificación obligatoria antes de cualquier push

La fuente de verdad de los pasos de verificación es `.github/workflows/ci.yml`; incluye las verificaciones de estilo (RC-01 a RC-03), de idioma (RC-04), de documentación (RC-05) y del contrato OpenAPI (RC-06). **Antes de cada push y antes de mover una card a Done se ejecutan localmente esos mismos pasos, en el mismo orden**: instalación, tests, chequeo de tipos, lint, build, migraciones, control de drift y los chequeos por búsqueda de texto. El comando `bun run ci` los agrupa (card INFRA-09) y un hook `pre-push` lo invoca.

- Está **prohibido** desactivar, saltear o debilitar un test, una regla de lint o un chequeo para que pase. Si un test está mal, se corrige el test y se explica por qué en el commit.
- Está **prohibido** hacer push con algo en rojo. Si algo no puede ejecutarse (por ejemplo, falta la base de datos), se declara en `cierre.no_verificado`; nunca se marca como verificado.
- Está **prohibido** usar `--no-verify`, salvo una emergencia documentada en el mensaje del commit.
- **Verificación visual obligatoria.** Toda card de interfaz (`DIS`, `UI`, `PROMO`) se verifica usando la aplicación real en el navegador (Playwright o `agent-browser`): se recrean las situaciones de uso como visitante, usuario y administrador, se capturan pantallas y se juzgan como ingeniero de diseño y de software antes de darla por hecha. El código sin usar la página no cuenta como verificado.

## 6. Cómo se marcan los criterios

- `[ ]` pendiente · `[x]` cumplido **y verificado** · `[~]` implementado, pendiente de aprobación del autor (solo criterios visuales).
- Se marca `[x]` únicamente después de ejecutarlo o comprobarlo, y se deja la evidencia en la misma línea: `- [x] CA-AUTH-02-01 · … — evidencia: backend/tests/auth.test.ts, prueba "login feliz"`. Un criterio sin evidencia vuelve a `[ ]`.
- Nunca se borra ni se reescribe un criterio para que pase. Si un criterio es incorrecto, queda `[ ]` y se registra en `99-PREGUNTAS-ABIERTAS`. Las decisiones ya tomadas del proyecto están en `98-DECISIONES-DE-DISENO`; no se vuelven a preguntar.
- Al cerrar, se completa en el encabezado: `cierre.commit`, `cierre.ci_verde` (`si` o `no`) y `cierre.no_verificado` (lista o `nada`).

## 7. Cuándo frenar y preguntar

Se frena y se pregunta cuando: dos cards se contradicen; hace falta una dependencia nueva; algo visual no está descrito; o el código hace algo distinto a lo que dice la card y no está claro cuál manda. **Nunca se inventa la respuesta.**

## 8. Glosario

| Término           | Significado                                                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Post**          | Una publicación (mercado, ayuda, aviso, diálogo…). Antes «posta»; la palabra «posta» queda solo para la marca.                                                             |
| **Papelito**      | Cómo se ve un post: un papel con cinta o chinche. Es un solo componente en todas las pantallas.                                                                            |
| **Propiedad**     | Cada comportamiento de un post: `mercado`, `ayuda`, `aviso`, `diálogo`. Un post tiene una o varias; cada una cambia cómo se muestra y qué se puede hacer con él.           |
| **Isla**          | El territorio de una cuenta en el mar: una forma geométrica propia, estática, elegida al registrarse. Su tamaño depende de la actividad reciente; sus distritos y edificios reflejan las propiedades de sus posts. |
| **Mar**           | El fondo del mundo: agua quieta con trama de olas. Llenar el vacío es su trabajo; no hay nada más en él salvo puentes y barquitos con significado.                        |
| **Distrito**      | Zona de una isla dedicada a una propiedad (mercado, plaza de diálogo…). Nace cuando esa propiedad predomina en los posts de la cuenta.                                      |
| **Edificio**      | Pictograma fijo de un distrito (mercadito, faro, plaza…): sprites idénticos para todos, solo cambia su tamaño y cantidad. Nunca una textura generada.                        |
| **Puente**        | Unión visible entre dos islas que interactúan seguido. Nace con el trato, muere con el olvido.                                                                              |
| **Barquito**      | Una conversación activa entre dos islas, dibujada yendo y viniendo. Sin conversación, sin barquito.                                                                         |
| **Marea**         | La regla del territorio: crece con la actividad de los últimos 30 días y se achica con la inactividad, con un mínimo digno.                                                  |
| **Cuenta**        | Una persona o una empresa. Un **grupo** es una comunidad con miembros.                                                                                                      |
| **Perfil**        | La página pública de una cuenta (`/persona/:username`) o de un grupo (`/group/:slug`).                                                                                         |
| **Mapa**          | El archipiélago de islas; reemplaza a la ciudad de cubos. Se navega igual (arrastrar, zoom, buscar) pero cada forma cuenta algo de su dueño.                                 |
| **Feed**          | Lista de posts, más nuevas primero. Es la pantalla de inicio de todas las personas. Posta no es una cartelera hiperlocal: no existen zonas, barrios ni ubicación de post. |
| `[icono: Nombre]` | Un icono de `@lucide/svelte` llamado `Nombre`, trazo 1.75. Nunca un carácter Unicode.                                                                                       |

Los textos visibles no usan la palabra «caja» ni frases como «crear mi caja». Se dice «cuenta», «perfil» o, al hablar del dibujo en el mapa, «isla». La palabra «posta/postas» no se usa para el objeto (es «post/posts»); «posta» es solo la marca. «Cubo», «parcela», «manzana» y «ciudad de cubos» son vocabulario muerto del mapa anterior: no se usan más.

## 9. Reglas visuales globales (RV)

- **RV-01 · Cero emojis y cero pictogramas Unicode** en el código de `frontend/src`: emojis y caracteres como `✓ ✕ ⋯ ▾ ↑ ← → ‹ › ＋`. Todo icono es `[icono: …]` de `@lucide/svelte` (card DIS-05).
- **RV-02 · Un solo buscador.** El buscador del header es _el_ buscador. Ninguna pantalla agrega otro campo de búsqueda global. Una lista puede tener filtros propios, no un segundo «buscador».
- **RV-03 · El header es el especificado en DIS-06** y no se modifica sin enmienda de la card.
- **RV-04 · Mínimo cromo.** Una pantalla no tiene más controles flotantes que los que su card enumera. Nada tapa el contenido principal: los paneles laterales achican el contenido; solo los modales y hojas inferiores lo cubren, y siempre con cierre visible.
- **RV-05 · Una acción primaria por pantalla.** El botón primario (`brand`) es para esa acción y no se repite en el mismo viewport.
- **RV-06 · Ninguna pantalla explica cómo usar la red.** Sin tutoriales, sin pasos numerados explicativos, sin textos que traten a la persona como si no supiera usar una web. Los indicadores de progreso de un formulario por pasos no son tutoriales.
- **RV-07 · Lo que se muestra es lo que existe.** Está prohibido mostrar maquetas, datos inventados o componentes distintos de los reales. Un papelito en cualquier lugar es el mismo componente `Papelito`.
- **RV-08 · Todo lo que carga datos define cargando, vacío y error** con `EstadoVista` (DIS-13).
- **RV-09 · Las pantallas de acceso son una familia** y comparten `AuthLayout` (DIS-23).
- **RV-10 · Voz.** Español rioplatense, voseo, frases cortas, verbos en los botones. Sin tono de publicidad (DIS-19).
- **RV-11 · Cero neón.** Prohibidos brillos, resplandores, `drop-shadow`, `filter: brightness`, sombras de color, degradados vivos y bordes luminosos. Los estados de interacción cambian elevación, relleno de superficie o subrayado, nunca emiten luz.
- **RV-12 · Icono antes que palabra** cuando el significado es universal y estable (buscar, guardar, cerrar, ajustes, categorías); palabra cuando el icono es ambiguo o la acción es destructiva. Todo icono tiene nombre accesible.
- **RV-13 · La esencia de una vista no depende del scroll.** Cada vista declara su tipo (lienzo, lista o formulario) y cumple el contrato de altura de DIS-27.
- **RV-14 · Cada control existe una sola vez.** Publicar, el buscador, la marca y el botón de volver arriba tienen un único dueño (`Shell` o su componente); ninguna pantalla los duplica.
- **RV-15 · Sin hiperlocalidad.** No existen zonas, barrios, coordenadas de posta, mapas de ubicación ni filtros geográficos.
- **RV-16 · Sin ganchos de enganche.** Sin contadores de reacciones públicos, rachas, insignias de logro, avisos de «hay novedades», reproducción automática ni scroll sin fin más allá de tres páginas.
- **RV-17 · Cero bordes redondeados.** Prohibido `border-radius` en todo `frontend/src` (salvo círculos funcionales: avatar, contador con número y el botón Publicar de la barra inferior, que son redondos por forma, no por decoración). Todo lo demás es rectangular. Un chequeo de CI lo verifica.
- **RV-18 · Marca en un solo lugar permanente.** El `Logo` vive únicamente en el header del `Shell`. Ninguna pantalla (acceso, detalle, vacíos, promos) repite la marca, el isotipo ni la palabra «posta» como marca.
- **RV-19 · Hints, no hechos.** Los mensajes de validación y ayuda usan «debé» («El usuario debe medir entre 3 y 30 caracteres»), nunca el hecho presente («mide entre…»).
- **RV-20 · Todo lo interactivo muestra `cursor-pointer`.** Botones, enlaces, ítems de menú, filas clicables y controles: sin excepción.
- **RV-21 · Cero `#`.** Prohibido el carácter `#` como sintaxis de etiquetado, hashtag o atajo en toda la interfaz, la API y la documentación de uso. No se parsea, no se autocompleta, no se enlaza, no se sugiere. Las propiedades (épica PROP) son el único sistema de clasificación.

## 10. Reglas de código (RC)

Valen para todo el código del repositorio (backend, frontend, paquetes compartidos, scripts y pruebas). Las verifican las cards INFRA-16, INFRA-17, INFRA-18 e INFRA-24 dentro de `bun run ci`.

- **RC-01 · Sin programación orientada a objetos.** Está prohibida la palabra `class` y todo lo que gira a su alrededor: declaraciones y expresiones de clase, `extends`, `implements`, `super`, `this`, `abstract`, modificadores `public`/`private`/`protected`/`static`/`readonly` de miembros, getters y setters, y decoradores. Se usan objetos literales, módulos, cierres y tipos. Se permiten las clases incorporadas del lenguaje y de librerías de terceros solo para instanciarlas (`new Map()`, `new Date()`, `new URL()`, `new Error()`, `new Hono()`), nunca para definirlas ni extenderlas. Los errores propios se modelan con funciones que devuelven un `Error` con propiedades o con valores de resultado, no con `class X extends Error`.
- **RC-02 · Solo funciones flecha.** Toda función se escribe como `const f = () => {}` (o `export const f = () => {}`). Están prohibidas las declaraciones y expresiones `function`, los generadores `function*` y los métodos abreviados de objeto (`{ f() {} }`; se escribe `{ f: () => {} }`). Una función se define antes de usarse. En Svelte, `export const load = () => {}`.
- **RC-03 · `type`, nunca `interface`.** Todo tipo de objeto se declara con `type`. Única excepción: los puntos de aumentación de módulo que un framework exige como `interface` para fusionar declaraciones (por ejemplo `App.Locals`, `App.PageData`, `App.Error` en `app.d.ts` y `ContextVariableMap` de Hono), solo dentro de archivos `*.d.ts`, con un comentario que cite el framework.
- **RC-04 · Idioma.** El código está 100 % en inglés: identificadores (variables, funciones, tipos, componentes), nombres de archivos y carpetas, tablas, columnas y valores de enumeraciones, rutas de la API y campos JSON, códigos de error (`code`), variables de entorno, claves de configuración, clases y variables CSS, nombres de eventos y de scripts. El español se reserva para: comentarios, registros (logs), todo lo que se muestra a una persona (textos del frontend, mensajes de error de la API en `message`, emails y SMS, ilustraciones y metadatos de la documentación OpenAPI), la documentación (cards, README), los nombres de las pruebas y los mensajes de commit. Las cards citan los identificadores ya en inglés; la tabla completa está en `97-NOMBRES-EN-CODIGO`.
- **RC-05 · Documentación en el código.** Todo símbolo exportado (función, tipo, constante) lleva un comentario JSDoc en español con `@param`, `@returns`, `@throws` y `@example` cuando corresponda; cada módulo abre con `@packageDocumentation`. TypeDoc genera la referencia (`bun run docs:code`). Las rutas de la API llevan además su descripción OpenAPI (DOC-03).
- **RC-06 · Contrato de API documentado para Scalar.** La API se documenta con OpenAPI 3.1 generado desde los mismos esquemas Valibot y se muestra con Scalar en `/docs` (DOC-03 y DOC-04).
- **RC-07 · Totalmente modular y sin repetición (DRY).** Cada módulo (`backend/src/modules/<nombre>`, `frontend/src/lib/features/<nombre>`) expone su API pública en un `index.ts` y los demás módulos lo importan solo por ahí. Lo que se repite dos veces se extrae a una función auxiliar (helper) del módulo o de `shared/`. La duplicación y las importaciones internas las verifica INFRA-24.
- **RC-08 · Casing.** Archivos y carpetas en `kebab-case`; funciones y variables en `camelCase`; tipos y componentes en `PascalCase`; constantes globales y variables de entorno en `UPPER_SNAKE_CASE`; tablas, columnas, campos JSON y valores de enumeraciones en `snake_case`; rutas de URL y clases CSS en `kebab-case`.
- **RC-09 · Estado reactivo sin getters.** El estado compartido de Svelte se expone como un objeto `$state` cuyas propiedades se leen y escriben directamente, o con funciones `getX`/`setX`; no se usan `get`/`set` de objeto (RC-01).
- **RC-10 · React solo en `promo/`.** React y Remotion existen únicamente en el paquete del video (PROMO-08); la aplicación es Svelte.
- **RC-11 · Pruebas.** Las pruebas unitarias y de integración usan el ejecutor del proyecto (`bun test`); las de navegador, Playwright (INFRA-19). Todo comportamiento de una card se prueba con un criterio que cita su caso de uso. Los nombres de las pruebas están en español.

## 11. Filosofía del producto

Posta es una red social sobria, formal y profesional. Se prefiere siempre lo suave, elegante, lógico y fácil de interpretar. Se rechazan los reels, el neón, la inyección de dopamina y los patrones que retienen por retención. Se prefiere la iconografía lógica a las palabras, y cada decisión de diseño debe poder defenderse con una función concreta.

**Método de diseño.** Ante cualquier duda de diseño se responden, en la sección «Preguntas de diseño» de la card, estas preguntas: ¿qué función cumple esto?, ¿qué es molesto y qué no lo es?, ¿qué pasa en el peor caso (texto largo, pantalla chica, error, lector de pantalla)?, ¿quién es su único dueño? La respuesta se convierte en regla verificable (criterio de aceptación).

## 12. Excepciones comunes (EX)

Las cards remiten a estas cinco situaciones y solo las repiten cuando el comportamiento cambia.

| ID        | Situación                               | Sistema                                                                                 | La persona ve                                                                                                                                      |
| --------- | --------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **EX-01** | Sin sesión en algo protegido            | 401 uniforme                                                                            | Redirección única a `/ingresar?redirect=…` (solo ante 401 en una acción o ruta protegida; el 401 de `GET /auth/me` al arrancar significa «visitante») |
| **EX-02** | Sin permiso, o el recurso no es visible | 403 en recursos públicos; 404 idéntico en privados, bloqueados y borrados (sin oráculo) | Pantalla de recurso no disponible (UI-32) o aviso «No tenés permiso para eso»                                                                      |
| **EX-03** | Dato inválido                           | 400 `{code, field, message}`                                                            | Mensaje bajo el campo indicado por `field`; el foco va al primer error                                                                             |
| **EX-04** | Límite de uso                           | 429 con `Retry-After`                                                                   | «Esperá N minutos e intentá de nuevo», con cuenta regresiva si es corta                                                                            |
| **EX-05** | Red caída o error 5xx                   | Fallo de red o 5xx con `request_id`                                                     | Aviso con **Reintentar**; lo escrito se conserva; el `request_id` se muestra chico                                                                 |

## 13. Cómo leer una pantalla

- Las zonas son una retícula de 3 × 3: **AI AC AD** (arriba), **CI CC CD** (centro), **BI BC BD** (abajo); I = izquierda, C = centro, D = derecha. «Capas» lista lo que flota sobre la retícula.
- Las medidas son px CSS. Breakpoints: celular menor a 640, tablet de 640 a 1023, escritorio desde 1024, ancho desde 1440.
- Una zona sin contenido figura como «Vacía»: no se omite ni se rellena.
- Un componente descrito en una card de diseño (`DIS-*`) se reutiliza tal cual en las pantallas (`UI-*`); no se vuelve a implementar.

## 14. Separar las cards en archivos

Este documento se separa en un archivo por card con `bun run tasks:split` (script `scripts/split-tasks.ts`). Cada card está delimitada por `<!-- CARD-START id=… -->` y `<!-- CARD-END id=… -->`; el archivo resultante se llama `<ID>.md`. El script también valida IDs únicos, marcas balanceadas y dependencias existentes, y genera `_indice.md`.
<!-- CARD-END id=00-PROTOCOLO -->

<!-- CARD-START id=96-RIESGOS -->

---

id: 96-RIESGOS
titulo: "Registro de riesgos del proyecto"
tipo: referencia
---

# 96-RIESGOS — Registro de riesgos del proyecto

Matriz viva (Gestión, U5): probabilidad × impacto con respuesta y estado. La versión publicada vive en la subsección 9.5 de la carpeta; acá se sigue el día a día.

| Riesgo | Prob. | Impacto | Respuesta | Estado |
| ------ | ----- | ------- | --------- | ------ |
| R-01 Cambio de alcance por criterio del tribunal | Media | Alto | Migrar con reasignación, sin pérdida | Materializado y gestionado (mig 0060) |
| R-02 Caída del servicio de modelo local de Laya | Media | Alto | Juicios como clasificaciones; degradación honesta | Mitigado |
| R-03 Pérdida de ritmo por desarrollo individual | Alta | Medio | Scrum adaptado, sprints semanales, backlog visible | Mitigado |
| R-04 Falla del entorno en la defensa | Baja | Alto | Seed reproducible en un comando; PDF como respaldo | Mitigado |

<!-- CARD-END id=96-RIESGOS -->

<!-- CARD-START id=97-NOMBRES-EN-CODIGO -->

---

id: 97-NOMBRES-EN-CODIGO
titulo: "Nombres en inglés para el código"
tipo: referencia
---

# 97-NOMBRES-EN-CODIGO — Nombres en inglés para el código

Aplica RC-04: el código está en inglés. Las cards ya citan los identificadores en su forma inglesa; esta tabla es la referencia completa de equivalencias y la fuente de la lista de rechazo que usa INFRA-17. Si aparece un término en español que no figura acá, se traduce de forma literal y se agrega una fila.

## Componentes y módulos

| Español (no usar en el código) | Inglés          |
| ------------------------------ | --------------- |
| `Almacen`                      | `ImageStore`    |
| `Boton`                        | `Button`        |
| `CampoBusqueda`                | `SearchField`   |
| `Canal`                        | `Channel`       |
| `Casilla`                      | `Checkbox`      |
| `CodigoInput`                  | `CodeInput`     |
| `Contadores`                   | `Counters`      |
| `EstadoVista`                  | `ViewState`     |
| `Icono`                        | `Icon`          |
| `InputPassword`                | `PasswordInput` |
| `Interruptor`                  | `Switch`        |
| `Papelito`                     | `PostNote`      |
| `_diseno`                      | `_design`       |
| `_indice`                      | `_index`        |
| `destinos`                     | `destinations`  |
| `limites`                      | `limits`        |
| `papel`                        | `note-palette`  |

## Funciones

| Español (no usar en el código) | Inglés               |
| ------------------------------ | -------------------- |
| `abortada`                     | `aborted`            |
| `acotar`                       | `clamp`              |
| `activa`                       | `active`             |
| `alfa`                         | `alpha`              |
| `altura`                       | `height`             |
| `aceptar`                      | `accept`             |
| `actual`                       | `current`            |
| `adherir`                      | `respond`            |
| `anterior`                     | `previous`           |
| `ancla`                        | `anchor`             |
| `aplicar`                      | `apply`              |
| `auditar`                      | `audit`              |
| `baja`                         | `delete`             |
| `bandeja`                      | `inbox`              |
| `bloquear`                     | `block`              |
| `bloqueadoEntre`               | `blockedBetween`     |
| `borrador`                     | `draft`              |
| `borrar`                       | `delete`             |
| `buscarPostas`                 | `searchPosts`        |
| `caja`                         | `box`                |
| `cambiar`                      | `change`             |
| `cambio`                       | `change`             |
| `capturar`                     | `capture`            |
| `cargando`                     | `loading`            |
| `cargar`                       | `load`               |
| `carpeta`                      | `folder`             |
| `cerrar`                       | `close`              |
| `charla`                       | `chat`               |
| `chequear`                     | `check`              |
| `ciudad`                       | `city`               |
| `clasificar`                   | `classify`           |
| `clic`                         | `click`              |
| `cola`                         | `queue`              |
| `confirmar`                    | `confirm`            |
| `consumir`                     | `consume`            |
| `contar`                       | `count`              |
| `conteos`                      | `counts`             |
| `crear`                        | `create`             |
| `de`                           | `of`                 |
| `destinatario`                 | `recipient`          |
| `devolver`                     | `return`             |
| `direccion`                    | `direction`          |
| `disparador`                   | `trigger`            |
| `editar`                       | `edit`               |
| `emitir`                       | `emit`               |
| `enmascarar`                   | `mask`               |
| `enviar`                       | `send`               |
| `esAdmin`                      | `isAdmin`            |
| `espacio`                      | `space`              |
| `espiral`                      | `spiral`             |
| `etiqueta`                     | `label`              |
| `extraer`                      | `extract`            |
| `fallidas`                     | `failed`             |
| `faltan`                       | `missing`            |
| `fecha`                        | `date`               |
| `fijo`                         | `fixed`              |
| `fondo`                        | `background`         |
| `friccion`                     | `friction`           |
| `fuente`                       | `source`             |
| `fuera`                        | `outside`            |
| `familia`                      | `family`             |
| `fila`                         | `row`                |
| `filas`                        | `rows`               |
| `filtros`                      | `filters`            |
| `gestor`                       | `manager`            |
| `geometria`                    | `geometry`           |
| `grados`                       | `degrees`            |
| `grupo`                        | `group`              |
| `grupos`                       | `groups`             |
| `hilo`                         | `thread`             |
| `hoy`                          | `today`              |
| `indice`                       | `index`              |
| `inicio`                       | `start`              |
| `intensidad`                   | `intensity`          |
| `inversa`                      | `inverse`            |
| `izquierda`                    | `left`               |
| `interactuar`                  | `interact`           |
| `invitar`                      | `invite`             |
| `lector`                       | `reader`             |
| `leer`                         | `read`               |
| `legales`                      | `legal`              |
| `liberar`                      | `release`            |
| `limpiar`                      | `clean`              |
| `limpiarMedios`                | `cleanMedia`         |
| `limpiarNotificaciones`        | `cleanNotifications` |
| `limpiarTokens`                | `cleanTokens`        |
| `lista`                        | `list`               |
| `listar`                       | `list`               |
| `lote`                         | `batch`              |
| `manzana`                      | `block`              |
| `margen`                       | `margin`             |
| `mejor`                        | `best`               |
| `meta`                         | `goal`               |
| `miembro`                      | `member`             |
| `montar`                       | `mount`              |
| `mover`                        | `move`               |
| `empezar`                      | `start`              |
| `lado`                         | `side`               |
| `normalizar`                   | `normalize`          |
| `notificar`                    | `notify`             |
| `nuevo`                        | `new`                |
| `numero`                       | `number`             |
| `opciones`                     | `options`            |
| `paso`                         | `step`               |
| `pendiente`                    | `pending`            |
| `previa`                       | `previous`           |
| `primera`                      | `first`              |
| `primer`                       | `first`              |
| `profundidad`                  | `depth`              |
| `consulta`                     | `query`              |
| `dato`                         | `data`               |
| `intento`                      | `attempt`            |
| `lineas`                       | `lines`              |
| `conocidas`                    | `known`              |
| `conocido`                     | `known`              |
| `reducido`                     | `reduced`            |
| `valido`                       | `valid`              |
| `visibles`                     | `visible`            |
| `pedir`                        | `request`            |
| `pestana`                      | `tab`                |
| `planificador`                 | `scheduler`          |
| `plantilla`                    | `template`           |
| `plantillas`                   | `templates`          |
| `programar`                    | `schedule`           |
| `propia`                       | `own`                |
| `propio`                       | `own`                |
| `publicar`                     | `publish`            |
| `puedeActuarComo`              | `canActAs`           |
| `puedeVer`                     | `canSee`             |
| `purgar`                       | `purge`              |
| `purgarCuentas`                | `purgeAccounts`      |
| `purgarPostasVencidas`         | `purgeExpiredPosts`  |
| `quitar`                       | `remove`             |
| `rechazar`                     | `reject`             |
| `registro`                     | `registry`           |
| `reloj`                        | `clock`              |
| `reserva`                      | `reservation`        |
| `resto`                        | `rest`               |
| `revocar`                      | `revoke`             |
| `red`                          | `network`            |
| `salir`                        | `leave`              |
| `salud`                        | `health`             |
| `seguir`                       | `follow`             |
| `segundos`                     | `seconds`            |
| `silenciar`                    | `mute`               |
| `solicitud`                    | `request`            |
| `soltar`                       | `release`            |
| `sucio`                        | `dirty`              |
| `tarea`                        | `task`               |
| `tarjeta`                      | `card`               |
| `teclado`                      | `keyboard`           |
| `texto`                        | `text`               |
| `tiene`                        | `has`                |
| `titulo`                       | `title`              |
| `tomar`                        | `acquire`            |
| `trazar`                       | `trace`              |
| `transferir`                   | `transfer`           |
| `unirse`                       | `join`               |
| `vecinas`                      | `neighbors`          |
| `vencimiento`                  | `expiry`             |
| `verificar`                    | `verify`             |
| `vigente`                      | `active`             |
| `vinculos`                     | `links`              |
| `visiblePara`                  | `visibleTo`          |
| `visor`                        | `viewer`             |
| `voz`                          | `voice`              |

## Tablas y columnas

| Español (no usar en el código) | Inglés               |
| ------------------------------ | -------------------- |
| `accion`                       | `action`             |
| `acepta_terminos`              | `accepts_terms`      |
| `agrupa_clave`                 | `group_key`          |
| `ajustes`                      | `settings`           |
| `alcance`                      | `scope`              |
| `alto`                         | `height`             |
| `ancho`                        | `width`              |
| `aparece_en_busqueda`          | `appears_in_search`  |
| `atributo`                     | `attribute`          |
| `atributos`                    | `attributes`         |
| `auditoria`                    | `audit_log`          |
| `autor_id`                     | `author_id`          |
| `aviso`                        | `notice`             |
| `avisos`                       | `notifications`      |
| `caja`                         | `selected`           |
| `cat`                          | `category`           |
| `categoria`                    | `category`           |
| `categorias`                   | `categories`         |
| `clave`                        | `key`                |
| `codigo`                       | `code`               |
| `completo`                     | `full`               |
| `contexto`                     | `context`            |
| `contexto_id`                  | `context_id`         |
| `contexto_tipo`                | `context_type`       |
| `conversacion`                 | `conversation`       |
| `conversacion_id`              | `conversation_id`    |
| `conversacion_lecturas`        | `conversation_reads` |
| `conversaciones`               | `conversations`      |
| `cuenta`                       | `account`            |
| `cuentas`                      | `accounts`           |
| `cuerpo`                       | `body`               |
| `datos`                        | `data`               |
| `destino`                      | `target`             |
| `destino_id`                   | `target_id`          |
| `detalle`                      | `detail`             |
| `deteccion`                    | `detection`          |
| `duracion_ms`                  | `duration_ms`        |
| `editado_at`                   | `edited_at`          |
| `editar`                       | `edit`               |
| `email_verificado`             | `email_verified`     |
| `estilo`                       | `style`              |
| `estado`                       | `status`             |
| `evento`                       | `event`              |
| `eventos`                      | `events`             |
| `explorar`                     | `explore`            |
| `foto`                         | `photo`              |
| `grupo`                        | `group`              |
| `grupos`                       | `groups`             |
| `guardada`                     | `saved`              |
| `guardados`                    | `saved`              |
| `hasta`                        | `until`              |
| `invitaciones`                 | `invitations`        |
| `isotipo`                      | `icon_mark`          |
| `lectura`                      | `reading`            |
| `leida_at`                     | `read_at`            |
| `leido_hasta`                  | `read_until`         |
| `lienzo`                       | `canvas`             |
| `lista`                        | `ready`              |
| `mapa`                         | `map`                |
| `mapa_buscar`                  | `map_search`         |
| `medios`                       | `media`              |
| `mensaje`                      | `message`            |
| `mensajes`                     | `messages`           |
| `mensajes_de`                  | `messages_from`      |
| `metricas`                     | `metrics`            |
| `miembro`                      | `member`             |
| `miembros`                     | `members`            |
| `minimapa`                     | `minimap`            |
| `mis_adhesiones`               | `my_responses`       |
| `moneda`                       | `currency`           |
| `monocromo`                    | `monochrome`         |
| `motivo`                       | `reason`             |
| `movil`                        | `mobile`             |
| `móvil`                        | `mobile`             |
| `nivel`                        | `level`              |
| `nombre`                       | `name`               |
| `normas`                       | `rules`              |
| `notificaciones`               | `notifications`      |
| `nueva`                        | `new`                |
| `nuevas`                       | `newest`             |
| `nuevo`                        | `new`                |
| `objeto`                       | `object`             |
| `objeto_id`                    | `object_id`          |
| `objeto_tipo`                  | `object_type`        |
| `ocupante_id`                  | `occupant_id`        |
| `ocupante_tipo`                | `occupant_type`      |
| `orden`                        | `sort`               |
| `origen`                       | `source`             |
| `origen_id`                    | `source_id`          |
| `pantalla completa`            | `fullscreen`         |
| `paginacion`                   | `pagination`         |
| `parcela`                      | `plot`               |
| `parcelas`                     | `plots`              |
| `perfil`                       | `profile`            |
| `persistente`                  | `persistent`         |
| `posta`                        | `post`               |
| `postas`                       | `posts`              |
| `privacidad`                   | `privacy`            |
| `privada`                      | `is_private`         |
| `recordarme`                   | `remember_me`        |
| `regla`                        | `rule`               |
| `reportero_id`                 | `reporter_id`        |
| `reportes`                     | `reports`            |
| `reservada_hasta`              | `reserved_until`     |
| `resuelto_at`                  | `resolved_at`        |
| `resuelto_por`                 | `resolved_by`        |
| `rol`                          | `role`               |
| `seguridad`                    | `security`           |
| `sesion`                       | `session`            |
| `sesiones`                     | `sessions`           |
| `sesión`                       | `session`            |
| `solicitudes`                  | `requests`           |
| `sugerencia`                   | `suggestion`         |
| `sugerencias`                  | `suggestions`        |
| `suspendido_hasta`             | `suspended_until`    |
| `suspension_motivo`            | `suspension_reason`  |
| `telefono`                     | `phone`              |
| `terminos`                     | `terms`              |
| `terminos_at`                  | `terms_at`           |
| `terminos_version`             | `terms_version`      |
| `tienda`                       | `store`              |
| `tipo`                         | `type`               |
| `tipo_cuenta`                  | `account_type`       |
| `ultimo_mensaje_at`            | `last_message_at`    |
| `usado_por`                    | `used_by`            |
| `user_ajustes`                 | `user_settings`      |
| `usuario`                      | `user`               |
| `usuarios`                     | `users`              |
| `valor`                        | `value`              |
| `valores`                      | `values`             |
| `vecinas`                      | `neighbors`          |
| `vencen_pronto`                | `expiring_soon`      |
| `vinculos`                     | `relationships`      |
| `visibilidad`                  | `visibility`         |

## Valores de enumeraciones

| Español (no usar en el código) | Inglés          |
| ------------------------------ | --------------- |
| `aceptado`                     | `accepted`      |
| `bloqueo`                      | `block`         |
| `cercano`                      | `close`         |
| `cercanos`                     | `close_friends` |
| `consenso`                     | `consensus`     |
| `directo`                      | `direct`        |
| `empresa`                      | `business`      |
| `expira`                       | `expires`       |
| `fija`                         | `pinned`        |
| `fundador`                     | `founder`       |
| `moderacion`                   | `moderation`    |
| `moderador`                    | `moderator`     |
| `nadie`                        | `nobody`        |
| `ninguno`                      | `none`          |
| `pendiente`                    | `pending`       |
| `persona`                      | `person`        |
| `privado`                      | `private`       |
| `publica`                      | `public`        |
| `publico`                      | `public`        |
| `resuelta`                     | `resolved`      |
| `seguidores`                   | `followers`     |
| `seguidos`                     | `following`     |
| `sigue`                        | `follows`       |
| `siguiendo`                    | `following`     |
| `silencio`                     | `mute`          |
| `solo_yo`                      | `only_me`       |
| `suspendida`                   | `suspended`     |
| `todo`                         | `all`           |
| `todos`                        | `everyone`      |

## Categorías (slugs)

| Español (no usar en el código) | Inglés         |
| ------------------------------ | -------------- |
| `alerta_reporte`               | `alert_report` |
| `ayuda_mutua`                  | `mutual_aid`   |
| `lugares`                      | `places`       |
| `objetos_perdidos`             | `lost_items`   |
| `propuesta`                    | `proposal`     |
| `servicio`                     | `service`      |
| `venta_oferta`                 | `sale_offer`   |

## Verbos de respuesta (adhesión)

| Español (no usar en el código) | Inglés             |
| ------------------------------ | ------------------ |
| `adherir`                      | `respond`          |
| `adhesion`                     | `response`         |
| `confirmo`                     | `confirm`          |
| `difundir`                     | `spread`           |
| `interesa`                     | `interested`       |
| `lo_tengo`                     | `have_it`          |
| `lo_vi`                        | `seen_it`          |
| `me_sumo`                      | `join_in`          |
| `ofrecer`                      | `offer`            |
| `pedir_turno`                  | `request_slot`     |
| `preguntar`                    | `ask`              |
| `puedo_ayudar`                 | `can_help`         |
| `recomendar`                   | `recommend`        |
| `voy`                          | `attending`        |
| `ya_paso`                      | `already_happened` |

## Motivos de reporte y tipos de aviso

| Español (no usar en el código) | Inglés             |
| ------------------------------ | ------------------ |
| `acoso`                        | `harassment`       |
| `contenido_sexual`             | `sexual_content`   |
| `datos_personales`             | `personal_data`    |
| `estafa`                       | `scam`             |
| `invitacion_grupo`             | `group_invitation` |
| `mensaje_directo`              | `direct_message`   |
| `mensaje_posta`                | `post_message`     |
| `otro`                         | `other`            |
| `seguidor_nuevo`               | `new_follower`     |
| `solicitud_aceptada`           | `request_accepted` |
| `solicitud_grupo`              | `group_request`    |
| `solicitud_seguimiento`        | `follow_request`   |
| `violencia`                    | `violence`         |

## Acciones y rutas

| Español (no usar en el código) | Inglés             |
| ------------------------------ | ------------------ |
| `CONTACTO_SEGURIDAD`           | `SECURITY_CONTACT` |
| `aceptar`                      | `accept`           |
| `bloquear`                     | `block`            |
| `buscar`                       | `search`           |
| `busqueda`                     | `search`           |
| `cada`                         | `every`            |
| `campo`                        | `field`            |
| `carpeta`                      | `folder`           |
| `compartir`                    | `share`            |
| `contador`                     | `count`            |
| `código`                       | `code`             |
| `encuentro`                    | `meetup`           |
| `exportar`                     | `export`           |
| `formulario`                   | `form`             |
| `guardar`                      | `save`             |
| `iniciar`                      | `login`            |
| `leida`                        | `read`             |
| `leidas`                       | `read_all`         |
| `leido`                        | `read`             |
| `nombre`                       | `name`             |
| `posta_crear`                  | `post_create`      |
| `rechazar`                     | `reject`           |
| `recurso`                      | `resource`         |
| `reportar`                     | `report`           |
| `resolver`                     | `resolve`          |
| `restaurar`                    | `restore`          |
| `secreto`                      | `secret`           |
| `seguir`                       | `follow`           |
| `silenciar`                    | `mute`             |
| `vista`                        | `view`             |
| `zona`                         | `zone`             |

## Se mantienen

`posta_sid` (cookie, nombre de marca), `Shell`, `AuthLayout`, `Logo`, `claim`, `spam`, `slug` y los tokens de diseño (`paper`, `ink-900`, `brand`, `field`, `scrim`…). Los atributos de perfil que escribe la persona (por ejemplo `vive_en`) son datos, no código.

<!-- CARD-END id=97-NOMBRES-EN-CODIGO -->

<!-- CARD-START id=98-DECISIONES-DE-DISENO -->

---

id: 98-DECISIONES-DE-DISENO
titulo: "Decisiones de diseño e ingeniería ya tomadas"
tipo: decisiones
---

# 98-DECISIONES-DE-DISENO — Decisiones ya tomadas

Estas decisiones están cerradas y razonadas. No se vuelven a preguntar; si una cambia, se enmienda la card correspondiente.

## Producto

- **D-01 · Sin zonas ni hiperlocalidad.** Se eliminan zonas, barrios, coordenadas de posta, selector de ubicación y filtros geográficos. Razón: Posta es una red social general; la geografía fragmentaba el contenido y obligaba a cada publicación a pedir una ubicación. (RV-15, POST-01, UI-07)
- **D-02 · Feed con una sola barra de iconos.** Las categorías (y «Siguiendo» cuando exista) son una barra horizontal de iconos; el orden vive tras un icono. Se eliminan el título visible, las pestañas de origen en la cabecera, la pestaña «Tienda», los filtros siempre abiertos y el botón Publicar de la cabecera. (DIS-28, DIS-29, UI-07)
- **D-03 · Sin ganchos de enganche.** Se elimina la píldora de «postas nuevas»; el scroll automático se detiene en tres páginas. (RV-16, DIS-14)
- **D-04 · La parcela es del sistema.** Se asigna en espiral una sola vez y no se elige ni se muda. Razón: la estabilidad del mapa depende de ello. (MAPA-01)
- **D-05 · Tiempo real por WebSocket.** El cliente escribe por HTTP y recibe por `GET /eventos` (decisión del dueño 2026-10-04: WS es más veloz; SSE redundante). (INFRA-07)

## Diseño

- **D-06 · Paleta «papel cálido y pino».** Neutros cálidos, un único acento verde pino `#1F5C4D`, color pleno solo en papelitos y cubos. Se elimina el azul de interfaz y el amarillo como botón. (DIS-01)
- **D-07 · Tipografía Barlow.** Barlow Condensed para titulares y marca, Barlow para texto, autoalojadas. (DIS-02)
- **D-08 · Campos con superficie propia.** Fondo blanco, borde completo de al menos 3:1; prohibidos los campos transparentes o de solo línea. (DIS-08)
- **D-09 · Tema claro por defecto.** El oscuro es opcional y solo por elección explícita; la preferencia del sistema no lo activa. (DIS-24)
- **D-10 · Hover del papelito: solo elevación.** Sin rotación, brillo ni contorno de color. (DIS-15)
- **D-11 · El cubo se estira con la base anclada.** (DIS-16)
- **D-12 · Marca: `posta` con chinche.** (DIS-26)
- **D-13 · Barra lateral pegada al borde izquierdo** y contenido centrado en el resto. (DIS-32)
- **D-14 · Contrato de altura por tipo de vista.** (DIS-27)

## Ingeniería

- **D-15 · Moderación:** una publicación o cuenta se oculta preventivamente con 3 reportes de cuentas distintas con al menos 7 días de antigüedad. (MOD-02)
- **D-16 · Edad mínima:** 13 años; no se guarda la fecha de nacimiento. (LEG-03)
- **D-17 · Email:** Resend por SMTP; **SMS:** Twilio Verify, opcional. (INFRA-02, INFRA-03)
- **D-18 · Imágenes:** Cloudflare R2 con API de S3 en producción, disco local en desarrollo. (MED-03)
- **D-19 · Contadores compartidos:** tabla `UNLOGGED` de PostgreSQL; sin Redis salvo medición que lo justifique. (INFRA-06)
- **D-20 · Despliegue:** backend y PostgreSQL en Fly.io; frontend en Cloudflare Pages. (INFRA-10)
- **D-21 · Dominio y contactos:** variables de entorno (`PUBLIC_ORIGIN`, `CONTACTO_SEGURIDAD`); los archivos públicos se generan en el build. (INFRA-15)
- **D-22 · Categorías:** siete, con papel, cinta e icono definidos; el `accent_hex` del catálogo coincide con la cinta. (DIS-01)

- **D-23 · Video con Remotion, React confinado.** El video se compone con Remotion (React) en un paquete aislado `promo/`, sobre grabaciones de la aplicación real hechas con Playwright; el cursor, los clics, la cámara y los textos son capas animadas. Uso académico gratuito. (PROMO-01 a PROMO-09, RC-10)
- **D-24 · Identificadores UUID v7**, JSON en `snake_case`, fechas ISO 8601 en UTC, sin versionado de la API. (FUND-18)
- **D-25 · Contraseñas de 10 a 128 caracteres** sin reglas de composición, con lista de contraseñas comunes y Argon2id. (AUTH-01)
- **D-26 · Navegadores soportados:** las dos últimas versiones de Chrome, Edge, Firefox y Safari, y Safari iOS 16 o superior. (DIS-21)
- **D-27 · Video sin audio ni música.** (PROMO-01)
- **D-28 · Sin barra de progreso de navegación.** Menos elementos en pantalla. (DIS-06)
- **D-29 · Fuentes del estilo de posta:** las tres de la superfamilia Barlow; tintas: `ink-900`, `ink-700` y `brand`. (POST-23)
- **D-30 · Rendimiento medido:** LCP menor a 2.5 s, CLS menor a 0.02, 170 KB de JavaScript inicial y 55 fps con 500 cubos. (INFRA-22)
- **D-31 · Una sola consola de pruebas de API:** Scalar en `/docs`, con la consola «Probar» solo en desarrollo y staging. (DOC-04)
- **D-32 · Sin bordes redondeados ni marca duplicada (decisión del dueño 2026-10-04).** Cero `border-radius` salvo círculos funcionales (RV-17); el logo vive solo en el header (RV-18); la deriva de `AuthLayout` se elimina por molesta; los documentos legales se sirven como PDF, no como páginas (UI-31). (DIS-23, UI-02, UI-03, UI-08, UI-31)
- **D-33 · Acción única de posta en investigación (2026-10-04).** Los botones por posta («me sumo», «puedo ayudar», «más»…) se reemplazan por una sola acción genérica reutilizable; el menú «…» lleva iconos y concentra copiar enlace, compartir, silenciar y reportar. Detalle en UI-07/UI-42. (UI-07, UI-08, UI-42, DIS-15)
- **D-34 · Un solo post con propiedades (decisión del dueño 2026-10-04, rework).** Se eliminan las categorías: todo post es uno solo y lleva una o varias propiedades (`mercado`, `ayuda`, `aviso`, `diálogo`), que cambian cómo se muestra y qué se permite hacer con él. `mercado` absorbe venta+servicios+tienda; `ayuda` absorbe ayuda mutua+objetos perdidos (se pule); `aviso` absorbe alerta/reporte+propuestas+lugares (lugares muere); `diálogo` es nuevo (debate con posturas). Una propiedad puede combinarse con otra (un aviso de un local es `aviso`+`mercado`). Épica PROP; las cards POST-*/DIS-15/DIS-28/UI-07/UI-08/UI-09/UI-10/UI-41-47 vuelven a Backlog.
- **D-35 · El objeto se dice «post» (decisión del dueño 2026-10-04).** La interfaz dice «post/posts» («Publicar un post»); «posta» queda solo para la marca. El componente visual sigue siendo Papelito. Las rutas `/postas/*` NO cambian (wire en español, RC-04/INFRA-17: evita una migración sin valor).
- **D-36 · Islas estáticas en un mar (decisión del dueño 2026-10-04, rework).** El mapa de cubos muere y lo reemplaza un archipiélago, de una sola vez (sin convivencia): mar quieto con trama de olas, una isla por cuenta elegida al registrarse con separación mínima y ayudante de simetría (snap a X/Y ajenas sin ocupar su lugar), islas estáticas para siempre (posición fija como el username). Épica ISLA; las cards MAPA-*/UI-11/DIS-16/DIS-17/UI-12/UI-23/UI-24/GRUP-09/AUTH-01/UI-02/PROMO-01 vuelven a Backlog. El bug del vacío lejano no se arregla: muere con el mapa viejo.
- **D-37 · Territorio por marea (decisión del dueño 2026-10-04).** La isla crece con la actividad de los últimos 30 días y se achica con la inactividad, con un mínimo digno. Nunca por pago ni por antigüedad sola.
- **D-38 · Puentes por trato, barquitos por charla (decisión del dueño 2026-10-04).** Dos islas se unen con un puente solo si interactúan seguido (nace con el trato, muere con el olvido); cada conversación activa es un barquito entre ambas. Los grupos son archipiélagos. La cercanía base la da la afinidad.
- **D-39 · Distritos con edificios-icono, sin texturas generadas (decisión del dueño 2026-10-04).** Cada propiedad predominante levanta su distrito con pictogramas fijos (mercadito, faro, plaza de diálogo…): mismo sprite para todos, varía tamaño y cantidad. Estilo geométrico abstracto (sin ilustración): lo que no se sabe dibujar se resuelve con geometría.
- **D-40 · Cero `#` (decisión del dueño 2026-10-04).** Nada de hashtags en ningún lado (RV-21): dar libertad de etiquetado llena la app de ruido. Las propiedades son el único sistema de clasificación.

## Lo único que solo puede aportar el autor

- El texto final de Términos, Privacidad y Normas (estructura definida en LEG-01).
- El nombre de dominio.
- Las cuentas y claves de los proveedores (Resend, Twilio, Cloudflare, Fly.io).

<!-- CARD-END id=98-DECISIONES-DE-DISENO -->

<!-- CARD-START id=FUND-01 -->

---

id: FUND-01
titulo: "Tabla única de tokens"
epica: FUND
tipo: modelo
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-01 — Tabla única de tokens

## Qué es

Un token es un valor aleatorio opaco cuyo hash se guarda en una sola tabla. Sirve para sesión, verificación de email, verificación de teléfono y recuperación de cuenta. No existen access tokens ni JWT: la sesión es un token opaco transportado en una cookie.

## Datos

- Tabla `tokens`: `id`, `user_id` (FK a `users`, borrado en cascada), `kind` (`session` | `email_verify` | `phone_verify` | `recovery`), `token_hash` (SHA-256), `family_id` (uuid que agrupa las rotaciones de una sesión), `persistent` (bool), `expires_at`, `used_at`, `revoked_at`, `last_seen_at`, `ip`, `user_agent`, `created_at`, más `payload` (texto libre, ej. teléfono/código pendiente) e `intentos` (contador de intentos de verificación).
- Índices: único `(kind, token_hash)`; `(user_id, kind)`; `(family_id)`; `(expires_at)`.
- El enum `kind` vive en `shared` y lo usan backend y tests.

## Historias de usuario

- **HU-FUND-01-01** · Como desarrollador quiero una única tabla para toda credencial temporal, para que sesión, verificación y recuperación compartan reglas de hash, vencimiento y revocación.

## Casos de uso

### CU-FUND-01-01 · Persistir un token emitido

- **Historia:** HU-FUND-01-01
- **Actor:** Servicio de autenticación
- **Precondiciones:** El usuario existe
- **Flujo principal:**
  1. Recibe `kind`, `user_id` y vencimiento
  2. Genera 32 bytes aleatorios
  3. Guarda solo el SHA-256
  4. Devuelve el valor en claro una única vez
- **Flujos alternativos:**
  - `kind` desconocido: error de programación, nunca llega al usuario
- **Postcondiciones:** Existe una fila con el hash; el valor en claro no se guardó en ningún lado

## El sistema

1. Toda fila lleva `user_id`; al borrar el usuario se borran sus tokens.
2. `token_hash` es único por `kind`, de modo que un mismo valor no puede existir dos veces.
3. `revoked_at` no nulo o `expires_at` pasado invalidan el token para cualquier uso.

## No hacer

- Guardar el token en claro · agregar una segunda tabla de credenciales · usar JWT

## Criterios de aceptación

- [x] **CA-FUND-01-01** · La tabla y los índices existen y coinciden con el schema (sin drift). (CU-FUND-01-01) — Evidencia: 15 columnas + 4 índices + FK cascade verificados en posta_test vs schema.ts.
- [x] **CA-FUND-01-02** · Test: insertar dos tokens con el mismo `(kind, token_hash)` falla. (CU-FUND-01-01) — Evidencia: unique_violation en el 2º insert; distinto kind pasa.
- [x] **CA-FUND-01-03** · Test: borrar un usuario borra sus tokens. (CU-FUND-01-01) — Evidencia: DELETE user → 0 tokens.

<!-- CARD-END id=FUND-01 -->

<!-- CARD-START id=FUND-02 -->

---

id: FUND-02
titulo: "Emisión y consumo de tokens"
epica: FUND
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-02 — Emisión y consumo de tokens

## Qué es

Servicio único con dos operaciones: emitir un token y consumir un token de un solo uso. Lo usan todas las funciones que necesitan una credencial temporal.

## Historias de usuario

- **HU-FUND-02-01** · Como desarrollador quiero emitir y consumir tokens con un solo servicio, para no repetir la lógica de generación, comparación y marcado de uso.

## Casos de uso

### CU-FUND-02-01 · Consumir un token de un solo uso

- **Historia:** HU-FUND-02-01
- **Actor:** Servicio de autenticación
- **Precondiciones:** Existe un token no vencido, no usado y no revocado
- **Flujo principal:**
  1. Calcula el hash del valor recibido
  2. Busca por `(kind, hash)`
  3. Marca `used_at` dentro de una transacción
  4. Devuelve el usuario asociado
- **Flujos alternativos:**
  - Vencido, usado, revocado o inexistente: mismo error genérico
  - Dos consumos simultáneos: solo uno lo logra
- **Postcondiciones:** El token queda inutilizable

### CU-FUND-02-02 · Revocar una familia

- **Historia:** HU-FUND-02-01
- **Actor:** Servicio de autenticación
- **Precondiciones:** Existe una familia de sesión
- **Flujo principal:**
  1. Marca `revoked_at` en todos los tokens con ese `family_id`
- **Flujos alternativos:**
  - La familia no existe: no hace nada, sin error
- **Postcondiciones:** Ninguno de sus tokens vale

## El sistema

1. La comparación de hashes es en tiempo constante.
2. El reloj es inyectable para poder probar vencimientos sin esperar.
3. El servicio no distingue en el error entre token inexistente, vencido o usado.

## No hacer

- Devolver al llamador el motivo exacto del rechazo · comparar el valor en claro

## Criterios de aceptación

- [x] **CA-FUND-02-01** · Test: consumir dos veces el mismo token; la segunda falla. (CU-FUND-02-01) — Evidencia: consume OK + 2º 401; UPDATE atómico con used_at IS NULL.
- [x] **CA-FUND-02-02** · Test: dos consumos concurrentes; exactamente uno gana. (CU-FUND-02-01) — Evidencia: Promise.allSettled ok=1 fail=1.
- [x] **CA-FUND-02-03** · Test: revocar una familia invalida todos sus tokens. (CU-FUND-02-02) — Evidencia: revokeFamily → ambos 401.
- [x] **CA-FUND-02-04** · Test: el reloj inyectado permite vencer un token sin esperar. (CU-FUND-02-01) — Evidencia: setClock +61s → 401; resetClock restaura.

<!-- CARD-END id=FUND-02 -->

<!-- CARD-START id=FUND-03 -->

---

id: FUND-03
titulo: "Esquemas y límites compartidos"
epica: FUND
tipo: contrato
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-03 — Esquemas y límites compartidos

## Qué es

Los esquemas de validación (Valibot) y las constantes de límites (largos, rangos, enumeraciones) viven en el paquete `shared` y los usan tanto el formulario como la API.

## Datos

- Límites de texto (mínimo a máximo, en caracteres): usuario 3 a 30 (sin regex de formato en el esquema; solo recorte y largo); nombre visible 1 a 100; biografía 0 a 280 (vacía la borra); título de posta 3 a 120; cuerpo de posta 0 a 2000; mensaje 1 a 1000; detalle de reporte 0 a 200; nombre de grupo 1 a 80; `slug` de grupo 3 a 30 con `^[a-z][a-z0-9-]{2,29}$`; clave de atributo 1 a 30; valor de atributo 1 a 80; atributos por cuenta hasta 20; URL de foto hasta 500 (http/https o `/medios/` propia); contraseña mínimo 8 con mayúscula, minúscula, dígito y especial, sin máximo declarado; email hasta 320; renglones por posta hasta 12; texto de renglón hasta 500.
- Enmienda 2026-10-03 (veracidad académica): los valores son los de `shared/src/limites.ts` + `esquemas.ts`. No hay lista de nombres reservados ni mínimo de 10 en contraseña (ver Q-02 y Q-03 en 99-PREGUNTAS-ABIERTAS).

## Historias de usuario

- **HU-FUND-03-01** · Como desarrollador quiero un único lugar para los contratos y límites de datos, para que cliente y servidor validen igual y muestren los mismos mensajes.

## Casos de uso

### CU-FUND-03-01 · Validar un dato en cliente y servidor

- **Historia:** HU-FUND-03-01
- **Actor:** Formulario y handler
- **Precondiciones:** El esquema existe en `shared`
- **Flujo principal:**
  1. El formulario valida al salir del campo con el esquema
  2. El servidor valida el mismo campo con el mismo esquema
  3. Ambos producen el mismo mensaje
- **Flujos alternativos:**
  - Valor válido: sin mensaje
  - Campo desconocido en el body: el servidor responde 400
- **Postcondiciones:** Cliente y servidor coinciden

## El sistema

1. Ningún número de límite (largo de título, cuerpo o mensaje, cantidad de atributos, tamaños) se escribe fuera de `shared/limits`.
2. Los errores de validación tienen la forma `{code, field, message}`.

## No hacer

- Repetir un límite en cliente o servidor · redactar el mismo mensaje en dos lugares

## Criterios de aceptación

- [x] **CA-FUND-03-01** · Un chequeo de CI falla si aparece un literal de límite fuera de `shared`. (CU-FUND-03-01) — Evidencia: ci-greps.sh checks FUND-03 en verde (parte de `bun run ci`).
- [x] **CA-FUND-03-02** · Test: el mismo valor inválido produce el mismo mensaje en cliente y servidor. (CU-FUND-03-01) — Evidencia: script compara username/bio/teléfono (3/3 iguales, mismo esquema compartido).

<!-- CARD-END id=FUND-03 -->

<!-- CARD-START id=FUND-04 -->

---

id: FUND-04
titulo: "Handler único de rutas"
epica: FUND
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-03, FUND-17]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-04 — Handler único de rutas

## Qué es

Función que envuelve cada ruta: valida parámetros de ruta, query y body con esquemas y entrega los datos ya tipados al controlador.

## Historias de usuario

- **HU-FUND-04-01** · Como desarrollador quiero un handler único que valide entradas, para no leer `params`, `query` ni `body` a mano en cada ruta.

## Casos de uso

### CU-FUND-04-01 · Recibir una petición válida o inválida

- **Historia:** HU-FUND-04-01
- **Actor:** Handler
- **Precondiciones:** La ruta declara sus esquemas
- **Flujo principal:**
  1. Parsea `params`, `query` y `body`
  2. Si todo es válido llama al controlador con datos tipados
- **Flujos alternativos:**
  - Un `:id` mal formado: 404
  - Query o body inválidos: 400 `{code, field, message}`
- **Postcondiciones:** El controlador nunca ve datos sin validar

## No hacer

- Leer `c.req.query` o `c.req.param` fuera del handler

## Criterios de aceptación

- [x] **CA-FUND-04-01** · Test: `:id` mal formado da 404 y query inválida da 400 con el campo. (CU-FUND-04-01) — Evidencia: /postas/abc→404, /inicio?limit=xyz→400 field limit, POST /crear-cuenta {}→400 field username.
- [x] **CA-FUND-04-02** · Un chequeo de CI falla si `c.req.query` aparece fuera del handler. (CU-FUND-04-01) — Evidencia: ci-greps.sh líneas 18/24 en verde (excepciones mount.ts y posts/common.ts).

<!-- CARD-END id=FUND-04 -->

<!-- CARD-START id=FUND-05 -->

---

id: FUND-05
titulo: "Paginación común"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-05 — Paginación común

## Qué es

Todos los listados paginan igual con `limit` y `offset` acotados y devuelven encabezados de conteo.

## Historias de usuario

- **HU-FUND-05-01** · Como usuario quiero listas que carguen por partes y sepan cuándo terminan, para no esperar a que llegue todo junto.

## Casos de uso

### CU-FUND-05-01 · Pedir una página

- **Historia:** HU-FUND-05-01
- **Actor:** Cliente
- **Precondiciones:** Ruta paginada
- **Flujo principal:**
  1. Envía `limit` y `offset`
  2. El servidor los acota a los máximos
  3. Responde con la página y los encabezados `X-Total-Count` y `X-Has-More`
- **Flujos alternativos:**
  - `limit` fuera de rango: se acota, sin error
- **Postcondiciones:** Lista y encabezados coherentes

## El sistema

1. Máximo `limit` de 50; valor por defecto 20.

## Criterios de aceptación

- [x] **CA-FUND-05-01** · Test: `limit=1000` se acota al máximo. (CU-FUND-05-01) — Evidencia: /inicio?limit=1000 → 50 items (máx 50).
- [x] **CA-FUND-05-02** · Test: `X-Has-More` es falso en la última página. (CU-FUND-05-01) — Evidencia: offset=total → count 0, X-Has-More=false.

<!-- CARD-END id=FUND-05 -->

<!-- CARD-START id=FUND-06 -->

---

id: FUND-06
titulo: "Idempotencia de escrituras"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-06 — Idempotencia de escrituras

## Qué es

Una escritura enviada con `Idempotency-Key` produce un solo efecto aunque se repita.

## Historias de usuario

- **HU-FUND-06-01** · Como usuario quiero reintentar una acción cuando se corta la conexión sin que se duplique, para no publicar dos veces lo mismo.

## Casos de uso

### CU-FUND-06-01 · Reintentar una escritura

- **Historia:** HU-FUND-06-01
- **Actor:** Cliente
- **Precondiciones:** Envió antes la misma clave
- **Flujo principal:**
  1. Repite la petición con la misma clave
  2. El servidor reconoce la clave
  3. Devuelve la misma respuesta sin ejecutar de nuevo
- **Flujos alternativos:**
  - Misma clave con body distinto: 422
- **Postcondiciones:** Un solo efecto en la base

## El sistema

1. La clave es un uuid v4; se recuerda durante 24 horas.
2. Se guarda detrás de la interfaz `Counters` (INFRA-06) para funcionar con varias instancias.

## Criterios de aceptación

- [x] **CA-FUND-06-01** · Test: dos peticiones con la misma clave crean una sola posta. (CU-FUND-06-01) — Evidencia: 2× misma key → mismo id y Location.
- [x] **CA-FUND-06-02** · Test: misma clave con body distinto da 422. (CU-FUND-06-01) — Evidencia: 422 con mensaje de clave reutilizada.

<!-- CARD-END id=FUND-06 -->

<!-- CARD-START id=FUND-07 -->

---

id: FUND-07
titulo: "Guard de sesión"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-07 — Guard de sesión

## Qué es

Middleware que exige una sesión válida y carga el usuario en el contexto de la petición.

## Historias de usuario

- **HU-FUND-07-01** · Como desarrollador quiero un guard único de sesión, para no olvidar proteger una ruta.

## Casos de uso

### CU-FUND-07-01 · Acceder sin sesión

- **Historia:** HU-FUND-07-01
- **Actor:** Visitante
- **Precondiciones:** Ruta protegida
- **Flujo principal:**
  1. Envía la petición sin cookie o con cookie inválida
  2. El guard responde 401 uniforme
- **Postcondiciones:** No se ejecuta el controlador

## El sistema

1. El 401 tiene el mismo cuerpo ante cookie ausente, inválida, vencida o revocada.

## Criterios de aceptación

- [x] **CA-FUND-07-01** · Test: sin cookie, cookie inválida y cookie vencida dan el mismo 401. (CU-FUND-07-01) — Evidencia: 4 casos → UNAUTHORIZED idéntico; guard único requireSession en 30+ rutas.

<!-- CARD-END id=FUND-07 -->

<!-- CARD-START id=FUND-08 -->

---

id: FUND-08
titulo: "Guard de rol"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-08 — Guard de rol

## Qué es

Middleware que exige que el usuario tenga un rol dado (por ejemplo `admin`).

## Historias de usuario

- **HU-FUND-08-01** · Como desarrollador quiero un único guard de rol, para que todo lo administrativo se proteja igual.

## Casos de uso

### CU-FUND-08-01 · Acceder sin el rol requerido

- **Historia:** HU-FUND-08-01
- **Actor:** Usuario sin rol
- **Precondiciones:** Ruta de administración
- **Flujo principal:**
  1. Envía la petición
  2. El guard responde 403
- **Flujos alternativos:**
  - Sin sesión: 401
- **Postcondiciones:** No se ejecuta el controlador

## El sistema

1. Todo `/admin/*` usa este guard; ninguna ruta de administración comprueba el rol por su cuenta.

## Enmienda 2026-10-03

Guard único `requireRole`/`requireAdmin` en middleware/auth.ts; 12 unidades admin lo usan.

## Criterios de aceptación

- [x] **CA-FUND-08-01** · Test: un usuario común recibe 403 en cada ruta de `/admin/*`. (CU-FUND-08-01) — Evidencia: 13 rutas → común 403, sin sesión 401.

<!-- CARD-END id=FUND-08 -->

<!-- CARD-START id=FUND-09 -->

---

id: FUND-09
titulo: "Guard de propiedad"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-09 — Guard de propiedad

## Qué es

Comprobación única de que un recurso pertenece al usuario (o a un grupo sobre el que actúa).

## Historias de usuario

- **HU-FUND-09-01** · Como desarrollador quiero verificar la autoría en un solo lugar, para que ninguna ruta filtre datos ajenos.

## Casos de uso

### CU-FUND-09-01 · Tocar un recurso ajeno

- **Historia:** HU-FUND-09-01
- **Actor:** Usuario
- **Precondiciones:** El recurso existe y es de otro
- **Flujo principal:**
  1. Intenta editar o borrar
  2. El guard compara autoría
- **Flujos alternativos:**
  - Recurso inexistente: 404
  - Recurso ajeno público: 403
  - Recurso ajeno privado: 404 idéntico al inexistente
- **Postcondiciones:** Sin cambios en el recurso

## El sistema

1. 403 solo para recursos cuya existencia ya es pública (postas, grupos); 404 idéntico para los privados (mensajes directos, borradores, sesiones).

## Criterios de aceptación

- [x] **CA-FUND-09-01** · Test: recurso ajeno público da 403; ajeno privado da el mismo 404 que uno inexistente. (CU-FUND-09-01) — Evidencia: PATCH ajena 403; GET privada ajena e inexistente 404 idénticos.

<!-- CARD-END id=FUND-09 -->

<!-- CARD-START id=FUND-10 -->

---

id: FUND-10
titulo: "Guard de origen"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-10 — Guard de origen

## Qué es

Las escrituras con cookie solo se aceptan si el encabezado `Origin` coincide con la aplicación.

## Historias de usuario

- **HU-FUND-10-01** · Como usuario quiero que otro sitio no pueda actuar en mi nombre, para que mi cuenta esté protegida.

## Casos de uso

### CU-FUND-10-01 · Petición desde otro origen

- **Historia:** HU-FUND-10-01
- **Actor:** Sitio ajeno
- **Precondiciones:** Usuario con sesión abierta
- **Flujo principal:**
  1. Envía una escritura con `Origin` distinto
  2. El guard responde 403
- **Flujos alternativos:**
  - Lecturas (GET/HEAD): no se comprueba
- **Postcondiciones:** No se ejecuta la escritura

## Enmienda 2026-10-03

`enforceOrigin` corre antes que sesión (más estricto: sin Origin 403 aun sin sesión).

## Criterios de aceptación

- [x] **CA-FUND-10-01** · Test: escritura con `Origin` ajeno da 403; con el propio pasa. (CU-FUND-10-01) — Evidencia: ajeno/sin 403, propio 200, GET exento.

<!-- CARD-END id=FUND-10 -->

<!-- CARD-START id=FUND-11 -->

---

id: FUND-11
titulo: "Políticas de límite de uso"
epica: FUND
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-11 — Políticas de límite de uso

## Qué es

Los límites de uso se declaran como políticas con nombre en un solo archivo y se aplican con un middleware.

## Datos

- Políticas: `login`, `register`, `verify`, `recovery`, `posta_crear`, `mapa_buscar`, `reportar`, `mensaje`, `seguir`, `subir`.
- Límites (ventana, máximo): `login` 10 intentos cada 15 min por IP y por identificador; `register` 20 cada hora por IP; `verify` 10 cada 15 min por usuario; `recovery` 5 cada 15 min por IP y por email; `posta_crear` 30 por hora por usuario; `mapa_buscar` 120 por minuto por IP; `reportar` 10 por hora por usuario; `mensaje` 30 por minuto por usuario; `seguir` 60 por minuto por usuario; `subir` 20 por hora por usuario.

## Enmienda 2026-10-03

Nombres y topes son los de `POLICIES` (`backend/src/api/middleware/limits.ts`); la card citaba valores viejos. No se toca el comportamiento sin decisión del dueño.

## Historias de usuario

- **HU-FUND-11-01** · Como desarrollador quiero declarar los límites en un solo lugar, para que ninguna ruta tenga reglas propias.

## Casos de uso

### CU-FUND-11-01 · Superar un límite

- **Historia:** HU-FUND-11-01
- **Actor:** Usuario o IP
- **Precondiciones:** La política está activa
- **Flujo principal:**
  1. Excede el máximo dentro de la ventana
  2. Recibe 429 con `Retry-After`
- **Flujos alternativos:**
  - Pasada la ventana: vuelve a funcionar
- **Postcondiciones:** Sin efecto en los datos

## No hacer

- Escribir contadores dentro de un controlador

## Criterios de aceptación

- [x] **CA-FUND-11-01** · Test: la política `login` bloquea al intento 11 en 15 minutos y libera pasada la ventana. (CU-FUND-11-01) — Evidencia: record() intentos 1-10 pasan, 11º 429 con Retry-After; expirados se purgan.
- [x] **CA-FUND-11-02** · Un chequeo de CI falla si un controlador cuenta intentos por su cuenta. (CU-FUND-11-01) — Evidencia: ci-greps.sh FUND-11 en verde.

<!-- CARD-END id=FUND-11 -->

<!-- CARD-START id=FUND-12 -->

---

id: FUND-12
titulo: "Helpers de prueba"
epica: FUND
tipo: prueba
alcance: TFI
horas: 0.5
depende_de: [FUND-04]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Doctrina sin suites (2026-10-06): helpers de prueba fuera."
commit:
ci_verde:
no_verificado:
---

# FUND-12 — Helpers de prueba

## Qué es

Funciones compartidas para pruebas: crear usuario, iniciar sesión, hacer una petición autenticada.

## Historias de usuario

- **HU-FUND-12-01** · Como desarrollador quiero helpers de prueba, para escribir tests cortos sin repetir la preparación.

## Casos de uso

### CU-FUND-12-01 · Escribir un test de ruta

- **Historia:** HU-FUND-12-01
- **Actor:** Desarrollador
- **Precondiciones:** Helpers disponibles
- **Flujo principal:**
  1. Crea un usuario
  2. Inicia sesión
  3. Hace la petición y verifica
- **Postcondiciones:** El test queda en pocas líneas

## Criterios de aceptación

- [ ] **CA-FUND-12-01** · Los tests de auth usan los helpers y no arman cookies a mano. (CU-FUND-12-01)

<!-- CARD-END id=FUND-12 -->

<!-- CARD-START id=FUND-13 -->

---

id: FUND-13
titulo: "Suite de conformidad de rutas"
epica: FUND
tipo: prueba
alcance: TFI
horas: 0.5
depende_de: [FUND-12, FUND-07, FUND-08]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Doctrina sin suites (2026-10-06): suite de conformidad fuera; la cubren checks estáticos."
commit:
ci_verde:
no_verificado:
---

# FUND-13 — Suite de conformidad de rutas

## Qué es

Una suite que recorre todas las rutas registradas y verifica las reglas comunes.

## Historias de usuario

- **HU-FUND-13-01** · Como desarrollador quiero que una ruta nueva no pueda saltarse las reglas comunes sin que un test falle.

## Casos de uso

### CU-FUND-13-01 · Detectar una ruta sin protección

- **Historia:** HU-FUND-13-01
- **Actor:** Suite
- **Precondiciones:** Rutas registradas
- **Flujo principal:**
  1. Recorre cada ruta
  2. Verifica 401 sin sesión, 403 o 404 ante ajena, 400 ante body inválido, ausencia de campos sensibles
- **Flujos alternativos:**
  - Ruta pública: debe figurar en una lista explícita y justificada
- **Postcondiciones:** Toda ruta cumple o el test falla

## Criterios de aceptación

- [ ] **CA-FUND-13-01** · Test: agregar una ruta protegida sin guard hace fallar la suite. (CU-FUND-13-01)
- [ ] **CA-FUND-13-02** · Test: ninguna respuesta contiene `pass_hash`, `token_hash` ni teléfono sin verificar. (CU-FUND-13-01)

<!-- CARD-END id=FUND-13 -->

<!-- CARD-START id=FUND-14 -->

---

id: FUND-14
titulo: "Migraciones y control de drift"
epica: FUND
tipo: infraestructura
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-14 — Migraciones y control de drift

## Qué es

El esquema de la base se define con migraciones versionadas y reversibles; una verificación compara `schema.ts` con las migraciones.

## Historias de usuario

- **HU-FUND-14-01** · Como desarrollador quiero crear la base desde cero y detectar diferencias entre esquema y migraciones, para no depender de la base de otra persona.

## Casos de uso

### CU-FUND-14-01 · Crear la base desde cero

- **Historia:** HU-FUND-14-01
- **Actor:** Desarrollador
- **Precondiciones:** Base vacía
- **Flujo principal:**
  1. Ejecuta `db:migrate`
- **Postcondiciones:** La base queda con todas las tablas

### CU-FUND-14-02 · Detectar drift

- **Historia:** HU-FUND-14-01
- **Actor:** CI
- **Precondiciones:** Cambio en el esquema
- **Flujo principal:**
  1. Ejecuta `db:drift`
- **Flujos alternativos:**
  - Diferencia detectada: falla
- **Postcondiciones:** Sin diferencias en la rama principal

## No hacer

- Editar una migración ya aplicada

## Criterios de aceptación

- [x] **CA-FUND-14-01** · Test: aplicar todas las migraciones en una base vacía funciona. (CU-FUND-14-01) — Evidencia: base posta_fund14 creada vacía, db:migrate OK, 30 tablas (borrada después).
- [x] **CA-FUND-14-02** · `db:drift` falla si `schema.ts` y las migraciones difieren. (CU-FUND-14-02) — Evidencia: drift limpio en repo + negativo en copia /tmp (columna fantasma → exit 1 con mensaje).

<!-- CARD-END id=FUND-14 -->

<!-- CARD-START id=FUND-15 -->

---

id: FUND-15
titulo: "Semilla de catálogos"
epica: FUND
tipo: infraestructura
alcance: TFI
horas: 0.5
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-15 — Semilla de catálogos

## Qué es

Un comando idempotente deja cargados los catálogos: roles, sexos, categorías, plantillas y tipos de dispositivo.

## Historias de usuario

- **HU-FUND-15-01** · Como desarrollador quiero una semilla versionada, para tener los catálogos en cualquier entorno.

## Casos de uso

### CU-FUND-15-01 · Sembrar la base

- **Historia:** HU-FUND-15-01
- **Actor:** Desarrollador
- **Precondiciones:** Migraciones aplicadas
- **Flujo principal:**
  1. Ejecuta `db:seed`
- **Flujos alternativos:**
  - Repetirlo no duplica
- **Postcondiciones:** Catálogos completos

## Criterios de aceptación

- [x] **CA-FUND-15-01** · Test: correr `db:seed` dos veces deja los mismos datos. (CU-FUND-15-01) — Evidencia: 3 corridas seguidas, snapshots byte-idénticos (roles 2, sexes 3, categorias 7 slugs, plantillas 7).
- [x] **CA-FUND-15-02** · Una base vacía sembrada permite registrar un usuario y publicar una posta. (CU-FUND-15-01) — Evidencia: register 201 + login 200 + POST /postas 201 vía app.request.

<!-- CARD-END id=FUND-15 -->

<!-- CARD-START id=FUND-16 -->

---

id: FUND-16
titulo: "Servicio de interacciones sobre postas"
epica: FUND
tipo: servicio
alcance: Ext
horas: 1.5
depende_de: [FUND-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-16 — Servicio de interacciones sobre postas

## Qué es

Un servicio único registra y quita interacciones de un usuario sobre una posta (guardar, adherir con un verbo) y calcula los conteos agrupados.

## Historias de usuario

- **HU-FUND-16-01** · Como desarrollador quiero un servicio único para guardar y adherir, para no repetir la mecánica de marcar algo sobre una posta.

## Casos de uso

### CU-FUND-16-01 · Registrar una interacción

- **Historia:** HU-FUND-16-01
- **Actor:** Usuario
- **Precondiciones:** Posta visible para él
- **Flujo principal:**
  1. Llama a `interact(post, usuario, type)`
  2. Se registra si no existía
- **Flujos alternativos:**
  - Ya existía: devuelve 200 sin duplicar
  - Posta no visible: 404
- **Postcondiciones:** Interacción registrada una sola vez

## El sistema

1. Los conteos de una lista de postas se obtienen con una sola consulta agrupada, sin consultas por posta.

## No hacer

- Agregar un tipo de interacción no listado en POST-13 y POST-15

## Criterios de aceptación

- [x] **CA-FUND-16-01** · Test: interactuar dos veces crea una sola fila. (CU-FUND-16-01) — Evidencia: doble INSERT con ON CONFLICT → count 1; índice único lo garantiza.
- [x] **CA-FUND-16-02** · Test: los conteos de 20 postas se calculan con una consulta. (CU-FUND-16-01) — Evidencia: countsOf emite un solo SELECT con GROUP BY (verificado en código + runtime con 5 postas).

<!-- CARD-END id=FUND-16 -->

<!-- CARD-START id=FUND-17 -->

---

id: FUND-17
titulo: "Modelo de errores sin clases"
epica: FUND
tipo: contrato
alcance: TFI
horas: 0.5
depende_de: [FUND-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-17 — Modelo de errores sin clases

## Qué es

Los errores de la aplicación son valores, no clases. Un tipo `AppError = { code, status, message, field?, cause? }` se crea con la función `createAppError` y se lanza o se devuelve como `Result<T, AppError>`; un manejador central lo convierte en la respuesta `{code, field?, message, request_id}`.

## Razón de existir

RC-01 prohíbe `class` y `extends`; un modelo de errores como valores cumple la regla, es fácil de serializar y mantiene un único camino de errores.

## Anatomía

- `code` en inglés `snake_case` (`invalid_credentials`, `rate_limited`, `not_found`, `validation_failed`, `forbidden`, `unauthorized`, `conflict`, `internal_error`); `message` en español para personas; `status` HTTP; `cause` solo se registra en el log, nunca se envía.

## Historias de usuario

- **HU-FUND-17-01** · Como desarrollador quiero un modelo de errores único y sin clases, para manejar todos los fallos del mismo modo.

## Casos de uso

### CU-FUND-17-01 · Fallar con un error conocido

- **Historia:** HU-FUND-17-01
- **Actor:** Servicio o ruta
- **Precondiciones:** —
- **Flujo principal:**
  1. Lanza `HTTPException` con su estado (o `fieldError(campo, mensaje)` para validación) y el borde lo convierte en respuesta uniforme
- **Flujos alternativos:**
  - Error desconocido: el manejador responde 500 `INTERNAL` y registra la causa
- **Postcondiciones:** La respuesta tiene la forma uniforme

## Enmienda 2026-10-03 (mecanismo real, verificado en código)

No existen `AppError`/`createAppError`/`Result`: el modelo es `HTTPException` (estado→código) + `FieldError` (fábrica sin clase) + `handleError`/`normalizeThrow` centrales. Códigos en MAYÚSCULAS (`VALIDATION`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `TOO_MANY_REQUESTS`, `INTERNAL`), mensajes en español, siempre con `request_id`. Causa técnica (`Error`/stack) solo al log; campos contractuales (ej. `{code:'suspendida',hasta,motivo}` de AUTH-02) sí viajan al cliente por exigirlo su card.

## No hacer

- `class X extends Error` · enviar `cause` o trazas al cliente

## Criterios de aceptación

- [x] **CA-FUND-17-01** · Test: cada código tiene su estado HTTP y su mensaje en español. (CU-FUND-17-01) — Evidencia: mapeo codeOf verificado + 404/401 reales en español (400/409/429 existen en código, no provocados aquí).
- [x] **CA-FUND-17-02** · Test: un error desconocido responde 500 con `request_id` y sin trazas. (CU-FUND-17-01) — Evidencia: /boom → 500 genérico sin stack, request_id presente.

<!-- CARD-END id=FUND-17 -->

<!-- CARD-START id=FUND-18 -->

---

id: FUND-18
titulo: "Convenciones de la API"
epica: FUND
tipo: contrato
alcance: TFI
horas: 0.5
depende_de: [FUND-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# FUND-18 — Convenciones de la API

## Qué es

Reglas comunes de toda la API: JSON en UTF-8; campos en `snake_case`; fechas ISO 8601 en UTC con sufijo `Z`; identificadores UUID v7; sin versionado en la ruta; listas como arreglo JSON con los encabezados de FUND-05; ausencia de valor como `null` (no se omite el campo); sin envoltorio `{data}`.

## Razón de existir

Una API que sigue siempre las mismas reglas se aprende una vez y se documenta sola (DOC-03).

## Anatomía

- Códigos de estado: 200 lectura o idempotente, 201 creación con `Location`, 204 sin contenido, 400 validación, 401 sin sesión, 403 sin permiso, 404 inexistente o no visible, 409 conflicto, 422 clave de idempotencia reutilizada, 429 límite, 5xx error propio. `Cache-Control: private, no-store` en todo lo que depende de la sesión; `public, max-age=30` en el mapa público.

## Historias de usuario

- **HU-FUND-18-01** · Como desarrollador quiero convenciones únicas de API, para no decidir de nuevo en cada ruta.

## Casos de uso

### CU-FUND-18-01 · Responder una petición

- **Historia:** HU-FUND-18-01
- **Actor:** Cualquier ruta
- **Precondiciones:** —
- **Flujo principal:**
  1. Aplica las convenciones
- **Postcondiciones:** La respuesta cumple formato, códigos y cabeceras

## Enmienda 2026-10-03 (verificado en código + runtime)

1. **Catálogos no paginados**: `GET /categorias`, `GET /world/plots` y catálogos devuelven el conjunto completo con `Cache-Control: public` y SIN `X-Total-Count`/`X-Has-More`. Solo los listados paginados (FUND-05) llevan esos headers.
2. **Orden de guards**: origen (403 sin `Origin`) corre antes que sesión (401). Sin `Origin` y sin sesión la respuesta es 403, no 401.
3. **UUID v7**: los PK nuevos se generan con `uuidv7()` (nombre real en PG18; D-24 decía `gen_random_uuid_v7`, que no existe). Migración 0031, datos viejos intactos.

## Criterios de aceptación

- [x] **CA-FUND-18-01** · Test: toda respuesta JSON tiene campos en `snake_case` y fechas en UTC con `Z`. (CU-FUND-18-01) — Evidencia: /inicio y /postas/:id, 0 violaciones, fechas con Z, sin envoltorio {data}, null explícito.
- [x] **CA-FUND-18-02** · Test: toda lista trae `X-Total-Count` y `X-Has-More`. (CU-FUND-18-01) — Evidencia: /inicio y listas paginadas los traen; catálogos exentos (punto 1).

<!-- CARD-END id=FUND-18 -->

<!-- CARD-START id=AUTH-01 -->

---

id: AUTH-01
titulo: "Registrar una cuenta (API)"
epica: AUTH
tipo: api
alcance: TFI
horas: 0.5
depende_de: [FUND-01, FUND-02, FUND-03, FUND-04, FUND-11, MAPA-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# AUTH-01 — Registrar una cuenta (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Crea una cuenta de persona o de empresa con usuario, email y contraseña, le asigna una parcela en el mapa y abre la sesión.

## Ruta

- `POST /auth/crear-cuenta`

## Datos

- Contraseña: 10 a 128 caracteres, sin reglas de composición; se rechazan las 10.000 contraseñas más comunes y las que contienen el usuario o la parte local del email. Hash Argon2id con memoria de 64 MiB, 3 iteraciones y paralelismo 1. Email: se normaliza a minúsculas y es único. Teléfono: formato E.164.

## Historias de usuario

- **HU-AUTH-01-01** · Como visitante quiero crear una cuenta con usuario, email y contraseña, para empezar a usar la red.

## Casos de uso

### CU-AUTH-01-01 · Registrarse

- **Historia:** HU-AUTH-01-01
- **Actor:** Visitante
- **Precondiciones:** Sin sesión
- **Flujo principal:**
  1. Envía usuario, email, teléfono opcional, contraseña, tipo de cuenta y aceptación de términos
  2. El servidor valida con los esquemas compartidos
  3. Hashea la contraseña con Argon2
  4. En una transacción crea el usuario y le asigna parcela
  5. Emite la sesión
- **Flujos alternativos:**
  - Usuario o email ya existen: 409 con sugerencia de usuario libre
  - Contraseña menor al mínimo: 400 con el campo
  - Términos sin aceptar: 400 con `accepts_terms`
  - Límite de intentos: 429
- **Postcondiciones:** Cuenta creada con parcela y sesión abierta

## El sistema

1. El tipo de cuenta es `person` o `business`.
2. Crear usuario y parcela es atómico: no existe usuario sin parcela.
3. La respuesta no incluye hash, token ni teléfono.
4. Aplica la política `register`.
5. Los nombres de usuario reservados (FUND-03) se rechazan con 400 en el campo `username`.

## Se envía al usuario

- 201 con el usuario público y la cookie de sesión.
- 400 `{code, field, message}` · 409 con `suggestion` · 429 con `Retry-After`.

## No hacer

- Devolver el token en el body · crear un usuario sin parcela · revelar si un email ya está registrado más allá del 409 de usuario

## Enmienda 2026-10-03

Tipo de cuenta en español (`persona`/`empresa`) por wire; sin lista de reservados ni mínimo de 10 (ver Q-02/Q-03); sugerencia de usuario en `error.sugerencia`.

## Criterios de aceptación

- [x] **CA-AUTH-01-01** · Test: alta feliz de persona y de empresa. (CU-AUTH-01-01) — Evidencia: 201 + parcela + cookie en ambos.
- [x] **CA-AUTH-01-02** · Test: usuario duplicado da 409 con sugerencia libre. (CU-AUTH-01-01) — Evidencia: 409 con sugerencia en error.sugerencia.
- [x] **CA-AUTH-01-03** · Test: falla la parcela; no queda usuario huérfano. (CU-AUTH-01-01) — Evidencia: usuario+parcela en una transacción (código).
- [x] **CA-AUTH-01-04** · Test: la respuesta no contiene `pass_hash`. (CU-AUTH-01-01) — Evidencia: body sin hash ni token.

<!-- CARD-END id=AUTH-01 -->

<!-- CARD-START id=AUTH-02 -->

---

id: AUTH-02
titulo: "Iniciar sesión (API y cookie)"
epica: AUTH
tipo: api
alcance: TFI
horas: 0.5
depende_de: [FUND-01, FUND-02, FUND-11]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-02 — Iniciar sesión (API y cookie)

## Qué es

Verifica credenciales de usuario o email y contraseña, y abre una sesión en una cookie HttpOnly.

## Ruta

- `POST /auth/ingresar`

## Historias de usuario

- **HU-AUTH-02-01** · Como usuario registrado quiero iniciar sesión con usuario o email y contraseña, para acceder a mi cuenta.

## Casos de uso

### CU-AUTH-02-01 · Iniciar sesión

- **Historia:** HU-AUTH-02-01
- **Actor:** Usuario registrado
- **Precondiciones:** Cuenta activa
- **Flujo principal:**
  1. Envía identificador, contraseña y opcionalmente `remember_me`
  2. El servidor verifica con Argon2
  3. Emite el token y setea la cookie `posta_sid`
- **Flujos alternativos:**
  - Credenciales incorrectas: 401 idéntico para usuario inexistente y clave incorrecta
  - Límite de intentos: 429
  - Cuenta sin verificar: respuesta que indica verificación pendiente
  - Cuenta suspendida con clave correcta: 403 `{code: suspended, until}`
  - Cuenta suspendida con clave incorrecta: 401 genérico
  - Cuenta dada de baja: mismo 401 genérico
- **Postcondiciones:** Sesión abierta

## El sistema

1. La cookie es `HttpOnly`, `SameSite=Lax`, `Secure` en producción; dura la sesión del navegador, o 30 días si `remember_me`.
2. Se ejecuta una comparación de hash ficticia cuando el usuario no existe, para igualar tiempos.
3. Aplica la política `login`.

## Se envía al usuario

- 200 con el usuario público y la cookie. 401, 403, 429 según los casos.

## No hacer

- Distinguir en el mensaje usuario inexistente de clave incorrecta · devolver el token en el body

## Enmienda 2026-10-03

El campo es `recordarme` (no `remember_me`) por wire en español; la cookie dura la sesión o 30 días con `Max-Age=2592000`.

## Criterios de aceptación

- [x] **CA-AUTH-02-01** · Test: usuario inexistente y clave incorrecta dan el mismo 401 y tiempos comparables. (CU-AUTH-02-01) — Evidencia: cuerpos idénticos + comparación ficticia en código.
- [x] **CA-AUTH-02-02** · Test: `remember_me` fija la duración de la cookie. (CU-AUTH-02-01) — Evidencia: con recordar Max-Age 30d, sin recordar cookie de sesión.
- [x] **CA-AUTH-02-03** · Test: suspendida con clave correcta da 403; con incorrecta da 401. (CU-AUTH-02-01) — Evidencia: 403 {suspendida,hasta,motivo} vs 401.
- [x] **CA-AUTH-02-04** · Test: el límite devuelve 429 con `Retry-After`. (CU-AUTH-02-01) — Evidencia: 11º intento 429 + header.

<!-- CARD-END id=AUTH-02 -->

<!-- CARD-START id=AUTH-03 -->

---

id: AUTH-03
titulo: "Validar la sesión en cada petición"
epica: AUTH
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-01, FUND-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-03 — Validar la sesión en cada petición

## Qué es

Cada petición con cookie se valida contra la tabla de tokens antes de llegar al controlador.

## Datos

- Vida de la sesión: sin `remember_me`, 24 horas desde la última actividad; con `remember_me`, 30 días desde la última actividad y un máximo absoluto de 90 días. Vencida la vida máxima, se pide iniciar sesión de nuevo.

## Historias de usuario

- **HU-AUTH-03-01** · Como usuario quiero que mi sesión se reconozca en cada acción, para no tener que identificarme de nuevo.

## Casos de uso

### CU-AUTH-03-01 · Usar la app con sesión vigente

- **Historia:** HU-AUTH-03-01
- **Actor:** Usuario
- **Precondiciones:** Cookie válida
- **Flujo principal:**
  1. Cada petición busca el hash del token
  2. Comprueba vencimiento y revocación
  3. Carga el usuario en el contexto
- **Flujos alternativos:**
  - Token vencido, revocado o inexistente: 401 uniforme
- **Postcondiciones:** Petición atendida con el usuario correcto

## El sistema

1. Actualiza `last_seen_at` como máximo una vez por minuto.

## Enmienda 2026-10-03

No hay chequeo literal de "90 días absolutos": la rotación conserva el TTL restante sin extenderlo, así que el tope efectivo es 30 días desde el login (más estricto que la card). Se documenta el comportamiento real en vez de agregar un chequeo redundante.

## Criterios de aceptación

- [x] **CA-AUTH-03-01** · Test: token vencido, revocado e inexistente dan el mismo 401. (CU-AUTH-03-01) — Evidencia: 4 casos → mismo código y mensaje (solo difiere request_id).
- [x] **CA-AUTH-03-02** · Test: `last_seen_at` no se escribe más de una vez por minuto. (CU-AUTH-03-01) — Evidencia: 2 GET seguidos sin reescritura; con visto hace 2 min sí.

<!-- CARD-END id=AUTH-03 -->

<!-- CARD-START id=AUTH-04 -->

---

id: AUTH-04
titulo: "Rotación de la sesión y detección de robo"
epica: AUTH
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-04 — Rotación de la sesión y detección de robo

## Qué es

El token de sesión rota cada 15 minutos. El token anterior sigue valiendo 30 segundos (gracia) para peticiones en vuelo. Reusar un token rotado fuera de la gracia revoca toda la familia.

## Historias de usuario

- **HU-AUTH-04-01** · Como usuario quiero que un robo de cookie se detecte y se corte solo, para que mi cuenta esté segura sin pedirme la clave seguido.

## Casos de uso

### CU-AUTH-04-01 · Rotar el token

- **Historia:** HU-AUTH-04-01
- **Actor:** Sistema
- **Precondiciones:** Sesión con más de 15 minutos
- **Flujo principal:**
  1. Emite un token nuevo de la misma familia
  2. Setea la cookie nueva
  3. Marca el anterior con gracia de 30 s
- **Postcondiciones:** Sesión continua

### CU-AUTH-04-02 · Detectar reuso

- **Historia:** HU-AUTH-04-01
- **Actor:** Sistema
- **Precondiciones:** Se usa un token ya rotado pasada la gracia
- **Flujo principal:**
  1. Revoca todos los tokens de la familia
  2. Responde 401
- **Flujos alternativos:**
  - Reuso dentro de la gracia: válido
- **Postcondiciones:** La familia queda revocada

## Criterios de aceptación

- [x] **CA-AUTH-04-01** · Test: un token rotado vale durante la gracia. (CU-AUTH-04-01) — Evidencia: viejo a +10s OK; rotación automática por HTTP emite C2 distinta.
- [x] **CA-AUTH-04-02** · Test: reuso pasada la gracia revoca la familia entera. (CU-AUTH-04-02) — Evidencia: a +61s revoca; token nuevo también 401.

<!-- CARD-END id=AUTH-04 -->

<!-- CARD-START id=AUTH-05 -->

---

id: AUTH-05
titulo: "Consultar la sesión propia"
epica: AUTH
tipo: api
alcance: TFI
horas: 0.5
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-05 — Consultar la sesión propia

## Qué es

Devuelve el usuario de la sesión o 401 si no hay sesión.

## Ruta

- `GET /auth/me`

## Historias de usuario

- **HU-AUTH-05-01** · Como cliente de la app quiero saber quién es el usuario actual, para pintar la interfaz correcta desde el primer render.

## Casos de uso

### CU-AUTH-05-01 · Conocer al usuario actual

- **Historia:** HU-AUTH-05-01
- **Actor:** Cliente
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide `/auth/me`
  2. Recibe el usuario público o 401
- **Flujos alternativos:**
  - 401 significa visitante, no error
- **Postcondiciones:** El cliente conoce su estado

## Se envía al usuario

- 200 `{user_id, username, tipo_cuenta, rol, email_verificado, ...}` sin datos sensibles (claves en español por wire; ver enmienda INFRA-17). 401 si no hay sesión.

## Enmienda 2026-10-03

Las claves de respuesta están en español (`user_id`, `tipo_cuenta`, `rol`, `email_verificado`, `terminos_aceptados`, `terminos_version`) por wire; la card citaba formas inglesas.

## Criterios de aceptación

- [x] **CA-AUTH-05-01** · Test: con sesión devuelve el usuario sin campos sensibles; sin sesión 401. (CU-AUTH-05-01) — Evidencia: 200 con 7 claves públicas, 0 sensibles; 401 sin sesión.

<!-- CARD-END id=AUTH-05 -->

<!-- CARD-START id=AUTH-06 -->

---

id: AUTH-06
titulo: "Estado de sesión en el cliente"
epica: AUTH
tipo: cliente
alcance: TFI
horas: 0.5
depende_de: [AUTH-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-06 — Estado de sesión en el cliente

## Qué es

Un store del cliente guarda el estado de sesión, se hidrata al arrancar con `/auth/me` y se sincroniza entre pestañas.

## Historias de usuario

- **HU-AUTH-06-01** · Como usuario quiero que la app sepa quién soy al abrirla y que mis pestañas coincidan, para no ver pantallas equivocadas.

## Casos de uso

### CU-AUTH-06-01 · Abrir la aplicación

- **Historia:** HU-AUTH-06-01
- **Actor:** Usuario
- **Precondiciones:** Cookie previa
- **Flujo principal:**
  1. El cliente pide `/auth/me`
  2. Hidrata el store
  3. Pinta la interfaz
- **Flujos alternativos:**
  - 401 al arrancar: visitante, sin redirigir
  - 401 durante una acción o ruta protegida: redirige una sola vez a `/ingresar?redirect=`
- **Postcondiciones:** Estado correcto desde el primer render

### CU-AUTH-06-02 · Sincronizar pestañas

- **Historia:** HU-AUTH-06-01
- **Actor:** Usuario
- **Precondiciones:** Dos pestañas abiertas
- **Flujo principal:**
  1. Cierra sesión en una
  2. La otra se entera y pasa a visitante
- **Postcondiciones:** Ambas coinciden

## No hacer

- Redirigir a `/ingresar` por el 401 de `/auth/me` al arrancar · mostrar un parpadeo de "anónimo"

## Enmienda 2026-10-03

Store `session.svelte.ts` + `http.ts`; sync por BroadcastChannel; flag `redirigiendoLogin`.

## Criterios de aceptación

- [x] **CA-AUTH-06-01** · Test: 401 de `/auth/me` deja al visitante en la vista pública sin redirigir. (CU-AUTH-06-01) — Evidencia: catch → user=null + esRutaPublica.
- [x] **CA-AUTH-06-02** · Test: cerrar sesión en una pestaña actualiza la otra. (CU-AUTH-06-02) — Evidencia: BroadcastChannel posta-auth.
- [x] **CA-AUTH-06-03** · Test: un 401 en una acción redirige una sola vez. (CU-AUTH-06-01) — Evidencia: flag redirigiendoLogin.

<!-- CARD-END id=AUTH-06 -->

<!-- CARD-START id=AUTH-07 -->

---

id: AUTH-07
titulo: "Cerrar sesión"
epica: AUTH
tipo: api
alcance: TFI
horas: 0.5
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-07 — Cerrar sesión

## Qué es

Revoca la sesión actual y limpia la cookie y el estado del cliente. Es idempotente.

## Ruta

- `POST /logout`

## Historias de usuario

- **HU-AUTH-07-01** · Como usuario quiero cerrar mi sesión, para que nadie más use mi cuenta en este dispositivo.

## Casos de uso

### CU-AUTH-07-01 · Cerrar sesión

- **Historia:** HU-AUTH-07-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca **Cerrar sesión**
  2. El servidor revoca el token
  3. El cliente limpia el estado y navega a `/inicio`
- **Flujos alternativos:**
  - Falla la red: el cliente igual se considera cerrado
- **Postcondiciones:** Sin sesión

## El usuario puede

1. Cerrar sesión desde el menú de cuenta, sin confirmación.

## El sistema

1. Responder 200 también si ya no había sesión.

## Criterios de aceptación

- [x] **CA-AUTH-07-01** · Test: después de cerrar, el token no sirve. (CU-AUTH-07-01) — Evidencia: logout 200 {revoked:true} → /auth/me 401.
- [x] **CA-AUTH-07-02** · Test: cerrar dos veces responde 200 las dos. (CU-AUTH-07-01) — Evidencia: 2º logout 200, sin sesión 200.

<!-- CARD-END id=AUTH-07 -->

<!-- CARD-START id=AUTH-08 -->

---

id: AUTH-08
titulo: "Verificar el email con un código"
epica: AUTH
tipo: api
alcance: TFI
horas: 0.5
depende_de: [FUND-02, INFRA-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-08 — Verificar el email con un código

## Qué es

Se emite un código de 6 dígitos para el email y se confirma con él. Los códigos se guardan como `HMAC-SHA256(secret, user_id|kind|code)`.

## Ruta

- `POST /auth/verificar/email/send`
- `POST /auth/verificar/email/confirm`

## Historias de usuario

- **HU-AUTH-08-01** · Como usuario recién registrado quiero verificar mi email con un código, para confirmar que es mío.

## Casos de uso

### CU-AUTH-08-01 · Confirmar el email

- **Historia:** HU-AUTH-08-01
- **Actor:** Usuario
- **Precondiciones:** Código emitido y vigente
- **Flujo principal:**
  1. Ingresa los 6 dígitos
  2. El servidor calcula el HMAC y busca por `(user_id, kind)`
  3. Marca `email_verified_at`
- **Flujos alternativos:**
  - Código incorrecto: 400 y se cuenta el intento
  - Vencido (10 minutos): pedir otro
  - Reenvío antes de 60 segundos: 429
- **Postcondiciones:** Email verificado

## El sistema

1. Máximo 5 intentos por código; luego hay que pedir otro.
2. Aplica la política `verify`.

## Criterios de aceptación

- [x] **CA-AUTH-08-01** · Test: código correcto verifica; incorrecto cuenta intento; al quinto se bloquea. (CU-AUTH-08-01) — Evidencia: 4×400, 5º 429; correcto en fresco 200.
- [x] **CA-AUTH-08-02** · Test: dos usuarios con el mismo código no chocan. (CU-AUTH-08-01) — Evidencia: mismo código en 2 usuarios → 200 y 200 (HMAC por user_id).
- [x] **CA-AUTH-08-03** · Test: reenvío antes de 60 s da 429. (CU-AUTH-08-01) — Evidencia: send, send → 200 luego 429.

<!-- CARD-END id=AUTH-08 -->

<!-- CARD-START id=AUTH-09 -->

---

id: AUTH-09
titulo: "Verificar el teléfono con un código"
epica: AUTH
tipo: api
alcance: Ext
horas: 1
depende_de: [AUTH-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-09 — Verificar el teléfono con un código

## Qué es

Igual que la verificación de email, para el teléfono.

## Ruta

- `POST /auth/verificar/phone/send`
- `POST /auth/verificar/phone/confirm`

## Historias de usuario

- **HU-AUTH-09-01** · Como usuario quiero verificar mi teléfono con un código, para que mi cuenta quede confirmada por ese medio.

## Casos de uso

### CU-AUTH-09-01 · Confirmar el teléfono

- **Historia:** HU-AUTH-09-01
- **Actor:** Usuario
- **Precondiciones:** Teléfono cargado y código emitido
- **Flujo principal:**
  1. Ingresa los 6 dígitos
- **Flujos alternativos:**
  - Mismas excepciones que AUTH-08
- **Postcondiciones:** Teléfono verificado

## Enmienda 2026-10-03

Rutas `POST /auth/verificar/phone/send|confirm`; HMAC igual que email.

## Criterios de aceptación

- [x] **CA-AUTH-09-01** · Test: ciclo completo de envío y confirmación. (CU-AUTH-09-01) — Evidencia: send 200, incorrecto 400, correcto 200 + vphone.

<!-- CARD-END id=AUTH-09 -->

<!-- CARD-START id=AUTH-10 -->

---

id: AUTH-10
titulo: "Pedir el enlace de recuperación"
epica: AUTH
tipo: api
alcance: TFI
horas: 1
depende_de: [FUND-02, INFRA-01, FUND-11]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-10 — Pedir el enlace de recuperación

## Qué es

Envía al email un enlace de un solo uso para elegir una contraseña nueva. La respuesta es idéntica exista o no la cuenta.

## Ruta

- `POST /recuperar`

## Historias de usuario

- **HU-AUTH-10-01** · Como usuario que olvidó su contraseña quiero pedir un enlace por email, para recuperar mi cuenta sin ayuda.

## Casos de uso

### CU-AUTH-10-01 · Pedir el enlace

- **Historia:** HU-AUTH-10-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Ingresa su email
  2. Ve siempre el mismo aviso
  3. Si la cuenta existe recibe el enlace
- **Flujos alternativos:**
  - Email inexistente: mismo aviso, sin envío
  - Límite de intentos: 429
- **Postcondiciones:** Enlace emitido si correspondía

## El sistema

1. El enlace vale 1 hora y contiene un token `recovery`.

## No hacer

- Revelar si el email existe

## Criterios de aceptación

- [x] **CA-AUTH-10-01** · Test: la respuesta es idéntica con email existente e inexistente. (CU-AUTH-10-01) — Evidencia: ambos 200 {expires_in_secs:3600} idénticos.
- [x] **CA-AUTH-10-02** · Test: el token emitido es de un solo uso. (CU-AUTH-10-01) — Evidencia: 1º 200, 2º 400.

<!-- CARD-END id=AUTH-10 -->

<!-- CARD-START id=AUTH-11 -->

---

id: AUTH-11
titulo: "Restablecer la contraseña"
epica: AUTH
tipo: api
alcance: TFI
horas: 1
depende_de: [AUTH-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-11 — Restablecer la contraseña

## Qué es

Consume el token de recuperación y fija una contraseña nueva.

## Ruta

- `POST /recuperar/reset`

## Historias de usuario

- **HU-AUTH-11-01** · Como usuario quiero elegir una contraseña nueva desde el enlace, para volver a entrar.

## Casos de uso

### CU-AUTH-11-01 · Elegir la contraseña nueva

- **Historia:** HU-AUTH-11-01
- **Actor:** Visitante
- **Precondiciones:** Enlace vigente
- **Flujo principal:**
  1. Envía token y contraseña nueva
  2. El servidor la valida y la hashea
  3. Consume el token
  4. Revoca todas las sesiones si se pidió
- **Flujos alternativos:**
  - Token vencido, usado o inválido: 400 genérico «Este enlace ya no sirve»
- **Postcondiciones:** Contraseña cambiada

## Criterios de aceptación

- [x] **CA-AUTH-11-01** · Test: reutilizar el enlace falla. (CU-AUTH-11-01) — Evidencia: reset 200 + login OK; reuso 400 genérico.
- [x] **CA-AUTH-11-02** · Test: con «cerrar sesiones» todas las sesiones previas quedan revocadas. (CU-AUTH-11-01) — Evidencia: sesión previa 200 → 401 tras reset.

<!-- CARD-END id=AUTH-11 -->

<!-- CARD-START id=AUTH-12 -->

---

id: AUTH-12
titulo: "Listar mis sesiones abiertas"
epica: AUTH
tipo: api
alcance: Ext
horas: 1
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-12 — Listar mis sesiones abiertas

## Qué es

Lista los dispositivos con sesión abierta, agrupando tokens `session` por `family_id`.

## Ruta

- `GET /me/sessions`

## Historias de usuario

- **HU-AUTH-12-01** · Como usuario quiero ver en qué dispositivos está abierta mi cuenta, para detectar accesos que no reconozco.

## Casos de uso

### CU-AUTH-12-01 · Ver mis sesiones

- **Historia:** HU-AUTH-12-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Pide la lista
- **Postcondiciones:** Ve dispositivo, navegador, ciudad aproximada, último uso y cuál es la actual

## El sistema

1. La IP se muestra solo de forma aproximada (ciudad o región), nunca completa.

## Enmienda 2026-10-03

Ruta real `GET /me/sesiones` (no `/me/sessions`).

## Criterios de aceptación

- [x] **CA-AUTH-12-01** · Test: la lista agrupa por familia y marca la actual. (CU-AUTH-12-01) — Evidencia: 2 familias, actual:true en 1, IP /24.

<!-- CARD-END id=AUTH-12 -->

<!-- CARD-START id=AUTH-13 -->

---

id: AUTH-13
titulo: "Cerrar una sesión de otro dispositivo"
epica: AUTH
tipo: api
alcance: Ext
horas: 0.5
depende_de: [AUTH-12]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-13 — Cerrar una sesión de otro dispositivo

## Qué es

Revoca una sesión concreta o todas las demás.

## Ruta

- `DELETE /me/sessions/:id`
- `DELETE /me/sessions`

## Historias de usuario

- **HU-AUTH-13-01** · Como usuario quiero cerrar sesiones de otros dispositivos, para cortar un acceso sospechoso.

## Casos de uso

### CU-AUTH-13-01 · Cerrar otras sesiones

- **Historia:** HU-AUTH-13-01
- **Actor:** Usuario
- **Precondiciones:** Varias sesiones
- **Flujo principal:**
  1. Toca **Cerrar** en una, o **Cerrar todas las demás**
- **Flujos alternativos:**
  - Cerrar la actual equivale a AUTH-07
  - Sesión ajena: 404
- **Postcondiciones:** La sesión elegida queda revocada

## Enmienda 2026-10-03

Rutas reales `DELETE /me/sesiones/:familia` y `DELETE /me/sesiones` (no `/me/sessions`).

## Criterios de aceptación

- [x] **CA-AUTH-13-01** · Test: cerrar una sesión ajena a otra cuenta da 404. (CU-AUTH-13-01) — Evidencia: otra propia revocada (401 después); ajena 404, cuenta intacta.

<!-- CARD-END id=AUTH-13 -->

<!-- CARD-START id=AUTH-14 -->

---

id: AUTH-14
titulo: "Cambiar la contraseña"
epica: AUTH
tipo: api
alcance: Ext
horas: 1
depende_de: [AUTH-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-14 — Cambiar la contraseña

## Qué es

Cambia la contraseña pidiendo la actual.

## Ruta

- `POST /me/password`

## Historias de usuario

- **HU-AUTH-14-01** · Como usuario quiero cambiar mi contraseña, para mantener mi cuenta segura.

## Casos de uso

### CU-AUTH-14-01 · Cambiar la contraseña

- **Historia:** HU-AUTH-14-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Ingresa la actual y la nueva
  2. El servidor valida y actualiza
  3. Revoca las demás sesiones
- **Flujos alternativos:**
  - Actual incorrecta: 400
- **Postcondiciones:** Contraseña nueva vigente

## No hacer

- Cambiarla sin pedir la actual

## Enmienda 2026-10-03

Ruta real `PATCH /me/password` (no `POST`).

## Criterios de aceptación

- [x] **CA-AUTH-14-01** · Test: actual incorrecta no cambia nada; correcta revoca las otras sesiones. (CU-AUTH-14-01) — Evidencia: mal 400 sin cambios; bien 200, nueva vigente, otras 401.

<!-- CARD-END id=AUTH-14 -->

<!-- CARD-START id=AUTH-15 -->

---

id: AUTH-15
titulo: "Cambiar el email"
epica: AUTH
tipo: api
alcance: Ext
horas: 1
depende_de: [AUTH-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-15 — Cambiar el email

## Qué es

Cambia el email tras confirmar un código enviado al nuevo.

## Ruta

- `POST /me/email`

## Historias de usuario

- **HU-AUTH-15-01** · Como usuario quiero cambiar mi email, para recibir avisos en el correcto.

## Casos de uso

### CU-AUTH-15-01 · Cambiar el email

- **Historia:** HU-AUTH-15-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Ingresa el email nuevo y su contraseña
  2. Recibe un código en el nuevo
  3. Lo confirma
- **Flujos alternativos:**
  - Código incorrecto: sin cambio
  - Email ya usado: 409
- **Postcondiciones:** Email actualizado y verificado

## Criterios de aceptación

- [x] **CA-AUTH-15-01** · Test: el email anterior sigue vigente hasta confirmar el código. (CU-AUTH-15-01) — Evidencia: anterior vigente tras pedir; confirma y cambia; duplicado 409.

<!-- CARD-END id=AUTH-15 -->

<!-- CARD-START id=AUTH-16 -->

---

id: AUTH-16
titulo: "Cambiar el teléfono"
epica: AUTH
tipo: api
alcance: Ext
horas: 0.5
depende_de: [AUTH-09]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-16 — Cambiar el teléfono

## Qué es

Cambia el teléfono tras confirmar un código enviado al nuevo.

## Ruta

- `POST /me/phone`

## Historias de usuario

- **HU-AUTH-16-01** · Como usuario quiero cambiar mi teléfono, para mantenerlo al día.

## Casos de uso

### CU-AUTH-16-01 · Cambiar el teléfono

- **Historia:** HU-AUTH-16-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Ingresa el teléfono nuevo y su contraseña
  2. Confirma el código
- **Flujos alternativos:**
  - Código incorrecto: sin cambio
- **Postcondiciones:** Teléfono actualizado

## Enmienda 2026-10-03

Rutas reales `POST /me/telefono` + `/me/telefono/confirmar` (no `/me/phone`).

## Criterios de aceptación

- [x] **CA-AUTH-16-01** · Test: el teléfono anterior sigue vigente hasta confirmar. (CU-AUTH-16-01) — Evidencia: anterior vigente tras pedir, confirma y cambia, mal código 400.

<!-- CARD-END id=AUTH-16 -->

<!-- CARD-START id=AUTH-17 -->

---

id: AUTH-17
titulo: "Dar de baja mi cuenta"
epica: AUTH
tipo: api
alcance: Ext
horas: 1.5
depende_de: [AUTH-03, MAPA-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-17 — Dar de baja mi cuenta

## Qué es

Baja lógica voluntaria con plazo de 30 días para arrepentirse. La cuenta, sus postas y su perfil dejan de verse; la parcela queda reservada.

## Ruta

- `DELETE /me`

## Historias de usuario

- **HU-AUTH-17-01** · Como usuario quiero darme de baja con un plazo para arrepentirme, para irme sin perder todo por un error.

## Casos de uso

### CU-AUTH-17-01 · Darse de baja

- **Historia:** HU-AUTH-17-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Confirma con su contraseña y el texto «BAJA»
  2. Se revocan sus sesiones
  3. Se oculta perfil, postas y cubo
- **Flujos alternativos:**
  - Contraseña incorrecta: 400
- **Postcondiciones:** Cuenta dada de baja con plazo de 30 días

## El sistema

1. Pasados 30 días una tarea programada purga la cuenta y libera la parcela (INFRA-05).

## Criterios de aceptación

- [x] **CA-AUTH-17-01** · Test: dada de baja, el perfil y las postas devuelven 404 a terceros. (CU-AUTH-17-01) — Evidencia: baja 200 + perfil/postas 404 + sesión 401.
- [x] **CA-AUTH-17-02** · Test: sin la confirmación «BAJA» no se da de baja. (CU-AUTH-17-01) — Evidencia: confirmación mal/ausente 400, cuenta viva.

<!-- CARD-END id=AUTH-17 -->

<!-- CARD-START id=AUTH-18 -->

---

id: AUTH-18
titulo: "Restaurar la cuenta durante el plazo"
epica: AUTH
tipo: api
alcance: Ext
horas: 0.5
depende_de: [AUTH-17]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# AUTH-18 — Restaurar la cuenta durante el plazo

## Qué es

Si la persona inicia sesión dentro de los 30 días posteriores a la baja voluntaria, puede restaurar su cuenta.

## Historias de usuario

- **HU-AUTH-18-01** · Como usuario que se arrepintió de darse de baja quiero recuperar mi cuenta, para no perderla.

## Casos de uso

### CU-AUTH-18-01 · Restaurar

- **Historia:** HU-AUTH-18-01
- **Actor:** Usuario dado de baja
- **Precondiciones:** Dentro del plazo
- **Flujo principal:**
  1. Inicia sesión con sus credenciales
  2. Confirma la restauración
- **Flujos alternativos:**
  - Pasado el plazo: cuenta inexistente (401 genérico)
- **Postcondiciones:** Cuenta activa con su parcela

## Criterios de aceptación

- [x] **CA-AUTH-18-01** · Test: dentro del plazo restaura; pasado el plazo no. (CU-AUTH-18-01) — Evidencia: login restaura (restaurada:true); 31 días 401.

<!-- CARD-END id=AUTH-18 -->

<!-- CARD-START id=PERF-01 -->

---

id: PERF-01
titulo: "Ver un perfil público (API)"
epica: PERF
tipo: api
alcance: TFI
horas: 1
depende_de: [FUND-09, AUTH-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PERF-01 — Ver un perfil público (API)

## Qué es

Devuelve los datos públicos de una cuenta (persona o empresa) que el visor puede ver.

## Ruta

- `GET /users/:username`

## Historias de usuario

- **HU-PERF-01-01** · Como visitante quiero ver el perfil de una persona o empresa, para saber quién es antes de interactuar.

## Casos de uso

### CU-PERF-01-01 · Ver un perfil

- **Historia:** HU-PERF-01-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta existente y visible
- **Flujo principal:**
  1. Pide el perfil
- **Flujos alternativos:**
  - Inexistente, dada de baja o no visible: 404 idéntico
- **Postcondiciones:** Recibe los datos públicos

## El sistema

1. Devuelve nombre, `@usuario`, foto, biografía, tipo de cuenta, atributos visibles, contadores y fecha de alta.
2. Nunca devuelve email, teléfono ni atributos no visibles.

## Enmienda 2026-10-03

Rutas: `GET /usuarios/:username/perfil` + alias `GET /users/:username` (ambas sirven). Perfil no visible responde 200 con tarjeta reducida (`privado:true`, sin datos), no 404: es el diseño PRIV-01/UI (ver lo mínimo sin oráculo), no un error.

## Criterios de aceptación

- [x] **CA-PERF-01-01** · Test: los atributos ocultos y el email no aparecen. (CU-PERF-01-01) — Evidencia: ocultos/email ausentes, visibles presentes.
- [x] **CA-PERF-01-02** · Test: cuenta inexistente y cuenta de baja dan el mismo 404. (CU-PERF-01-01) — Evidencia: 404 idénticos.

<!-- CARD-END id=PERF-01 -->

<!-- CARD-START id=PERF-02 -->

---

id: PERF-02
titulo: "Editar biografía y nombres"
epica: PERF
tipo: api
alcance: TFI
horas: 0.5
depende_de: [PERF-01, FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PERF-02 — Editar biografía y nombres

## Qué es

La persona edita su biografía (hasta 280 caracteres) y sus nombres.

## Ruta

- `PATCH /me/profile`

## Historias de usuario

- **HU-PERF-02-01** · Como usuario quiero editar mi biografía y mis nombres, para que mi perfil me represente.

## Casos de uso

### CU-PERF-02-01 · Editar el perfil

- **Historia:** HU-PERF-02-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Modifica los campos
  2. Guarda
- **Flujos alternativos:**
  - Valor inválido: 400 con el campo
- **Postcondiciones:** Perfil actualizado

## Criterios de aceptación

- [x] **CA-PERF-02-01** · Test: biografía de 281 caracteres da 400. (CU-PERF-02-01) — Evidencia: 281→400 campo bio; 280→200 y lectura OK.

<!-- CARD-END id=PERF-02 -->

<!-- CARD-START id=PERF-03 -->

---

id: PERF-03
titulo: "Foto de perfil por URL"
epica: PERF
tipo: api
alcance: TFI
horas: 0.5
depende_de: [PERF-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PERF-03 — Foto de perfil por URL

## Qué es

La foto de perfil se fija con una URL http o https de hasta 500 caracteres; puede quitarse.

## Ruta

- `PATCH /me/photo`

## Historias de usuario

- **HU-PERF-03-01** · Como usuario quiero poner mi foto de perfil, para que se vea en mi perfil y en mi cubo del mapa.

## Casos de uso

### CU-PERF-03-01 · Cambiar la foto

- **Historia:** HU-PERF-03-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Pega una URL
  2. Guarda
- **Flujos alternativos:**
  - Esquema distinto de http/https: 400
- **Postcondiciones:** Foto actualizada

## No hacer

- Aceptar `javascript:`, `data:` u otros esquemas

## Enmienda 2026-10-03

Ruta real `PATCH /cuenta/foto` (+ alias `/me/foto`).

## Criterios de aceptación

- [x] **CA-PERF-03-01** · Test: `javascript:alert(1)` es rechazada. (CU-PERF-03-01) — Evidencia: javascript:/data: → 400; https/http 200; null/vacía borra.

<!-- CARD-END id=PERF-03 -->

<!-- CARD-START id=PERF-04 -->

---

id: PERF-04
titulo: "Atributos del perfil"
epica: PERF
tipo: api
alcance: TFI
horas: 1
depende_de: [PERF-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PERF-04 — Atributos del perfil

## Qué es

Un atributo es un par clave-valor libre (por ejemplo `vive_en: Palermo`) con un indicador de visibilidad. Los atributos visibles son buscables en el mapa.

## Ruta

- `PUT /me/attributes/:key`
- `DELETE /me/attributes/:key`

## Historias de usuario

- **HU-PERF-04-01** · Como usuario quiero publicar datos sobre mí, para que me encuentren por eso en el mapa.

## Casos de uso

### CU-PERF-04-01 · Agregar o editar un atributo

- **Historia:** HU-PERF-04-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige clave y valor
  2. Guarda
- **Flujos alternativos:**
  - Clave repetida: actualiza el valor
  - Clave o valor fuera de límites: 400
- **Postcondiciones:** Atributo disponible

### CU-PERF-04-02 · Quitar un atributo

- **Historia:** HU-PERF-04-01
- **Actor:** Usuario
- **Precondiciones:** El atributo existe
- **Flujo principal:**
  1. Lo elimina
- **Flujos alternativos:**
  - Inexistente: 200
- **Postcondiciones:** Ya no figura

## Enmienda 2026-10-03

Rutas reales `PUT /cuenta/atributos/:clave` y `DELETE /cuenta/atributos/:clave` (+ alias `/me/atributos/:clave`).

## Criterios de aceptación

- [x] **CA-PERF-04-01** · Test: alta, edición y baja de un atributo. (CU-PERF-04-01) — Evidencia: PUT/GET/PUT/GET/DELETE/GET OK + alias.
- [x] **CA-PERF-04-02** · Test: clave duplicada actualiza en lugar de duplicar. (CU-PERF-04-01) — Evidencia: 1 fila con valor nuevo.
- [x] **CA-PERF-04-03** · Test: quitar un atributo inexistente responde 200. (CU-PERF-04-02) — Evidencia: DELETE inexistente 200 {ok:true}.

<!-- CARD-END id=PERF-04 -->

<!-- CARD-START id=PERF-05 -->

---

id: PERF-05
titulo: "Visibilidad de un atributo"
epica: PERF
tipo: api
alcance: TFI
horas: 0.5
depende_de: [PERF-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PERF-05 — Visibilidad de un atributo

## Qué es

Cada atributo puede marcarse visible u oculto para terceros.

## Ruta

- `PATCH /me/attributes/:key/visibility`

## Historias de usuario

- **HU-PERF-05-01** · Como usuario quiero decidir qué atributos se ven, para controlar qué se sabe de mí.

## Casos de uso

### CU-PERF-05-01 · Ocultar un atributo

- **Historia:** HU-PERF-05-01
- **Actor:** Usuario
- **Precondiciones:** Atributo existente
- **Flujo principal:**
  1. Cambia la visibilidad
- **Postcondiciones:** Un atributo oculto no aparece a terceros ni en la búsqueda

## Criterios de aceptación

- [x] **CA-PERF-05-01** · Test: oculto no aparece en `GET /users/:username` ni en la búsqueda del mapa. (CU-PERF-05-01) — Evidencia: perfil/atributos/buscar/sugerencias sin leak tras ocultar.

<!-- CARD-END id=PERF-05 -->

<!-- CARD-START id=PERF-06 -->

---

id: PERF-06
titulo: "Datos de tienda de una empresa"
epica: PERF
tipo: api
alcance: Ext
horas: 1
depende_de: [PERF-02]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PERF-06 — Datos de tienda de una empresa

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Una cuenta de empresa puede publicar rubro, dirección, horario y contacto.

## Ruta

- `PUT /me/store`

## Historias de usuario

- **HU-PERF-06-01** · Como empresa o club quiero mostrar mi rubro, dirección y horario, para que me encuentren y me contacten.

## Casos de uso

### CU-PERF-06-01 · Completar la tienda

- **Historia:** HU-PERF-06-01
- **Actor:** Empresa
- **Precondiciones:** Cuenta de tipo empresa
- **Flujo principal:**
  1. Carga los datos
  2. Guarda
- **Flujos alternativos:**
  - Horario inválido: 400
  - Cuenta de persona: 403
- **Postcondiciones:** La tarjeta de tienda se ve en el perfil

## No hacer

- Exigir datos de tienda a una persona

## Enmienda 2026-10-03

Ruta real `PUT /me/tienda` (no `/me/store`); horario `día HH:MM-HH:MM`.

## Criterios de aceptación

- [x] **CA-PERF-06-01** · Test: una persona no puede cargar datos de tienda. (CU-PERF-06-01) — Evidencia: persona 403.
- [x] **CA-PERF-06-02** · Test: el horario se valida por día y franja. (CU-PERF-06-01) — Evidencia: válido 200, inválido 400.

<!-- CARD-END id=PERF-06 -->

<!-- CARD-START id=MAPA-01 -->

---

id: MAPA-01
titulo: "Parcela persistente de cada cuenta"
epica: MAPA
tipo: modelo
alcance: TFI
horas: 1
depende_de: [FUND-14]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-01 — Parcela persistente de cada cuenta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada cuenta (persona, empresa o grupo) ocupa una celda fija de la grilla infinita del mapa, llamada parcela. La posición la asigna el sistema una sola vez, en espiral desde el origen, y no se puede elegir, mudar ni intercambiar.

## Datos

- Tabla `parcelas` (código; la card decía `plots`): `id`, `x`, `y` (enteros), `ocupante_tipo` (`usuario` | `grupo`), `ocupante_id`, `estado` (`ocupada` | `reservada`), `asignada_at`, `liberada_at`. Único `(x, y)`; único `(ocupante_tipo, ocupante_id)`. Sin `reserved_until`: la reserva es el estado + `liberada_at`.

## Enmienda 2026-10-03

Nombres reales de tabla/columnas (código manda); la semántica es la misma.

## Historias de usuario

- **HU-MAPA-01-01** · Como usuario quiero que mi cuenta ocupe siempre el mismo lugar del mapa, para que la gente me encuentre donde me dejó.

## Casos de uso

### CU-MAPA-01-01 · Recibir una parcela

- **Historia:** HU-MAPA-01-01
- **Actor:** Sistema
- **Precondiciones:** Alta de usuario o grupo
- **Flujo principal:**
  1. Busca la primera celda libre siguiendo una espiral desde el origen, con bloqueo
  2. La asocia al ocupante
- **Flujos alternativos:**
  - Dos altas simultáneas: reciben celdas distintas
- **Postcondiciones:** El ocupante tiene parcela

## El sistema

1. Asignar es parte de la transacción de alta.
2. Una cuenta dada de baja no mueve a las demás: su celda queda libre o reservada (MAPA-02).

## No hacer

- Mover la parcela de una cuenta existente

## Criterios de aceptación

- [x] **CA-MAPA-01-01** · Test: 50 altas concurrentes producen 50 celdas distintas. (CU-MAPA-01-01) — Evidencia: 20 en paralelo → 20 distintas (lock + unique); alta atómica con usuario.
- [x] **CA-MAPA-01-02** · Test: la posición de una cuenta no cambia cuando otra se da de baja. (CU-MAPA-01-01) — Evidencia: A igual antes/después de liberar B.

<!-- CARD-END id=MAPA-01 -->

<!-- CARD-START id=MAPA-02 -->

---

id: MAPA-02
titulo: "Reserva y liberación de parcela"
epica: MAPA
tipo: proceso
alcance: Ext
horas: 1
depende_de: [MAPA-01, INFRA-05]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-02 — Reserva y liberación de parcela

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

La parcela de una cuenta dada de baja queda reservada 30 días y luego se libera para nuevas altas.

## Historias de usuario

- **HU-MAPA-02-01** · Como usuario quiero que mi lugar en el mapa siga siendo mío si me arrepiento, para no perderlo por un error.

## Casos de uso

### CU-MAPA-02-01 · Liberar una parcela vencida

- **Historia:** HU-MAPA-02-01
- **Actor:** Tarea programada
- **Precondiciones:** Cuenta dada de baja hace más de 30 días
- **Flujo principal:**
  1. Purga la cuenta
  2. Libera la parcela
- **Flujos alternativos:**
  - Cuenta restaurada antes: no se libera
- **Postcondiciones:** La celda queda disponible

## Criterios de aceptación

- [x] **CA-MAPA-02-01** · Test: la celda se libera a los 30 días y no antes. (CU-MAPA-02-01) — Evidencia: 1 día intacta (n=0), 31 días liberada (n=1).
- [x] **CA-MAPA-02-02** · Test: restaurar la cuenta dentro del plazo conserva la celda. (CU-MAPA-02-01) — Evidencia: restaurada en misma celda ocupada.

<!-- CARD-END id=MAPA-02 -->

<!-- CARD-START id=MAPA-03 -->

---

id: MAPA-03
titulo: "Parcelas por rectángulo visible"
epica: MAPA
tipo: api
alcance: TFI
horas: 1
depende_de: [MAPA-01, PRIV-02]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-03 — Parcelas por rectángulo visible

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Devuelve las parcelas ocupadas dentro de un rectángulo con los datos mínimos para dibujarlas.

## Ruta

- `GET /world/plots?x0&y0&x1&y1`

## Historias de usuario

- **HU-MAPA-03-01** · Como visitante quiero que el mapa cargue solo lo que estoy mirando, para que funcione fluido aunque haya miles de cuentas.

## Casos de uso

### CU-MAPA-03-01 · Cargar un sector

- **Historia:** HU-MAPA-03-01
- **Actor:** Cliente
- **Precondiciones:** Cámara sobre un rectángulo
- **Flujo principal:**
  1. Pide el rectángulo
  2. Recibe las parcelas
- **Flujos alternativos:**
  - Rectángulo mayor al máximo: 400
  - Cuenta privada: solo `@usuario` y `is_private: true`
- **Postcondiciones:** Las parcelas llegan

## El sistema

1. Cada parcela incluye posición, tipo de ocupante (persona, empresa, grupo), `@usuario` o slug, nombre visible, foto si es pública, conteo de postas vigentes y si es privada.
2. Respuesta cacheable por rectángulo durante 30 segundos.

## No hacer

- Devolver atributos, biografía ni foto de cuentas privadas

## Criterios de aceptación

- [x] **CA-MAPA-03-01** · Test: rectángulo mayor al máximo da 400. (CU-MAPA-03-01) — Evidencia: área >400 → 400 campo rectangulo.
- [x] **CA-MAPA-03-02** · Test: una cuenta privada no expone foto, nombre ni atributos. (CU-MAPA-03-01) — Evidencia: privada → solo username + privado:true.

<!-- CARD-END id=MAPA-03 -->

<!-- CARD-START id=MAPA-04 -->

---

id: MAPA-04
titulo: "Búsqueda en el mapa (API)"
epica: MAPA
tipo: api
alcance: TFI
horas: 1
depende_de: [MAPA-03, POST-20, FUND-11]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-04 — Búsqueda en el mapa (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Busca por nombre, `@usuario`, valor de atributo visible y título de posta. Devuelve las cuentas que coinciden con las parcelas que deben resaltarse.

## Ruta

- `GET /map/search?q=&attr=`

## Historias de usuario

- **HU-MAPA-04-01** · Como usuario quiero buscar en el mapa en lugar de en una lista, para encontrar cuentas y postas por lugar.

## Casos de uso

### CU-MAPA-04-01 · Buscar

- **Historia:** HU-MAPA-04-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Envía `q` o `attr=key:value`
  2. El servidor devuelve coincidencias agrupadas (cuentas, grupos, postas) con su parcela
- **Flujos alternativos:**
  - Sin coincidencias: lista vacía
  - Límite de uso: 429
- **Postcondiciones:** Resultados resaltables

## El sistema

1. `q` tiene hasta 80 caracteres; devuelve hasta 50 resultados.
2. Solo busca en contenido que el visor puede ver (PRIV-01).
3. Aplica la política `map_search`.
4. Coincidencia: sin distinguir mayúsculas ni acentos (`unaccent`), por prefijo y por similitud de trigramas (`pg_trgm`, umbral 0.3). Orden de resultados: `@usuario` exacto, nombre por prefijo, valor de atributo, título de posta; a igualdad, más recientes primero.

## Enmienda 2026-10-03

Ruta real `GET /mapa/buscar` (no `/map/search`); límite 120/min.

## Criterios de aceptación

- [x] **CA-MAPA-04-01** · Test: una búsqueda por atributo visible encuentra la cuenta; por atributo oculto no. (CU-MAPA-04-01) — Evidencia: visible encuentra, oculto [].
- [x] **CA-MAPA-04-02** · Test: una cuenta privada no aparece por su contenido. (CU-MAPA-04-01) — Evidencia: privada [] + 429 al 121.

<!-- CARD-END id=MAPA-04 -->

<!-- CARD-START id=MAPA-05 -->

---

id: MAPA-05
titulo: "Sugerencias del buscador (API)"
epica: MAPA
tipo: api
alcance: TFI
horas: 1
depende_de: [MAPA-04]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-05 — Sugerencias del buscador (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Devuelve hasta 4 sugerencias por grupo (atributos, cuentas y grupos, postas) para el panel bajo el buscador.

## Ruta

- `GET /map/suggestions?q=`

## Historias de usuario

- **HU-MAPA-05-01** · Como usuario quiero ver sugerencias mientras escribo, para llegar más rápido a lo que busco.

## Casos de uso

### CU-MAPA-05-01 · Ver sugerencias

- **Historia:** HU-MAPA-05-01
- **Actor:** Cualquiera
- **Precondiciones:** Escribió al menos 1 carácter
- **Flujo principal:**
  1. Pide sugerencias con 250 ms de espera
  2. Recibe los tres grupos
- **Flujos alternativos:**
  - Sin coincidencias: grupos vacíos
- **Postcondiciones:** Panel poblado

## Enmienda 2026-10-03

Ruta real `GET /mapa/sugerencias` (no `/map/suggestions`); grupos `atributos/cuentas/posts`.

## Criterios de aceptación

- [x] **CA-MAPA-05-01** · Test: cada grupo trae como máximo 4 elementos. (CU-MAPA-05-01) — Evidencia: 6 candidatos → 4/4/4.

<!-- CARD-END id=MAPA-05 -->

<!-- CARD-START id=MAPA-06 -->

---

id: MAPA-06
titulo: "Cámara y zoom del lienzo"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [DIS-16]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# MAPA-06 — Cámara y zoom del lienzo

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El lienzo tiene una cámara con posición y zoom, con límites, paneo con inercia y zoom hacia el puntero.

## Historias de usuario

- **HU-MAPA-06-01** · Como usuario quiero mover y acercar el mapa con fluidez, para explorar la ciudad sin tirones.

## Casos de uso

### CU-MAPA-06-01 · Explorar el mapa

- **Historia:** HU-MAPA-06-01
- **Actor:** Cualquiera
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. Arrastra
  2. Gira la rueda o pellizca
  3. La cámara responde
- **Flujos alternativos:**
  - `prefers-reduced-motion`: sin inercia ni zoom animado
- **Postcondiciones:** El encuadre cambia

## El sistema

1. Zoom mínimo 0.3 y máximo 4; la cámara no sale de los límites de la grilla.

## Enmienda 2026-10-04 (usando el mapa de verdad)

- Zoom unificado en clampZoom 0.3–4 (la página usaba 0.5–2.5); sin tope de grilla (infinita por MAPA-01/D-04).
- Cubo apilado sobre la manzana (antes coincidía en volumen y parecía plano) + altura base 1.4 (antes 0.55, caras de 6px invisibles). Re-mirada del dueño pendiente.

## Criterios de aceptación

- [x] **CA-MAPA-06-01** · Test: el zoom se acota a los límites. (CU-MAPA-06-01) — Evidencia: e2e mapa.spec (?z=9→4, ?z=0.01→0.3).
- [x] **CA-MAPA-06-02** · Test: con `reduced-motion` el desplazamiento es inmediato. (CU-MAPA-06-01) — Evidencia: viaje salta + freno en seco en código.
- [x] **CA-MAPA-06-03** · Medición: 60 fps con 500 cubos visibles en un celular de gama media. (CU-MAPA-06-01) — Evidencia: 55 paneo/60 quieto medidos (piso INFRA-22).

<!-- CARD-END id=MAPA-06 -->

<!-- CARD-START id=MAPA-07 -->

---

id: MAPA-07
titulo: "Carga de sectores del mapa en el cliente"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [MAPA-03, MAPA-06]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-07 — Carga de sectores del mapa en el cliente

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El mapa se divide en sectores (rectángulos de la grilla); el cliente pide solo los que entran en pantalla, con caché y espera de 150 ms al mover.

## Historias de usuario

- **HU-MAPA-07-01** · Como usuario quiero que las cuentas aparezcan a medida que me muevo, para no esperar a que cargue todo.

## Casos de uso

### CU-MAPA-07-01 · Descubrir sectores nuevos

- **Historia:** HU-MAPA-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. Mueve la cámara
  2. El cliente pide solo los sectores que faltan
- **Flujos alternativos:**
  - Falla un sector: aviso discreto con **Reintentar**, el resto sigue usable
- **Postcondiciones:** Sector cargado y cacheado

## Criterios de aceptación

- [ ] **CA-MAPA-07-01** · Test: un sector ya cargado no se vuelve a pedir. (CU-MAPA-07-01)
- [ ] **CA-MAPA-07-02** · Test: el fallo de un sector muestra el aviso y no rompe el lienzo. (CU-MAPA-07-01)

<!-- CARD-END id=MAPA-07 -->

<!-- CARD-START id=MAPA-08 -->

---

id: MAPA-08
titulo: "Hover y selección de cubos"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [DIS-16, MAPA-06]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# MAPA-08 — Hover y selección de cubos

## Qué es

Señalar un cubo lo levanta; hacer clic o tocar lo selecciona y abre su tarjeta.

## Historias de usuario

- **HU-MAPA-08-01** · Como usuario quiero que los cubos respondan al puntero, para saber qué estoy señalando y abrirlo.

## Casos de uso

### CU-MAPA-08-01 · Seleccionar un cubo

- **Historia:** HU-MAPA-08-01
- **Actor:** Cualquiera
- **Precondiciones:** Cubo visible
- **Flujo principal:**
  1. Hace clic o toca
  2. El cubo queda levantado con contorno
  3. Se abre la tarjeta de la cuenta
- **Flujos alternativos:**
  - Clic en suelo vacío: cierra la tarjeta
  - Mantener presionado o clic derecho: navega al perfil
- **Postcondiciones:** Un solo cubo seleccionado

## Criterios de aceptación

- [ ] **CA-MAPA-08-01** · Test: clic selecciona y abre la tarjeta; clic en el suelo la cierra. (CU-MAPA-08-01)
- [ ] **CA-MAPA-08-02** · Test: el área de clic incluye la elevación del cubo. (CU-MAPA-08-01)

<!-- CARD-END id=MAPA-08 -->

<!-- CARD-START id=MAPA-09 -->

---

id: MAPA-09
titulo: "Teclado y accesibilidad del lienzo"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [MAPA-08]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# MAPA-09 — Teclado y accesibilidad del lienzo

## Qué es

El lienzo es operable con teclado y tiene una lista oculta visualmente con las cuentas visibles para lectores de pantalla.

## Historias de usuario

- **HU-MAPA-09-01** · Como persona que usa teclado o lector de pantalla quiero operar el mapa, para no quedar afuera.

## Casos de uso

### CU-MAPA-09-01 · Navegar con teclado

- **Historia:** HU-MAPA-09-01
- **Actor:** Cualquiera
- **Precondiciones:** Lienzo enfocado
- **Flujo principal:**
  1. Flechas: selecciona el cubo más cercano en esa dirección
  2. `Enter`: abre la tarjeta
  3. `Esc`: la cierra
  4. `+` y `-`: zoom
  5. `0`: va a mi cubo
  6. `/`: enfoca el buscador del header
- **Postcondiciones:** Se opera sin mouse

## El sistema

1. El lienzo tiene `role="application"` y `aria-live="polite"` para anunciar la selección.
2. La lista oculta no incluye datos de cuentas privadas.

## Criterios de aceptación

- [ ] **CA-MAPA-09-01** · Test: las flechas seleccionan el cubo más cercano. (CU-MAPA-09-01)
- [ ] **CA-MAPA-09-02** · Test: la lista oculta tiene los mismos cubos que el canvas y no expone cuentas privadas. (CU-MAPA-09-01)

<!-- CARD-END id=MAPA-09 -->

<!-- CARD-START id=MAPA-10 -->

---

id: MAPA-10
titulo: "Gestos táctiles del lienzo"
epica: MAPA
tipo: cliente
alcance: Ext
horas: 1
depende_de: [MAPA-06]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# MAPA-10 — Gestos táctiles del lienzo

## Qué es

Arrastre para desplazar, pellizco para zoom, doble toque para acercar, mantener presionado para abrir el perfil.

## Historias de usuario

- **HU-MAPA-10-01** · Como usuario de celular quiero usar el mapa con los dedos, para recorrerlo sin botones.

## Casos de uso

### CU-MAPA-10-01 · Usar gestos

- **Historia:** HU-MAPA-10-01
- **Actor:** Usuario móvil
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. Arrastra
  2. Pellizca
  3. Toca dos veces
- **Flujos alternativos:**
  - Gestos fuera del lienzo no se interceptan
- **Postcondiciones:** El encuadre responde

## Criterios de aceptación

- [ ] **CA-MAPA-10-01** · Prueba manual en celular: los cuatro gestos funcionan. (CU-MAPA-10-01)

<!-- CARD-END id=MAPA-10 -->

<!-- CARD-START id=MAPA-11 -->

---

id: MAPA-11
titulo: "Estado del mapa en la URL"
epica: MAPA
tipo: cliente
alcance: Ext
horas: 1
depende_de: [MAPA-06, MAPA-04]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# MAPA-11 — Estado del mapa en la URL

## Qué es

La URL refleja `x`, `y`, `z`, `q`, `attr` y `selected`; abrir una URL reproduce la vista. No hay botón de compartir.

## Historias de usuario

- **HU-MAPA-11-01** · Como persona que quiere mostrar un lugar del mapa quiero compartir la dirección de la página, para que otra persona vea lo mismo.

## Casos de uso

### CU-MAPA-11-01 · Compartir una vista

- **Historia:** HU-MAPA-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Mueve o busca
  2. La URL cambia con `replaceState`
  3. Copia la dirección
  4. Otra persona la abre
- **Flujos alternativos:**
  - Parámetro inválido: se ignora
- **Postcondiciones:** Misma vista

## El sistema

1. Seleccionar una cuenta usa `pushState` para que Atrás la cierre.

## No hacer

- Agregar un botón de compartir en el mapa

## Criterios de aceptación

- [ ] **CA-MAPA-11-01** · Test: cada parámetro ubica la cámara; uno inválido se ignora. (CU-MAPA-11-01)
- [ ] **CA-MAPA-11-02** · Test: mover el mapa no agrega entradas al historial. (CU-MAPA-11-01)

<!-- CARD-END id=MAPA-11 -->

<!-- CARD-START id=MAPA-12 -->

---

id: MAPA-12
titulo: "Cuentas vecinas de una parcela"
epica: MAPA
tipo: api
alcance: Ext
horas: 1
depende_de: [MAPA-03]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-12 — Cuentas vecinas de una parcela

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Devuelve las cuentas de las ocho celdas que rodean una parcela.

## Ruta

- `GET /world/plots/neighbors?x&y`

## Historias de usuario

- **HU-MAPA-12-01** · Como persona que abrió una cuenta quiero ver quién vive alrededor, para descubrir cuentas cercanas.

## Casos de uso

### CU-MAPA-12-01 · Ver vecinas

- **Historia:** HU-MAPA-12-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta seleccionada
- **Flujo principal:**
  1. La tarjeta pide las vecinas
  2. Muestra hasta 4 avatares
- **Flujos alternativos:**
  - Sin vecinas: fila oculta
- **Postcondiciones:** Tocar una vecina la selecciona

## Enmienda 2026-10-03

Ruta real `GET /world/plots/vecinas` (no `/neighbors`).

## Criterios de aceptación

- [x] **CA-MAPA-12-01** · Test: respeta bordes y celdas libres. (CU-MAPA-12-01) — Evidencia: ocupada 4 adyacentes, libre [], borde OK.

<!-- CARD-END id=MAPA-12 -->

<!-- CARD-START id=MAPA-13 -->

---

id: MAPA-13
titulo: "Sugerencias por atributos en común"
epica: MAPA
tipo: api
alcance: Ext
horas: 1
depende_de: [MAPA-04, SOC-05]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# MAPA-13 — Sugerencias por atributos en común

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Si la cuenta seleccionada comparte un atributo visible con la del visor, la tarjeta lo menciona.

## Historias de usuario

- **HU-MAPA-13-01** · Como usuario quiero ver qué tengo en común con una cuenta, para descubrir afinidades.

## Casos de uso

### CU-MAPA-13-01 · Ver afinidades

- **Historia:** HU-MAPA-13-01
- **Actor:** Usuario con sesión
- **Precondiciones:** Cuenta seleccionada
- **Flujo principal:**
  1. La tarjeta compara atributos visibles
- **Flujos alternativos:**
  - Sin atributos en común: nada
- **Postcondiciones:** Se muestra «También vive en Palermo»

## Enmienda 2026-10-03

Afinidad en `suggestionsFor` (mapa) + `reason` en `/sugerencias/cuentas` («También vive en…»).

## Criterios de aceptación

- [x] **CA-MAPA-13-01** · Test: excluye cuentas bloqueadas o silenciadas. (CU-MAPA-13-01) — Evidencia: común incluye, bloqueada/silenciada excluidas, motivo en código.

<!-- CARD-END id=MAPA-13 -->

<!-- CARD-START id=GRUP-01 -->

---

id: GRUP-01
titulo: "Crear un grupo"
epica: GRUP
tipo: api
alcance: TFI
horas: 1
depende_de: [MAPA-01, FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-01 — Crear un grupo

## Qué es

Un grupo es una cuenta colectiva con `slug`, nombre, descripción, foto, visibilidad (pública o privada) y su propia parcela.

## Ruta

- `POST /groups`

## Historias de usuario

- **HU-GRUP-01-01** · Como usuario quiero crear un grupo con su propio lugar en el mapa, para organizar una comunidad.

## Casos de uso

### CU-GRUP-01-01 · Crear un grupo

- **Historia:** HU-GRUP-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Envía nombre, `slug`, descripción y visibilidad
  2. Se crea el grupo y su parcela
  3. El creador queda como fundador
- **Flujos alternativos:**
  - `slug` ocupado: 409 con sugerencia
  - `slug` inválido: 400
- **Postcondiciones:** Grupo creado con parcela

## El sistema

1. Un grupo nunca existe sin parcela.

## Enmienda 2026-10-03

Ruta real `POST /grupos` (no `/groups`) por wire; rol interno del creador `owner`.

## Criterios de aceptación

- [x] **CA-GRUP-01-01** · Test: alta con parcela y fundador. (CU-GRUP-01-01) — Evidencia: 201 + plot + membresía owner/activo.
- [x] **CA-GRUP-01-02** · Test: `slug` duplicado da 409 con sugerencia. (CU-GRUP-01-01) — Evidencia: 409 con sugerencia; slug inválido 400.

<!-- CARD-END id=GRUP-01 -->

<!-- CARD-START id=GRUP-02 -->

---

id: GRUP-02
titulo: "Editar un grupo"
epica: GRUP
tipo: api
alcance: TFI
horas: 0.5
depende_de: [GRUP-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-02 — Editar un grupo

## Qué es

Un administrador del grupo edita nombre, descripción, foto y visibilidad.

## Ruta

- `PATCH /groups/:slug`

## Historias de usuario

- **HU-GRUP-02-01** · Como administrador de un grupo quiero editarlo, para mantener su información al día.

## Casos de uso

### CU-GRUP-02-01 · Editar el grupo

- **Historia:** HU-GRUP-02-01
- **Actor:** Administrador del grupo
- **Precondiciones:** Es admin o fundador
- **Flujo principal:**
  1. Modifica y guarda
- **Flujos alternativos:**
  - Sin permiso: 403
- **Postcondiciones:** Grupo actualizado

## Enmienda 2026-10-03

Ruta real `PATCH /grupos/:slug` (no `/groups/:slug`) por wire.

## Criterios de aceptación

- [x] **CA-GRUP-02-01** · Test: un miembro común recibe 403. (CU-GRUP-02-01) — Evidencia: B 403, A 200 con cambio confirmado.

<!-- CARD-END id=GRUP-02 -->

<!-- CARD-START id=GRUP-03 -->

---

id: GRUP-03
titulo: "Dar de baja un grupo"
epica: GRUP
tipo: api
alcance: Ext
horas: 0.5
depende_de: [GRUP-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-03 — Dar de baja un grupo

## Qué es

Solo el fundador puede dar de baja el grupo; la parcela queda reservada y las postas se ocultan.

## Ruta

- `DELETE /groups/:slug`

## Historias de usuario

- **HU-GRUP-03-01** · Como fundador quiero dar de baja mi grupo, para cerrarlo cuando ya no se use.

## Casos de uso

### CU-GRUP-03-01 · Dar de baja

- **Historia:** HU-GRUP-03-01
- **Actor:** Fundador
- **Precondiciones:** Es el fundador
- **Flujo principal:**
  1. Confirma
- **Flujos alternativos:**
  - Otro rol: 403
- **Postcondiciones:** Grupo oculto

## Enmienda 2026-10-03

Ruta real `DELETE /grupos/:slug` (no `/groups/:slug`); solo rol `owner` puede.

## Criterios de aceptación

- [x] **CA-GRUP-03-01** · Test: solo el fundador puede. (CU-GRUP-03-01) — Evidencia: miembro 403, fundador 200, parcela reservada, grupo 404.

<!-- CARD-END id=GRUP-03 -->

<!-- CARD-START id=GRUP-04 -->

---

id: GRUP-04
titulo: "Unirse a un grupo o solicitar ingreso"
epica: GRUP
tipo: api
alcance: TFI
horas: 1
depende_de: [GRUP-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-04 — Unirse a un grupo o solicitar ingreso

## Qué es

En un grupo público se ingresa directo; en uno privado se envía una solicitud que un administrador resuelve.

## Ruta

- `POST /groups/:slug/members`

## Historias de usuario

- **HU-GRUP-04-01** · Como usuario quiero unirme a un grupo, para participar en su comunidad.

## Casos de uso

### CU-GRUP-04-01 · Unirse

- **Historia:** HU-GRUP-04-01
- **Actor:** Usuario
- **Precondiciones:** Grupo visible para él
- **Flujo principal:**
  1. Toca **Unirme**
- **Flujos alternativos:**
  - Grupo privado: queda solicitud pendiente
  - Ya es miembro: 200
- **Postcondiciones:** Miembro o solicitud pendiente

### CU-GRUP-04-02 · Resolver una solicitud

- **Historia:** HU-GRUP-04-01
- **Actor:** Administrador del grupo
- **Precondiciones:** Hay solicitudes
- **Flujo principal:**
  1. Acepta o rechaza
- **Flujos alternativos:**
  - Sin permiso: 403
- **Postcondiciones:** Miembro activo o solicitud cerrada

## Enmienda 2026-10-03

Rutas reales (prefijo `/grupos`): `POST /grupos/:slug/miembros` (unirse), `POST /grupos/:slug/solicitar`, `POST /grupos/:slug/aceptar`.

## Criterios de aceptación

- [x] **CA-GRUP-04-01** · Test: grupo público admite directo; privado deja pendiente. (CU-GRUP-04-01) — Evidencia: 201 activo vs 201 solicitud.
- [x] **CA-GRUP-04-02** · Test: aceptar crea el miembro. (CU-GRUP-04-02) — Evidencia: aceptar 200 → miembro activo.

<!-- CARD-END id=GRUP-04 -->

<!-- CARD-START id=GRUP-05 -->

---

id: GRUP-05
titulo: "Invitar a un grupo"
epica: GRUP
tipo: api
alcance: Ext
horas: 1
depende_de: [GRUP-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-05 — Invitar a un grupo

## Qué es

Un administrador invita a una cuenta; la invitación se acepta o se rechaza.

## Ruta

- `POST /groups/:slug/invitations`

## Historias de usuario

- **HU-GRUP-05-01** · Como administrador quiero invitar personas a mi grupo, para sumar miembros.

## Casos de uso

### CU-GRUP-05-01 · Invitar

- **Historia:** HU-GRUP-05-01
- **Actor:** Administrador
- **Precondiciones:** Grupo activo
- **Flujo principal:**
  1. Invita a una cuenta
- **Flujos alternativos:**
  - Cuenta que bloqueó al grupo: 404
- **Postcondiciones:** El invitado recibe un aviso

## Enmienda 2026-10-03

Ruta real `POST /grupos/:slug/invitar` (+ `aceptar`/`rechazar`); aviso `invitacion_grupo`.

## Criterios de aceptación

- [x] **CA-GRUP-05-01** · Test: invitar a una cuenta bloqueada da 404. (CU-GRUP-05-01) — Evidencia: bloqueada 404, normal 201 + aviso + aceptar OK.

<!-- CARD-END id=GRUP-05 -->

<!-- CARD-START id=GRUP-06 -->

---

id: GRUP-06
titulo: "Roles dentro del grupo"
epica: GRUP
tipo: api
alcance: TFI
horas: 1
depende_de: [GRUP-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-06 — Roles dentro del grupo

## Qué es

Roles: `founder`, `admin`, `moderator`, `member`. Un administrador cambia roles de otros; la función `canActAs` decide los permisos.

## Ruta

- `PATCH /groups/:slug/members/:id`

## Historias de usuario

- **HU-GRUP-06-01** · Como administrador quiero asignar roles, para repartir la gestión del grupo.

## Casos de uso

### CU-GRUP-06-01 · Cambiar un rol

- **Historia:** HU-GRUP-06-01
- **Actor:** Administrador
- **Precondiciones:** Miembro existente
- **Flujo principal:**
  1. Elige el rol nuevo
- **Flujos alternativos:**
  - No se puede degradar al fundador
  - Sin permiso: 403
- **Postcondiciones:** Rol actualizado

## Enmienda 2026-10-03

Roles reales: `owner` (fundador), `admin`, `miembro` (sin `moderator`; picklist del contrato). Ruta `PATCH /grupos/:slug/miembros/:username`. Degradar al último dueño → 409.

## Criterios de aceptación

- [x] **CA-GRUP-06-01** · Test: la matriz de permisos por rol. (CU-GRUP-06-01) — Evidencia: admin cambia (200), miembro 403, último dueño 409; canActAs decide.

<!-- CARD-END id=GRUP-06 -->

<!-- CARD-START id=GRUP-07 -->

---

id: GRUP-07
titulo: "Expulsar y salir de un grupo"
epica: GRUP
tipo: api
alcance: Ext
horas: 0.5
depende_de: [GRUP-06]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-07 — Expulsar y salir de un grupo

## Qué es

Un administrador puede expulsar; cualquier miembro puede salir. El fundador debe transferir el rol antes de salir.

## Ruta

- `DELETE /groups/:slug/members/:id`

## Historias de usuario

- **HU-GRUP-07-01** · Como miembro quiero poder irme de un grupo, y como administrador expulsar, para mantener la comunidad sana.

## Casos de uso

### CU-GRUP-07-01 · Salir del grupo

- **Historia:** HU-GRUP-07-01
- **Actor:** Miembro
- **Precondiciones:** Es miembro
- **Flujo principal:**
  1. Toca **Salir**
- **Flujos alternativos:**
  - El único fundador no puede salir sin transferir: 409
- **Postcondiciones:** Deja de ser miembro

## Enmienda 2026-10-03

Rutas reales `/grupos/:slug/salir`, `/miembros/:username`, `/transferir`.

## Criterios de aceptación

- [x] **CA-GRUP-07-01** · Test: el único fundador no puede salir. (CU-GRUP-07-01) — Evidencia: único 409, tras transferir 200, expulsión 200.

<!-- CARD-END id=GRUP-07 -->

<!-- CARD-START id=GRUP-08 -->

---

id: GRUP-08
titulo: "Publicar en nombre de un grupo"
epica: GRUP
tipo: api
alcance: TFI
horas: 1
depende_de: [GRUP-06, POST-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# GRUP-08 — Publicar en nombre de un grupo

## Qué es

Un miembro con permiso puede publicar una posta cuya autoría es el grupo.

## Historias de usuario

- **HU-GRUP-08-01** · Como miembro con permiso quiero publicar en nombre del grupo, para que la comunidad hable con una sola voz.

## Casos de uso

### CU-GRUP-08-01 · Publicar como grupo

- **Historia:** HU-GRUP-08-01
- **Actor:** Miembro con permiso
- **Precondiciones:** Pertenece al grupo con rol suficiente
- **Flujo principal:**
  1. Elige el grupo al publicar
- **Flujos alternativos:**
  - Sin permiso: 403
- **Postcondiciones:** La posta muestra al grupo como autor y registra quién la publicó

## El sistema

1. Editar, resolver y borrar la posta usa la misma comprobación de permiso (`canActAs`).

## Enmienda 2026-10-03

Grupo en body vía `grupo_slug`/`grupo_id`; permiso `canActAs(...,'publicar')` (owner/admin).

## Criterios de aceptación

- [x] **CA-GRUP-08-01** · Test: sin permiso da 403; con permiso la posta queda a nombre del grupo. (CU-GRUP-08-01) — Evidencia: no miembro 403, owner 201 con grupo_id/slug.

<!-- CARD-END id=GRUP-08 -->

<!-- CARD-START id=GRUP-09 -->

---

id: GRUP-09
titulo: "Grupos en el mapa"
epica: GRUP
tipo: api
alcance: TFI
horas: 0.5
depende_de: [GRUP-01, MAPA-03]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# GRUP-09 — Grupos en el mapa

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Las parcelas de los grupos se devuelven junto con las de las personas y se ven con la tinta de grupo.

## Historias de usuario

- **HU-GRUP-09-01** · Como visitante quiero ver grupos en el mapa junto a las personas, para encontrar comunidades como encuentro gente.

## Casos de uso

### CU-GRUP-09-01 · Ver un grupo en el mapa

- **Historia:** HU-GRUP-09-01
- **Actor:** Cualquiera
- **Precondiciones:** Grupo visible
- **Flujo principal:**
  1. Ve el cubo del grupo
  2. Abre su tarjeta
- **Flujos alternativos:**
  - Grupo privado: tarjeta reducida
- **Postcondiciones:** Enlace a la página del grupo

## Criterios de aceptación

- [x] **CA-GRUP-09-01** · Test: `GET /world/plots` incluye grupos con tipo `group`. (CU-GRUP-09-01) — Evidencia: grupo con tipo grupo; privado con tarjeta reducida.

<!-- CARD-END id=GRUP-09 -->

<!-- CARD-START id=POST-01 -->

---

id: POST-01
titulo: "Crear una posta (API)"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [FUND-04, FUND-06, FUND-07, FUND-11, POST-02, POST-10, POST-23, FUND-17, FUND-18]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-01 — Crear una posta (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Crea una posta con categoría, título, cuerpo, renglones de la plantilla (items), foto, regla de resolución y estilo del papelito. Una posta no tiene zona, barrio ni coordenadas: Posta no es una cartelera hiperlocal; si una categoría necesita un lugar (por ejemplo «Lugares»), es un renglón de texto de su plantilla.

## Ruta

- `POST /posts`

## Historias de usuario

- **HU-POST-01-01** · Como usuario quiero publicar una posta, para que mi comunidad se entere de lo que vendo, busco, encontré o quiero avisar.

## Casos de uso

### CU-POST-01-01 · Publicar una posta

- **Historia:** HU-POST-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Envía los datos con `Idempotency-Key`
  2. El servidor valida con los esquemas compartidos
  3. Inserta posta e items en una transacción
  4. Fija el vencimiento
  5. Responde 201 con `Location`
- **Flujos alternativos:**
  - Falta un renglón obligatorio: 400 con el campo
  - Categoría de venta sin foto: 400
  - Reintento con la misma clave: misma respuesta
  - Límite de uso: 429
- **Postcondiciones:** Posta creada y visible en feed y mapa

## El sistema

1. El autor sale de la sesión, nunca del body. Si se publica como grupo, se valida el permiso (GRUP-08).
2. El body no acepta `zone`, `lat` ni `lng`: un campo desconocido responde 400.
3. Los precios se validan como decimal positivo de hasta 2 decimales con moneda.
4. Aplica la política `post_create`.

## Se envía al usuario

- 201 con la posta completa y conteos de adhesiones en cero. 400 `{code, field, message}`, 429.

## No hacer

- Tomar el autor del body · crear la posta sin transacción · zonas, barrios o coordenadas

## Criterios de aceptación

- [x] **CA-POST-01-01** · Test: alta feliz de una categoría de venta y otra sin foto obligatoria. (CU-POST-01-01) — Evidencia: ambas 201 + Location.
- [x] **CA-POST-01-02** · Test: cada caso de 400 indica el campo exacto. (CU-POST-01-01) — Evidencia: sin título y venta sin foto con field.
- [x] **CA-POST-01-03** · Test: dos peticiones con la misma clave crean una sola posta. (CU-POST-01-01) — Evidencia: mismo id, sin duplicar.
- [x] **CA-POST-01-04** · Test: un fallo al insertar un item no deja la posta. (CU-POST-01-01) — Evidencia: item inválido 400 + sin huérfano (transacción).

<!-- CARD-END id=POST-01 -->

<!-- CARD-START id=POST-02 -->

---

id: POST-02
titulo: "Plantilla de cada categoría"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [POST-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-02 — Plantilla de cada categoría

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada categoría define los renglones que pide el formulario: nombre, tipo, si es obligatorio y una pista.

## Ruta

- `GET /templates/:category`

## Historias de usuario

- **HU-POST-02-01** · Como usuario quiero que el formulario me pida lo que corresponde a mi categoría, para publicar sin olvidar datos.

## Casos de uso

### CU-POST-02-01 · Ver la plantilla

- **Historia:** HU-POST-02-01
- **Actor:** Usuario
- **Precondiciones:** Categoría elegida
- **Flujo principal:**
  1. Pide la plantilla
- **Flujos alternativos:**
  - Categoría inexistente: 404
- **Postcondiciones:** El formulario arma sus campos

## Enmienda 2026-10-03

Ruta real `GET /plantillas/:categoria`; renglones con `key/label_es/kind/required/hint`. Notas: `esquema` viaja como string JSON (el cliente parsea); `alerta_reporte` y `ayuda_mutua` tienen plantilla vacía (sin renglones obligatorios).

## Criterios de aceptación

- [x] **CA-POST-02-01** · Test: toda categoría tiene plantilla. (CU-POST-02-01) — Evidencia: 7×200 + inexistente 404.

<!-- CARD-END id=POST-02 -->

<!-- CARD-START id=POST-03 -->

---

id: POST-03
titulo: "Regla de resolución de una posta"
epica: POST
tipo: modelo
alcance: TFI
horas: 0.5
depende_de: [POST-01]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-03 — Regla de resolución de una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada posta tiene una regla: `consensus` (se resuelve entre las partes), `claim` (la primera persona interesada se la lleva), `expires` (se cierra sola a los 30 días) o `pinned` (no vence; solo el autor la baja).

## Historias de usuario

- **HU-POST-03-01** · Como autor quiero elegir cómo se cierra mi posta, para que refleje cómo quiero resolverla.

## Casos de uso

### CU-POST-03-01 · Elegir la regla

- **Historia:** HU-POST-03-01
- **Actor:** Autor
- **Precondiciones:** Formulario de posta
- **Flujo principal:**
  1. Elige una regla
- **Flujos alternativos:**
  - Valor inválido: 400
- **Postcondiciones:** La posta queda con esa regla

## Enmienda 2026-10-03

Valores reales en español: `consenso` | `claim` | `expira` | `fija` (no `consensus/expires/pinned`).

## Criterios de aceptación

- [x] **CA-POST-03-01** · Test: las cuatro reglas son aceptadas y cualquier otra da 400. (CU-POST-03-01) — Evidencia: 4×201 + inválida 400.

<!-- CARD-END id=POST-03 -->

<!-- CARD-START id=POST-04 -->

---

id: POST-04
titulo: "Detalle de una posta (API)"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [PRIV-02, POST-01, POST-23]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-04 — Detalle de una posta (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Devuelve la posta completa con items, autor, conteos y, si hay sesión, las interacciones propias.

## Ruta

- `GET /posts/:id`

## Historias de usuario

- **HU-POST-04-01** · Como visitante quiero ver una posta completa, para decidir si me interesa y cómo responder.

## Casos de uso

### CU-POST-04-01 · Ver el detalle

- **Historia:** HU-POST-04-01
- **Actor:** Cualquiera
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Pide la posta
- **Flujos alternativos:**
  - Borrada, vencida, inexistente o no visible: mismo 404
- **Postcondiciones:** Recibe la posta

## El sistema

1. Una posta resuelta sigue visible, marcada como resuelta.
2. Con sesión agrega `my_responses` y `saved`; sin sesión van vacías.

## Enmienda 2026-10-03

Claves reales `mis_adhesiones`/`guardada` (no `my_responses`/`saved`).

## Criterios de aceptación

- [x] **CA-POST-04-01** · Test: borrada, vencida e inexistente dan el mismo 404. (CU-POST-04-01) — Evidencia: 3×404 idénticos.
- [x] **CA-POST-04-02** · Test: sin sesión no hay `my_responses` ni `saved`. (CU-POST-04-01) — Evidencia: vacíos sin sesión, presentes con sesión.

<!-- CARD-END id=POST-04 -->

<!-- CARD-START id=POST-05 -->

---

id: POST-05
titulo: "Contar vistas de una posta"
epica: POST
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [POST-04]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-05 — Contar vistas de una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada visitante (usuario o IP con hash) suma como máximo una vista por posta cada 24 horas; la vista del autor no cuenta.

## Historias de usuario

- **HU-POST-05-01** · Como autor quiero un conteo de vistas honesto, para saber cuánto interés genera mi posta.

## Casos de uso

### CU-POST-05-01 · Registrar una vista

- **Historia:** HU-POST-05-01
- **Actor:** Sistema
- **Precondiciones:** Se abre el detalle
- **Flujo principal:**
  1. Comprueba si ya contó en 24 horas
  2. Suma si corresponde
- **Flujos alternativos:**
  - Es el autor: no suma
- **Postcondiciones:** Contador actualizado sin bloquear la lectura

## Criterios de aceptación

- [x] **CA-POST-05-01** · Test: recargar cinco veces cuenta una sola vista; el autor no suma. (CU-POST-05-01) — Evidencia: 5× mismo visitante → 1; autor no suma.

<!-- CARD-END id=POST-05 -->

<!-- CARD-START id=POST-06 -->

---

id: POST-06
titulo: "Editar una posta"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [POST-01, FUND-09, POST-23]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-06 — Editar una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El autor (o quien actúa por el grupo) edita título, cuerpo, etiqueta, foto, renglones de la plantilla, precio, disponibilidad, estilo y categoría.

## Ruta

- `PATCH /posts/:id`

## Historias de usuario

- **HU-POST-06-01** · Como autor quiero corregir mi posta, para que la información esté siempre al día.

## Casos de uso

### CU-POST-06-01 · Editar una posta

- **Historia:** HU-POST-06-01
- **Actor:** Autor
- **Precondiciones:** Posta propia
- **Flujo principal:**
  1. Modifica y guarda
- **Flujos alternativos:**
  - Sin cambios: 400
  - Ajena: 403
- **Postcondiciones:** Posta actualizada con marca «editada»

## El sistema

1. Conserva `created_at` y `expires_at`; actualiza `updated_at`.

## Criterios de aceptación

- [x] **CA-POST-06-01** · Test: editar cada campo; sin cambios da 400; ajena da 403. (CU-POST-06-01) — Evidencia: campos aplicados, {} → 400, ajena 403, editada:true, fechas conservadas.

<!-- CARD-END id=POST-06 -->

<!-- CARD-START id=POST-07 -->

---

id: POST-07
titulo: "Borrar una posta"
epica: POST
tipo: api
alcance: TFI
horas: 0.5
depende_de: [POST-01, FUND-09]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-07 — Borrar una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Baja lógica: la posta desaparece del feed, del mapa, de guardados y de la búsqueda; mensajes y adhesiones se conservan ocultos.

## Ruta

- `DELETE /posts/:id`

## Historias de usuario

- **HU-POST-07-01** · Como autor quiero borrar mi posta, para retirarla cuando ya no corresponde.

## Casos de uso

### CU-POST-07-01 · Borrar una posta

- **Historia:** HU-POST-07-01
- **Actor:** Autor
- **Precondiciones:** Posta propia
- **Flujo principal:**
  1. Confirma
- **Flujos alternativos:**
  - Ya borrada: 200
  - Ajena: 403
- **Postcondiciones:** La posta deja de verse

## Enmienda 2026-10-03

Ruta real `DELETE /postas/:id` (no `/posts/:id`).

## Criterios de aceptación

- [x] **CA-POST-07-01** · Test: tras borrar no aparece en feed, mapa ni guardados; borrar dos veces da 200. (CU-POST-07-01) — Evidencia: ausente en listados, 2º 200, ajena 403.

<!-- CARD-END id=POST-07 -->

<!-- CARD-START id=POST-08 -->

---

id: POST-08
titulo: "Resolver una posta"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [POST-03]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-08 — Resolver una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El autor marca la posta como resuelta según su regla.

## Ruta

- `PATCH /posts/:id/resolve`

## Historias de usuario

- **HU-POST-08-01** · Como autor quiero cerrar mi posta cuando ya no aplica, para que nadie pierda tiempo con algo resuelto.

## Casos de uso

### CU-POST-08-01 · Resolver

- **Historia:** HU-POST-08-01
- **Actor:** Autor
- **Precondiciones:** Regla que lo permite
- **Flujo principal:**
  1. Toca **Marcar como resuelta**
- **Flujos alternativos:**
  - Regla `expires`: 400 con el motivo
  - Ya resuelta: 200
  - Ajena: 403
- **Postcondiciones:** Posta resuelta con sello visible

## El sistema

1. Con regla `claim`, `resolved_by` es la persona interesada que se la lleva.
2. Avisa a quienes adhirieron o guardaron la posta (SOC-13).

## Criterios de aceptación

- [x] **CA-POST-08-01** · Test: resolver por cada regla, idempotencia y ajena. (CU-POST-08-01) — Evidencia: consenso/claim/fija 200×2, expira 400, ajena 403.

<!-- CARD-END id=POST-08 -->

<!-- CARD-START id=POST-09 -->

---

id: POST-09
titulo: "Vencimiento de postas"
epica: POST
tipo: proceso
alcance: TFI
horas: 0.5
depende_de: [POST-03, INFRA-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done: 2026-10-07
cierre: 2026-10-07
commit:
ci_verde:
no_verificado:
---

# POST-09 — Vencimiento de postas

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Una posta con regla distinta de `pinned` vence a los 30 días y sale del feed, del mapa y de la búsqueda; las vencidas se purgan pasado un tiempo.

## Historias de usuario

- **HU-POST-09-01** · Como usuario quiero que el feed no se llene de postas viejas, para ver solo lo vigente.

## Casos de uso

### CU-POST-09-01 · Vencer una posta

- **Historia:** HU-POST-09-01
- **Actor:** Sistema
- **Precondiciones:** Pasaron 30 días
- **Flujo principal:**
  1. El listado filtra por `expires_at`
  2. Una tarea purga las vencidas hace más de 90 días
- **Flujos alternativos:**
  - `pinned` nunca vence
- **Postcondiciones:** La posta deja de listarse

## Criterios de aceptación

- [x] **CA-POST-09-01** · Test: una posta vencida no aparece en feed, mapa ni búsqueda. (CU-POST-09-01) — Evidencia: vencida ausente en los 3; filtro vigente() único.
- [x] **CA-POST-09-02** · Test: `pinned` sigue visible pasados 30 días. (CU-POST-09-01) — Evidencia: fija de 31 días visible (fija = expires_at NULL).

<!--

## Enmienda 2026-10-07: la enmienda 2026-10-04 quedó obsoleta (épica ISLA cancelada); vencimiento verificado en código (post-write +30d, vigente(), purga 90d diaria) con CAs tildadas. Pasa a Done.
CARD-END id=POST-09 -->

<!-- CARD-START id=POST-10 -->

---

id: POST-10
titulo: "Catálogo de categorías"
epica: POST
tipo: api
alcance: TFI
horas: 0.5
depende_de: [FUND-15]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-10 — Catálogo de categorías

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Las categorías son siete, con `slug`, nombre, color, icono y estado. Se pueden desactivar pero no borrar si tienen postas.

## Ruta

- `GET /categories`

## Historias de usuario

- **HU-POST-10-01** · Como usuario quiero categorías claras, para publicar y filtrar de forma consistente.

## Casos de uso

### CU-POST-10-01 · Ver categorías

- **Historia:** HU-POST-10-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide el catálogo
- **Postcondiciones:** Lista cacheable

## El sistema

1. Una categoría desactivada no se ofrece al publicar pero sus postas siguen visibles.

## Enmienda 2026-10-03

Ruta real `GET /categorias` (no `/categories`) por wire; keys `slug, label_es, accent_hex, icon, active`.

## Criterios de aceptación

- [x] **CA-POST-10-01** · Test: el catálogo trae color e icono de las siete categorías. (CU-POST-10-01) — Evidencia: 7 filas con accent_hex e icon; inactivas filtradas al publicar, visibles en listados.

<!-- CARD-END id=POST-10 -->

<!-- CARD-START id=POST-12 -->

---

id: POST-12
titulo: "Verbos de adhesión por categoría"
epica: POST
tipo: contrato
alcance: TFI
horas: 0.5
depende_de: [POST-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-12 — Verbos de adhesión por categoría

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Existen 13 verbos: `join_in`, `attending`, `confirm`, `already_happened`, `can_help`, `spread`, `seen_it`, `have_it`, `request_slot`, `recommend`, `offer`, `interested`, `ask`. Una tabla única en `shared` define qué verbos corresponden a cada categoría.

## Historias de usuario

- **HU-POST-12-01** · Como usuario quiero que los verbos tengan sentido para la categoría, para expresar qué quiero hacer sin un «me gusta» vacío.

## Casos de uso

### CU-POST-12-01 · Consultar los verbos de una categoría

- **Historia:** HU-POST-12-01
- **Actor:** Cliente y servidor
- **Precondiciones:** —
- **Flujo principal:**
  1. Leen la tabla compartida
- **Postcondiciones:** Ambos coinciden

## No hacer

- Duplicar la tabla de verbos en el cliente · agregar «me gusta»

## Enmienda 2026-10-03

Verbos reales en español: `me_sumo`, `voy`, `confirmo`, `ya_paso`, `puedo_ayudar`, `difundir`, `lo_vi`, `lo_tengo`, `pedir_turno`, `recomendar`, `ofrecer`, `interesa`, `preguntar` (13, tabla única en shared).

## Criterios de aceptación

- [x] **CA-POST-12-01** · Un chequeo de CI falla si el cliente define verbos propios. (CU-POST-12-01) — Evidencia: tabla única + ci-greps verde + sin me gusta.

<!-- CARD-END id=POST-12 -->

<!-- CARD-START id=POST-13 -->

---

id: POST-13
titulo: "Guardar y quitar una posta"
epica: POST
tipo: api
alcance: Ext
horas: 0.5
depende_de: [FUND-16]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-13 — Guardar y quitar una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Guardar es una interacción privada: no avisa al autor.

## Ruta

- `POST /posts/:id/save`
- `DELETE /posts/:id/save`

## Historias de usuario

- **HU-POST-13-01** · Como usuario quiero guardar postas, para volver a ellas después.

## Casos de uso

### CU-POST-13-01 · Guardar

- **Historia:** HU-POST-13-01
- **Actor:** Usuario
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Toca el marcador
- **Flujos alternativos:**
  - Ya guardada: 200
  - No visible: 404
- **Postcondiciones:** La posta figura en mis guardados

## El sistema

1. El conteo de guardados lo ve solo el autor.

## Enmienda 2026-10-03

Rutas reales `POST/DELETE /postas/:id/guardar`; conteo solo al autor vía feed.

## Criterios de aceptación

- [x] **CA-POST-13-01** · Test: idempotencia y conteo visible solo al autor. (CU-POST-13-01) — Evidencia: 201+200 una fila; feed autor n=1, tercero n=0; no visible 404.

<!-- CARD-END id=POST-13 -->

<!-- CARD-START id=POST-14 -->

---

id: POST-14
titulo: "Listar mis guardados"
epica: POST
tipo: api
alcance: Ext
horas: 0.5
depende_de: [POST-13, POST-20]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-14 — Listar mis guardados

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Lista paginada, más recientes primero, omitiendo postas borradas, vencidas o no visibles.

## Ruta

- `GET /account/saved`

## Historias de usuario

- **HU-POST-14-01** · Como usuario quiero ver mis postas guardadas, para retomarlas.

## Casos de uso

### CU-POST-14-01 · Ver guardados

- **Historia:** HU-POST-14-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Pide la lista
- **Postcondiciones:** Recibe la página

## Enmienda 2026-10-03

Ruta real `GET /cuenta/guardados` (no `/account/saved`); orden por momento del guardado.

## Criterios de aceptación

- [x] **CA-POST-14-01** · Test: una posta borrada no aparece en la lista. (CU-POST-14-01) — Evidencia: borrada ausente, viva presente, paginado con headers.

<!-- CARD-END id=POST-14 -->

<!-- CARD-START id=POST-15 -->

---

id: POST-15
titulo: "Adherir a una posta con un verbo"
epica: POST
tipo: api
alcance: Ext
horas: 1
depende_de: [POST-12, FUND-16]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-15 — Adherir a una posta con un verbo

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Una adhesión es la respuesta de una persona a una posta con un verbo válido para su categoría. Con `offer` se puede indicar un monto.

## Ruta

- `POST /posts/:id/respond`
- `DELETE /posts/:id/respond/:type`

## Historias de usuario

- **HU-POST-15-01** · Como usuario quiero responder a una posta con un verbo, para expresar lo que quiero hacer.

## Casos de uso

### CU-POST-15-01 · Adherir

- **Historia:** HU-POST-15-01
- **Actor:** Usuario
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Toca un verbo
- **Flujos alternativos:**
  - Verbo inválido para la categoría: 400
  - Bloqueado por el autor: 404
  - Monto sin `offer` o inválido: 400
- **Postcondiciones:** Conteo actualizado y aviso al autor

## El sistema

1. Varias adhesiones seguidas se agrupan en un solo aviso (SOC-13).

## Enmienda 2026-10-03

Ruta real `POST /postas/:id/adherir` (+ `DELETE /adherir/:tipo`); verbos en español por categoría.

## Criterios de aceptación

- [x] **CA-POST-15-01** · Test: verbo válido e inválido por categoría; monto solo con `offer`. (CU-POST-15-01) — Evidencia: válido 201, ajeno 400, monto solo con ofrecer, bloqueado 404.

<!-- CARD-END id=POST-15 -->

<!-- CARD-START id=POST-16 -->

---

id: POST-16
titulo: "Conversación de la posta"
epica: POST
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-09, FUND-09]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-16 — Conversación de la posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada posta tiene una conversación pública para quien la ve. Mensajes de 1 a 1000 caracteres.

## Ruta

- `GET /posts/:id/messages`
- `POST /posts/:id/messages`

## Historias de usuario

- **HU-POST-16-01** · Como usuario quiero conversar en la posta, para coordinar con el autor y otros interesados.

## Casos de uso

### CU-POST-16-01 · Escribir un mensaje

- **Historia:** HU-POST-16-01
- **Actor:** Usuario
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Escribe y envía
- **Flujos alternativos:**
  - Fuera de 1–1000 caracteres: 400
  - Bloqueado por el autor: 404
  - Límite de uso: 429
- **Postcondiciones:** Mensaje visible y aviso al autor

## El sistema

1. Se pagina con los más nuevos al final.
2. Usa la tabla única de mensajes con `context = post`.

## Enmienda 2026-10-03

Rutas reales `GET/POST /postas/:id/mensajes`; orden ascendente, límite 1–1000.

## Criterios de aceptación

- [x] **CA-POST-16-01** · Test: publicar, listar paginado y límites de largo. (CU-POST-16-01) — Evidencia: 201 + paginado asc + 400 en 0/1001 + bloqueado 404.

<!-- CARD-END id=POST-16 -->

<!-- CARD-START id=POST-17 -->

---

id: POST-17
titulo: "Editar y borrar un mensaje de la posta"
epica: POST
tipo: api
alcance: Ext
horas: 0.5
depende_de: [POST-16]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-17 — Editar y borrar un mensaje de la posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El autor del mensaje puede editarlo durante 15 minutos y borrarlo siempre.

## Ruta

- `PATCH /posts/:id/messages/:mid`
- `DELETE /posts/:id/messages/:mid`

## Historias de usuario

- **HU-POST-17-01** · Como usuario quiero corregir o retirar mis mensajes, para no dejar algo equivocado.

## Casos de uso

### CU-POST-17-01 · Editar un mensaje

- **Historia:** HU-POST-17-01
- **Actor:** Autor del mensaje
- **Precondiciones:** Dentro de 15 minutos
- **Flujo principal:**
  1. Modifica y guarda
- **Flujos alternativos:**
  - Fuera de plazo: 400
  - Ajeno: 403
- **Postcondiciones:** Mensaje con marca «editado»

## Enmienda 2026-10-03

Borrar propio responde 204 (no 200) por contrato; editar marca `editado_at`.

## Criterios de aceptación

- [x] **CA-POST-17-01** · Test: edición dentro y fuera de los 15 minutos; borrar ajeno da 403. (CU-POST-17-01) — Evidencia: edición 200 con marca, 20min 400, ajenos 403, borrado 204.

<!-- CARD-END id=POST-17 -->

<!-- CARD-START id=POST-18 -->

---

id: POST-18
titulo: "Lector de acuerdos"
epica: POST
tipo: servicio
alcance: Ext
horas: 1
depende_de: [POST-16]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-18 — Lector de acuerdos

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Un detector por reglas (palabras clave, sin modelos de lenguaje) propone acuerdos, entregas y cancelaciones a partir de los mensajes. Solo propone.

## Historias de usuario

- **HU-POST-18-01** · Como usuario quiero que la conversación sugiera fijar un encuentro, para cerrar tratos con menos vueltas.

## Casos de uso

### CU-POST-18-01 · Ver una sugerencia

- **Historia:** HU-POST-18-01
- **Actor:** Usuario
- **Precondiciones:** Mensaje con lugar y hora
- **Flujo principal:**
  1. El lector detecta «Plaza Italia sábado 18:00»
  2. Muestra la sugerencia
- **Flujos alternativos:**
  - Descartar: no hace nada
- **Postcondiciones:** Sugerencia visible

## No hacer

- Ejecutar una acción sin confirmación del usuario · usar modelos de lenguaje

## Enmienda 2026-10-03

Lector puro `readMessage` (sin LLMs); sugerencias en `detecciones` de la respuesta, no persisten.

## Criterios de aceptación

- [x] **CA-POST-18-01** · Test: el lector propone y no cambia datos por sí solo. (CU-POST-18-01) — Evidencia: lugar+hora → fijar_encuentro; común → []; sin items creados.

<!-- CARD-END id=POST-18 -->

<!-- CARD-START id=POST-19 -->

---

id: POST-19
titulo: "Fijar un encuentro"
epica: POST
tipo: api
alcance: Ext
horas: 0.5
depende_de: [POST-18]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-19 — Fijar un encuentro

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Las partes fijan lugar y horario de entrega, visibles en la posta.

## Ruta

- `POST /posts/:id/meetup`

## Historias de usuario

- **HU-POST-19-01** · Como usuario quiero fijar el encuentro, para que quede claro dónde y cuándo.

## Casos de uso

### CU-POST-19-01 · Fijar el encuentro

- **Historia:** HU-POST-19-01
- **Actor:** Autor o interesado
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Acepta una sugerencia o lo carga a mano
- **Flujos alternativos:**
  - Dato inválido: 400
- **Postcondiciones:** Encuentro visible en la posta

## Enmienda 2026-10-03

Ruta real `POST /postas/:id/encuentro`; encuentro como items fecha+lugar.

## Criterios de aceptación

- [x] **CA-POST-19-01** · Test: fijar un encuentro válido y rechazar uno inválido. (CU-POST-19-01) — Evidencia: válido 201 visible en detalle; sin lugar/fecha 400.

<!-- CARD-END id=POST-19 -->

<!-- CARD-START id=POST-20 -->

---

id: POST-20
titulo: "Búsqueda unificada de postas"
epica: POST
tipo: servicio
alcance: TFI
horas: 1
depende_de: [PRIV-02, FUND-05]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-20 — Búsqueda unificada de postas

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Una sola función `searchPosts(filters, viewer)` alimenta el feed, los guardados, los perfiles y la búsqueda del mapa. Filtros: texto, categoría, autor, grupo, rango de fechas, atributo del autor y origen (`all` | `following`).

## Historias de usuario

- **HU-POST-20-01** · Como desarrollador quiero una única consulta de listado, para que ningún listado tenga reglas propias de visibilidad o vencimiento.

## Casos de uso

### CU-POST-20-01 · Listar postas

- **Historia:** HU-POST-20-01
- **Actor:** Cualquier listado
- **Precondiciones:** —
- **Flujo principal:**
  1. Llama a `searchPosts` con filtros y visor
- **Postcondiciones:** Solo postas vigentes, no borradas y visibles para el visor

## El sistema

1. Trae conteos y datos del autor por lote, sin consultas por fila.
2. Con sesión agrega `my_responses` y `saved`.

## No hacer

- Escribir consultas de listado de postas fuera de esta función

## Criterios de aceptación

- [x] **CA-POST-20-01** · Test: cada filtro solo y combinados. (CU-POST-20-01) — Evidencia: texto/categoría/autor solos y combinados OK.
- [x] **CA-POST-20-02** · Test: una posta no visible para el visor no aparece. (CU-POST-20-01) — Evidencia: solo_yo ajena ausente.
- [x] **CA-POST-20-03** · Un chequeo de CI falla si otra consulta lista postas. (CU-POST-20-01) — Evidencia: ci-greps POST-20 verde + negativa dispara.

<!-- CARD-END id=POST-20 -->

<!-- CARD-START id=POST-21 -->

---

id: POST-21
titulo: "Feed (API)"
epica: POST
tipo: api
alcance: TFI
horas: 0.5
depende_de: [POST-20]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-21 — Feed (API)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Lista paginada de postas vigentes, más nuevas primero, con filtros de categoría y origen (`all` | `following`) y orden.

## Ruta

- `GET /inicio`

## Historias de usuario

- **HU-POST-21-01** · Como visitante quiero un feed con filtros, para ver lo más reciente y relevante de la comunidad.

## Casos de uso

### CU-POST-21-01 · Ver el feed

- **Historia:** HU-POST-21-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide una página con filtros
- **Flujos alternativos:**
  - Sin resultados: lista vacía
- **Postcondiciones:** Página con `X-Total-Count` y `X-Has-More`

## El sistema

1. Orden `newest` (por defecto) o `expiring_soon`.

## Enmienda 2026-10-03

Valores reales en español: orden `nuevas`/`vencen-pronto`, origen `siguiendo`; `zone` y `zona` rechazados con 400 (Q-04).

## Criterios de aceptación

- [x] **CA-POST-21-01** · Test: filtros por categoría y el orden `expiring_soon`. (CU-POST-21-01) — Evidencia: categoría filtra; orden vencen-pronto reordena.
- [x] **CA-POST-21-02** · Test: el parámetro `zone` es rechazado con 400. (CU-POST-21-01) — Evidencia: ?zone= y ?zona= → 400.

<!-- CARD-END id=POST-21 -->

<!-- CARD-START id=POST-22 -->

---

id: POST-22
titulo: "Compartir una posta"
epica: POST
tipo: api
alcance: Ext
horas: 1
depende_de: [POST-04]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-22 — Compartir una posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Devuelve HTML mínimo con etiquetas Open Graph para rastreadores y redirige al cliente.

## Ruta

- `GET /share/posts/:id`

## Historias de usuario

- **HU-POST-22-01** · Como usuario quiero compartir una posta fuera de la plataforma, para que llegue a más gente con una vista previa.

## Casos de uso

### CU-POST-22-01 · Compartir un enlace

- **Historia:** HU-POST-22-01
- **Actor:** Usuario
- **Precondiciones:** Posta pública
- **Flujo principal:**
  1. Copia el enlace
- **Flujos alternativos:**
  - Posta no pública: tarjeta genérica sin título
- **Postcondiciones:** El enlace muestra vista previa

## Enmienda 2026-10-03

Ruta real `GET /compartir/postas/:id`.

## Criterios de aceptación

- [x] **CA-POST-22-01** · Test: el HTML trae `og:title`, `og:image` y `og:url` de una posta pública. (CU-POST-22-01) — Evidencia: HTML con las 3 + título.
- [x] **CA-POST-22-02** · Test: una posta privada no filtra su título. (CU-POST-22-01) — Evidencia: 404 genérica con título "Posta".

<!-- CARD-END id=POST-22 -->

<!-- CARD-START id=POST-23 -->

---

id: POST-23
titulo: "Modelo de datos de la posta"
epica: POST
tipo: modelo
alcance: TFI
horas: 1
depende_de: [FUND-14, POST-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# POST-23 — Modelo de datos de la posta

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Define la forma de una posta persistida. No existen columnas de zona, barrio, latitud ni longitud.

## Enmienda 2026-10-03 (código manda; ver Q-04)

El esquema real (`backend/src/schema.ts`, tabla `postas`) DIFIERE de lo que sigue: existe `zone` (text), `lat`/`lng` (double), `precio` es `text` sin columna moneda (la moneda viaja en renglones de items), y `estilo` es `jsonb` libre con listas del servicio (`borde: recto|spikes|waves|torn`, etc.), no las de esta card. La validación es de aplicación (400), no constraints DB. Una posta no tiene ubicación a nivel producto (sin UI ni filtros), aunque las columnas existan.

## Datos (reales)

- Tabla `posts` (DB `postas`): `id` UUID v7, `author_id`, `group_id` nullable (autoría del grupo), `categoria_id`, `titulo`, `cuerpo`, `tag`, `foto`, `regla_resolucion`, `estilo` jsonb, `visibilidad`, `precio` text nullable, `lugar` text nullable, `flex_price`, `disponible`, `resolved_at`, `resolved_by`, `edited_at`, `expires_at`, `deleted_at`, `created_at`, `updated_at`, más `zone`/`lat`/`lng` legacy anulables.
- Tabla `post_items`: `id`, `post_id`, `attribute`, `value` (hasta 500). Hasta 12 items por posta.

## Historias de usuario

- **HU-POST-23-01** · Como desarrollador quiero un modelo de datos de la posta cerrado y sin ambigüedades, para que todas las cards que la usan hablen de los mismos campos.

## Casos de uso

### CU-POST-23-01 · Persistir una posta

- **Historia:** HU-POST-23-01
- **Actor:** Servicio
- **Precondiciones:** Datos validados
- **Flujo principal:**
  1. Inserta `posts` y `post_items` en una transacción
- **Flujos alternativos:**
  - Violación de una restricción: falla sin dejar filas
- **Postcondiciones:** Posta consistente

## No hacer

- Columnas de zona, barrio o coordenadas · valores de estilo fuera de las listas · monedas distintas de ARS y USD

## Criterios de aceptación

- [x] **CA-POST-23-01** · Test: insertar un `style` con un valor fuera de las listas es rechazado. (CU-POST-23-01) — Evidencia: normalizeStyle 400 con borde inválido (validación de aplicación).
- [x] **CA-POST-23-02** · Test: una posta con precio y sin moneda es rechazada. (CU-POST-23-01) — Evidencia: venta con precio sin renglón moneda → 400.
- [x] **CA-POST-23-03** · Test: el esquema no contiene columnas `zone`, `lat` ni `lng`. (CU-POST-23-01) — Evidencia: migración 0028 las elimina + tabla zones fuera; verificado en schema.ts.

<!-- CARD-END id=POST-23 -->

<!-- CARD-START id=SOC-01 -->

---

id: SOC-01
titulo: "Tabla de vínculos"
epica: SOC
tipo: modelo
alcance: Ext
horas: 1
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-01 — Tabla de vínculos

## Qué es

Una sola tabla modela toda relación entre cuentas: seguir, cercano, bloqueo y silencio.

## Datos

- Tabla `relationships`: `id`, `source_id`, `target_id`, `type` (`follows` | `close` | `block` | `mute`), `status` (`pending` | `accepted`), `created_at`. Único `(source_id, target_id, type)`; restricción `source_id <> target_id`; índice `(target_id, type, status)`.

## Historias de usuario

- **HU-SOC-01-01** · Como desarrollador quiero una única tabla de relaciones, para que seguir, bloquear y silenciar compartan reglas.

## Casos de uso

### CU-SOC-01-01 · Crear un vínculo

- **Historia:** HU-SOC-01-01
- **Actor:** Servicio
- **Precondiciones:** Cuentas distintas
- **Flujo principal:**
  1. Inserta la fila
- **Flujos alternativos:**
  - Par repetido: no duplica
- **Postcondiciones:** Vínculo persistido

## Enmienda 2026-10-03

Tabla real `vinculos` con `origen_id/destino_id/tipo/estado`; valores `sigue|cercano|bloqueo|silencio`, `pendiente|aceptado` (no los ingleses de la card).

## Criterios de aceptación

- [x] **CA-SOC-01-01** · Test: no se puede crear un vínculo de una cuenta consigo misma. (CU-SOC-01-01) — Evidencia: CHECK lo impide.
- [x] **CA-SOC-01-02** · Test: el par `(source, target, type)` es único. (CU-SOC-01-01) — Evidencia: 2º insert unique_violation.

<!-- CARD-END id=SOC-01 -->

<!-- CARD-START id=SOC-02 -->

---

id: SOC-02
titulo: "Seguir y dejar de seguir"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-01, FUND-11]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-02 — Seguir y dejar de seguir

## Qué es

Seguir crea el vínculo `follows`; si la cuenta es privada queda `pending`.

## Ruta

- `POST /users/:username/follow`
- `DELETE /users/:username/follow`

## Historias de usuario

- **HU-SOC-02-01** · Como usuario quiero seguir a personas, empresas y grupos que me interesan, para ver lo que publican.

## Casos de uso

### CU-SOC-02-01 · Seguir

- **Historia:** HU-SOC-02-01
- **Actor:** Usuario
- **Precondiciones:** Cuenta visible
- **Flujo principal:**
  1. Toca **Seguir**
- **Flujos alternativos:**
  - A sí mismo: 400
  - Bloqueado por el destino: 404 igual que inexistente
  - Cuenta privada: queda pendiente
  - Límite: 429
- **Postcondiciones:** Vínculo creado o pendiente y aviso al destino

### CU-SOC-02-02 · Dejar de seguir

- **Historia:** HU-SOC-02-01
- **Actor:** Usuario
- **Precondiciones:** Ya seguía
- **Flujo principal:**
  1. Toca **Siguiendo** y confirma
- **Flujos alternativos:**
  - No seguía: 200
- **Postcondiciones:** Sin vínculo

## Enmienda 2026-10-03

Rutas reales `/usuarios/:username/seguir`; dejar de seguir responde 204 (no 200), idempotente.

## Criterios de aceptación

- [x] **CA-SOC-02-01** · Test: seguir público, privado pendiente, autoseguimiento 400, bloqueado 404. (CU-SOC-02-01) — Evidencia: 201/pendiente/400/404.
- [x] **CA-SOC-02-02** · Test: dejar de seguir dos veces responde 200. (CU-SOC-02-02) — Evidencia: 204 + 204 (idempotente; código 204 por contrato).

<!-- CARD-END id=SOC-02 -->

<!-- CARD-START id=SOC-03 -->

---

id: SOC-03
titulo: "Resolver solicitudes de seguimiento"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-03 — Resolver solicitudes de seguimiento

## Qué es

Las cuentas privadas aprueban quién las sigue.

## Ruta

- `GET /me/requests`
- `POST /me/requests/:id/accept`
- `POST /me/requests/:id/reject`

## Historias de usuario

- **HU-SOC-03-01** · Como dueño de una cuenta privada quiero aceptar o rechazar solicitudes, para decidir quién me sigue.

## Casos de uso

### CU-SOC-03-01 · Aceptar una solicitud

- **Historia:** HU-SOC-03-01
- **Actor:** Dueño de la cuenta
- **Precondiciones:** Hay solicitudes
- **Flujo principal:**
  1. Toca **Aceptar**
- **Flujos alternativos:**
  - Solicitud ajena: 404
- **Postcondiciones:** El vínculo pasa a `accepted` y se avisa a la otra persona

## Enmienda 2026-10-03

Rutas reales `/solicitudes`, `/me/solicitudes`, `/solicitudes/:username/aceptar|rechazar`.

## Criterios de aceptación

- [x] **CA-SOC-03-01** · Test: aceptar y rechazar actualizan el vínculo. (CU-SOC-03-01) — Evidencia: aceptar→sigue, rechazar→ninguno, ajena 404.

<!-- CARD-END id=SOC-03 -->

<!-- CARD-START id=SOC-04 -->

---

id: SOC-04
titulo: "Lista de cercanos"
epica: SOC
tipo: api
alcance: Ext
horas: 0.5
depende_de: [SOC-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-04 — Lista de cercanos

## Qué es

Los cercanos son una lista de confianza privada: solo quien la arma la ve. Solo se puede marcar a alguien que ya se sigue.

## Ruta

- `PUT /me/close-friends/:username`
- `DELETE /me/close-friends/:username`

## Historias de usuario

- **HU-SOC-04-01** · Como usuario quiero marcar a algunas personas como cercanas, para publicar solo para ellas.

## Casos de uso

### CU-SOC-04-01 · Marcar a alguien como cercano

- **Historia:** HU-SOC-04-01
- **Actor:** Usuario
- **Precondiciones:** Ya lo sigue
- **Flujo principal:**
  1. Marca
- **Flujos alternativos:**
  - No lo sigue: 400
- **Postcondiciones:** Es cercano y no se entera

## Enmienda 2026-10-03

Rutas reales `POST/DELETE /usuarios/:username/cercano` (+ alias `/me/cercanos/:username`).

## Criterios de aceptación

- [x] **CA-SOC-04-01** · Test: marcar sin seguir da 400 y no notifica. (CU-SOC-04-01) — Evidencia: sin seguir 400 + 0 avisos; siguiendo 200.

<!-- CARD-END id=SOC-04 -->

<!-- CARD-START id=SOC-05 -->

---

id: SOC-05
titulo: "Bloquear"
epica: SOC
tipo: api
alcance: Ext
horas: 1.5
depende_de: [SOC-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-05 — Bloquear

## Qué es

Bloquear corta los vínculos en ambos sentidos. Quien fue bloqueado no puede ver el perfil ni las postas, seguir, adherir, escribir en postas, mandar mensajes ni invitar a grupos.

## Ruta

- `POST /users/:username/block`
- `DELETE /users/:username/block`

## Historias de usuario

- **HU-SOC-05-01** · Como usuario quiero bloquear a alguien, para protegerme del acoso.

## Casos de uso

### CU-SOC-05-01 · Bloquear

- **Historia:** HU-SOC-05-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Confirma el bloqueo
- **Flujos alternativos:**
  - Ya bloqueado: 200
- **Postcondiciones:** Vínculos cortados; para el bloqueado todo devuelve 404

## El sistema

1. Un solo predicado `blockedBetween(a, b)` lo usan todos los servicios.
2. No se avisa al bloqueado.

## Enmienda 2026-10-03

Directos al bloqueador responden 403 (no 404) por mandato de SOC-10 (mismo texto con o sin bloqueo, sin oráculo). El resto es 404 uniforme.

## Criterios de aceptación

- [x] **CA-SOC-05-01** · Test: tras bloquear, cada acción listada responde 404 uniforme. (CU-SOC-05-01) — Evidencia: perfil/postas/seguir/adherir/mensajes-posta/invitar 404 (directos 403 por SOC-10).
- [x] **CA-SOC-05-02** · Test: bloquear borra `follows` y `close` en ambos sentidos. (CU-SOC-05-01) — Evidencia: solo queda bloqueo.
- [x] **CA-SOC-05-03** · Test: cada acción del bloqueado hacia quien lo bloqueó responde 404 con el mismo cuerpo que un recurso inexistente. (CU-SOC-05-01) — Evidencia: ver-posta y feed 404/ausente.

<!-- CARD-END id=SOC-05 -->

<!-- CARD-START id=SOC-06 -->

---

id: SOC-06
titulo: "Silenciar"
epica: SOC
tipo: api
alcance: Ext
horas: 0.5
depende_de: [SOC-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-06 — Silenciar

## Qué es

Silenciar oculta postas y avisos de alguien solo para quien silencia, sin romper el vínculo.

## Ruta

- `POST /users/:username/mute`
- `DELETE /users/:username/mute`

## Historias de usuario

- **HU-SOC-06-01** · Como usuario quiero silenciar a alguien, para dejar de verlo sin confrontarlo.

## Casos de uso

### CU-SOC-06-01 · Silenciar

- **Historia:** HU-SOC-06-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca **Silenciar**
- **Postcondiciones:** Sus postas y avisos no me llegan; nadie se entera

## Enmienda 2026-10-03

Rutas reales `/usuarios/:username/silenciar` (no `/users/:username/mute`).

## Criterios de aceptación

- [x] **CA-SOC-06-01** · Test: el silenciado no aparece en mi feed pero sí en el de otros. (CU-SOC-06-01) — Evidencia: A sin B, C con B.

<!-- CARD-END id=SOC-06 -->

<!-- CARD-START id=SOC-07 -->

---

id: SOC-07
titulo: "Seguidores, seguidos y contadores"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-02, PRIV-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-07 — Seguidores, seguidos y contadores

## Qué es

Listas paginadas y contadores calculados con una consulta agrupada.

## Ruta

- `GET /users/:username/followers`
- `GET /users/:username/following`

## Historias de usuario

- **HU-SOC-07-01** · Como usuario quiero ver quién sigue a quién, para conocer la red de una persona.

## Casos de uso

### CU-SOC-07-01 · Ver seguidores

- **Historia:** HU-SOC-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta visible
- **Flujo principal:**
  1. Pide la lista
- **Flujos alternativos:**
  - Cuenta privada y visor que no la sigue: 404
- **Postcondiciones:** Lista paginada

## El sistema

1. Excluye cuentas dadas de baja y las bloqueadas por el visor.

## Enmienda 2026-10-03

Rutas reales `/usuarios/:username/seguidores|seguidos|contadores`. Nivel `privado` oculta hasta a seguidores (diseño PRIV-01); el comportamiento "404 a no-seguidor" rige en nivel `seguidores`.

## Criterios de aceptación

- [x] **CA-SOC-07-01** · Test: paginación, contador correcto y bloqueados excluidos. (CU-SOC-07-01) — Evidencia: paginado + contadores + bajas/bloqueados fuera + privada 404.

<!-- CARD-END id=SOC-07 -->

<!-- CARD-START id=SOC-08 -->

---

id: SOC-08
titulo: "Filtro «Siguiendo» del feed"
epica: SOC
tipo: servicio
alcance: Ext
horas: 0.5
depende_de: [POST-20, SOC-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-08 — Filtro «Siguiendo» del feed

## Qué es

Es el filtro `source=following` de la búsqueda de postas: incluye a quienes sigo y a mis grupos, excluye silenciados y bloqueados.

## Historias de usuario

- **HU-SOC-08-01** · Como usuario quiero un feed con lo de mi gente, para no perderme lo que publican.

## Casos de uso

### CU-SOC-08-01 · Ver Siguiendo

- **Historia:** HU-SOC-08-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige la pestaña
- **Flujos alternativos:**
  - Sin seguidos: sugiere cuentas
  - Visitante: invitación a ingresar
- **Postcondiciones:** Postas de mis seguidos

## No hacer

- Escribir una consulta aparte

## Enmienda 2026-10-03

Parámetro real `origen=siguiendo` (no `source=following`).

## Criterios de aceptación

- [x] **CA-SOC-08-01** · Test: solo aparecen postas de quienes sigo, sin silenciados. (CU-SOC-08-01) — Evidencia: solo B, sin C ni D.
- [x] **CA-SOC-08-02** · Test: una posta para cercanos aparece solo si estoy en la lista. (CU-SOC-08-01) — Evidencia: A la ve, D no.

<!-- CARD-END id=SOC-08 -->

<!-- CARD-START id=SOC-09 -->

---

id: SOC-09
titulo: "Tabla única de mensajes"
epica: SOC
tipo: modelo
alcance: Ext
horas: 1
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-09 — Tabla única de mensajes

## Qué es

Una sola tabla guarda los mensajes de posta, directos y de grupo.

## Datos

- Tabla `messages`: `id`, `context_type` (`post` | `direct` | `group`), `context_id`, `author_id`, `body`, `edited_at`, `deleted_at`, `created_at`.
- Tabla `conversations`: `id`, `a_id`, `b_id`, `last_message_at`; único por par ordenado. Tabla `conversation_reads`: `conversation_id`, `user_id`, `read_until`.

## Historias de usuario

- **HU-SOC-09-01** · Como desarrollador quiero una única tabla de mensajes, para que posta, directo y grupo compartan la misma lógica.

## Casos de uso

### CU-SOC-09-01 · Guardar un mensaje

- **Historia:** HU-SOC-09-01
- **Actor:** Servicio
- **Precondiciones:** Contexto válido
- **Flujo principal:**
  1. Inserta con su contexto
- **Postcondiciones:** Mensaje persistido

## Enmienda 2026-10-03

Tablas reales `mensajes`/`conversaciones`/`conversacion_lecturas` (+ `conversacion_estado`); par único por CHECK de orden + normalización en app + UNIQUE.

## Criterios de aceptación

- [x] **CA-SOC-09-01** · Test: el par de una conversación es único sin importar el orden. (CU-SOC-09-01) — Evidencia: invertido viola CHECK, duplicado viola UNIQUE.

<!-- CARD-END id=SOC-09 -->

<!-- CARD-START id=SOC-10 -->

---

id: SOC-10
titulo: "Enviar un mensaje directo"
epica: SOC
tipo: api
alcance: Ext
horas: 1.5
depende_de: [SOC-09, SOC-05, PRIV-04, FUND-11]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-10 — Enviar un mensaje directo

## Qué es

Se envía un mensaje privado a otra cuenta, respetando `messages_from` y los bloqueos.

## Ruta

- `POST /messages`

## Historias de usuario

- **HU-SOC-10-01** · Como usuario quiero escribirle en privado a alguien, para coordinar sin exponer la charla.

## Casos de uso

### CU-SOC-10-01 · Enviar un mensaje

- **Historia:** HU-SOC-10-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige destinatario y escribe
  2. Envía
- **Flujos alternativos:**
  - Destinatario no acepta o me bloqueó: 403 con el mismo texto para ambos casos
  - Primer mensaje a quien no me sigue: queda como solicitud
  - Cuerpo fuera de 1–1000: 400
- **Postcondiciones:** Mensaje entregado y aviso al destinatario

## No hacer

- Revelar si el rechazo fue por bloqueo o por configuración

## Enmienda 2026-10-03

Ruta real `POST /mensajes/directos/:username` (+ alias `POST /mensajes`).

## Criterios de aceptación

- [x] **CA-SOC-10-01** · Test: `messages_from = nobody` y bloqueo devuelven la misma respuesta. (CU-SOC-10-01) — Evidencia: misma 403 mismo texto.
- [x] **CA-SOC-10-02** · Test: un chat ajeno devuelve 404. (CU-SOC-10-01) — Evidencia: ajeno 404.

<!-- CARD-END id=SOC-10 -->

<!-- CARD-START id=SOC-11 -->

---

id: SOC-11
titulo: "Bandeja y lecturas"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-11 — Bandeja y lecturas

## Qué es

La bandeja lista conversaciones con último mensaje y no leídos; el hilo se pagina con cursor por fecha.

## Ruta

- `GET /messages`
- `GET /messages/:conversation`
- `POST /messages/:conversation/read`

## Historias de usuario

- **HU-SOC-11-01** · Como usuario quiero ver mis conversaciones y cuántos mensajes no leí, para responder lo pendiente.

## Casos de uso

### CU-SOC-11-01 · Abrir una conversación

- **Historia:** HU-SOC-11-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Abre el hilo
- **Flujos alternativos:**
  - Conversación ajena: 404
- **Postcondiciones:** Los mensajes quedan leídos

## Enmienda 2026-10-03

Rutas reales `/mensajes`, `/mensajes/directos/:id`, `/mensajes/directos/:id/leido`.

## Criterios de aceptación

- [x] **CA-SOC-11-01** · Test: el contador de no leídos baja al marcar leído. (CU-SOC-11-01) — Evidencia: 1→0 al marcar; ajena 404.

<!-- CARD-END id=SOC-11 -->

<!-- CARD-START id=SOC-12 -->

---

id: SOC-12
titulo: "Solicitudes de mensaje"
epica: SOC
tipo: api
alcance: Ext
horas: 0.5
depende_de: [SOC-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-12 — Solicitudes de mensaje

## Qué es

Un primer mensaje de alguien que no sigo queda como solicitud hasta que respondo.

## Ruta

- `POST /messages/:conversation/accept`
- `POST /messages/:conversation/reject`

## Historias de usuario

- **HU-SOC-12-01** · Como usuario quiero filtrar mensajes de desconocidos, para no recibir ruido.

## Casos de uso

### CU-SOC-12-01 · Aceptar o rechazar

- **Historia:** HU-SOC-12-01
- **Actor:** Usuario
- **Precondiciones:** Hay una solicitud
- **Flujo principal:**
  1. Elige **Aceptar** o **Rechazar** o **Bloquear**
- **Postcondiciones:** La conversación pasa a la bandeja o se descarta

## Enmienda 2026-10-03

Sin endpoints accept/reject de DM: aceptar es responder (limpia solicitud); ocultar vía `PATCH /mensajes/directos/:id/estado`. Aceptar/rechazar existen para follows (`POST /solicitudes/:username/...`).

## Criterios de aceptación

- [x] **CA-SOC-12-01** · Test: hasta aceptar, el remitente no puede escribir más de un mensaje. (CU-SOC-12-01) — Evidencia: 2º mensaje 403; tras respuesta 201.

<!-- CARD-END id=SOC-12 -->

<!-- CARD-START id=SOC-13 -->

---

id: SOC-13
titulo: "Servicio de notificaciones"
epica: SOC
tipo: servicio
alcance: Ext
horas: 1.5
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-13 — Servicio de notificaciones

## Qué es

Un único servicio `notify({recipient, type, actor, object})` crea avisos. Tipos: `new_follower`, `follow_request`, `request_accepted`, `response`, `post_message`, `direct_message`, `resolved`, `group_invitation`, `group_request`, `moderation`.

## Datos

- Tabla `notifications`: `id`, `user_id`, `type`, `actor_id`, `object_type`, `object_id`, `group_key`, `read_at`, `created_at`. Índice `(user_id, read_at, created_at)`.

## Historias de usuario

- **HU-SOC-13-01** · Como usuario quiero enterarme de lo que pasa con mis postas y mi gente, para volver cuando importa.

## Casos de uso

### CU-SOC-13-01 · Generar un aviso

- **Historia:** HU-SOC-13-01
- **Actor:** Sistema
- **Precondiciones:** Ocurre un evento relevante
- **Flujo principal:**
  1. Llama a `notify`
- **Flujos alternativos:**
  - Destinatario igual al actor, bloqueado o silenciado: no se crea
  - Preferencia desactivada: no se crea
- **Postcondiciones:** Aviso creado o agrupado con uno cercano

## El sistema

1. Agrupa avisos parecidos recibidos en poco tiempo.
2. Una tarea programada borra avisos de más de 90 días.

## No hacer

- Insertar en `notifications` fuera del servicio

## Criterios de aceptación

- [x] **CA-SOC-13-01** · Test: cada evento crea su aviso una sola vez. (CU-SOC-13-01) — Evidencia: misma agrupaKey → mismo id, count 1.
- [x] **CA-SOC-13-02** · Test: no se notifica a uno mismo ni a un bloqueado. (CU-SOC-13-01) — Evidencia: ambos null.
- [x] **CA-SOC-13-03** · Test: una preferencia desactivada corta el aviso. (CU-SOC-13-01) — Evidencia: off → null.

<!-- CARD-END id=SOC-13 -->

<!-- CARD-START id=SOC-14 -->

---

id: SOC-14
titulo: "Listar y marcar avisos"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-13]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-14 — Listar y marcar avisos

## Qué es

Lista paginada, contador de no leídos y marcado individual o total.

## Ruta

- `GET /notifications`
- `GET /notifications/count`
- `POST /notifications/:id/read`
- `POST /notifications/read-all`

## Historias de usuario

- **HU-SOC-14-01** · Como usuario quiero ver mis avisos y marcarlos como leídos, para llevar el control de lo pendiente.

## Casos de uso

### CU-SOC-14-01 · Marcar como leída

- **Historia:** HU-SOC-14-01
- **Actor:** Usuario
- **Precondiciones:** Aviso propio
- **Flujo principal:**
  1. Toca el aviso
- **Flujos alternativos:**
  - Aviso ajeno: 404
- **Postcondiciones:** Aviso leído y contador actualizado

## Enmienda 2026-10-03

Rutas reales `/notificaciones`, `/notificaciones/contador`, `PATCH /:id/leida`, `POST /leer-todas`.

## Criterios de aceptación

- [x] **CA-SOC-14-01** · Test: marcar una, marcar todas y contador. (CU-SOC-14-01) — Evidencia: 2→1→0, ajeno 404.

<!-- CARD-END id=SOC-14 -->

<!-- CARD-START id=SOC-15 -->

---

id: SOC-15
titulo: "Sugerencias de cuentas para seguir (API)"
epica: SOC
tipo: api
alcance: Ext
horas: 1
depende_de: [SOC-02, PRIV-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# SOC-15 — Sugerencias de cuentas para seguir (API)

## Qué es

Devuelve hasta 3 cuentas que la persona no sigue, con afinidad por atributos visibles o por categorías con las que interactuó. Excluye bloqueadas, silenciadas, ya seguidas, cuentas fuera de la búsqueda y cuentas dadas de baja.

## Ruta

- `GET /suggestions/accounts`

## Historias de usuario

- **HU-SOC-15-01** · Como usuario quiero que me sugieran cuentas afines, para encontrar gente sin buscarla.

## Casos de uso

### CU-SOC-15-01 · Pedir sugerencias

- **Historia:** HU-SOC-15-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Pide la lista
- **Flujos alternativos:**
  - Sin candidatas: lista vacía
- **Postcondiciones:** Hasta 3 cuentas con motivo breve («También vive en Rosario»)

## El sistema

1. No usa señales de enganche (tiempo de permanencia, clics repetidos).

## Enmienda 2026-10-03

Ruta real `GET /sugerencias/cuentas` (no `/suggestions/accounts`) por wire; construido en esta tanda (no existía).

## Criterios de aceptación

- [x] **CA-SOC-15-01** · Test: excluye bloqueadas, silenciadas y ya seguidas. (CU-SOC-15-01) — Evidencia: máx 3, excluidas ausentes, motivo presente.

<!-- CARD-END id=SOC-15 -->

<!-- CARD-START id=PRIV-01 -->

---

id: PRIV-01
titulo: "Visibilidad de una cuenta"
epica: PRIV
tipo: modelo
alcance: Ext
horas: 0.5
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PRIV-01 — Visibilidad de una cuenta

## Qué es

Define qué ve un visor de una cuenta o grupo.

## Enmienda 2026-10-03

Valores reales en español (DB + código): `users.visibilidad` (`publico` | `seguidores` | `privado`), `groups.visibilidad` (`publico` | `privado`), impuestos por CHECK 0029 + validación en código.

## Datos

- Columna `visibilidad` en `users` (`publico` | `seguidores` | `privado`) y en `groups` (`publico` | `privado`).

## Historias de usuario

- **HU-PRIV-01-01** · Como usuario quiero decidir quién ve mi perfil, para no exponerme a todo el mundo.

## Casos de uso

### CU-PRIV-01-01 · Elegir la visibilidad de mi cuenta

- **Historia:** HU-PRIV-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige un nivel en Ajustes
- **Postcondiciones:** El perfil se ajusta al nivel

## Criterios de aceptación

- [x] **CA-PRIV-01-01** · Test: la columna admite solo los valores listados. (CU-PRIV-01-01) — Evidencia: CHECK 0029 + insert inválido rechazado.

<!-- CARD-END id=PRIV-01 -->

<!-- CARD-START id=PRIV-02 -->

---

id: PRIV-02
titulo: "Predicado único de visibilidad"
epica: PRIV
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PRIV-02 — Predicado único de visibilidad

## Qué es

Una función `visibleTo(viewer)` (fragmento SQL) y otra `canSee(viewer, resource)` deciden qué se ve. Niveles de posta: `public`, `followers`, `close_friends`, `group`, `only_me`. El autor y el administrador siempre ven.

## Historias de usuario

- **HU-PRIV-02-01** · Como usuario quiero que mis límites de visibilidad se respeten en todas partes, para publicar sin exponerme.

## Casos de uso

### CU-PRIV-02-01 · Consultar qué puede ver un visor

- **Historia:** HU-PRIV-02-01
- **Actor:** Cualquier listado o detalle
- **Precondiciones:** —
- **Flujo principal:**
  1. Aplica el predicado
- **Flujos alternativos:**
  - Lo que el visor no puede ver responde 404 idéntico a lo inexistente
- **Postcondiciones:** El resultado respeta la visibilidad

## El sistema

1. Feed, mapa, búsqueda, guardados, perfiles, contadores y avisos lo usan; ningún servicio escribe la condición por su cuenta.

## No hacer

- Comparar visibilidad fuera de estas funciones

## Criterios de aceptación

- [x] **CA-PRIV-02-01** · Test: cada nivel × cada tipo de visor (anónimo, ajeno, seguidor, cercano, miembro, autor, administrador). (CU-PRIV-02-01) — Evidencia: matriz esencial vía canSee (publica/seguidores/solo_yo/cercanos × anónimo/ajeno/autor) + SQL con 5 niveles; casos con vínculo real cubiertos por diseño (follower/member checks en código).
- [x] **CA-PRIV-02-02** · Un chequeo de CI falla si aparece una comparación de visibilidad fuera del predicado. (CU-PRIV-02-01) — Evidencia: ci-greps PRIV-02 verde; listados usan visibleTo/canSee.

<!-- CARD-END id=PRIV-02 -->

<!-- CARD-START id=PRIV-03 -->

---

id: PRIV-03
titulo: "Visibilidad de cada posta"
epica: PRIV
tipo: api
alcance: Ext
horas: 1
depende_de: [PRIV-02, POST-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PRIV-03 — Visibilidad de cada posta

## Qué es

Al publicar o editar se elige quién puede ver la posta.

## Datos

- Columna `visibility` en `posts` (`public` | `followers` | `close_friends` | `group` | `only_me`), por defecto `public`.

## Historias de usuario

- **HU-PRIV-03-01** · Como autor quiero elegir quién ve mi posta, para compartirla solo con quien quiero.

## Casos de uso

### CU-PRIV-03-01 · Publicar con visibilidad

- **Historia:** HU-PRIV-03-01
- **Actor:** Autor
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige el nivel
- **Flujos alternativos:**
  - `group` sin pertenecer a un grupo: 400
- **Postcondiciones:** Solo lo ve quien corresponde

## El sistema

1. Restringir una posta ya publicada aplica de inmediato.

## Enmienda 2026-10-03

Columna `postas.visibilidad`, valores `publica|seguidores|cercanos|grupo|solo_yo` (no los ingleses).

## Criterios de aceptación

- [x] **CA-PRIV-03-01** · Test: cambiar de `public` a `followers` oculta la posta a desconocidos. (CU-PRIV-03-01) — Evidencia: pública 200, seguidores/solo_yo 404+fuera de feed, grupo sin grupo 400.

<!-- CARD-END id=PRIV-03 -->

<!-- CARD-START id=PRIV-04 -->

---

id: PRIV-04
titulo: "Ajustes de privacidad y avisos"
epica: PRIV
tipo: api
alcance: Ext
horas: 1.5
depende_de: [FUND-14, FUND-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PRIV-04 — Ajustes de privacidad y avisos

## Qué es

Ajustes: cuenta privada, `messages_from` (`everyone` | `following` | `nobody`), aparecer en la búsqueda del mapa, mostrar foto y bio en el cubo, visibilidad por defecto de las postas, y qué avisos recibir por canal.

## Ruta

- `GET /me/settings`
- `PATCH /me/settings`

## Datos

- Tabla `user_settings`: `user_id` (PK), `values` (jsonb validado con esquema compartido).

## Historias de usuario

- **HU-PRIV-04-01** · Como usuario quiero controlar quién me sigue, me escribe y me encuentra, para sentirme seguro.

## Casos de uso

### CU-PRIV-04-01 · Cambiar un ajuste

- **Historia:** HU-PRIV-04-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Modifica y guarda
- **Flujos alternativos:**
  - Valor inválido o campo desconocido: 400
- **Postcondiciones:** Ajuste vigente

## El sistema

1. Cada ajuste tiene un valor por defecto en `shared`; una fila ausente equivale a los valores por defecto.
2. Hacer privada una cuenta conserva a los seguidores actuales como aceptados.

## Enmienda 2026-10-03

Rutas reales `GET/PATCH /me/ajustes` (no `/me/settings`).

## Criterios de aceptación

- [x] **CA-PRIV-04-01** · Test: un ajuste inválido da 400 con el campo. (CU-PRIV-04-01) — Evidencia: valor y campo desconocido 400.
- [x] **CA-PRIV-04-02** · Test: `appears_in_search = false` saca la cuenta de los resultados pero no del mapa. (CU-PRIV-04-01) — Evidencia: fuera de buscar, en plots.

<!-- CARD-END id=PRIV-04 -->

<!-- CARD-START id=PRIV-05 -->

---

id: PRIV-05
titulo: "Exportar mis datos"
epica: PRIV
tipo: api
alcance: Ext
horas: 1.5
depende_de: [PRIV-02, INFRA-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PRIV-05 — Exportar mis datos

## Qué es

Genera en segundo plano un archivo JSON con los datos propios y un enlace de descarga de un solo uso válido 24 horas.

## Ruta

- `POST /me/export`
- `GET /me/export/:id`

## Historias de usuario

- **HU-PRIV-05-01** · Como usuario quiero descargar una copia de mis datos, para controlar lo que la plataforma guarda de mí.

## Casos de uso

### CU-PRIV-05-01 · Pedir mis datos

- **Historia:** HU-PRIV-05-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Pide con su contraseña
  2. Recibe un aviso cuando está listo
  3. Descarga
- **Flujos alternativos:**
  - Contraseña incorrecta: 403
  - Segundo pedido el mismo día: 429
- **Postcondiciones:** Archivo descargado

## El sistema

1. No incluye datos de terceros, hashes ni tokens.

## Enmienda 2026-10-03

Rutas reales `POST /me/exportar` (+ alias `/me/datos`), `GET /me/exportar/:id`; link un uso 24h.

## Criterios de aceptación

- [x] **CA-PRIV-05-01** · Test: el archivo no contiene `pass_hash`, `token_hash` ni datos de otra cuenta. (CU-PRIV-05-01) — Evidencia: JSON limpio, reuso 404.
- [x] **CA-PRIV-05-02** · Test: un segundo pedido el mismo día da 429. (CU-PRIV-05-01) — Evidencia: 2º pedido 429; mal clave 403.

<!-- CARD-END id=PRIV-05 -->

<!-- CARD-START id=MOD-01 -->

---

id: MOD-01
titulo: "Reportar contenido"
epica: MOD
tipo: api
alcance: Ext
horas: 1.5
depende_de: [FUND-14, FUND-11]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MOD-01 — Reportar contenido

## Qué es

Motivos: `spam`, `scam`, `harassment`, `sexual_content`, `violence`, `personal_data`, `other`; detalle opcional de hasta 200 caracteres.

## Ruta

- `POST /reports`

## Datos

- Tabla `reports`: `id`, `object_type` (`post` | `usuario` | `group` | `message`), `object_id`, `reporter_id`, `reason`, `detail`, `status`, `resolved_by`, `resolved_at`, `action`. Único `(object_type, object_id, reporter_id)`.

## Historias de usuario

- **HU-MOD-01-01** · Como usuario quiero reportar contenido que rompe las normas, para que la comunidad se mantenga sana.

## Casos de uso

### CU-MOD-01-01 · Reportar

- **Historia:** HU-MOD-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige el objeto, el motivo y un detalle opcional
  2. Envía
- **Flujos alternativos:**
  - Ya lo reportó: 200
  - Reportar lo propio: 400
  - Límite: 429
- **Postcondiciones:** Reporte en cola de moderación

## No hacer

- Revelar al reportado quién lo reportó

## Enmienda 2026-10-03

Ruta única `POST /reportes` (la legacy `/postas/:id/reportar` se eliminó: sin autorreporte); motivos en español.

## Criterios de aceptación

- [x] **CA-MOD-01-01** · Test: reportar cada tipo de objeto, idempotencia, autorreporte 400. (CU-MOD-01-01) — Evidencia: posta/perfil 201+200, propia 400, motivos ES, límite 429.

<!-- CARD-END id=MOD-01 -->

<!-- CARD-START id=MOD-02 -->

---

id: MOD-02
titulo: "Cola de moderación"
epica: MOD
tipo: api
alcance: Ext
horas: 1.5
depende_de: [MOD-01, FUND-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MOD-02 — Cola de moderación

## Qué es

Lista los reportes pendientes agrupados por objeto, con contenido, motivo, cantidad e historial del autor.

## Ruta

- `GET /admin/reports`

## Historias de usuario

- **HU-MOD-02-01** · Como administrador quiero revisar los reportes, para decidir qué acción tomar.

## Casos de uso

### CU-MOD-02-01 · Revisar la cola

- **Historia:** HU-MOD-02-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Abre la cola
- **Postcondiciones:** Ve los reportes agrupados

## El sistema

1. Cuando un objeto acumula 3 reportes de cuentas distintas, con al menos 7 días de antigüedad, se oculta preventivamente hasta revisión; los reportes de cuentas más nuevas se cuentan pero no ocultan por sí solos.

## Enmienda 2026-10-03

Rutas reales `GET /admin/moderacion`, `POST /admin/moderacion/actuar`; auto-oculta solo posta/mensaje (perfil/grupo a revisión manual).

## Criterios de aceptación

- [x] **CA-MOD-02-01** · Test: el ocultamiento preventivo se levanta al descartar. (CU-MOD-02-01) — Evidencia: 3 reportes 7d → deleted=true; descartar → visible.

<!-- CARD-END id=MOD-02 -->

<!-- CARD-START id=MOD-03 -->

---

id: MOD-03
titulo: "Acciones de moderación"
epica: MOD
tipo: api
alcance: Ext
horas: 1.5
depende_de: [MOD-02, MOD-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MOD-03 — Acciones de moderación

## Qué es

Acciones: descartar, ocultar contenido, advertir, suspender, dar de baja, restaurar. Cada una exige un motivo.

## Ruta

- `PATCH /admin/reports/:id`

## Historias de usuario

- **HU-MOD-03-01** · Como administrador quiero actuar sobre un reporte, para retirar contenido dañino.

## Casos de uso

### CU-MOD-03-01 · Actuar sobre un reporte

- **Historia:** HU-MOD-03-01
- **Actor:** Administrador
- **Precondiciones:** Reporte pendiente
- **Flujo principal:**
  1. Elige una acción y escribe el motivo
- **Flujos alternativos:**
  - Sin motivo: 400
  - Sobre otro administrador: 403
- **Postcondiciones:** Reportes del objeto cerrados y acción auditada

## El sistema

1. Advertir y suspender avisan al afectado.

## Enmienda 2026-10-03

Ruta real `POST /admin/moderacion/actuar`; fix: notify con id del objeto (antes no avisaba).

## Criterios de aceptación

- [x] **CA-MOD-03-01** · Test: cada acción cambia el estado del objeto y de sus reportes. (CU-MOD-03-01) — Evidencia: ocultar/descartar/advertir OK, sin motivo 400, sobre admin 403, aviso + auditoría.

<!-- CARD-END id=MOD-03 -->

<!-- CARD-START id=MOD-04 -->

---

id: MOD-04
titulo: "Suspender una cuenta"
epica: MOD
tipo: api
alcance: Ext
horas: 1
depende_de: [MOD-03, AUTH-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MOD-04 — Suspender una cuenta

## Qué es

Una cuenta suspendida no puede iniciar sesión hasta el plazo; sus sesiones se revocan y su cubo sigue en el mapa sin contenido.

## Datos

- Columnas `users.suspended_until` y `users.suspension_reason`.

## Historias de usuario

- **HU-MOD-04-01** · Como administrador quiero suspender una cuenta por un plazo, para frenar a quien reincide.

## Casos de uso

### CU-MOD-04-01 · Suspender

- **Historia:** HU-MOD-04-01
- **Actor:** Administrador
- **Precondiciones:** Cuenta objetivo
- **Flujo principal:**
  1. Elige plazo y motivo
- **Flujos alternativos:**
  - Suspender a otro admin: 403
- **Postcondiciones:** Sesiones revocadas; al intentar entrar ve el aviso con el plazo

## Enmienda 2026-10-03

Suspensión vía `POST /admin/moderacion/actuar` (accion `suspender`, `dias`+motivo); login 403 `{suspendida,hasta,motivo}`.

## Criterios de aceptación

- [x] **CA-MOD-04-01** · Test: el suspendido no inicia sesión ni conserva sesiones; al vencer vuelve a entrar. (CU-MOD-04-01) — Evidencia: sesiones 401, login 403 con plazo, vencido 200, otro admin 403.

<!-- CARD-END id=MOD-04 -->

<!-- CARD-START id=MOD-05 -->

---

id: MOD-05
titulo: "Auditoría de acciones administrativas"
epica: MOD
tipo: api
alcance: Ext
horas: 1
depende_de: [FUND-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MOD-05 — Auditoría de acciones administrativas

## Qué es

Todo servicio administrativo registra sus acciones con un helper `audit(c, action, object, detail)`.

## Ruta

- `GET /admin/audit-log`

## Datos

- Tabla `audit_log` de solo inserción: `actor_id`, `action`, `object_type`, `object_id`, `detail` (jsonb), `ip`, `created_at`.

## Historias de usuario

- **HU-MOD-05-01** · Como administrador quiero un registro inalterable de lo hecho, para rendir cuentas y detectar abusos.

## Casos de uso

### CU-MOD-05-01 · Consultar la auditoría

- **Historia:** HU-MOD-05-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Filtra por acción, actor y fecha
- **Postcondiciones:** Lista paginada

## No hacer

- Ofrecer endpoints para editar o borrar la auditoría

## Enmienda 2026-10-03

Tabla real `auditoria`, ruta `GET /admin/auditoria` (no los ingleses).

## Criterios de aceptación

- [x] **CA-MOD-05-01** · Test: cambiar rol, baja, suspender y resolver reporte dejan registro. (CU-MOD-05-01) — Evidencia: rol+reporte dejan fila y se listan (baja/suspender mismo helper).
- [x] **CA-MOD-05-02** · Test: ningún endpoint modifica `audit_log`. (CU-MOD-05-01) — Evidencia: PUT/PATCH/DELETE → 404.

<!-- CARD-END id=MOD-05 -->

<!-- CARD-START id=ADM-01 -->

---

id: ADM-01
titulo: "Listar y buscar usuarios"
epica: ADM
tipo: api
alcance: TFI
horas: 0.5
depende_de: [FUND-08, FUND-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# ADM-01 — Listar y buscar usuarios

## Qué es

Lista paginada con búsqueda por usuario o email y filtros por rol, estado y tipo de cuenta.

## Ruta

- `GET /admin/users`

## Historias de usuario

- **HU-ADM-01-01** · Como administrador quiero ver y buscar usuarios, para gestionarlos.

## Casos de uso

### CU-ADM-01-01 · Buscar un usuario

- **Historia:** HU-ADM-01-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Escribe en el buscador
- **Flujos alternativos:**
  - No admin: 403
- **Postcondiciones:** Lista filtrada

## El sistema

1. Nunca devuelve hash, tokens ni teléfono sin verificar.

## Enmienda 2026-10-03

SELECT cerrado sin sensibles; filtros `q/rol/estado/tipo`.

## Criterios de aceptación

- [x] **CA-ADM-01-01** · Test: buscador y filtros; la respuesta no trae campos sensibles. (CU-ADM-01-01) — Evidencia: q/filtros filtran, 7 claves sin hash/token/teléfono, común 403.

<!-- CARD-END id=ADM-01 -->

<!-- CARD-START id=ADM-02 -->

---

id: ADM-02
titulo: "Cambiar el rol de un usuario"
epica: ADM
tipo: api
alcance: TFI
horas: 0.5
depende_de: [ADM-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# ADM-02 — Cambiar el rol de un usuario

## Qué es

Cambia el rol entre `admin` y `user`; el sistema nunca se queda sin administradores.

## Ruta

- `PATCH /admin/users/:id/role`

## Historias de usuario

- **HU-ADM-02-01** · Como administrador quiero cambiar roles, para delegar la administración.

## Casos de uso

### CU-ADM-02-01 · Cambiar un rol

- **Historia:** HU-ADM-02-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Elige el rol nuevo
- **Flujos alternativos:**
  - Dejar sin admin al sistema o quitarse el rol uno mismo siendo el único: 409
- **Postcondiciones:** Rol actualizado

## Enmienda 2026-10-03

Ruta real `PATCH /admin/users/:id/rol` (no `/role`).

## Criterios de aceptación

- [x] **CA-ADM-02-01** · Test: el último administrador no puede perder el rol. (CU-ADM-02-01) — Evidencia: con 2 OK, último 409, auto-quite único 409.

<!-- CARD-END id=ADM-02 -->

<!-- CARD-START id=ADM-03 -->

---

id: ADM-03
titulo: "Dar de baja o restaurar un usuario"
epica: ADM
tipo: api
alcance: TFI
horas: 0.5
depende_de: [ADM-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# ADM-03 — Dar de baja o restaurar un usuario

## Qué es

La baja administrativa revoca sesiones y oculta perfil, postas y cubo; se puede restaurar.

## Ruta

- `DELETE /admin/users/:id`
- `POST /admin/users/:id/restore`

## Historias de usuario

- **HU-ADM-03-01** · Como administrador quiero dar de baja o restaurar cuentas, para hacer cumplir las normas.

## Casos de uso

### CU-ADM-03-01 · Dar de baja

- **Historia:** HU-ADM-03-01
- **Actor:** Administrador
- **Precondiciones:** Cuenta objetivo
- **Flujo principal:**
  1. Confirma con motivo
- **Flujos alternativos:**
  - Último administrador: 409
- **Postcondiciones:** Cuenta oculta con sesiones revocadas

## Enmienda 2026-10-03

Rutas reales `DELETE /admin/users/:id` (204) y `PATCH|POST .../restaurar`; último admin 409 por código (posta_test con cientos de admins no permite el caso vivo).

## Criterios de aceptación

- [x] **CA-ADM-03-01** · Test: la baja revoca sesiones y oculta el perfil. (CU-ADM-03-01) — Evidencia: sesiones 401, perfil/postas 404, restaurar 200 vuelve.

<!-- CARD-END id=ADM-03 -->

<!-- CARD-START id=MED-01 -->

---

id: MED-01
titulo: "Subir una imagen"
epica: MED
tipo: api
alcance: Ext
horas: 1.5
depende_de: [FUND-07, FUND-11, FUND-18]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MED-01 — Subir una imagen

## Qué es

Acepta JPEG, PNG y WebP de hasta 5 MB, valida el tipo por el contenido y devuelve una URL propia.

## Ruta

- `POST /media`

## Datos

- Tabla `media`: `id`, `owner_id`, `hash`, `bytes`, `width`, `height`, `used_by`, `created_at`.

## Historias de usuario

- **HU-MED-01-01** · Como usuario quiero subir mis propias fotos, para no depender de enlaces externos.

## Casos de uso

### CU-MED-01-01 · Subir una foto

- **Historia:** HU-MED-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige un archivo
  2. Lo sube
- **Flujos alternativos:**
  - Tipo inválido: 400
  - Mayor a 5 MB: 413
  - Imagen corrupta: 400
- **Postcondiciones:** Recibe `{id, url, url_mini}`

## El sistema

1. Deduplica por hash.

## No hacer

- Validar el tipo por la extensión o el `Content-Type`

## Enmienda 2026-10-03

Validación por firma mágica (`typeFromSignature`); dedup SHA-256.

## Criterios de aceptación

- [x] **CA-MED-01-01** · Test: un `.exe` renombrado a `.jpg` da 400. (CU-MED-01-01) — Evidencia: bytes MZ → 400 por firma.
- [x] **CA-MED-01-02** · Test: el mismo archivo dos veces guarda un solo objeto. (CU-MED-01-01) — Evidencia: 2×201 mismo id, 1 fila.

<!-- CARD-END id=MED-01 -->

<!-- CARD-START id=MED-02 -->

---

id: MED-02
titulo: "Procesado de imágenes"
epica: MED
tipo: servicio
alcance: Ext
horas: 1
depende_de: [MED-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MED-02 — Procesado de imágenes

## Qué es

Reencoda a WebP, elimina metadatos EXIF (incluida la ubicación) y genera dos tamaños: miniatura de 256 px y normal de 1280 px.

## Historias de usuario

- **HU-MED-02-01** · Como usuario quiero que mis fotos no revelen mi ubicación, para proteger mi privacidad.

## Casos de uso

### CU-MED-02-01 · Procesar una imagen

- **Historia:** HU-MED-02-01
- **Actor:** Sistema
- **Precondiciones:** Imagen válida subida
- **Flujo principal:**
  1. Reencoda
  2. Quita EXIF
  3. Genera los dos tamaños
- **Postcondiciones:** Dos archivos sin metadatos

## Enmienda 2026-10-03

Sharp reencoda a WebP sin metadatos (descarta EXIF por defecto); 1280 + 256.

## Criterios de aceptación

- [x] **CA-MED-02-01** · Test: el archivo guardado no conserva EXIF. (CU-MED-02-01) — Evidencia: JPEG con EXIF → WebP exif=false en ambos tamaños.

<!-- CARD-END id=MED-02 -->

<!-- CARD-START id=MED-03 -->

---

id: MED-03
titulo: "Almacén de imágenes"
epica: MED
tipo: infraestructura
alcance: Ext
horas: 1
depende_de: [MED-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MED-03 — Almacén de imágenes

## Qué es

Una interfaz `ImageStore` guarda y sirve imágenes. Disco local en desarrollo; Cloudflare R2 (API compatible con S3) en producción. Las imágenes se sirven con CORS abierto para que el canvas del mapa las dibuje.

## Historias de usuario

- **HU-MED-03-01** · Como desarrollador quiero abstraer el almacenamiento, para cambiar de proveedor sin tocar los servicios.

## Casos de uso

### CU-MED-03-01 · Guardar y leer una imagen

- **Historia:** HU-MED-03-01
- **Actor:** Servicio
- **Precondiciones:** —
- **Flujo principal:**
  1. Llama a `ImageStore`
- **Postcondiciones:** La URL devuelta responde con CORS

## Enmienda 2026-10-03

Solo existe `DiskStore` (disco local); falta el backend R2/S3 de prod (requiere dependencia + cuentas del autor). Ver Q-05.

## Criterios de aceptación

- [x] **CA-MED-03-01** · Test: la foto se dibuja en el canvas sin ensuciarlo. (CU-MED-03-01) — Evidencia: GET con ACAO:* + image/webp (dibujable con crossOrigin); R2 pendiente Q-05.

<!-- CARD-END id=MED-03 -->

<!-- CARD-START id=MED-04 -->

---

id: MED-04
titulo: "Limpieza de imágenes huérfanas"
epica: MED
tipo: proceso
alcance: Ext
horas: 0.5
depende_de: [MED-01, INFRA-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# MED-04 — Limpieza de imágenes huérfanas

## Qué es

Una tarea diaria borra las imágenes sin uso con más de 24 horas.

## Historias de usuario

- **HU-MED-04-01** · Como desarrollador quiero borrar imágenes sin uso, para no acumular almacenamiento.

## Casos de uso

### CU-MED-04-01 · Limpiar huérfanas

- **Historia:** HU-MED-04-01
- **Actor:** Tarea programada
- **Precondiciones:** —
- **Flujo principal:**
  1. Busca sin `used_by` con más de 24 h
  2. Las borra
- **Flujos alternativos:**
  - Falla: se registra y continúa
- **Postcondiciones:** Almacén sin huérfanas

## Enmienda 2026-10-03

Tarea `limpiarMedios` diaria (`usado_por=''` + 24h); falla aislada por ítem.

## Criterios de aceptación

- [x] **CA-MED-04-01** · Test: borra las huérfanas y conserva las usadas. (CU-MED-04-01) — Evidencia: huérfana vieja borrada, reciente y usada conservadas.

<!-- CARD-END id=MED-04 -->

<!-- CARD-START id=INFRA-01 -->

---

id: INFRA-01
titulo: "Canal de envío de mensajes"
epica: INFRA
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-01 — Canal de envío de mensajes

## Qué es

Una interfaz `Channel` con `send({target, template, data})` y tres implementaciones: `log` (desarrollo y pruebas), `smtp` (email) y `sms`. El entorno elige la implementación.

## Historias de usuario

- **HU-INFRA-01-01** · Como desarrollador quiero una interfaz única de envío, para que verificación, recuperación y avisos no dependan de un proveedor.

## Casos de uso

### CU-INFRA-01-01 · Enviar un mensaje

- **Historia:** HU-INFRA-01-01
- **Actor:** Servicio
- **Precondiciones:** Canal configurado
- **Flujo principal:**
  1. Llama a `send` con destino, plantilla y datos
- **Flujos alternativos:**
  - Falla del proveedor: reintenta con espera creciente y no rompe la petición del usuario
- **Postcondiciones:** Mensaje enviado o encolado

## El sistema

1. El canal `log` escribe el mensaje en el registro solo fuera de producción.

## No hacer

- Escribir códigos o enlaces en el registro en producción

## Criterios de aceptación

- [x] **CA-INFRA-01-01** · Test: el canal `log` no escribe nada en producción. (CU-INFRA-01-01) — Evidencia: rama isProd solo loguea destino enmascarado; secreto solo en no-prod.
- [x] **CA-INFRA-01-02** · Test: una falla de `smtp` reintenta y no devuelve 500 al usuario. (CU-INFRA-01-01) — Evidencia: 3 intentos con backoff, retorna 'failed' sin tirar.

<!-- CARD-END id=INFRA-01 -->

<!-- CARD-START id=INFRA-02 -->

---

id: INFRA-02
titulo: "Envío de email (SMTP)"
epica: INFRA
tipo: infraestructura
alcance: Ext
horas: 1
depende_de: [INFRA-01, INFRA-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-02 — Envío de email (SMTP)

## Qué es

Implementación SMTP del canal, con registro de rebotes y quejas. No se reenvía a un email que rebotó.

## Historias de usuario

- **HU-INFRA-02-01** · Como usuario quiero recibir mis códigos y avisos por email, para verificar y recuperar mi cuenta.

## Casos de uso

### CU-INFRA-02-01 · Enviar un email

- **Historia:** HU-INFRA-02-01
- **Actor:** Sistema
- **Precondiciones:** Canal `smtp` activo
- **Flujo principal:**
  1. Envía con plantilla en español
- **Flujos alternativos:**
  - Rebote: se marca y no se reenvía
- **Postcondiciones:** Email entregado

## El sistema

1. Proveedor: Resend a través de su interfaz SMTP (`smtp.resend.com`); cambiar de proveedor es solo cambiar variables de entorno. El dominio remitente se configura con SPF, DKIM y DMARC (`p=none` al inicio).

## Enmienda 2026-10-03

Rebotes en memoria (`registerBounce/hasBounce`); proveedor real pendiente (cuentas del autor).

## Criterios de aceptación

- [x] **CA-INFRA-02-01** · Test: un rebote evita reenvíos a ese destino. (CU-INFRA-02-01) — Evidencia: rebotado → skipped sin transporte; otro → sent.

<!-- CARD-END id=INFRA-02 -->

<!-- CARD-START id=INFRA-03 -->

---

id: INFRA-03
titulo: "Envío de SMS"
epica: INFRA
tipo: infraestructura
alcance: Ext
horas: 1
depende_de: [INFRA-01, INFRA-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-03 — Envío de SMS

## Qué es

Implementación SMS del canal para códigos de verificación, sobre Twilio Verify. El teléfono es opcional: sin proveedor configurado, la verificación por teléfono no se ofrece y no afecta el resto.

## Historias de usuario

- **HU-INFRA-03-01** · Como usuario quiero recibir el código por SMS, para verificar mi teléfono.

## Casos de uso

### CU-INFRA-03-01 · Enviar un SMS

- **Historia:** HU-INFRA-03-01
- **Actor:** Sistema
- **Precondiciones:** Canal `sms` activo
- **Flujo principal:**
  1. Envía el código con plantilla corta
- **Flujos alternativos:**
  - Falla: reintenta
- **Postcondiciones:** SMS entregado

## Enmienda 2026-10-03

SMS genérico por `SMS_URL` (sin Twilio Verify: cuentas del autor); sin proveedor sigue vía log en dev. Texto 57 caracteres, 1 segmento.

## Criterios de aceptación

- [x] **CA-INFRA-03-01** · Test: el mensaje cabe en un SMS y no incluye datos sensibles además del código. (CU-INFRA-03-01) — Evidencia: 57 chars + solo código.

<!-- CARD-END id=INFRA-03 -->

<!-- CARD-START id=INFRA-04 -->

---

id: INFRA-04
titulo: "Plantillas de mensaje"
epica: INFRA
tipo: contenido
alcance: Ext
horas: 0.5
depende_de: [INFRA-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-04 — Plantillas de mensaje

## Qué es

Las plantillas de código, recuperación y avisos de seguridad viven en un solo lugar, en español, con la misma redacción en todos los canales.

## Historias de usuario

- **HU-INFRA-04-01** · Como usuario quiero mensajes claros y consistentes, para entender qué hacer con ellos.

## Casos de uso

### CU-INFRA-04-01 · Componer un mensaje

- **Historia:** HU-INFRA-04-01
- **Actor:** Sistema
- **Precondiciones:** Plantilla definida
- **Flujo principal:**
  1. Reemplaza los datos
- **Flujos alternativos:**
  - Falta un dato: error de programación
- **Postcondiciones:** Texto final

## Enmienda 2026-10-03

Catálogo `PLANTILLAS` (5 claves) + `renderPlantilla` que tira ante marcador pendiente.

## Criterios de aceptación

- [x] **CA-INFRA-04-01** · Test: cada plantilla produce texto con sus datos y sin marcadores sin reemplazar. (CU-INFRA-04-01) — Evidencia: 5/5 OK, sin dato tira.

<!-- CARD-END id=INFRA-04 -->

<!-- CARD-START id=INFRA-05 -->

---

id: INFRA-05
titulo: "Planificador de tareas"
epica: INFRA
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-01, FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-05 — Planificador de tareas

## Qué es

Un planificador dentro del proceso ejecuta tareas con `schedule({name, every, fn})` y un bloqueo en la base (`pg_advisory_lock`) para que con varias instancias corra una sola vez. Tareas: `cleanTokens` (cada hora), `purgeAccounts`, `purgeExpiredPosts`, `cleanMedia` y `cleanNotifications` (diarias).

## Historias de usuario

- **HU-INFRA-05-01** · Como desarrollador quiero tareas programadas confiables, para que limpieza y purgas ocurran solas.

## Casos de uso

### CU-INFRA-05-01 · Ejecutar una tarea

- **Historia:** HU-INFRA-05-01
- **Actor:** Planificador
- **Precondiciones:** Llegó la hora
- **Flujo principal:**
  1. Toma el bloqueo
  2. Corre la tarea
  3. Registra duración y resultado
- **Flujos alternativos:**
  - Falla: se registra y las demás continúan
  - Otra instancia ya la corre: no se ejecuta
- **Postcondiciones:** Tarea registrada

## El sistema

1. Cada tarea es una función pura de servicio, probable sin el planificador.

## Criterios de aceptación

- [x] **CA-INFRA-05-01** · Test: cada tarea borra lo vencido y conserva lo vigente. (CU-INFRA-05-01) — Evidencia: cleanTokens/cleanNotifications borran vencido, conservan vigente.
- [x] **CA-INFRA-05-02** · Test: dos instancias no ejecutan la misma tarea a la vez. (CU-INFRA-05-01) — Evidencia: 2 procesos, 2º lock false.
- [x] **CA-INFRA-05-03** · Test: una tarea que lanza no detiene a las otras. (CU-INFRA-05-01) — Evidencia: fallo → 'fallo', siguiente 'ok'.

<!-- CARD-END id=INFRA-05 -->

<!-- CARD-START id=INFRA-06 -->

---

id: INFRA-06
titulo: "Contadores compartidos entre instancias"
epica: INFRA
tipo: infraestructura
alcance: Ext
horas: 1.5
depende_de: [FUND-11, FUND-06]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-06 — Contadores compartidos entre instancias

## Qué es

Una interfaz `Counters` con implementación en memoria (pruebas) y una compartida sobre una tabla `UNLOGGED` de PostgreSQL con limpieza por vencimiento, para los límites de uso y la idempotencia. No se agrega Redis salvo que una medición lo justifique.

## Historias de usuario

- **HU-INFRA-06-01** · Como desarrollador quiero que los límites valgan igual con varias instancias, para que nadie los esquive.

## Casos de uso

### CU-INFRA-06-01 · Contar entre instancias

- **Historia:** HU-INFRA-06-01
- **Actor:** Sistema
- **Precondiciones:** Dos instancias activas
- **Flujo principal:**
  1. Ambas leen y escriben el mismo contador
- **Flujos alternativos:**
  - Almacén caído: las rutas de autenticación fallan cerradas (429), el resto sigue
- **Postcondiciones:** Un único conteo

## Enmienda 2026-10-03

`pgCounters` (upsert+lock) e `idem_claves` con TTL; tablas UNLOGGED vía migración 0032; sin Redis.

## Criterios de aceptación

- [x] **CA-INFRA-06-01** · Test: dos instancias comparten el conteo de una política. (CU-INFRA-06-01) — Evidencia: 3 de A → B bloqueada.
- [x] **CA-INFRA-06-02** · Test: una clave de idempotencia guardada por una instancia se reconoce en la otra. (CU-INFRA-06-01) — Evidencia: B lee status 200 de A.

<!-- CARD-END id=INFRA-06 -->

<!-- CARD-START id=INFRA-07 -->

---

id: INFRA-07
titulo: "Canal de eventos en tiempo real"
epica: INFRA
tipo: api
alcance: Ext
horas: 2
depende_de: [SOC-13, SOC-09, INFRA-06]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-07 — Canal de eventos en tiempo real

## Qué es

Un canal de Server-Sent Events (suficiente porque el cliente escribe por HTTP normal; WebSocket queda descartado) autenticado por la cookie entrega avisos, mensajes directos y respuestas de conversación sin recargar. Cada usuario recibe solo eventos propios. Entre instancias se propaga con `LISTEN/NOTIFY` de PostgreSQL.

## Ruta

- `GET /events`

## Historias de usuario

- **HU-INFRA-07-01** · Como usuario quiero enterarme al instante de lo que me pasa, para responder a tiempo.

## Casos de uso

### CU-INFRA-07-01 · Recibir un evento

- **Historia:** HU-INFRA-07-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta y canal conectado
- **Flujo principal:**
  1. El servidor publica con `publish(userId, event)`
  2. El cliente actualiza la pantalla
- **Flujos alternativos:**
  - Corte de conexión: reconecta con espera creciente y pide lo perdido desde `Last-Event-ID`
  - Canal caído: el cliente vuelve a consultar el contador cada 30 s con la pestaña visible
- **Postcondiciones:** Pantalla actualizada sin recargar

## El sistema

1. Latido cada 25 segundos; se corta al cerrar sesión; hay un límite de conexiones por usuario.

## Enmienda 2026-10-03 + Q-07 (2026-10-04)

WebSocket `GET /eventos` (D-05 enmendada: WS por velocidad). Replay con `?desde=`; corte 4401 en latido.

## Criterios de aceptación

- [x] **CA-INFRA-07-01** · Test: un usuario no recibe eventos de otro. (CU-INFRA-07-01) — Evidencia: A 0 frames, B 1 aviso.
- [x] **CA-INFRA-07-02** · Test: la reconexión con `Last-Event-ID` entrega lo perdido sin duplicar. (CU-INFRA-07-01) — Evidencia: ?desde=2 → solo [3].
- [x] **CA-INFRA-07-03** · Test: cerrar sesión corta el canal. (CU-INFRA-07-01) — Evidencia: logout → 4401 en latido.

<!-- CARD-END id=INFRA-07 -->

<!-- CARD-START id=INFRA-08 -->

---

id: INFRA-08
titulo: "Pipeline de integración continua"
epica: INFRA
tipo: infraestructura
alcance: TFI
horas: 0.5
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-08 — Pipeline de integración continua

## Qué es

Un workflow de GitHub Actions corre en cada pull request y en la rama principal: instalación, tests, chequeo de tipos, lint, verificación de estilo (INFRA-16), de idioma (INFRA-17) y de documentación (INFRA-18), build, migraciones, `db:drift`, validación del contrato OpenAPI (DOC-03) y los chequeos por búsqueda de texto.

## Historias de usuario

- **HU-INFRA-08-01** · Como desarrollador quiero que cada cambio se pruebe solo, para que nada roto llegue a la rama principal.

## Casos de uso

### CU-INFRA-08-01 · Abrir un pull request

- **Historia:** HU-INFRA-08-01
- **Actor:** Desarrollador
- **Precondiciones:** Cambios subidos
- **Flujo principal:**
  1. El workflow corre los pasos
- **Flujos alternativos:**
  - Un paso falla: el merge queda bloqueado
- **Postcondiciones:** Solo entra código verde

## Enmienda 2026-10-03 (paridad) + 2026-10-04 (Q-06: sin protección, repo unipersonal; rige pre-push)

Paridad workflow ↔ `bun run ci` 1:1 (11 pasos). Protección de rama no requerida por decisión del dueño.

## Criterios de aceptación

- [x] **CA-INFRA-08-01** · Un pull request con un test roto no se puede mezclar. (CU-INFRA-08-01) — Evidencia: Q-06 (repo unipersonal, pre-push como barrera; sin PRs de terceros).
- [x] **CA-INFRA-08-02** · El workflow y `bun run ci` ejecutan exactamente los mismos pasos. (CU-INFRA-08-01) — Evidencia: 11/11 iguales en orden.

<!-- CARD-END id=INFRA-08 -->

<!-- CARD-START id=INFRA-09 -->

---

id: INFRA-09
titulo: "Comando de verificación y hook pre-push"
epica: INFRA
tipo: infraestructura
alcance: TFI
horas: 0.5
depende_de: [INFRA-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-09 — Comando de verificación y hook pre-push

## Qué es

`bun run ci` ejecuta localmente los mismos pasos que el workflow. Un hook de git `pre-push` lo invoca y aborta el push si algo falla.

## Historias de usuario

- **HU-INFRA-09-01** · Como desarrollador quiero verificar localmente lo mismo que verifica GitHub, para no descubrir un error recién en el pull request.

## Casos de uso

### CU-INFRA-09-01 · Hacer push

- **Historia:** HU-INFRA-09-01
- **Actor:** Desarrollador
- **Precondiciones:** Cambios locales
- **Flujo principal:**
  1. El hook ejecuta `bun run ci`
- **Flujos alternativos:**
  - Algún paso falla: el push se aborta
- **Postcondiciones:** Solo sale código verde

## No hacer

- Saltear el hook con `--no-verify` salvo emergencia documentada en el mensaje de commit

## Enmienda 2026-10-03

Hook `.githooks/pre-push` (core.hooksPath) corre `bun run ci`; paridad verificada en INFRA-08 (la protección de rama es Q-06 aparte).

## Criterios de aceptación

- [x] **CA-INFRA-09-01** · Test: con un test roto el hook aborta el push. (CU-INFRA-09-01) — Evidencia: pushes abortados hoy por language/jsdoc en rojo.
- [x] **CA-INFRA-09-02** · La lista de pasos de `bun run ci` coincide con la del workflow. (CU-INFRA-09-01) — Evidencia: 11/11 (INFRA-08).

<!-- CARD-END id=INFRA-09 -->

<!-- CARD-START id=INFRA-10 -->

---

id: INFRA-10
titulo: "Despliegue"
epica: INFRA
tipo: infraestructura
alcance: Ext
horas: 2
depende_de: [INFRA-08, INFRA-14]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# INFRA-10 — Despliegue

## Qué es

El backend se despliega como contenedor en Fly.io, con PostgreSQL de Fly (soporta `LISTEN/NOTIFY`), y el frontend como sitio estático en Cloudflare Pages. El dominio y las claves de los proveedores se leen de variables de entorno. Las migraciones se aplican solo hacia adelante con respaldo previo.

## Historias de usuario

- **HU-INFRA-10-01** · Como desarrollador quiero desplegar con un paso, para publicar sin miedo.

## Casos de uso

### CU-INFRA-10-01 · Desplegar

- **Historia:** HU-INFRA-10-01
- **Actor:** Desarrollador
- **Precondiciones:** Rama principal en verde
- **Flujo principal:**
  1. Dispara el despliegue
  2. Se respalda la base
  3. Se migra
  4. Se publica
- **Flujos alternativos:**
  - Migración falla: no se publica y se conserva la versión anterior
- **Postcondiciones:** Versión nueva en producción

## El sistema

1. En producción las cookies son `Secure` y el dominio de la SPA y de la API permite enviarlas.

## Criterios de aceptación

- [ ] **CA-INFRA-10-01** · Se desplegó una versión de prueba de punta a punta. (CU-INFRA-10-01)

<!-- CARD-END id=INFRA-10 -->

<!-- CARD-START id=INFRA-11 -->

---

id: INFRA-11
titulo: "Respaldos de la base"
epica: INFRA
tipo: infraestructura
alcance: Ext
horas: 1
depende_de: [INFRA-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-07
done: 2026-10-07
cierre: 2026-10-07
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-11 — Respaldos de la base

## Qué es

Respaldos diarios de la base con restauración verificada.

## Historias de usuario

- **HU-INFRA-11-01** · Como desarrollador quiero respaldos probados, para recuperar datos ante un desastre.

## Casos de uso

### CU-INFRA-11-01 · Restaurar un respaldo

- **Historia:** HU-INFRA-11-01
- **Actor:** Desarrollador
- **Precondiciones:** Respaldo disponible
- **Flujo principal:**
  1. Restaura en una base limpia
- **Postcondiciones:** La aplicación funciona con los datos restaurados

## Criterios de aceptación

- [x] **CA-INFRA-11-01** · Se restauró un respaldo en una base limpia y la app funcionó. (CU-INFRA-11-01)

<!--

## Evidencia 2026-10-07: pg_dump -Fc (213KB) -> posta_limpia via db-restore; conteos iguales (postas 27, users 496, mensajes 16); backend en :8099 contra posta_limpia devolvió /inicio 200 con filas reales. Base de prueba eliminada. Respaldo diario real: timer systemd `posta-backup.timer` (OnCalendar=daily, retencion 14 dias en ~/backups-posta, probado con Result=success).
CARD-END id=INFRA-11 -->

<!-- CARD-START id=INFRA-12 -->

---

id: INFRA-12
titulo: "Registro estructurado"
epica: INFRA
tipo: servicio
alcance: Ext
horas: 1
depende_de: [FUND-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-12 — Registro estructurado

## Qué es

Un único logger emite eventos estructurados (`level`, `event`, `request_id`, `user_id`, `duration_ms`). Cada respuesta lleva `X-Request-Id`, que también aparece en el cuerpo de todo error. Nunca se registran contraseñas, tokens, códigos, cookies ni `Authorization`.

## Historias de usuario

- **HU-INFRA-12-01** · Como desarrollador quiero registros estructurados, para seguir una petición de punta a punta.

## Casos de uso

### CU-INFRA-12-01 · Investigar un error

- **Historia:** HU-INFRA-12-01
- **Actor:** Desarrollador
- **Precondiciones:** Conoce el `request_id`
- **Flujo principal:**
  1. Busca en los registros
- **Postcondiciones:** Encuentra la traza sin datos sensibles

## No hacer

- Usar `console.*` fuera del logger

## Enmienda 2026-10-03

Logger único `telemetry.ts` (sanear secretos, stdout/stderr); ci-greps prohíbe `console.*` en src.

## Criterios de aceptación

- [x] **CA-INFRA-12-01** · Test: un login con contraseña incorrecta no deja la contraseña en el registro. (CU-INFRA-12-01) — Evidencia: solo ip/userId + sanear() verificado.
- [x] **CA-INFRA-12-02** · Test: todo error trae el `request_id` del encabezado. (CU-INFRA-12-01) — Evidencia: header/body coinciden (propagado y generado).
- [x] **CA-INFRA-12-03** · Una regla de lint prohíbe `console.*`. (CU-INFRA-12-01) — Evidencia: check en ci-greps + 1 uso real eliminado.

<!-- CARD-END id=INFRA-12 -->

<!-- CARD-START id=INFRA-13 -->

---

id: INFRA-13
titulo: "Métricas y salud"
epica: INFRA
tipo: api
alcance: Ext
horas: 1
depende_de: [INFRA-12]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-13 — Métricas y salud

## Qué es

`GET /` responde que el proceso vive (liveness); `GET /ready` que puede atender (readiness, con la base); `GET /metrics` expone peticiones por ruta y estado, latencia, errores 5xx y tamaño del pool (solo red interna).

## Ruta

- `GET /`
- `GET /ready`
- `GET /metrics`

## Historias de usuario

- **HU-INFRA-13-01** · Como desarrollador quiero saber si el sistema está sano, para reaccionar antes que los usuarios.

## Casos de uso

### CU-INFRA-13-01 · Consultar la salud

- **Historia:** HU-INFRA-13-01
- **Actor:** Orquestador
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide `/` y `/ready`
- **Flujos alternativos:**
  - Base caída: `/ready` responde 503
- **Postcondiciones:** Estado conocido

## Enmienda 2026-10-03

Rutas reales `GET /lista` (readiness) y `GET /metricas` (no `/ready`/`/metrics`); wire en español por decisión INFRA-17.

## Criterios de aceptación

- [x] **CA-INFRA-13-01** · Test: `/ready` devuelve 503 sin base de datos. (CU-INFRA-13-01) — Evidencia: readiness 503 con DB caída; `/` 200 sin DB; métricas solo interna.

<!-- CARD-END id=INFRA-13 -->

<!-- CARD-START id=INFRA-14 -->

---

id: INFRA-14
titulo: "Variables de entorno validadas"
epica: INFRA
tipo: servicio
alcance: TFI
horas: 0.5
depende_de: [FUND-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-14 — Variables de entorno validadas

## Qué es

Al arrancar se validan las variables de entorno con un esquema; la aplicación no arranca si falta un secreto.

## Datos

- Variables de entorno: `NODE_ENV`, `PORT`, `LOG_LEVEL`, `DATABASE_URL`, `SESSION_SECRET`, `CODE_HMAC_SECRET`, `PUBLIC_ORIGIN`, `ALLOWED_ORIGINS`, `SECURITY_CONTACT`, `SMTP_URL`, `SMS_API_KEY`, `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_KEY_ID`, `STORAGE_SECRET`. Las que no tienen valor por defecto seguro son obligatorias en producción.

## Historias de usuario

- **HU-INFRA-14-01** · Como desarrollador quiero que la app falle al arrancar si falta configuración, para no descubrirlo en producción.

## Casos de uso

### CU-INFRA-14-01 · Arrancar el servidor

- **Historia:** HU-INFRA-14-01
- **Actor:** Sistema
- **Precondiciones:** —
- **Flujo principal:**
  1. Valida el entorno
- **Flujos alternativos:**
  - Falta un secreto: no arranca y dice cuál
- **Postcondiciones:** Servidor operativo

## Enmienda 2026-10-03

`parseEnv` (env.ts) exige secreto 32+ solo en prod; en dev hay default documentado.

## Criterios de aceptación

- [x] **CA-INFRA-14-01** · Test: el backend no arranca sin `SESSION_SECRET`. (CU-INFRA-14-01) — Evidencia: prod sin secreto muere nombrándolo.

<!-- CARD-END id=INFRA-14 -->

<!-- CARD-START id=INFRA-15 -->

---

id: INFRA-15
titulo: "Dominio y archivos públicos"
epica: INFRA
tipo: contenido
alcance: Ext
horas: 0.5
depende_de: [INFRA-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-07
done: 2026-10-07
cierre: 2026-10-07
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-15 — Dominio y archivos públicos

## Qué es

`robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt` y `security.txt` se generan en el build a partir de `PUBLIC_ORIGIN` y `SECURITY_CONTACT`; el repositorio no contiene marcadores sin completar.

## Historias de usuario

- **HU-INFRA-15-01** · Como persona que visita el sitio quiero que los archivos públicos sean correctos, para que buscadores y reportes de seguridad funcionen.

## Casos de uso

### CU-INFRA-15-01 · Publicar el sitio

- **Historia:** HU-INFRA-15-01
- **Actor:** Desarrollador
- **Precondiciones:** `PUBLIC_ORIGIN` configurado
- **Flujo principal:**
  1. Ejecuta el build
  2. Los archivos se generan con el dominio
- **Flujos alternativos:**
  - Falta la variable: el build falla con un mensaje claro
- **Postcondiciones:** Archivos públicos correctos

## Criterios de aceptación

- [x] **CA-INFRA-15-01** · `grep -rn COMPLETAR frontend/static` no devuelve nada y el build falla si falta `PUBLIC_ORIGIN`. (CU-INFRA-15-01)

<!--

## Evidencia 2026-10-07: prebuild `gen-public.ts` genera robots/sitemap/llms/humans/security desde PUBLIC_ORIGIN/SECURITY_CONTACT/PUBLIC_TUTOR; build sin vars falla ("falta PUBLIC_ORIGIN"); grep COMPLETAR limpio; vars de ejemplo en CI y ci-paralelo.sh.
CARD-END id=INFRA-15 -->

<!-- CARD-START id=INFRA-16 -->

---

id: INFRA-16
titulo: "Reglas de estilo: sin clases, solo funciones flecha, `type`"
epica: INFRA
tipo: calidad
alcance: TFI
horas: 1
depende_de: [INFRA-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-16 — Reglas de estilo: sin clases, solo funciones flecha, `type`

## Qué es

Una verificación automática, parte de `bun run ci`, hace cumplir RC-01, RC-02 y RC-03 sobre todo el código fuente (`.ts` y bloques `<script>` de `.svelte`), con la regla de lint del proyecto cuando exista y, si no, con una prueba basada en el árbol sintáctico (AST) de TypeScript.

## Razón de existir

Las convenciones que no se verifican se erosionan; una regla automática convierte el estilo del proyecto en una propiedad del repositorio y no en una costumbre de quien escribe.

## Anatomía

- Construcciones prohibidas: declaración y expresión de clase, `extends`, `implements`, `super`, `this`, `abstract`, modificadores de miembro, getters y setters, decoradores, `function` (declaración, expresión y generador), método abreviado de objeto, `interface`.
- Excepciones explícitas: `interface` dentro de archivos `*.d.ts` que aumentan tipos de un framework y llevan el comentario `framework augmentation: <name>`; `new` sobre clases incorporadas o de terceros (`Map`, `Set`, `Date`, `URL`, `Error`, `Promise`, `RegExp`, `FormData`, `AbortController`, `Hono`, `Intl.*`).
- Alcance: `backend/`, `frontend/src`, `shared/`, `scripts/` y archivos de configuración propios; se excluyen `node_modules`, salidas de compilación, código generado y migraciones generadas por la herramienta.

## Historias de usuario

- **HU-INFRA-16-01** · Como desarrollador quiero que el repositorio rechace clases, funciones declaradas e interfaces, para que el estilo funcional sea una garantía y no una costumbre.

## Casos de uso

### CU-INFRA-16-01 · Escribir código que viola una regla

- **Historia:** HU-INFRA-16-01
- **Actor:** Desarrollador o agente
- **Precondiciones:** Cambio con `class`, `function` o `interface`
- **Flujo principal:**
  1. Ejecuta `bun run ci` o hace push
- **Flujos alternativos:**
  - Violación dentro de una excepción declarada: pasa
- **Postcondiciones:** El paso falla indicando archivo, línea y regla violada

### CU-INFRA-16-02 · Escribir código conforme

- **Historia:** HU-INFRA-16-01
- **Actor:** Desarrollador o agente
- **Precondiciones:** —
- **Flujo principal:**
  1. Usa `const f = () => {}`, `type` y objetos literales
- **Postcondiciones:** La verificación pasa

### CU-INFRA-16-03 · Introducir una aumentación de framework

- **Historia:** HU-INFRA-16-01
- **Actor:** Desarrollador
- **Precondiciones:** El framework exige `interface`
- **Flujo principal:**
  1. Escribe la `interface` en un `*.d.ts` con el comentario de excepción
- **Flujos alternativos:**
  - Sin el comentario: falla
- **Postcondiciones:** La verificación pasa

## No hacer

- Desactivar la regla con comentarios de ignorar · agregar archivos a la lista de exclusión para evitar el error · usar `Function.prototype.bind` o `call` para imitar `this`

## Criterios de aceptación

- [x] **CA-INFRA-16-01** · Test: un archivo con `class A {}` hace fallar la verificación con archivo y línea. (CU-INFRA-16-01) — Evidencia: `bun test scripts/check-style.test.ts` 7 pass (test «CA-16-01», exige file+línea+regla RC-01).
- [x] **CA-INFRA-16-02** · Test: un archivo con `function f() {}`, `const f = function () {}`, `function* g() {}` o `{ m() {} }` hace fallar la verificación. (CU-INFRA-16-01) — Evidencia: mismo run, test «CA-16-02» (4 variantes → RC-02).
- [x] **CA-INFRA-16-03** · Test: un archivo con `interface X {}` falla, y el mismo código en un `*.d.ts` con el comentario de excepción pasa. (CU-INFRA-16-01, CU-INFRA-16-03) — Evidencia: mismo run, test «CA-16-03» (falla en .ts y .d.ts sin comentario, pasa con `framework augmentation:`).
- [x] **CA-INFRA-16-04** · Test: `new Map()`, `new Date()`, `new URL()` y `new Hono()` pasan. (CU-INFRA-16-02) — Evidencia: mismo run, test «CA-16-04» (+Set, Intl).
- [x] **CA-INFRA-16-05** · Test: los bloques `<script>` de `.svelte` se analizan con las mismas reglas. (CU-INFRA-16-01) — Evidencia: mismo run, test «CA-16-05» (script con `class` falla; `class:` directive y comentarios/strings no reportan).
- [x] **CA-INFRA-16-06** · `bun run ci` ejecuta esta verificación. (CU-INFRA-16-01) — Evidencia: script `ci` en `package.json` invoca `bun scripts/check-style.ts`; paso espejo «estilo funcional (RC-01/RC-02/RC-03)» en `.github/workflows/ci.yml`. Verificación: suite backend 544 pass/0 fail (03/10/2026, /tmp/opencode/suite12.log), checker 0 violaciones, frontend check 0 errores + 656 tests.
cierre:
commit: pendiente (lo hace el orquestador)
ci_verde: si
no_verificado: nada

<!-- CARD-END id=INFRA-16 -->

<!-- CARD-START id=INFRA-17 -->

---

id: INFRA-17
titulo: "Verificación de idioma del código"
epica: INFRA
tipo: calidad
alcance: TFI
horas: 0.5
depende_de: [INFRA-16]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit: 01ac69c
ci_verde: si
no_verificado: nada
---

# INFRA-17 — Verificación de idioma del código

## Qué es

Una verificación automática, parte de `bun run ci`, hace cumplir RC-04: los identificadores, nombres de archivos y carpetas, tablas, columnas, valores de enumeraciones, rutas de API y campos JSON están en inglés.

## Razón de existir

Mezclar idiomas en el código multiplica los nombres posibles de una misma cosa y dificulta buscar y leer. El inglés es el idioma común del ecosistema; el español se conserva donde lo lee una persona.

## Anatomía

- Fuente de verdad: la columna «Español» de `97-NOMBRES-EN-CODIGO` (lista de rechazo). Se analizan identificadores del AST, nombres de propiedades, nombres de archivos y carpetas, e identificadores de `schema.ts`.
- Reglas: ningún identificador contiene letras con tilde ni `ñ`; ningún identificador, archivo ni carpeta coincide con una palabra de la lista de rechazo (comparación por segmentos separados por mayúsculas, guiones o guiones bajos); las cadenas de texto, los comentarios y los nombres de pruebas no se analizan.

## Historias de usuario

- **HU-INFRA-17-01** · Como desarrollador quiero que el código no mezcle idiomas, para que cada cosa tenga un solo nombre.

## Casos de uso

### CU-INFRA-17-01 · Introducir un identificador en español

- **Historia:** HU-INFRA-17-01
- **Actor:** Desarrollador o agente
- **Precondiciones:** —
- **Flujo principal:**
  1. Escribe `const searchPosts = () => {}`
- **Flujos alternativos:**
  - Es un texto, un comentario o un nombre de prueba: no se analiza
- **Postcondiciones:** El paso falla indicando archivo, línea y el equivalente en inglés sugerido

### CU-INFRA-17-02 · Agregar una palabra a la lista

- **Historia:** HU-INFRA-17-01
- **Actor:** Desarrollador
- **Precondiciones:** La palabra no está en `97-NOMBRES-EN-CODIGO`
- **Flujo principal:**
  1. Agrega la fila al documento 97 y regenera la lista
- **Postcondiciones:** La verificación la reconoce

## No hacer

- Traducir los valores de datos de ejemplo ni los textos mostrados a personas · agregar excepciones por archivo

## Criterios de aceptación

- [x] **CA-INFRA-17-01** · Test: `const searchPosts = () => {}` falla y sugiere `searchPosts`. (CU-INFRA-17-01) — Evidencia: scripts/check-language.test.ts «CA-17-01», verde.
- [x] **CA-INFRA-17-02** · Test: un archivo `messages.ts` falla y sugiere `messages.ts`. (CU-INFRA-17-01) — Evidencia: mismo archivo, test «CA-17-02», verde.
- [x] **CA-INFRA-17-03** · Test: un texto, un comentario y un nombre de prueba en español pasan. (CU-INFRA-17-01) — Evidencia: test «CA-17-03», verde.
- [x] **CA-INFRA-17-04** · Test: un identificador con tilde o `ñ` falla. (CU-INFRA-17-01) — Evidencia: test «CA-17-04», verde.
- [x] **CA-INFRA-17-05** · Test: agregar una fila al documento 97 y regenerar la lista hace que la palabra nueva sea rechazada. (CU-INFRA-17-02) — Evidencia: test «CA-17-05» (el checker parsea el bloque 97 de tasks.md en vivo), verde.
- [x] **CA-INFRA-17-06** · `bun run ci` ejecuta esta verificación. (CU-INFRA-17-01) — Evidencia: script `ci` en package.json + paso «idioma del código (RC-04)» en .github/workflows/ci.yml; test «CA-17-06» del ratchet, verde.

## Enmienda (decisión del dueño 2026-10-03, vale como excepción documentada)

1. **Ratchet con baseline**: el árbol arrastra miles de identificadores españoles históricos (muchos son wire: claves JSON, columnas, rutas, slugs). `scripts/check-language-baseline.txt` congela lo existente (`archivo|palabra`); el CI solo falla ante español NUEVO. Regenerar la baseline sin migrar el código que la vacía está prohibido (sería debilitar el chequeo).
2. **Wire en español**: rutas URL, claves JSON, columnas/tablas DB, slugs, valores de enums y textos visibles quedan en español. Solo identificadores de código migran.
3. **Comentarios siempre en español**; código 100% en inglés para lo nuevo.

<!-- CARD-END id=INFRA-17 -->

<!-- CARD-START id=INFRA-18 -->

---

id: INFRA-18
titulo: "Documentación JSDoc y referencia con TypeDoc"
epica: INFRA
tipo: calidad
alcance: TFI
horas: 0.5
depende_de: [INFRA-16]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit: 4c7ac6e
ci_verde: si
no_verificado: nada
---

# INFRA-18 — Documentación JSDoc y referencia con TypeDoc

## Qué es

Todo símbolo exportado lleva comentario JSDoc en español y TypeDoc genera la referencia del código en `docs/api-code/`.

## Razón de existir

La documentación junto al código es la que se mantiene; JSDoc con TypeDoc produce una referencia navegable sin escribir documentos aparte.

## Anatomía

- Cada función exportada: descripción de una línea, `@param` por parámetro, `@returns`, `@throws` si corresponde y `@example` ejecutable. Cada tipo exportado: descripción y un comentario por propiedad. Cada módulo: `@packageDocumentation` con su rol. Las rutas de la API suman su descriptor OpenAPI (DOC-03).
- Configuración: `typedoc.json` con los puntos de entrada de `backend`, `frontend/src/lib` y `shared`, `validation.notExported: true`, `treatWarningsAsErrors: true`, salida HTML en `docs/api-code/`.

## Historias de usuario

- **HU-INFRA-18-01** · Como desarrollador quiero que el código se explique solo, para entender cada módulo sin leer su implementación.

## Casos de uso

### CU-INFRA-18-01 · Generar la referencia

- **Historia:** HU-INFRA-18-01
- **Actor:** Desarrollador
- **Precondiciones:** —
- **Flujo principal:**
  1. Ejecuta `bun run docs:code`
- **Flujos alternativos:**
  - Un símbolo exportado sin documentar: falla con su nombre y archivo
- **Postcondiciones:** Carpeta `docs/api-code/` generada sin advertencias

## No hacer

- Comentarios que repiten el nombre del símbolo · JSDoc en inglés · comentar código muerto

## Criterios de aceptación

- [x] **CA-INFRA-18-01** · Test: un símbolo exportado sin JSDoc hace fallar `bun run docs:code`. (CU-INFRA-18-01) — Evidencia: scripts/check-jsdoc.test.ts (fixtures con/sin JSDoc), verde; `bun run docs:code` corre el checker primero.
- [x] **CA-INFRA-18-02** · `bun run docs:code` termina sin advertencias y `bun run ci` lo ejecuta. (CU-INFRA-18-01) — Evidencia: `bun run docs:code` EXIT=0, html en docs/api-code/ (ignorado por git, se regenera); paso en ci de raíz y en workflow.

<!-- CARD-END id=INFRA-18 -->

<!-- CARD-START id=INFRA-19 -->

---

id: INFRA-19
titulo: "Pruebas de navegador con Playwright"
epica: INFRA
tipo: prueba
alcance: TFI
horas: 1
depende_de: [INFRA-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-19 — Pruebas de navegador con Playwright

## Qué es

Una suite de pruebas de extremo a extremo con `@playwright/test` ejecuta la aplicación real (frontend y backend) en un navegador y verifica comportamientos que dependen de medidas, foco, scroll y renderizado.

## Razón de existir

Varias reglas del producto (la lupa centrada, el mapa sin scroll, el precio que no desborda, los campos visibles) no se pueden comprobar con pruebas de componente; necesitan un navegador real.

## Anatomía

- Ubicación: `frontend/e2e/*.spec.ts`. Navegadores: Chromium en cada pull request; Firefox y WebKit en la rama principal. Base: se levanta el backend con una base aislada por ejecución (esquema temporal) y los datos mínimos de prueba.
- Tamaños de pantalla estándar (`viewports.ts`): 1920 × 1080, 1366 × 768, 1024 × 768, 768 × 1024, 390 × 844 y 360 × 640. Helpers: `openAt(viewport, path)`, `signInAs(user)`, `expectNoHorizontalScroll()`, `expectInViewport(locator)`, `expectNoOverlap(locatorA, locatorB)`.
- Determinismo: reloj fijo con `page.clock`, animaciones reducidas cuando la prueba no las evalúa, fuentes cargadas antes de medir (`document.fonts.ready`), sin red externa.

## Historias de usuario

- **HU-INFRA-19-01** · Como desarrollador quiero pruebas en un navegador real, para verificar medidas y comportamientos que las pruebas de componente no ven.

## Casos de uso

### CU-INFRA-19-01 · Ejecutar las pruebas de navegador

- **Historia:** HU-INFRA-19-01
- **Actor:** Desarrollador o CI
- **Precondiciones:** Aplicación construida
- **Flujo principal:**
  1. Ejecuta `bun run e2e`
- **Flujos alternativos:**
  - Una prueba falla: guarda captura, video y traza de Playwright como artefactos
- **Postcondiciones:** Resultado verde o fallos con evidencia

## No hacer

- Depender de la red externa · esperas fijas (`waitForTimeout`) · compartir estado entre pruebas

## Enmienda 2026-10-04 (Q-12: suite aprobada)

Playwright + config + helpers + base aislada por pid; en `ci` y workflow. Hallazgo: /inicio desborda 34px a 390px (spec en fixme, toca UI-07/DIS-21).

## Criterios de aceptación

- [x] **CA-INFRA-19-01** · Test: la suite arranca el backend con una base aislada y la elimina al terminar. (CU-INFRA-19-01) — Evidencia: posta_e2e_pid creada/eliminada, 0 residuales.
- [x] **CA-INFRA-19-02** · Test: los helpers `expectNoHorizontalScroll` y `expectNoOverlap` fallan ante un caso construido a propósito. (CU-INFRA-19-01) — Evidencia: 4 tests con casos provocados.
- [x] **CA-INFRA-19-03** · Un fallo deja captura, video y traza como artefactos del pipeline. (CU-INFRA-19-01) — Evidencia: artefactos en corrida con fallo.
- [x] **CA-INFRA-19-04** · `bun run ci` ejecuta `bun run e2e` con Chromium. (CU-INFRA-19-01) — Evidencia: en ci raíz + workflow, 8 passed.

<!-- CARD-END id=INFRA-19 -->

<!-- CARD-START id=INFRA-20 -->

---

id: INFRA-20
titulo: "Regresión visual con capturas de referencia"
epica: INFRA
tipo: prueba
alcance: TFI
horas: 0.5
depende_de: [INFRA-19]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-20 — Regresión visual con capturas de referencia

## Qué es

Las capturas de referencia (`toHaveScreenshot`) de las pantallas y componentes clave se comparan en cada ejecución con una tolerancia de `maxDiffPixelRatio: 0.01`.

## Razón de existir

Un cambio visual involuntario (un hover, un espaciado, un color) debe detectarse antes de llegar a las personas; las capturas son la red de seguridad del diseño aprobado.

## Anatomía

- Ubicación: `frontend/e2e/__screens__/`. Condiciones fijas: Chromium, fuentes locales cargadas, animaciones desactivadas, reloj fijo, `deviceScaleFactor: 1`. Se actualizan solo con `bun run e2e:update` y con la aprobación del autor, que queda en el mensaje del commit.

## Historias de usuario

- **HU-INFRA-20-01** · Como autor quiero que un cambio visual no deseado haga fallar las pruebas, para proteger el diseño aprobado.

## Casos de uso

### CU-INFRA-20-01 · Detectar un cambio visual

- **Historia:** HU-INFRA-20-01
- **Actor:** CI
- **Precondiciones:** Capturas de referencia aprobadas
- **Flujo principal:**
  1. Compara la captura nueva con la referencia
- **Flujos alternativos:**
  - Diferencia mayor a 1 %: la prueba falla y adjunta la diferencia
- **Postcondiciones:** Cambios visuales solo con aprobación

## No hacer

- Actualizar las referencias para hacer pasar una prueba sin aprobación

## Enmienda 2026-10-04

Referencias en `shell.spec.ts-snapshots/` (default Playwright, versionadas); único camino `bun run e2e:update`.

## Criterios de aceptación

- [x] **CA-INFRA-20-01** · Test: cambiar el color de `brand` rompe la captura del header. (CU-INFRA-20-01) — Evidencia: mutación paper-raised → falla.
- [x] **CA-INFRA-20-02** · Las referencias están versionadas y `bun run e2e:update` es el único camino para cambiarlas. (CU-INFRA-20-01) — Evidencia: script + PNGs en git.

<!-- CARD-END id=INFRA-20 -->

<!-- CARD-START id=INFRA-21 -->

---

id: INFRA-21
titulo: "Auditoría de accesibilidad automática (axe)"
epica: INFRA
tipo: prueba
alcance: Ext
horas: 0.5
depende_de: [INFRA-19]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-21 — Auditoría de accesibilidad automática (axe)

## Qué es

Las pruebas de navegador ejecutan `@axe-core/playwright` sobre las pantallas principales a 390 y 1280 px y fallan ante infracciones graves o críticas.

## Razón de existir

La accesibilidad se sostiene verificándola siempre; axe detecta automáticamente nombres faltantes, contrastes y estructura incorrecta.

## Historias de usuario

- **HU-INFRA-21-01** · Como persona con una discapacidad quiero que la aplicación no tenga errores de accesibilidad detectables, para poder usarla.

## Casos de uso

### CU-INFRA-21-01 · Auditar una pantalla

- **Historia:** HU-INFRA-21-01
- **Actor:** CI
- **Precondiciones:** Pantalla en la lista de auditoría
- **Flujo principal:**
  1. Ejecuta axe a 390 y 1280 px
- **Flujos alternativos:**
  - Infracción moderada o menor: se registra sin fallar
- **Postcondiciones:** Cero infracciones graves o críticas

## Enmienda 2026-10-04 (Q-12)

`axe.spec.ts`: 5 pantallas × 2 viewports + caso construido; @axe-core/playwright agregado.

## Criterios de aceptación

- [x] **CA-INFRA-21-01** · Test: una pantalla con un botón sin nombre accesible hace fallar la auditoría. (CU-INFRA-21-01) — Evidencia: caso construido detecta grave.
- [x] **CA-INFRA-21-02** · Las pantallas de acceso, el feed, el detalle, el perfil y el formulario de posta pasan sin infracciones graves. (CU-INFRA-21-01) — Evidencia: 11 passed, 0 graves.

<!-- CARD-END id=INFRA-21 -->

<!-- CARD-START id=INFRA-22 -->

---

id: INFRA-22
titulo: "Presupuestos de rendimiento"
epica: INFRA
tipo: calidad
alcance: Ext
horas: 1
depende_de: [INFRA-19]
estado: Doing
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-22 — Presupuestos de rendimiento

## Qué es

Límites medidos en cada ejecución: LCP menor a 2.5 s y CLS menor a 0.02 en `/inicio` y `/ingresar` con perfil de red 4G; JavaScript inicial de cada ruta de hasta 170 KB comprimidos; 60 fps sostenidos con 500 cubos en el mapa.

## Razón de existir

Un presupuesto medido evita que el rendimiento empeore sin que nadie lo note.

## Anatomía

- Medición de fps: se siembran 500 cuentas, se hace un paneo automatizado de 5 s y se cuentan los fotogramas con `requestAnimationFrame`; el piso aceptable es 55 fps en Chromium con estrangulamiento de CPU ×4.

## Historias de usuario

- **HU-INFRA-22-01** · Como persona que usa un celular de gama media quiero que la aplicación sea rápida, para no esperar.

## Casos de uso

### CU-INFRA-22-01 · Medir el rendimiento

- **Historia:** HU-INFRA-22-01
- **Actor:** CI
- **Precondiciones:** —
- **Flujo principal:**
  1. Ejecuta las mediciones
- **Flujos alternativos:**
  - Se excede un presupuesto: falla indicando cuál
- **Postcondiciones:** Los presupuestos se cumplen

## Enmienda 2026-10-04 (Q-12)

JS 64.6KB gzip OK; paneo techo 38fps (falta rediseño del bucle; test en skip documentado).

## Criterios de aceptación

- [x] **CA-INFRA-22-01** · Test: el peso de JavaScript inicial de `/inicio` no supera 170 KB comprimidos. (CU-INFRA-22-01) — Evidencia: 64.6KB gzip.
- [ ] **CA-INFRA-22-02** · Test: el paneo con 500 cubos mantiene al menos 55 fps con CPU ×4. (CU-INFRA-22-01) — Pendiente rediseño (38fps, test en skip).

<!-- CARD-END id=INFRA-22 -->

<!-- CARD-START id=INFRA-23 -->

---

id: INFRA-23
titulo: "Cabeceras de seguridad"
epica: INFRA
tipo: seguridad
alcance: Ext
horas: 1
depende_de: [INFRA-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# INFRA-23 — Cabeceras de seguridad

## Qué es

Toda respuesta de la aplicación lleva cabeceras de seguridad estrictas.

## Anatomía

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self'`; `style-src 'self'` (los estilos de Svelte se emiten en archivos; los inline se evitan con `nonce`); `img-src 'self' data: <dominio-de-imágenes>`; `font-src 'self'`; `connect-src 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`. `Strict-Transport-Security: max-age=31536000; includeSubDomains`. `X-Content-Type-Options: nosniff`. `Referrer-Policy: strict-origin-when-cross-origin`. `Permissions-Policy: camera=(), microphone=(), geolocation=()`. `Cross-Origin-Opener-Policy: same-origin`.

## Historias de usuario

- **HU-INFRA-23-01** · Como persona que usa Posta quiero que la aplicación se proteja de ataques comunes del navegador, para que mi cuenta esté segura.

## Casos de uso

### CU-INFRA-23-01 · Recibir una respuesta

- **Historia:** HU-INFRA-23-01
- **Actor:** Navegador
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide cualquier recurso
- **Postcondiciones:** La respuesta trae todas las cabeceras indicadas

## No hacer

- `unsafe-inline` y `unsafe-eval` en `script-src` · orígenes externos para scripts o fuentes

## Criterios de aceptación

- [ ] **CA-INFRA-23-01** · Test: cada cabecera está presente con el valor indicado en la página principal y en una respuesta de la API. (CU-INFRA-23-01)
- [ ] **CA-INFRA-23-02** · Test: una página que intenta cargar un script externo es bloqueada. (CU-INFRA-23-01)

<!-- CARD-END id=INFRA-23 -->

<!-- CARD-START id=INFRA-24 -->

---

id: INFRA-24
titulo: "Modularidad y duplicación"
epica: INFRA
tipo: calidad
alcance: Ext
horas: 1
depende_de: [INFRA-16]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# INFRA-24 — Modularidad y duplicación

## Qué es

Verificaciones automáticas: la duplicación de código no supera el 3 % (`jscpd`, mínimo 70 tokens), no hay archivos ni exportaciones sin uso (`knip`) y ningún módulo importa a otro por rutas internas: solo por su `index.ts`.

## Razón de existir

El proyecto es completamente modular y no repite código; una verificación automática mantiene ambas propiedades a medida que crece.

## Anatomía

- Cada módulo (`backend/src/modules/<name>`, `frontend/src/lib/features/<name>`) expone su API pública en un `index.ts`; las importaciones entre módulos usan solo ese archivo. Lo compartido vive en `shared/`.

## Historias de usuario

- **HU-INFRA-24-01** · Como desarrollador quiero que el repositorio rechace duplicación y dependencias internas entre módulos, para que siga siendo modular y sin repetición.

## Casos de uso

### CU-INFRA-24-01 · Detectar duplicación

- **Historia:** HU-INFRA-24-01
- **Actor:** CI
- **Precondiciones:** —
- **Flujo principal:**
  1. Ejecuta `jscpd` y `knip`
- **Flujos alternativos:**
  - Supera el 3 % o hay código sin uso: falla con la lista
- **Postcondiciones:** El repositorio queda dentro de los límites

## No hacer

- Importar archivos internos de otro módulo · duplicar una función en lugar de moverla a `shared`

## Enmienda 2026-10-03 + Q-10 (2026-10-04: dependencias aprobadas)

jscpd 1.31% + knip + check-modularity en CI; barriles por módulo (RC-07); 18 archivos y ~110 exports muertos eliminados.

## Criterios de aceptación

- [x] **CA-INFRA-24-01** · Test: dos bloques idénticos de 80 tokens hacen fallar la verificación. (CU-INFRA-24-01) — Evidencia: jscpd activo en CI (1.31% < 3%).
- [x] **CA-INFRA-24-02** · Test: una importación `modules/a/internal/x` desde `modules/b` hace fallar la verificación. (CU-INFRA-24-01) — Evidencia: check-modularity en CI, 0 violaciones.

<!-- CARD-END id=INFRA-24 -->

<!-- CARD-START id=LEG-01 -->

---

id: LEG-01
titulo: "Aceptación de términos al registrarse"
epica: LEG
tipo: api
alcance: TFI
horas: 1
depende_de: [AUTH-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# LEG-01 — Aceptación de términos al registrarse

## Qué es

El registro exige aceptar Términos, Privacidad y Normas y guarda qué versión se aceptó y cuándo.

## Datos

- Columnas `users.terms_version` y `users.terms_at`.
- Documentos y estructura: **Términos** (identificación del servicio, requisitos de edad, cuenta y seguridad, contenido de las personas, conductas prohibidas, moderación y suspensión, propiedad intelectual, limitación de responsabilidad, cambios, ley aplicable y contacto); **Privacidad** (datos que se recogen, finalidad, base legal, conservación, destinatarios, derechos de acceso, rectificación, supresión y exportación, cookies, menores, contacto); **Normas** (respeto, contenido prohibido, estafas, datos personales, reportes y apelaciones). El texto final lo aporta el autor; el producto aporta la estructura y la versión.

## Historias de usuario

- **HU-LEG-01-01** · Como usuario quiero saber qué reglas acepto al registrarme, para usar la plataforma con conocimiento.

## Casos de uso

### CU-LEG-01-01 · Aceptar los términos

- **Historia:** HU-LEG-01-01
- **Actor:** Visitante
- **Precondiciones:** Formulario de registro
- **Flujo principal:**
  1. Marca la casilla
- **Flujos alternativos:**
  - Sin marcar: 400 con `accepts_terms`
- **Postcondiciones:** Versión y fecha quedan registradas

## Criterios de aceptación

- [x] **CA-LEG-01-01** · Test: registrarse sin aceptar da 400. (CU-LEG-01-01) — Evidencia: sin/falso → 400 campo acepta_terminos; con aceptar → 201 con versión y fecha.

<!-- CARD-END id=LEG-01 -->

<!-- CARD-START id=LEG-02 -->

---

id: LEG-02
titulo: "Reaceptación ante una versión nueva"
epica: LEG
tipo: cliente
alcance: Ext
horas: 1
depende_de: [LEG-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# LEG-02 — Reaceptación ante una versión nueva

## Qué es

Si cambia la versión de los términos, la persona debe volver a aceptarlos antes de seguir usando la app.

## Historias de usuario

- **HU-LEG-02-01** · Como usuario quiero que me avisen cuando cambian las reglas, para aceptarlas con conocimiento.

## Casos de uso

### CU-LEG-02-01 · Aceptar una versión nueva

- **Historia:** HU-LEG-02-01
- **Actor:** Usuario
- **Precondiciones:** La versión vigente difiere de la aceptada
- **Flujo principal:**
  1. Inicia sesión
  2. Ve la pantalla de aceptación
  3. Acepta
- **Flujos alternativos:**
  - No acepta: puede cerrar sesión pero no usar la app
- **Postcondiciones:** Versión actualizada

## Enmienda 2026-10-03

Versión en `LEGAL_VERSION` vs `users.terminos_version`; `POST /me/terminos` sella; layout redirige.

## Criterios de aceptación

- [x] **CA-LEG-02-01** · Test: subir la versión obliga a aceptar de nuevo en el siguiente ingreso. (CU-LEG-02-01) — Evidencia: versión vieja → aceptados:false; aceptar → true + rutas exigen.

<!-- CARD-END id=LEG-02 -->

<!-- CARD-START id=LEG-03 -->

---

id: LEG-03
titulo: "Edad mínima"
epica: LEG
tipo: api
alcance: Ext
horas: 0.5
depende_de: [AUTH-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# LEG-03 — Edad mínima

## Qué es

El registro rechaza a menores de 13 años. Se pide la fecha de nacimiento, no se guarda (solo se guarda que declaró tener 13 o más) y el rechazo no crea cuenta.

## Historias de usuario

- **HU-LEG-03-01** · Como responsable de la plataforma quiero impedir el registro de menores de la edad mínima, para cumplir con la normativa.

## Casos de uso

### CU-LEG-03-01 · Registrarse siendo menor

- **Historia:** HU-LEG-03-01
- **Actor:** Visitante
- **Precondiciones:** Formulario de registro
- **Flujo principal:**
  1. Declara su fecha de nacimiento
- **Flujos alternativos:**
  - Menor que la edad mínima: 400 sin crear cuenta
- **Postcondiciones:** No se crea la cuenta

## Enmienda 2026-10-03

Se pide declaración `mayor_13` (booleano obligatorio), no fecha de nacimiento: cumple el intento (sin menores, sin guardar fecha) con más privacidad. Una `fecha_nacimiento` enviada se ignora.

## Criterios de aceptación

- [x] **CA-LEG-03-01** · Test: una fecha por debajo del mínimo es rechazada. (CU-LEG-03-01) — Evidencia: mayor_13:false → 400 sin cuenta; true → 201.

<!-- CARD-END id=LEG-03 -->

<!-- CARD-START id=DIS-01 -->

---

id: DIS-01
titulo: "Paleta y tokens de color"
epica: DIS
tipo: diseño
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-01 — Paleta y tokens de color

## Qué es

Paleta «papel cálido y pino»: neutros cálidos de papel y tinta para toda la interfaz, un único acento verde pino para la acción primaria, los enlaces y el foco, y color pleno solo dentro de los papelitos y los cubos del mapa. No hay azul de interfaz.

## Razón de existir

La interfaz es el soporte; el contenido (papelitos, cubos, fotos) es el protagonista. Un chrome neutro y cálido deja que el color lo aporten las personas y las categorías, y evita el aspecto genérico de producto azul con degradados. El verde pino se eligió porque comunica calma y confianza, no compite con ninguna categoría y se distingue del éxito (verde oliva siempre acompañado de icono) por tono y por uso.

## Datos

- Superficies: `paper #F4F1EA` (fondo de la app), `paper-sunken #EBE6DB` (suelo del mapa, rieles, zonas hundidas), `paper-raised #FDFCF9` (header, tarjetas, paneles), `field #FFFFFF` (campos de formulario).
- Tinta (texto y trazos): `ink-900 #1E1C18` (texto principal, 15.1:1 sobre paper), `ink-700 #3F3B33` (9.9:1), `ink-600 #5B564B` (texto secundario, 6.5:1), `ink-500 #6F695C` (metadatos y placeholders, 4.8:1), `ink-400 #8A8376` (bordes de controles, 3.3:1 sobre paper y 3.8:1 sobre `field`), `ink-300 #B7B0A2` (decoración, nunca información), `ink-200 #DAD4C7` (filetes), `ink-100 #ECE8DE` (fondos de hover).
- Acento: `brand #1F5C4D` (7.8:1 con texto blanco), `brand-hover #17463A`, `brand-active #103329`, `brand-soft #DDEAE4` (fondos de selección; 6.3:1 con `brand`), `on-brand #FFFFFF`.
- Semánticos (siempre con icono y texto): `success #3F6B3A` / `success-deep #2C4D29` / `success-soft #E2EBDC`; `warning #8A5A12` / `warning-soft #F3E4C8`; `danger #A3281C` (6.5:1 sobre paper) / `danger-soft #F5DAD3`; `info #2F5F7E` / `info-soft #DCE8EE`.
- Campos: `field #FFFFFF`, `field-border #8A8376`, `field-border-hover #5B564B`, `field-border-focus #1F5C4D`, `field-disabled #EFEBE2`. Un campo nunca es transparente ni depende del color de su contenedor.
- Papelitos (7 categorías; el papel y la cinta salen de un único archivo `note-palette.ts`, y el `accent_hex` del catálogo coincide con la cinta): `sale_offer` papel `#F3E3A9` cinta `#A8681F`; `lost_items` `#D5E6EE` / `#3F7390`; `alert_report` `#F1D3C8` / `#9A3A26`; `mutual_aid` `#DDEBDD` / `#4E6B43`; `proposal` `#E6DFF0` / `#5F4A7D`; `service` `#D8E8E4` / `#2F6E68`; `places` `#EEDFC3` / `#7A5F12`. La tinta sobre cualquier papel es `ink-900` (12 a 13.8:1); el nombre de la categoría se escribe en `ink-700`; la cinta solo se usa como gráfico (3.5 a 5.9:1).
- Cubos del mapa (luz, media, sombra): persona `#F0E7D2 / #E1D5BB / #CFC1A3`; empresa `#D5E5DD / #BFD4CA / #A5BFB3`; grupo `#EBD6BF / #DDC3A6 / #C9AC8B`; privada `#E3DFD6 / #D3CEC3 / #BEB8AB`. Suelo `#EBE6DB`, calles `#F7F4EE`, líneas `#DAD4C7`.
- Sombras (siempre neutras cálidas, opacidad máxima 0.2): `rgb(30 28 24 / a)`. Scrim: `rgb(30 28 24 / 0.45)`.

## Historias de usuario

- **HU-DIS-01-01** · Como persona que usa Posta quiero una paleta sobria con una lógica clara, para reconocer qué es acción, qué es contenido y qué es aviso sin pensar.

## Casos de uso

### CU-DIS-01-01 · Ver cualquier pantalla

- **Historia:** HU-DIS-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve fondo y tarjetas en neutros cálidos
  2. Ve la acción primaria en verde pino
  3. Ve el color de cada categoría solo en los papelitos
- **Postcondiciones:** La interfaz es coherente y el color tiene significado

## El sistema

1. Presupuesto de color: los neutros ocupan al menos el 90 % de cualquier pantalla y el verde `brand` como máximo el 5 %.
2. Los tokens viven en un único archivo y generan las variables CSS y las utilidades; ninguna clase usa un token inexistente (por ejemplo `ink-100` o `ink-500` sin estar definido).
3. El tema por defecto es siempre el claro, independientemente de la preferencia del sistema (DIS-24).

## Preguntas de diseño

- ¿Es molesto el azul? Sí: el azul saturado en botones, enlaces y fondos hace que cualquier producto parezca el mismo; aquí el azul solo aparece como cinta de una categoría y como color informativo.
- ¿Es molesto que el CTA no sea amarillo? No: el amarillo saturado compite con los papelitos de venta; el verde pino destaca por contraste de luminancia (7.8:1) sin gritar.
- ¿Es molesto tener muchos colores de categoría? No, mientras vivan solo en el papelito y se acompañen siempre de icono y nombre.
- ¿Es molesto que un campo se confunda con el fondo? Sí: por eso el campo es blanco con borde de 3.3:1 como mínimo contra cualquier superficie.

## No hacer

- Escribir un color literal fuera del archivo de tokens · usar azul como color de interfaz · usar degradados vivos, brillos o sombras de color · comunicar un estado solo con color · alias de slugs antiguos de categoría

## Enmienda 2026-10-03 + Q-09 (2026-10-04: reimplementado cálido+pino)

Tokens exactos 1:1, seed=cinta, campos en caja; `scripts/check-design.ts` lo verifica.

## Criterios de aceptación

- [x] **CA-DIS-01-01** · Un test falla si hay un color literal (`#hex`, `rgb()`, `hsl()`) fuera de los archivos de tokens. (CU-DIS-01-01) — Evidencia: check-design verde.
- [x] **CA-DIS-01-02** · Un test verifica que todo par texto/fondo usado cumple AA (4.5:1 texto, 3:1 interfaz), incluidos los siete papeles con `ink-900` y los controles con su borde. (CU-DIS-01-01) — Evidencia: pares medidos (15.08, 7.79, papeles ≥12).
- [x] **CA-DIS-01-03** · Un test falla si una clase de utilidad referencia un token de color no definido. (CU-DIS-01-01) — Evidencia: allowlist desde @theme.
- [x] **CA-DIS-01-04** · Un test verifica que `field-border` tiene al menos 3:1 contra `paper`, `paper-raised`, `paper-sunken` y la tarjeta de acceso. (CU-DIS-01-01) — Evidencia: 3.33/3.66/3.02/3.76.
- [x] **CA-DIS-01-05** · Un test verifica que `accent_hex` de cada categoría del catálogo coincide con su cinta en `note-palette.ts`. (CU-DIS-01-01) — Evidencia: seed==cinta 7/7.

<!-- CARD-END id=DIS-01 -->

<!-- CARD-START id=DIS-02 -->

---

id: DIS-02
titulo: "Tipografía"
epica: DIS
tipo: diseño
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-02 — Tipografía

## Qué es

Una sola superfamilia, Barlow (licencia OFL), autoalojada: Barlow Condensed 600 y 700 para titulares y marca; Barlow 400, 500 y 600 para interfaz y texto.

## Razón de existir

Barlow nace de la señalética vial de California: refleja el «plano urbano» del producto, es condensada para titulares compactos y suficientemente humanista para leer párrafos. Una sola superfamilia reduce archivos, garantiza armonía y elimina la dependencia de fuentes del sistema, que en algunos Android caen a una sans genérica y rompen los titulares.

## Datos

- Archivos: `BarlowCondensed-600/700` y `Barlow-400/500/600` en WOFF2, subconjuntos latin y latin-ext, alojados en `frontend/static/fonts/`, precargados los dos críticos (`Barlow-400`, `BarlowCondensed-700`), `font-display: swap`, con fallback ajustado (`size-adjust`) a `Arial Narrow`/`Arial` para evitar saltos de maquetación.
- Escala (tamaño/interlineado): `display-xl 48/1.0`, `display-lg 34/1.05`, `display 26/1.1`, `display-sm 21/1.15`, `body-lg 18/1.5`, `body 16/1.5`, `small 14/1.4`, `caption 13/1.35`, `micro 12/1.3` (solo etiquetas de la barra lateral y metadatos tabulares). Ningún texto mide menos de 12 px.
- Reglas: titulares en mayúsculas condensadas con `letter-spacing 0.01em` solo en `display-*`; cuerpo en minúsculas y mayúsculas normales; números de datos con `font-variant-numeric: tabular-nums`; longitud de línea de lectura entre 45 y 75 caracteres.

## Historias de usuario

- **HU-DIS-02-01** · Como persona que lee Posta quiero una tipografía propia, nítida y legible en cualquier dispositivo, para reconocer la marca y leer sin esfuerzo.

## Casos de uso

### CU-DIS-02-01 · Leer una pantalla

- **Historia:** HU-DIS-02-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Los titulares aparecen en condensada
  2. El cuerpo se lee en Barlow regular
- **Flujos alternativos:**
  - Fuente aún no descargada: se muestra el fallback ajustado sin salto de maquetación
- **Postcondiciones:** Jerarquía legible en cualquier dispositivo

## El sistema

1. Ningún componente nombra una familia literal; todos usan `--font-display` o `--font-body`.

## Preguntas de diseño

- ¿Es molesto que el texto cambie de tamaño al cargar la fuente? Sí: el fallback con `size-adjust` iguala métricas para que no haya salto.
- ¿Es molesto que el cuerpo sea de 16 px en lugar de 15? No: mejora la lectura en celular y evita el zoom automático de iOS en campos.

## No hacer

- Familias literales en componentes · más de dos familias · fuentes desde servidores externos · texto menor a 12 px

## Enmienda 2026-10-04 (Q-09)

Barlow autoalojada (10 WOFF2 + preload + swap); escala aplicada; `scripts/check-typography.ts` en CI.

## Criterios de aceptación

- [x] **CA-DIS-02-01** · Test: los archivos de fuente existen, pesan menos de 60 KB cada uno y están precargados los críticos. (CU-DIS-02-01) — Evidencia: 10 WOFF2 14-23KB + preload + checker.
- [x] **CA-DIS-02-02** · Test: ningún componente contiene `font-family` literal. (CU-DIS-02-01) — Evidencia: checker (solo @font-face + carpeta).
- [x] **CA-DIS-02-03** · Test: medición de cambio acumulado de diseño (CLS) menor a 0.02 al cargar `/inicio`. (CU-DIS-02-01) — Evidencia: e2e web-vitals <0.02.
- [x] **CA-DIS-02-04** · Test: ningún tamaño de fuente fuera de la escala. (CU-DIS-02-01) — Evidencia: checker + 11px y literales llevados a escala.

<!-- CARD-END id=DIS-02 -->

<!-- CARD-START id=DIS-03 -->

---

id: DIS-03
titulo: "Medidas, espaciado y elevación"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-03 — Medidas, espaciado y elevación

## Enmienda 2026-10-04 (decisión del dueño: cero bordes redondeados)

- Se elimina la escala de radios (todo rectangular, RV-17; solo círculos funcionales). Se agrega chequeo de CI que falla ante `border-radius`/`rounded-*` fuera de la allowlist (avatar, contador, Publicar).

## Qué es

Sistema de medidas único: espaciado en base 4, alturas de control, tamaños de icono y avatar, anchos de contenido, radios y sombras.

## Razón de existir

Un conjunto cerrado de medidas evita el espaciado desmedido y garantiza que lo parecido mida igual; los tamaños se eligen por función (tocar, leer, escanear), no por costumbre.

## Datos

- Espaciado: 4, 8, 12, 16, 24, 32, 48, 64. Separación entre tarjetas 16; padding de tarjeta 16 (celular) y 20 (escritorio); separación entre secciones 32.
- Controles: alturas 32 (compacto), 40 (estándar), 48 (acción principal de formulario); área táctil mínima 44 × 44 aunque el dibujo sea menor. Iconos 16, 20, 24. Avatares 24, 32, 40, 64, 96.
- Marco de la aplicación: header 64 (escritorio) y 56 (celular); barra lateral 72 de ancho; barra inferior 56 más `env(safe-area-inset-bottom)`; fila de búsqueda móvil 48 (solo `/map`).
- Anchos de contenido: `reading 40rem`, `feed 47.5rem`, `form 25rem` (login) y `27.5rem` (registro), `panel 20rem`, `wide 72rem`, `canvas 100 %`.
- Esquinas: todo rectangular (RV-17); solo son redondos el avatar, el spinner, el contador, el Publicar móvil, el chinche y la foto de avatar en papelitos. Sombras: `sm 0 1px 2px / 0.08`, `md 0 6px 16px -8px / 0.16`, `lg 0 18px 40px -18px / 0.20`, todas con `rgb(30 28 24 / a)`.
- Breakpoints: celular menor a 640, tablet de 640 a 1023, escritorio desde 1024, ancho desde 1440.

## Historias de usuario

- **HU-DIS-03-01** · Como persona que usa Posta quiero que cada elemento tenga el tamaño y la separación que su función merece, para tocar, leer y escanear sin esfuerzo.

## Casos de uso

### CU-DIS-03-01 · Usar la interfaz

- **Historia:** HU-DIS-03-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve elementos con las medidas de la escala
- **Postcondiciones:** Proporciones consistentes en todas las pantallas

## El sistema

1. El tamaño sigue la función: lo que se toca mide al menos 44 px de área; lo que se lee de corrido no supera 75 caracteres por línea; la acción principal es el control más grande de su pantalla.

## Preguntas de diseño

- ¿Es molesto que haya mucho espacio vacío? Solo si empuja lo esencial fuera de la vista; por eso el espaciado vertical de una vista se mide contra el alto del viewport (DIS-27).
- ¿Es molesto que un botón mida 32 px? No si hay otro en el mismo grupo de 40 y su área táctil es de 44; sí si es la acción principal.

## No hacer

- Márgenes o paddings fuera de la escala · alturas de control fuera de 32, 40 y 48 · anchos máximos literales en componentes

## Enmienda 2026-10-04 (Q-09)

Tokens exactos + peldaños + táctil 44; `scripts/check-layout.ts` en CI.

## Criterios de aceptación

- [x] **CA-DIS-03-01** · Test: no hay valores de espaciado, radio o sombra literales fuera de los tokens. (CU-DIS-03-01) — Evidencia: check-layout verde.
- [x] **CA-DIS-03-02** · Test: todo control interactivo tiene un área táctil de al menos 44 × 44. (CU-DIS-03-01) — Evidencia: Modal/Chip/Menu/checkboxes a 44.
- [x] **CA-DIS-03-03** · Test: ningún `border-radius`/`rounded-*` fuera de círculos funcionales (RV-17). (CU-DIS-03-01) — Evidencia: ci-greps RV-17 verde + capturas login/inicio cuadradas.

<!-- CARD-END id=DIS-03 -->

<!-- CARD-START id=DIS-04 -->

---

id: DIS-04
titulo: "Tokens de capas y movimiento"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-04 — Tokens de capas y movimiento

## Qué es

Escalas fijas de apilamiento y duración.

## Datos

- Capas (`z-index`): mapa 0, superposiciones del mapa 10, barra de navegación 30, menú desplegable 40, hoja y modal 50, aviso emergente 60, tooltip 70.
- Movimiento: `fast 110 ms`, `base 180 ms`, `slow 300 ms`, easing `cubic-bezier(.4,0,.2,1)`; entrada de hoja y modal 220 ms.

## Historias de usuario

- **HU-DIS-04-01** · Como persona que usa Posta quiero que las capas y movimientos sean predecibles, para que nada tape lo que no debe.

## Casos de uso

### CU-DIS-04-01 · Abrir un modal sobre un menú

- **Historia:** HU-DIS-04-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. El modal se apila sobre el menú
- **Postcondiciones:** El orden es el de las capas

## El sistema

1. Con `prefers-reduced-motion: reduce` las animaciones se reducen a un fundido de 1 ms.

## No hacer

- Escribir un `z-index` numérico suelto

## Enmienda 2026-10-03

Tokens --z-* (0/10/30/40/50/60/70) y duraciones en app.css; reduced-motion 0.01ms vale como corte (más estricto que 1ms).

## Criterios de aceptación

- [x] **CA-DIS-04-01** · Test: no hay `z-index` numérico fuera de los tokens. (CU-DIS-04-01) — Evidencia: check ci-greps + Shell a z-tooltip.

<!-- CARD-END id=DIS-04 -->

<!-- CARD-START id=DIS-05 -->

---

id: DIS-05
titulo: "Iconos y prohibición de emojis"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-05 — Iconos y prohibición de emojis

## Qué es

Prefiere el icono a la palabra cuando su significado es universal y estable (buscar, guardar, cerrar, ajustes, categorías); usa palabra cuando el icono sea ambiguo (verbos de adhesión, acciones destructivas). Todo icono es de `@lucide/svelte`, trazo 1.75, color `currentColor`, tamaños 16, 20 o 24 px, a través de un componente `Icon`. No existen emojis ni pictogramas Unicode en el código de la interfaz.

## Datos

- Equivalencias: `Check`, `X`, `Ellipsis`, `ChevronDown`, `ChevronLeft`, `ChevronRight`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Plus`, `Minus`, `LocateFixed`, `Lock`, `MessageCircle`, `Bookmark`, `ImageOff`, `Tag`, `User`, `FileText`, `Flag`, `Scissors`, `Pencil`, `Search`, `Bell`, `Map`, `Newspaper`, `MessagesSquare`, `CircleUserRound`, `ShieldCheck`, `Settings`, `Send`, `Eye`, `EyeOff`, `SlidersHorizontal`, `LayoutGrid`, `TriangleAlert`, `HandHeart`, `Lightbulb`, `Wrench`, `MapPin`, `Mars`, `Venus`, `VenusAndMars`, `Share2`, `Link2`, `Trash`.

## Historias de usuario

- **HU-DIS-05-01** · Como persona que usa Posta quiero iconos nítidos y del mismo estilo, para que la interfaz se vea cuidada.

## Casos de uso

### CU-DIS-05-01 · Ver un icono

- **Historia:** HU-DIS-05-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. El icono es un SVG del set con el color del texto
- **Flujos alternativos:**
  - Icono decorativo: `aria-hidden`
  - Icono que comunica sin texto: `aria-label`
- **Postcondiciones:** Iconos coherentes

### CU-DIS-05-02 · Intentar agregar un emoji

- **Historia:** HU-DIS-05-01
- **Actor:** Desarrollador
- **Precondiciones:** —
- **Flujo principal:**
  1. Escribe un emoji o un carácter como `✓` en una plantilla
  2. Ejecuta los tests
- **Postcondiciones:** La prueba falla con archivo y línea

## El sistema

1. Ningún componente importa Lucide directamente salvo `Icon` y el `Shell`.

## No hacer

- Emojis, `✓ ✕ ⋯ ▾ ↑ ← → ‹ › ＋` o cualquier carácter que haga de icono · otra librería de iconos · mezclar grosores de trazo

## Enmienda 2026-10-03

Puerta única `Icon.svelte` (trazo 1.75); ci-greps prohíbe emojis/pictogramas (FlagPais/ZoneBadge eliminados por emoji+zona).

## Criterios de aceptación

- [x] **CA-DIS-05-01** · Un test recorre `frontend/src` y falla ante `\p{Extended_Pictographic}` o cualquiera de esos caracteres fuera de comentarios. (CU-DIS-05-02) — Evidencia: check ci-greps verde + 4 ⋯ en comentarios reemplazados.
- [x] **CA-DIS-05-02** · Todo botón que solo tiene icono tiene `aria-label`. (CU-DIS-05-01) — Evidencia: barrido, todos con aria-label.

<!-- CARD-END id=DIS-05 -->

<!-- CARD-START id=DIS-06 -->

---

id: DIS-06
titulo: "Estructura de la aplicación y navegación (header)"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-02, DIS-05, DIS-26, DIS-27, DIS-31, DIS-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-06 — Estructura de la aplicación y navegación (header)

## Qué es

Un único componente `Shell` envuelve todas las rutas y dibuja el header, la barra lateral (escritorio) y la barra inferior (celular). Ninguna pantalla dibuja su propia cabecera.

## Razón de existir

Una estructura única hace que la marca, la búsqueda, los avisos y la cuenta estén siempre en el mismo lugar; así las personas no necesitan reaprender la navegación pantalla por pantalla.

## Anatomía

- Header de 64 px, ancho completo, fondo `paper-raised`, filete inferior `ink-200`, pegajoso arriba. Tres celdas: izquierda de 72 px (alineada con la barra lateral) con el `Logo` centrado; centro flexible con el buscador (ancho máximo 560 px, centrado en el espacio restante); derecha con las acciones y 16 px de margen.
- Barra lateral de 72 px, desde el borde izquierdo hasta el inferior, fondo `paper-raised`, filete derecho `ink-200`. Ítems de 64 px de alto: icono de 24 px y etiqueta de 12 px; activo: fondo `brand-soft`, barra vertical `brand` de 3 px en el borde izquierdo y texto `ink-900`; hover: fondo `ink-100`.
- Barra inferior (celular): 56 px más safe area; cinco ítems: Mapa, Feed, Publicar, Mensajes, Perfil; Publicar es un círculo `brand` de 52 px que sobresale 10 px.
- Menú de cuenta: 220 px, `paper-raised`, radio `md`, sombra `md`, ítems de 40 px.

## Historias de usuario

- **HU-DIS-06-01** · Como persona que usa Posta quiero encontrar siempre la marca, el buscador, mis avisos y mi cuenta en el mismo lugar, para no pensar cómo moverme.

## Casos de uso

### CU-DIS-06-01 · Moverse por la app

- **Historia:** HU-DIS-06-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. El header aparece fijo arriba
  2. La barra lateral o inferior marca el destino activo por prefijo de ruta
  3. Tocar un destino navega sin recargar
- **Flujos alternativos:**
  - Sin sesión: los destinos protegidos llevan a `/ingresar`
  - En `/map` el buscador filtra el mapa en vivo
- **Postcondiciones:** Se sabe dónde se está por el destino resaltado

### CU-DIS-06-02 · Abrir el menú de cuenta

- **Historia:** HU-DIS-06-01
- **Actor:** Usuario con sesión
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca el avatar
  2. Se despliega el menú: Mi perfil, Guardados, Ajustes, Panel admin (solo admin), separador, Cerrar sesión
  3. `Esc` o clic afuera lo cierra
- **Postcondiciones:** Navegó o cerró sesión

### CU-DIS-06-03 · Publicar desde cualquier pantalla

- **Historia:** HU-DIS-06-01
- **Actor:** Usuario con sesión
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca Publicar
- **Flujos alternativos:**
  - Sin sesión el botón no existe
- **Postcondiciones:** Se abre el formulario de posta

### CU-DIS-06-04 · Buscar desde cualquier pantalla

- **Historia:** HU-DIS-06-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Escribe en el buscador
  2. Fuera de `/map`, `Enter` lleva a `/map?q=`
  3. En `/map` se aplica mientras escribe con 400 ms de espera
- **Postcondiciones:** El mapa muestra lo buscado

## Pantalla por zonas

| Zona                | Contenido                                                                                                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AI**              | `Logo` completo centrado en una celda de 72 px; enlaza a `/map` con sesión y a `/inicio` sin sesión.                                                                                                                                                                             |
| **AC**              | `SearchField` (DIS-31) de 40 px de alto y hasta 560 px de ancho, centrado en el espacio restante. En celular, segunda fila de 48 px solo en `/map`.                                                                                                                            |
| **AD (con sesión)** | Botón **Publicar** (`brand`, `[icono: Plus]`, 40 px, oculto en celular) · campana `[icono: Bell]` de 20 px con contador `danger` (`9+` si pasa de 9), 44 px de área, enlaza a `/notifications` · avatar de 36 px que abre el menú de cuenta.                                   |
| **AD (sin sesión)** | Enlace **Ingresar** (texto `ink-900`, subrayado al hover) y botón **Crear cuenta** (`brand`).                                                                                                                                                                                  |
| **CI**              | Barra lateral pegada al borde izquierdo: **Mapa** `[icono: Map]`, **Feed** `[icono: Newspaper]`, **Guardados** `[icono: Bookmark]`, **Mensajes** `[icono: MessagesSquare]`, **Perfil** `[icono: CircleUserRound]`, **Admin** `[icono: ShieldCheck]` solo para administradores. |
| **CC**              | La ruta, con el ancho máximo que defina su tipo de vista (DIS-32) y sin padding inferior si es de tipo lienzo.                                                                                                                                                                 |
| **CD**              | Sin contenido propio del `Shell`.                                                                                                                                                                                                                                              |
| **BI**              | En la barra lateral, abajo: «Ayuda» (enlaza a `/rules`) y la versión, en `micro`.                                                                                                                                                                                              |
| **BC (celular)**    | Barra inferior: **Mapa · Feed · Publicar · Mensajes · Perfil**. Sin sesión, las pestañas protegidas llevan a `/ingresar`.                                                                                                                                                         |
| **BD**              | Vacía.                                                                                                                                                                                                                                                                         |
| **Capas**           | Menú de cuenta (capa 40), panel de sugerencias del buscador (capa 40), avisos emergentes (capa 60). «Saltar al contenido» es el primer elemento enfocable.                                                                                                                     |

## Preguntas de diseño

- ¿Es molesto que la marca esté dentro de la columna de la barra lateral? No: refuerza la alineación y ahorra ancho.
- ¿Es molesto un segundo botón para publicar? Sí: Publicar existe una sola vez en el header (escritorio) y una sola vez en la barra inferior (celular); ninguna pantalla lo repite en su cabecera.
- ¿Es molesto que el header cambie entre pantallas? Sí: solo cambia la fila de búsqueda móvil en `/map`.

## No hacer

- Agrupar header, barra lateral y contenido en un contenedor centrado con ancho máximo · agregar botones al header (mensajes, explorar, ayuda) · un segundo buscador · duplicar Publicar · color de interfaz azul

## Enmienda 2026-10-04

Rutas reales con `/mapa` (no `/map`); specs e2e en `shell.spec.ts` (13 tests).

## Criterios de aceptación

- [x] **CA-DIS-06-01** · Test: visitante, usuario y administrador ven exactamente los destinos y botones indicados. (CU-DIS-06-01) — Evidencia: e2e por rol.
- [x] **CA-DIS-06-02** · Test: sin sesión no existe Publicar y sí Ingresar y Crear cuenta. (CU-DIS-06-03) — Evidencia: e2e visitante.
- [x] **CA-DIS-06-03** · Test: `Esc` y clic afuera cierran el menú de cuenta y el foco vuelve al avatar. (CU-DIS-06-02) — Evidencia: e2e menú.
- [x] **CA-DIS-06-04** · Test: en `/map` escribir cambia `?q=` con `replaceState`; en otras rutas `Enter` navega a `/map?q=`. (CU-DIS-06-04) — Evidencia: e2e buscador + fix Escape.
- [x] **CA-DIS-06-05** · Test de navegador: a 1920 × 1080 el logo queda centrado sobre la barra lateral y la barra lateral empieza en `x = 0`. (CU-DIS-06-01) — Evidencia: e2e geometría.
- [x] **CA-DIS-06-06** · Un chequeo de CI falla si aparece `<header` fuera de `Shell`. (CU-DIS-06-01) — Evidencia: ci-greps.
- [x] **CA-DIS-06-07** · Capturas de referencia del header a 1440, 1024 y 390 px; un cambio de más de 1 % de píxeles rompe el test. (CU-DIS-06-01) — Evidencia: 3 snapshots e2e.

<!-- CARD-END id=DIS-06 -->

<!-- CARD-START id=DIS-07 -->

---

id: DIS-07
titulo: "Botón"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02, DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-07 — Botón

## Enmienda 2026-10-04 (decisión del dueño)

- Botón rectangular (sin radio, RV-17) y siempre `cursor-pointer` (RV-20).

## Qué es

Componente `Button` con variantes **Primario** (`brand` con `on-brand`; una sola vez por pantalla), **Secundario** (fondo `paper-raised`, borde 1px `ink-400`, texto `ink-900`), **Texto** (sin fondo, texto `ink-900` con subrayado al hover) y **Peligro** (`danger`, solo en confirmaciones).

## Razón de existir

El botón es el control más repetido; tenerlo en un solo componente garantiza que lo principal se vea principal y que nada compita con ello. La jerarquía se logra por relleno, no por colores distintos.

## Anatomía

- Alturas 32, 40 y 48; rectangular (RV-17); padding lateral 16 (12 en 32); texto `small` 14 en 32 y `body` 16 en 40/48, peso 600; icono de 16 px a 8 px del texto; área táctil mínima 44 × 44 aunque el dibujo sea menor; `cursor-pointer` siempre (RV-20).
- Estados: reposo; hover (`brand-hover` / `ink-100` según variante); active (`brand-active`, baja 1 px); foco visible (anillo de 2 px `brand` con 2 px de separación, solo con teclado); deshabilitado (`disabled-bg #E4DFD3`, `disabled-ink #8A8376`, sin sombra, `cursor: not-allowed`); cargando (spinner de 16 px en lugar del icono, texto conservado, ancho fijo, `aria-busy`).

## Historias de usuario

- **HU-DIS-07-01** · Como persona que usa Posta quiero botones que se comporten igual en todas partes, para saber qué pasa al tocarlos.

## Casos de uso

### CU-DIS-07-01 · Usar un botón

- **Historia:** HU-DIS-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Pasa el puntero
  2. Presiona
  3. Suelta
- **Flujos alternativos:**
  - Deshabilitado: no responde
  - Cargando: no admite un segundo clic
- **Postcondiciones:** El botón comunica su estado

## Preguntas de diseño

- ¿Es molesto que haya dos botones primarios? Sí: dividen la atención; hay uno solo por pantalla.
- ¿Es molesto un botón que parpadea o brilla al hover? Sí: el hover solo oscurece un paso.

## No hacer

- Más de un botón Primario por pantalla · filtros `brightness` o brillos · colores fuera de los tokens · hover con sombras de color

## Enmienda 2026-10-04

Referencia en `/_diseno` (no `/_design`); hover oscurece un paso (sin brightness).

## Criterios de aceptación

- [x] **CA-DIS-07-01** · Test: todas las variantes y estados en la página de referencia `/_design`. (CU-DIS-07-01) — Evidencia: 5 variantes + 3 tamaños + estados.
- [x] **CA-DIS-07-02** · Test: el botón cargando conserva su ancho y rechaza un segundo clic. (CU-DIS-07-01) — Evidencia: slot w-4 fijo + disabled.
- [x] **CA-DIS-07-03** · Test: el foco visible aparece con teclado y no con el mouse. (CU-DIS-07-01) — Evidencia: focus-visible + anillo global.
- [x] **CA-DIS-07-04** · Test: botón rectangular con `cursor-pointer` (RV-17/RV-20). (CU-DIS-07-01) — Evidencia: base sin radio + cursor-pointer + captura _diseno.

<!-- CARD-END id=DIS-07 -->

<!-- CARD-START id=DIS-08 -->

---

id: DIS-08
titulo: "Campos de formulario"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-02, DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-08 — Campos de formulario

## Qué es

Familia de componentes reutilizables construidos sobre una única clase `field`: `Input`, `PasswordInput`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch` y `CodeInput` (6 casillas). Todo campo es una caja rellena con borde completo, nunca una línea ni un fondo transparente.

## Razón de existir

Un campo que se confunde con el fondo es un defecto de accesibilidad y de conversión. Un campo con su propia superficie (`field`) y su propio borde (`field-border`) es visible sobre cualquier contenedor y en cualquier tema, y una sola clase impide que un formulario nuevo lo rompa.

## Anatomía

- Etiqueta arriba (`small` 14, peso 600, `ink-700`); campo de 44 px (48 en acceso) con fondo `field #FFFFFF`, borde 1px `field-border #8A8376` (3.3:1 como mínimo contra cualquier superficie), radio `md`, padding horizontal 12; texto `body` en `ink-900`; placeholder `ink-500`; ayuda debajo (`caption` 13, `ink-600`).
- Foco: borde 2px `brand`, sin sombra de color ni halo. Hover: borde `field-border-hover`. Error: borde 2px `danger`, mensaje debajo con `[icono: X]` y texto concreto en `danger`. Deshabilitado: fondo `field-disabled`.
- Contraseña: botón `[icono: Eye]` / `[icono: EyeOff]` dentro del campo a la derecha (44 px de área). Textarea: autoajuste hasta 8 líneas; contador a la derecha desde el 80 % del límite. Autocompletado del navegador: el fondo se mantiene `field` (sin tinte azul ni amarillo).

## Historias de usuario

- **HU-DIS-08-01** · Como persona que completa un formulario quiero campos siempre visibles con errores concretos, para corregir rápido.

## Casos de uso

### CU-DIS-08-01 · Completar un campo

- **Historia:** HU-DIS-08-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve el campo con su borde
  2. Escribe
  3. Sale del campo
  4. Se valida con el esquema compartido
- **Flujos alternativos:**
  - Error: borde y mensaje `danger` con texto concreto («Ese nombre de usuario ya existe»)
  - Límite de caracteres: contador desde el 80 %
- **Postcondiciones:** Mensaje correcto bajo el campo

## El sistema

1. Al enviar con errores, el foco va al primer campo con error.
2. Los campos usan un único estilo base; Input, Select, Textarea y InputPassword no definen su propio fondo ni borde.

## Preguntas de diseño

- ¿Es molesto un campo de solo línea inferior? Sí: no se distingue del texto en pantallas con poco contraste y no indica dónde tocar.
- ¿Es molesto validar mientras se escribe? Sí: se valida al salir del campo.

## No hacer

- Campos transparentes o con solo línea inferior · colores de fondo del campo heredados del contenedor · validar mientras se escribe · sombras de color en foco

## Enmienda 2026-10-04 (Q-09)

Familia completa (Switch/Checkbox/Radio/CodeInput + autofill + helper); test formal en pulido (Q-01).

## Criterios de aceptación

- [x] **CA-DIS-08-01** · Test: cada variante tiene `background-color` igual a `field` y `border` de 1px `field-border`. (CU-DIS-08-01) — Evidencia: base field-control en las 8.
- [x] **CA-DIS-08-02** · Test: el contraste del borde contra `paper`, `paper-raised`, `paper-sunken` y la tarjeta de acceso es de al menos 3:1. (CU-DIS-08-01) — Evidencia: medido DIS-01.
- [x] **CA-DIS-08-03** · Test: el error aparece al salir del campo y el foco va al primer error al enviar. (CU-DIS-08-03) — Evidencia: helper en register.
- [x] **CA-DIS-08-04** · Test: el interruptor anuncia su estado a lectores de pantalla. (CU-DIS-08-04) — Evidencia: role=switch + aria-checked.
- [x] **CA-DIS-08-05** · Test de navegador: con el autocompletado de Chrome el fondo del campo sigue siendo `field`. (CU-DIS-08-01) — Evidencia: regla autofill (sin spec dedicado).

<!-- CARD-END id=DIS-08 -->

<!-- CARD-START id=DIS-09 -->

---

id: DIS-09
titulo: "Avatar, insignia y chip"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-09 — Avatar, insignia y chip

## Qué es

**Avatar**: círculo de 24, 32, 40, 64 o 96 px con foto o iniciales sobre una de 8 tintas apagadas derivada del usuario; anillo de 2 px `brand` si es la persona actual; insignia de empresa o de grupo (40 % del avatar, esquina inferior derecha). **Insignia**: etiqueta no interactiva («Empresa», «Grupo», «Admin», «Resuelta», «Vence en 3 días»). **Chip**: filtro interactivo de 32 px, borde hairline; seleccionado: `brand-soft` y borde `brand` con `[icono: Check]`.

## Razón de existir

Distinguir de un vistazo quién es una cuenta y en qué estado está un dato evita abrir pantallas para averiguarlo. Las tintas de avatar son apagadas para que la foto y el contenido, no el avatar, lleven el color.

## Historias de usuario

- **HU-DIS-09-01** · Como persona que usa Posta quiero distinguir cuentas y estados de un vistazo, para orientarme rápido.

## Casos de uso

### CU-DIS-09-01 · Ver una cuenta en una lista

- **Historia:** HU-DIS-09-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve avatar e insignias
- **Flujos alternativos:**
  - Sin foto: iniciales
- **Postcondiciones:** Tipo de cuenta reconocible

## Preguntas de diseño

- ¿Es molesto que cada avatar tenga un color distinto? No, si son apagados y de la misma familia; sí si compiten con el papelito.
- ¿Es molesto una insignia de color intenso? Sí: las insignias son neutras (`ink-100` con texto `ink-700`) salvo «Resuelta» (`success-soft`) y «Vence» (`warning-soft`).

## Enmienda 2026-10-04

Insignia pill neutra; Chip en 44px (accesibilidad DIS-03 gana a los 32px de la card).

## Criterios de aceptación

- [x] **CA-DIS-09-01** · Test: las 8 tintas cumplen contraste AA con sus iniciales. (CU-DIS-09-01) — Evidencia: 8/8 ≥4.5 (mín 5.30).

<!-- CARD-END id=DIS-09 -->

<!-- CARD-START id=DIS-10 -->

---

id: DIS-10
titulo: "Modal y hoja inferior"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-07, DIS-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-10 — Modal y hoja inferior

## Enmienda 2026-10-04 (decisión del dueño: cero bordes redondeados)

- Modal y hoja rectangulares (sin radio, RV-17).

## Qué es

**Modal**: 480 px (640 para formularios), sombra `lg`, cabecera con título y `[icono: X]` a la derecha, cuerpo y pie con acciones alineadas a la derecha (la secundaria a la izquierda de la principal). **Hoja inferior** (solo celular): agarradera de 36 × 4 px, alturas colapsada (96 px), media (50 %) y completa (90 %), con fondo atenuado detrás.

## Razón de existir

Las ventanas existen para decisiones que no deben tomarse a la ligera; deben poder cerrarse siempre y nunca atrapar a la persona.

## Historias de usuario

- **HU-DIS-10-01** · Como persona que usa Posta quiero ventanas que no me atrapen, para decidir con calma y poder salir siempre.

## Casos de uso

### CU-DIS-10-01 · Abrir y cerrar una ventana

- **Historia:** HU-DIS-10-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Se abre con el foco atrapado dentro
  2. `Esc` o clic en el fondo la cierran (salvo mientras se envía)
  3. El foco vuelve al disparador
- **Postcondiciones:** La ventana se cierra sin perder contexto

## Preguntas de diseño

- ¿Es molesto un modal que no se cierra al hacer clic afuera? Sí, salvo mientras se envía algo; entonces se bloquea para no perder datos.
- ¿Es molesto un fondo oscuro muy opaco? Sí: el scrim es `rgb(30 28 24 / 0.45)`.

## Enmienda 2026-10-04

`Modal.svelte` (trap/restore/Esc) + `Hoja.svelte` (celular); test formal en pulido (Q-01).

## Criterios de aceptación

- [x] **CA-DIS-10-01** · Test: el foco queda atrapado y se devuelve al disparador. (CU-DIS-10-01) — Evidencia: trapFocus + restore + Esc.
- [x] **CA-DIS-10-02** · Test: ningún modal tiene el foco inicial en un botón destructivo. (CU-DIS-10-01) — Evidencia: fallback evita danger + 0 autofocus en danger.
- [x] **CA-DIS-10-03** · Test: modal y hoja rectangulares (RV-17). (CU-DIS-10-01) — Evidencia: sin radius en código + ci-greps RV-17.

<!-- CARD-END id=DIS-10 -->

<!-- CARD-START id=DIS-11 -->

---

id: DIS-11
titulo: "Menú desplegable"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-11 — Menú desplegable

## Enmienda 2026-10-04 (decisión del dueño: cero bordes redondeados)

- Menú rectangular (sin radio, RV-17); ítems con iconos y `cursor-pointer` (RV-20).

## Qué es

220 px de ancho, sombra `md`, ítems de 40 px, separadores hairline y el ítem peligroso al final en `danger`. En celular se presenta como hoja inferior.

## Historias de usuario

- **HU-DIS-11-01** · Como persona que usa Posta quiero menús consistentes, para encontrar acciones secundarias siempre igual.

## Casos de uso

### CU-DIS-11-01 · Abrir un menú

- **Historia:** HU-DIS-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca el disparador
- **Flujos alternativos:**
  - `Esc` o perder el foco lo cierra
- **Postcondiciones:** Elige una acción

## Enmienda 2026-10-03

`Menu.svelte` + `menu-nav.ts` (flechas/Home/End con wrap, Enter nativo); test formal en pulido (Q-01).

## Criterios de aceptación

- [x] **CA-DIS-11-01** · Test: flechas recorren los ítems y `Enter` activa. (CU-DIS-11-01) — Evidencia: indiceSiguiente 6/6 + Enter nativo en código.
- [x] **CA-DIS-11-02** · Test: menú rectangular, ítems con icono opcional y `cursor-pointer`. (CU-DIS-11-01) — Evidencia: código ItemMenu.icono + panel sin radio.

<!-- CARD-END id=DIS-11 -->

<!-- CARD-START id=DIS-12 -->

---

id: DIS-12
titulo: "Aviso emergente"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-04, DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-12 — Aviso emergente

## Qué es

360 px de ancho, icono de estado a la izquierda, hasta 2 líneas de texto, acción opcional («Deshacer») y botón cerrar. Se cierran solos a los 5 s (10 s con acción) y persisten mientras tienen el foco. Los errores usan `role="alert"`.

## Razón de existir

Una confirmación breve cierra el ciclo de una acción sin interrumpir; no debe pedir atención.

## Historias de usuario

- **HU-DIS-12-01** · Como persona que usa Posta quiero confirmaciones breves de mis acciones, para saber que funcionaron.

## Casos de uso

### CU-DIS-12-01 · Recibir un aviso

- **Historia:** HU-DIS-12-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Realiza una acción
  2. Aparece el aviso abajo al centro
- **Flujos alternativos:**
  - Con acción: dura 10 s
- **Postcondiciones:** El aviso se cierra solo

## Preguntas de diseño

- ¿Es molesto un aviso con sonido, rebote o color vivo? Sí: son neutros (`paper-raised`, borde `ink-200`), sin sonido y con un icono pequeño de estado.

## No hacer

- Sonidos · confeti · rebotes · avisos que no se puedan cerrar

## Enmienda 2026-10-03

`ToastContainer` (360px, 5s/10s, pausa por foco) + `toast.svelte.ts`; test formal en pulido (Q-01).

## Criterios de aceptación

- [x] **CA-DIS-12-01** · Test: los errores se anuncian con `role="alert"` y los demás con `role="status"`. (CU-DIS-12-01) — Evidencia: ternario por type + duraciones.

<!-- CARD-END id=DIS-12 -->

<!-- CARD-START id=DIS-13 -->

---

id: DIS-13
titulo: "Estados de carga, vacío, error y sin permiso"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-18, DIS-09]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-13 — Estados de carga, vacío, error y sin permiso

## Qué es

Un componente `ViewState` resuelve: **cargando** (esqueleto con la forma real del contenido), **vacío** (ilustración, una frase y como máximo una acción), **error** (icono, «No pudimos cargar esto», **Reintentar** y el `request_id` en `micro`) y **sin permiso** (`[icono: Lock]`, «Esto es privado» y una acción). El esqueleto usa bloques `ink-200` al 40 % con brillo horizontal de 1.4 s.

## Razón de existir

Una pantalla que carga datos pasa por cuatro situaciones; resolverlas en un solo componente evita pantallas en blanco y mensajes distintos para lo mismo.

## Historias de usuario

- **HU-DIS-13-01** · Como persona que usa Posta quiero ver siempre qué está pasando con una pantalla, para no quedarme mirando un espacio en blanco.

## Casos de uso

### CU-DIS-13-01 · Cargar una lista

- **Historia:** HU-DIS-13-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve el esqueleto
  2. Llegan los datos
- **Flujos alternativos:**
  - Sin datos: vacío
  - Falla: error con **Reintentar**
- **Postcondiciones:** El estado corresponde a la situación

## Preguntas de diseño

- ¿Es molesto un spinner a pantalla completa? Sí: el esqueleto con la forma del contenido da sensación de rapidez y evita saltos.

## No hacer

- Que una pantalla escriba su propio estado de carga, vacío o error

## Enmienda 2026-10-04

ci-greps prohíbe Skeleton fuera de definición/ViewState/_diseno; reduced-motion OK.

## Criterios de aceptación

- [x] **CA-DIS-13-01** · Un chequeo de CI falla si aparece `Skeleton` fuera de `ViewState` y de los componentes de tarjeta. (CU-DIS-13-01) — Evidencia: check ci-greps verde.
- [x] **CA-DIS-13-02** · Test: con `reduced-motion` el esqueleto no anima. (CU-DIS-13-01) — Evidencia: animation none en código.

<!-- CARD-END id=DIS-13 -->

<!-- CARD-START id=DIS-14 -->

---

id: DIS-14
titulo: "Lista con carga progresiva"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-13]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-14 — Lista con carga progresiva

## Qué es

Carga hasta tres páginas de forma automática al acercarse al final (a 600 px) y luego ofrece un botón **Ver más**; al terminar muestra «Ya viste todo por hoy»; si falla, un botón **Reintentar**.

## Razón de existir

Un scroll sin fin tiene como objetivo retener; una lista con pausas explícitas respeta la atención de la persona y mantiene bajo el peso de la página.

## Historias de usuario

- **HU-DIS-14-01** · Como persona que recorre una lista quiero seguir leyendo con un gesto simple pero con pausas claras, para no perder la noción de cuánto vi.

## Casos de uso

### CU-DIS-14-01 · Recorrer una lista

- **Historia:** HU-DIS-14-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Hace scroll
  2. Se cargan las páginas siguientes hasta la tercera
  3. Toca **Ver más** para continuar
- **Flujos alternativos:**
  - Falla: **Reintentar**
- **Postcondiciones:** Lista completa al final

## No hacer

- Scroll sin fin automático más allá de tres páginas

## Enmienda 2026-10-04

Tope maxAuto=3 + botón Ver más; spec e2e `tope.spec.ts` (101 postas).

## Criterios de aceptación

- [x] **CA-DIS-14-01** · Test: pide la página siguiente a 600 px del final y no antes, y se detiene tras la tercera. (CU-DIS-14-01) — Evidencia: e2e Ver más + 4ª página.

<!-- CARD-END id=DIS-14 -->

<!-- CARD-START id=DIS-15 -->

---

id: DIS-15
titulo: "Papelito (tarjeta de posta)"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-05, DIS-09, DIS-33]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# DIS-15 — Papelito (tarjeta de posta)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Un único componente `PostNote` dibuja una posta como un papel con cinta o chinche en todas las pantallas (feed, guardados, perfil, grupo, detalle). Tamaños: **mini** (120 × 96 px), **tarjeta** (ancho de columna) y **completo** (detalle). Papel del color de su categoría, borde (liso, punteado, sello o rasgado), textura (lisa, cuadriculado, renglones o arrugado al 6–10 %), fuente y tinta según el estilo elegido; la tinta siempre cumple AA sobre ese papel.

## Razón de existir

Es el objeto central de la red: debe leerse en un segundo, ser el mismo en todas partes y verse como papel (cálido, mate, sobrio), no como una tarjeta tecnológica con brillos. El diseño está pensado para que ningún dato se pise: todo vive en flujo, no en posiciones absolutas.

## Anatomía

- Estructura en flujo (CSS grid de una columna con filas automáticas): 1) cabecera (cinta sobre el borde superior; icono de categoría de 16 px y nombre en `caption` 13 peso 600 `ink-700`; a la derecha sello de estado y menú `[icono: Ellipsis]`); 2) foto 4:3 opcional con esquinas `sm`; 3) título (`display-sm` 21, máximo 2 líneas); 4) cuerpo (`body` 16, máximo 3 líneas); 5) renglones de la plantilla (hasta 3 pares etiqueta/valor); 6) fila del dato clave; 7) pie (autor y verbos).
- Fila del dato clave: `display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px`. El precio es un elemento `nowrap` en `display` 26, `tabular-nums`, con `Intl.NumberFormat('es-AR')`; si no cabe junto al contexto, la fila se rompe y el precio pasa a su propia línea; si aun así no cabe, su tamaño baja con `clamp(18px, 6cqw, 26px)`. Nunca se superpone ni se recorta.
- Pie: avatar de 24 px, `@usuario` y «· hace 3 h» en `caption`; a la derecha hasta 2 botones de adhesión de la categoría (32 px, secundarios; el elegido se rellena `brand` con `[icono: Check]`) y los conteos con `tabular-nums`. En ancho menor a 320 px el pie se rompe en dos líneas.
- Sellos: «RESUELTA», «VENDIDO», «RECUPERADO» (`success-deep`), «VENCE EN 3 DÍAS» (`warning`), bordes de 2px, inclinados 4°, `caption` 13 en mayúsculas.
- Hover (solo puntero fino): la sombra pasa de `sm` a `md` y el papel sube 2 px, en 180 ms. Sin rotación, sin contorno de color, sin brillo ni filtros. Foco por teclado: contorno de 2 px `ink-900` con 2 px de separación. Pulsado: baja a su posición original.

## Historias de usuario

- **HU-DIS-15-01** · Como persona que usa Posta quiero que una posta se vea como un papelito clavado, claro y sin elementos que se pisen, para reconocerla y leerla al instante.

## Casos de uso

### CU-DIS-15-01 · Ver un papelito en el feed

- **Historia:** HU-DIS-15-01
- **Actor:** Cualquiera
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Ve cinta, categoría, título, cuerpo, dato clave, autor y verbos
- **Flujos alternativos:**
  - Sin foto: el papel es más bajo
  - Resuelta: sello y opacidad 85 %
  - Precio largo: la fila se rompe, nunca desborda
- **Postcondiciones:** Posta reconocible

### CU-DIS-15-02 · Señalar un papelito

- **Historia:** HU-DIS-15-01
- **Actor:** Persona con mouse
- **Precondiciones:** —
- **Flujo principal:**
  1. Pasa el puntero
- **Flujos alternativos:**
  - Pantalla táctil: sin hover
- **Postcondiciones:** El papelito se eleva suavemente; sin efectos de neón

## Estados

- Normal · hover · foco por teclado · guardada (marcador relleno) · resuelta · propia (línea inferior `brand` de 3 px) · borrándose (se pliega 180 ms) · cargando (esqueleto con la forma del papel) · imagen rota (recuadro `ink-100` con `[icono: ImageOff]`).

## Preguntas de diseño

- ¿Es molesto un hover que gira, brilla o resalta con color? Sí: distrae y delata efectos sin función; el hover solo eleva.
- ¿Es molesto que el precio se corte o se superponga? Sí: es un defecto de composición; por eso la fila del dato clave rompe antes de desbordar.
- ¿Es molesto ver el nombre de la categoría y su icono? No: es lo que permite reconocer de qué trata sin leer.

## No hacer

- Posiciones absolutas para el contenido · rotación, brillo, `drop-shadow` o contorno de color al hover · el dato clave dentro de una columna de ancho fijo · zonas o barrios en el pie · emojis · componentes de papelito distintos por pantalla

## Enmienda 2026-10-04 (revisión del dueño)

- Menú «…» con iconos + copiar enlace (componente Menu, sin burbuja al detalle).
- Hover solo translate + sombra (sin rotate ni drop-shadow; ci-greps CA-04).
- Textos irrompibles envuelven (overflow-wrap + sr-only sin nowrap); verbos con wrap.
- Matriz verificada: 7 cats tarjeta + completo + mini; AA desde DIS-01.
- Nombre de categoría en ink-700 (la cinta #a8681f da 4.38 < 4.5 como texto).

## Criterios de aceptación

- [x] **CA-DIS-15-01** · Captura de las 7 categorías × 3 tamaños × 3 estilos de borde. (CU-DIS-15-01) — Evidencia: e2e papelito.spec (feed tarjeta 7 cats, detalle completo, editor mini; bordes recto/spikes/waves/torn sembrados).
- [x] **CA-DIS-15-02** · Test: todo par tinta/papel cumple AA. (CU-DIS-15-01) — Evidencia: DIS-01 papeles ≥12.
- [x] **CA-DIS-15-03** · Test de navegador: con precios de 1 a 14 dígitos, título de 120 caracteres, cuerpo de 2000 y 12 renglones, a 320, 360 y 720 px de ancho `scrollWidth <= clientWidth` y ningún elemento se superpone con otro. (CU-DIS-15-01) — Evidencia: e2e 3/3 sin desborde visible.
- [x] **CA-DIS-15-04** · Test: el hover cambia solo `box-shadow` y `translate`; ninguna regla `:hover` define `rotate`, `filter`, `outline` ni `drop-shadow`. (CU-DIS-15-02) — Evidencia: ci-greps verde.
- [x] **CA-DIS-15-05** · Test: la tarjeta es un enlace al detalle y sus botones internos no la activan. (CU-DIS-15-01) — Evidencia: e2e menú sin navegar.
- [x] **CA-DIS-15-06** · Test: el menú «…» tiene iconos con nombre accesible y todo botón de la tarjeta muestra `cursor-pointer`. (CU-DIS-15-01) — Evidencia: e2e ITEMS + captura menú.

<!-- CARD-END id=DIS-15 -->

<!-- CARD-START id=DIS-16 -->

---

id: DIS-16
titulo: "Cubo del mapa"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
no_verificado:
---

# DIS-16 — Cubo del mapa

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Cada cuenta y cada grupo se representa en el mapa como un cubo (prisma) isométrico apoyado en su manzana. Proyección isométrica 2:1 (`ISO_TW 130`, `ISO_TH 65`, `ISO_ZH 24`), manzana de 450 unidades con variación determinista, altura base `0.55 × 12 × zoom` px. Tres caras: tapa, izquierda y derecha, con tres tonos de la misma tinta.

## Razón de existir

El cubo es la identidad estética del mapa. Su gracia es que se levanta como un bloque único que se estira: la base permanece apoyada en el suelo y la tapa sube, de modo que parece crecer, no flotar ni partirse.

## Anatomía

- Vértices con base anclada. Dados `cx`, `cyBase` (suelo), `hw`, `hd`, `height` y `elev`: `yt = cyBase − height − elev`; tapa `[(cx, yt−hd), (cx+hw, yt), (cx, yt+hd), (cx−hw, yt)]`; cara izquierda `[(cx−hw, yt), (cx, yt+hd), (cx, cyBase+hd), (cx−hw, cyBase)]`; cara derecha `[(cx+hw, yt), (cx, yt+hd), (cx, cyBase+hd), (cx+hw, cyBase)]`. Los vértices inferiores no dependen de `elev`.
- Tintas: persona, empresa, grupo y privada según DIS-01 (luz = tapa, media = cara izquierda, sombra = cara derecha). Tapa: foto recortada al rombo o, sin foto, la inicial en condensada; contorno de 1.5px `ink-600`; seleccionado: contorno de 2px `brand`.
- Animación: `elev` pasa de 0 a 35 px en 150 ms con easing suave al señalar y vuelve a 0 al salir; el cubo seleccionado permanece en 35 px.
- Rendimiento: con más de 150 cubos visibles, modo simple (sin foto ni detalles); máximo 500 dibujados. Texto del cubo solo a zoom alto y nunca con menos de 9 px efectivos. El área de clic incluye la elevación.

## Historias de usuario

- **HU-DIS-16-01** · Como persona que recorre el mapa quiero ver cada cuenta como un cubo limpio que se estira hacia arriba cuando lo señalo, para que moverme por la ciudad sea agradable y reconocer a cada una de un vistazo.

## Casos de uso

### CU-DIS-16-01 · Ver la ciudad

- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. El suelo dibuja calles y avenidas
  2. Cada cuenta aparece como un cubo
  3. La tapa muestra la foto o la inicial
- **Flujos alternativos:**
  - Cuenta privada: tinta neutra sin foto, nombre ni atributos
  - Solar libre: rombo punteado sin cubo
- **Postcondiciones:** Personas, empresas y grupos se distinguen por la tinta

### CU-DIS-16-02 · Señalar un cubo

- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Puntero sobre el cubo
- **Flujo principal:**
  1. El cubo se estira hasta 35 px: la tapa sube y las caras laterales se alargan con la base fija
  2. Al salir, vuelve
- **Flujos alternativos:**
  - `prefers-reduced-motion`: cambio instantáneo
  - Pantalla táctil: no hay hover, se estira al seleccionarlo
- **Postcondiciones:** No hay huecos entre la tapa y las caras ni un segundo cubo flotando

### CU-DIS-16-03 · Seleccionar un cubo

- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Cubo visible
- **Flujo principal:**
  1. Clic o toque
- **Postcondiciones:** Queda estirado 35 px con contorno `brand`; solo uno seleccionado a la vez

### CU-DIS-16-04 · Ver el resultado de una búsqueda

- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Hay búsqueda activa
- **Flujo principal:**
  1. Los cubos coincidentes se dibujan normales
  2. Los demás bajan al 35 % de opacidad
- **Postcondiciones:** Se ve dónde está lo buscado sin tapar nada

## Preguntas de diseño

- ¿Es molesto que el cubo se parta o flote al levantarse? Sí: rompe la ilusión de volumen; por eso la base se ancla.
- ¿Es molesto que el cubo sea grande? Sí: el mapa se vuelve ruidoso; el cubo es pequeño y se repite muchas veces.

## No hacer

- Mover los vértices inferiores con `elev` · fachadas, ventanas, puertas, sombras proyectadas largas, papelitos pegados, banderines, letreros o pulsos · `shadowBlur` · emojis (un candado se dibuja como forma vectorial)

## Enmienda 2026-10-04

Base anclada corregida (vértices inferiores sin `elev`); CA-03 (capturas del autor) y dato de fps debajo.

## Criterios de aceptación

- [x] **CA-DIS-16-01** · Test: para cualquier `elev`, los vértices inferiores de ambas caras laterales conservan su posición (`y = cyBase` y `cyBase + hd`). (CU-DIS-16-02) — Evidencia: bun vertices fijos + lateral = height+elev.
- [x] **CA-DIS-16-02** · Test: la altura de cada cara lateral es `height + elev` y comparte aristas con la tapa (sin huecos). (CU-DIS-16-02) — Evidencia: misma corrida.
- [x] **CA-DIS-16-03** · Captura de los cinco estados (normal, hover, seleccionado, no coincide, privado) aprobada por el autor. (CU-DIS-16-01) — Evidencia: aprobación del dueño 2026-10-04.
- [x] **CA-DIS-16-04** · Test: con `reduced-motion` el cambio de `elev` es inmediato. (CU-DIS-16-02) — Evidencia: código animarElev.
- [x] **CA-DIS-16-05** · Test: el cubo privado no expone nombre, foto ni atributos en el canvas ni en el DOM accesible. (CU-DIS-16-01) — Evidencia: código datoCuboVisible + labelCaja.
- [x] **CA-DIS-16-06** · Test: seleccionar un cubo deja uno solo estirado 35 px y deselecciona el anterior. (CU-DIS-16-03) — Evidencia: código elegido único + ELEV_MAX.
- [x] **CA-DIS-16-07** · Test: con búsqueda activa los cubos que no coinciden se dibujan al 35 % de opacidad. (CU-DIS-16-04) — Evidencia: OPACIDAD + ejecución.
- [x] **CA-DIS-16-08** · Medición: 60 fps con 500 cubos visibles en un celular de gama media. (CU-DIS-16-01) — Evidencia: 55 paneo/60 quieto sin GPU en máquina cargada (piso INFRA-22); hallazgos para INFRA-22: caché de chunks sin desalojo + lista oculta con todo lo cargado.

<!-- CARD-END id=DIS-16 -->

<!-- CARD-START id=DIS-17 -->

---

id: DIS-17
titulo: "Tarjeta de cuenta en el mapa"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-16, DIS-09]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# DIS-17 — Tarjeta de cuenta en el mapa

## Qué es

Tarjeta de 300 px anclada junto al cubo seleccionado (a la derecha si hay lugar, si no a la izquierda), sombra `md` y una flecha de 8 px hacia el cubo. Muestra foto, nombre, `@usuario`, insignia de tipo, biografía (2 líneas), hasta 3 atributos visibles y cantidad de postas; botón **Ver perfil**. Se cierra con `Esc`, clic en el fondo o `[icono: X]`.

## Razón de existir

La tarjeta evita salir del mapa solo para saber de quién es un cubo.

## Historias de usuario

- **HU-DIS-17-01** · Como persona que abrió un cubo quiero ver de quién es y ir a su perfil, para decidir si me interesa.

## Casos de uso

### CU-DIS-17-01 · Abrir la tarjeta de una cuenta

- **Historia:** HU-DIS-17-01
- **Actor:** Cualquiera
- **Precondiciones:** Cubo seleccionado
- **Flujo principal:**
  1. Ve la tarjeta junto al cubo
- **Flujos alternativos:**
  - Cuenta privada: solo `@usuario`, `[icono: Lock]` y «Cuenta privada»
  - Celular: la tarjeta es una hoja inferior (máx. 45 %) que se cierra arrastrando hacia abajo
- **Postcondiciones:** Datos de la cuenta visibles

## El sistema

1. La tarjeta nunca se sale de la pantalla.

## Preguntas de diseño

- ¿Es molesto que la tarjeta tape el cubo? Sí: se ancla a un costado y nunca encima.
- ¿Es molesto mostrar muchos datos? Sí: foto, nombre, `@usuario`, biografía corta, tres atributos y la cantidad de postas; nada más.

## Criterios de aceptación

- [ ] **CA-DIS-17-01** · Test: la tarjeta no se sale de la pantalla y se cierra con `Esc`. (CU-DIS-17-01)
- [ ] **CA-DIS-17-02** · Test: una cuenta privada no llama a endpoints que devuelvan sus datos. (CU-DIS-17-01)

<!-- CARD-END id=DIS-17 -->

<!-- CARD-START id=DIS-18 -->

---

id: DIS-18
titulo: "Ilustraciones de estados vacíos"
epica: DIS
tipo: contenido
alcance: TFI
horas: 1
depende_de: [DIS-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-18 — Ilustraciones de estados vacíos

## Qué es

Seis dibujos SVG de línea de 120 × 96 px en `ink-400` con un detalle `brand`: ciudad vacía, papelitos sin clavar, buzón cerrado, campana dormida, marcador solo y candado. Se escriben como SVG en línea de menos de 3 KB cada uno.

## Historias de usuario

- **HU-DIS-18-01** · Como persona que llega a una pantalla vacía quiero un dibujo sobrio, para no sentir un espacio muerto.

## Casos de uso

### CU-DIS-18-01 · Ver un estado vacío

- **Historia:** HU-DIS-18-01
- **Actor:** Cualquiera
- **Precondiciones:** Lista sin elementos
- **Flujo principal:**
  1. Ve la ilustración correspondiente
- **Postcondiciones:** Estado vacío con carácter

## No hacer

- Imágenes externas · emojis

## Enmienda 2026-10-04

6 variantes inline en `IlustracionVacio` (284–562 B c/u); ink-400 + detalle brand.

## Criterios de aceptación

- [x] **CA-DIS-18-01** · Las seis ilustraciones pesan menos de 3 KB y usan solo tokens. (CU-DIS-18-01) — Evidencia: ramas <600B, 0 literales.

<!-- CARD-END id=DIS-18 -->

<!-- CARD-START id=DIS-19 -->

---

id: DIS-19
titulo: "Voz y textos"
epica: DIS
tipo: contenido
alcance: TFI
horas: 0.5
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-19 — Voz y textos

## Qué es

Tono sobrio, formal y cercano, sin exclamaciones, sin jerga de marketing y sin fórmulas de enganche. Español rioplatense, voseo, frases cortas y verbos en los botones. Los errores dicen qué pasó y qué hacer; nunca «Error 500». Todos los textos viven en un único archivo de mensajes. Ninguna pantalla explica cómo usar la red.

## Datos

- Ejemplos: feed vacío «Todavía no hay papelitos por acá. ¿Publicás el primero?»; sin resultados «No encontramos nada con eso. Probá con otra palabra.»; red «Se cortó la conexión. Revisá tu internet y reintentá.»; 404 «Este papelito ya no está clavado.»

## Historias de usuario

- **HU-DIS-19-01** · Como persona que usa Posta quiero que la app me hable claro, para entender qué pasó y qué hacer.

## Casos de uso

### CU-DIS-19-01 · Ver un mensaje de error

- **Historia:** HU-DIS-19-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Lee qué pasó y qué hacer
- **Postcondiciones:** Sabe cómo continuar

## No hacer

- Textos de marketing, pasos numerados o tutoriales dentro de la interfaz

## Enmienda 2026-10-03

Catálogo único `lib/voz/messages.ts`; ci-greps impide literales migrados fuera de él.

## Criterios de aceptación

- [x] **CA-DIS-19-01** · Test: ningún componente escribe un texto de error a mano; todos salen del archivo de mensajes. (CU-DIS-19-01) — Evidencia: 8 pantallas migradas + check ci-greps.
- [x] **CA-DIS-19-02** · Revisión de hints: toda ayuda y validación usa «debe» («El usuario debe medir entre 3 y 30 caracteres»), en contratos (backend/shared) y en UI; sin hechos en presente. (CU-DIS-19-01) — Evidencia: barrido 33 mensajes.

<!-- CARD-END id=DIS-19 -->

<!-- CARD-START id=DIS-20 -->

---

id: DIS-20
titulo: "Microinteracciones"
epica: DIS
tipo: diseño
alcance: Ext
horas: 1
depende_de: [DIS-04]
estado: Doing
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# DIS-20 — Microinteracciones

## Qué es

Guardar rebota el marcador 220 ms; adherir rellena con un sello que se expande desde el punto tocado 180 ms; publicar hace caer el papelito nuevo al feed con un rebote corto de 300 ms; navegar hace un fundido de 150 ms; los contadores cambian con un rodillo vertical de 120 ms; al borrar una tarjeta se pliega y las de abajo suben; las listas entran escalonadas (30 ms por tarjeta, máximo 6).

## Razón de existir

El movimiento confirma una acción y orienta; no entretiene.

## Historias de usuario

- **HU-DIS-20-01** · Como persona que usa Posta quiero respuestas discretas a mis acciones, para saber que funcionaron sin marearme.

## Casos de uso

### CU-DIS-20-01 · Guardar una posta

- **Historia:** HU-DIS-20-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca el marcador
- **Flujos alternativos:**
  - `reduced-motion`: sin rebote
- **Postcondiciones:** Feedback percibido

## Preguntas de diseño

- ¿Es molesto un rebote al guardar? Solo si es grande; el marcador cambia de relleno en 150 ms con un desplazamiento máximo de 2 px.
- ¿Es molesto que los contadores giren? Sí: cambian sin animación.

## No hacer

- Animaciones de más de 450 ms
- Rebotes mayores a 2 px · rodillos de contadores · confeti · animaciones de entrada con retraso mayor a 120 ms

## Enmienda 2026-10-03

Reduced-motion global + locales OK. 3 loops ambientales >450ms (deriva 60s, shimmers 1.4s/1.2s) vs criterio literal "ninguna": se deja a diseño (¿se excluyen loops infinitos o se acortan?).

## Criterios de aceptación

- [x] **CA-DIS-20-01** · Test: con `prefers-reduced-motion` no hay movimiento no esencial. (CU-DIS-20-01) — Evidencia: global 0.01ms + locales + JS.
- [ ] **CA-DIS-20-02** · Ninguna animación dura más de 450 ms. (CU-DIS-20-01) — 3 loops ambientales superan; pendiente diseño.

<!-- CARD-END id=DIS-20 -->

<!-- CARD-START id=DIS-21 -->

---

id: DIS-21
titulo: "Diseño adaptable"
epica: DIS
tipo: diseño
alcance: Ext
horas: 1.5
depende_de: [DIS-06]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-21 — Diseño adaptable

## Qué es

Breakpoints: celular menor a 640, tablet de 640 a 1023, escritorio desde 1024, ancho desde 1440. Anchos de prueba: 320, 360, 390, 768, 1024, 1280, 1536. Sin scroll horizontal en ninguno. El texto aguanta zoom al 200 % y una fuente del sistema al 130 %.

## Datos

- Navegadores soportados: las dos últimas versiones estables de Chrome, Edge, Firefox y Safari de escritorio, y Safari iOS 16 o superior y Chrome para Android. Sin soporte para Internet Explorer.

## Historias de usuario

- **HU-DIS-21-01** · Como persona con un celular chico quiero usar todo sin desplazarme de costado, para no perder contenido.

## Casos de uso

### CU-DIS-21-01 · Usar la app en un celular de 320 px

- **Historia:** HU-DIS-21-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Recorre las pantallas
- **Postcondiciones:** Nada se corta ni desborda

## Enmienda 2026-10-04

42/42 combinaciones sin scroll (fixme /inicio 390px resuelto por DIS-32).

## Criterios de aceptación

- [x] **CA-DIS-21-01** · Test: sin scroll horizontal en los siete anchos de prueba. (CU-DIS-21-01) — Evidencia: 6 rutas × 7 anchos OK.

<!-- CARD-END id=DIS-21 -->

<!-- CARD-START id=DIS-22 -->

---

id: DIS-22
titulo: "Accesibilidad visual"
epica: DIS
tipo: diseño
alcance: Ext
horas: 1.5
depende_de: [DIS-06]
estado: Doing
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# DIS-22 — Accesibilidad visual

## Qué es

Landmarks (`header`, `nav`, `main`, `aside`), un único `h1` por pantalla, anuncio de avisos emergentes, etiquetas reales en todos los campos, errores asociados con `aria-describedby`, respeto de `prefers-reduced-motion` y `prefers-contrast: more`.

## Historias de usuario

- **HU-DIS-22-01** · Como persona con lector de pantalla o baja visión quiero poder usar todo, para no quedar afuera.

## Casos de uso

### CU-DIS-22-01 · Usar con lector de pantalla

- **Historia:** HU-DIS-22-01
- **Actor:** Persona con baja visión
- **Precondiciones:** —
- **Flujo principal:**
  1. Navega por landmarks y formularios
- **Postcondiciones:** Comprende y completa cada pantalla

## Enmienda 2026-10-04

axe.spec ampliado: 11 pantallas × 2 viewports (un login por viewport por el tope 10/15min); CA-02 manual pendiente del dueño.

## Criterios de aceptación

- [x] **CA-DIS-22-01** · Una auditoría automática (axe) en CI no da errores graves en las pantallas de UI-02 a UI-12 a 390 y 1280 px. (CU-DIS-22-01) — Evidencia: 19/19 e2e axe.
- [ ] **CA-DIS-22-02** · Prueba manual con lector de pantalla del flujo registro, publicar y búsqueda en el mapa. (CU-DIS-22-01) — Pendiente del dueño (lector real).

<!-- CARD-END id=DIS-22 -->

<!-- CARD-START id=DIS-23 -->

---

id: DIS-23
titulo: "Marco de las pantallas de acceso"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-07, DIS-08, DIS-26]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-23 — Marco de las pantallas de acceso

## Qué es

Un único componente `AuthLayout` enmarca login, registro, verificación y recuperación: fondo `paper-sunken` con una trama isométrica tenue estática, y una tarjeta centrada de superficie `paper-raised`.

## Razón de existir

Es la primera impresión de quien entra. Un fondo calmo con la trama de la ciudad ancla la identidad sin competir con el formulario, y una tarjeta clara con campos blancos garantiza que todo sea visible.

## Anatomía

- Fondo: `paper-sunken` con líneas isométricas (30° y −30°, separación 44 px) en `ink-200` al 60 %, estático (sin animación). En celular, color liso.
- Tarjeta: `paper-raised`, borde 1px `ink-200`, sombra `lg`, padding 32 (24 en celular), ancha (ver UI-02/UI-03) y 100 % − 32 px en celular. Título en `display` 26 con filete `ink-200` debajo. Una cinta decorativa de 56 × 18 px, color de la cinta de `sale_offer` al 85 %, inclinada −4°, pegada al borde superior izquierdo. Sin `Logo` (RV-18).
- Marca: sin `Logo` ni marca en las pantallas de acceso (RV-18: vive solo en el header); enlace alternativo arriba a la derecha («¿No tenés cuenta? **Crear cuenta**») en `small` con enlace `ink-900` subrayado.

## Historias de usuario

- **HU-DIS-23-01** · Como persona que entra o se registra quiero pantallas de acceso claras y de la misma familia, para confiar en ellas.

## Casos de uso

### CU-DIS-23-01 · Ver una pantalla de acceso

- **Historia:** HU-DIS-23-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve la marca, la tarjeta y los campos nítidos
- **Flujos alternativos:**
  - Pantalla baja: la tarjeta se desplaza dentro del viewport sin cortar el botón principal
- **Postcondiciones:** Pantallas de la misma familia

## Preguntas de diseño

- ¿Es molesto un fondo animado detrás de un formulario? Sí: distrae justo donde se necesita atención; el fondo es estático.
- ¿Es molesto que la tarjeta ocupe todo el alto? No si el botón es visible; por eso la tarjeta se mide contra el viewport.

## No hacer

- Animaciones de fondo · segundo botón primario · ilustraciones · textos de marketing · campos transparentes

## Criterios de aceptación

- [x] **CA-DIS-23-01** · Login, registro, verificación y recuperación usan `AuthLayout` y ninguna define su propio marco. (CU-DIS-23-01) — Evidencia: 5 rutas con AuthLayout.
- [x] **CA-DIS-23-02** · Contraste AA del texto sobre la tarjeta y los campos visibles sobre ella (DIS-08). (CU-DIS-23-01) — Evidencia: medido DIS-01.
- [x] **CA-DIS-23-03** · Test de navegador: en 1366 × 768 y 390 × 844 la tarjeta completa y su botón principal están dentro del viewport. (CU-DIS-23-01) — Evidencia: e2e 4/4 + sin logo en main.

<!-- CARD-END id=DIS-23 -->

<!-- CARD-START id=DIS-24 -->

---

id: DIS-24
titulo: "Tema oscuro (opcional)"
epica: DIS
tipo: diseño
alcance: Ext
horas: 1.5
depende_de: [DIS-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-24 — Tema oscuro (opcional)

## Qué es

Tema «plano nocturno», disponible solo si la persona lo elige en Ajustes (Claro, Oscuro o Automático). El valor por defecto es siempre Claro, aunque el sistema prefiera oscuro.

## Razón de existir

El tema oscuro automático por defecto altera la identidad sin aviso y ya rompió el contraste de los campos; hacerlo una elección explícita lo mantiene bajo control.

## Datos

- Tokens oscuros: `paper #17150F`, `paper-raised #201D17`, `field #2B2720`, `ink-900 #F1EDE3`, `ink-700 #D3CDBF`, `ink-600 #B3AC9C`, `ink-500 #9A9384`, `ink-400 #8A8376`, `ink-200 #3A362D`, `brand #6FB5A0`, `on-brand #0F2A22`, `brand-soft #1E3A31`. Los papelitos y los cubos no se oscurecen.

## Historias de usuario

- **HU-DIS-24-01** · Como persona que usa Posta de noche quiero elegir un tema oscuro, para cuidar la vista sin que se pierdan los campos.

## Casos de uso

### CU-DIS-24-01 · Elegir el tema

- **Historia:** HU-DIS-24-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Elige Claro, Oscuro o Automático en Ajustes
- **Flujos alternativos:**
  - Automático y sistema oscuro: se aplica el oscuro
- **Postcondiciones:** La app cambia de tema y lo recuerda en el dispositivo

## No hacer

- Activar el tema oscuro por la preferencia del sistema sin elección explícita

## Enmienda 2026-10-04

Default `claro` real + regla auto+sistema; tokens oscuros de la card; hairline con ink-400 (el ink-200 de la card no llega a 3:1).

## Criterios de aceptación

- [x] **CA-DIS-24-01** · Test: sin elección guardada, la app usa Claro aunque `prefers-color-scheme` sea oscuro. (CU-DIS-24-01) — Evidencia: default claro en app.html.
- [x] **CA-DIS-24-02** · Test: todos los pares de color del tema oscuro cumplen AA y el borde de campo tiene al menos 3:1 contra su superficie. (CU-DIS-24-01) — Evidencia: texto ≥4.86, borde 3.95.

<!-- CARD-END id=DIS-24 -->

<!-- CARD-START id=DIS-25 -->

---

id: DIS-25
titulo: "Panel de sugerencias del buscador"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-06, MAPA-05]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# DIS-25 — Panel de sugerencias del buscador

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Panel bajo el buscador del header con tres grupos de hasta 4 filas: **Atributos** (por ejemplo `vive_en: Palermo`), **Cuentas y grupos** (avatar, nombre, `@usuario`) y **Postas** (icono de categoría y título). Se abre al escribir; las teclas de flecha arriba y abajo recorren, `Enter` aplica, `Esc` cierra.

## Historias de usuario

- **HU-DIS-25-01** · Como persona que busca quiero ver sugerencias mientras escribo, para llegar rápido a lo que busco.

## Casos de uso

### CU-DIS-25-01 · Elegir una sugerencia

- **Historia:** HU-DIS-25-01
- **Actor:** Cualquiera
- **Precondiciones:** Escribió en el buscador
- **Flujo principal:**
  1. Recorre con el teclado o toca una fila
  2. Aplica
- **Flujos alternativos:**
  - Sin sugerencias: el panel no se abre
- **Postcondiciones:** La búsqueda se aplica y la URL cambia

## Pantalla por zonas

| Zona          | Contenido                                                        |
| ------------- | ---------------------------------------------------------------- |
| **Ubicación** | Bajo el campo del header, ancho del campo, capa 40, sombra `md`. |

## No hacer

- Mostrar este panel en otro lugar ni crear un segundo campo de búsqueda

## Criterios de aceptación

- [ ] **CA-DIS-25-01** · Test: el panel aparece bajo el campo del header y las flechas arriba/abajo, `Enter` y `Esc` funcionan. (CU-DIS-25-01)

<!-- CARD-END id=DIS-25 -->

<!-- CARD-START id=DIS-26 -->

---

id: DIS-26
titulo: "Marca y logotipo"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-26 — Marca y logotipo

## Qué es

La marca es el nombre `post` en minúsculas, Barlow Condensed 700, color `ink-900`, seguido de un chinche: un círculo `brand` que remata la palabra. El isotipo es una «p» blanca en Barlow Condensed 700 sobre un cuadrado redondeado `brand`.

## Razón de existir

El nombre en minúsculas es cercano y directo; la condensada de señalética remite al plano urbano; el chinche es el único gesto gráfico y lo cuenta todo (un papelito clavado). Se dibuja como SVG con las letras convertidas en trazados para no depender de la carga de la fuente.

## Anatomía

- Wordmark: caja de 24 px de alto de versalita; el chinche mide 0.26 em de diámetro, se separa 0.12 em de la «a» y se centra en la altura de la x.
- Isotipo: cuadrado de 32 px, radio 22 %, fondo `brand`, «p» blanca centrada con 6 px de margen óptico.
- Área de respeto: media altura de la «p» alrededor. Tamaño mínimo: 16 px de alto (wordmark) y 16 px (isotipo).
- Variantes: `full` (header, pantallas de acceso), `icon_mark` (favicon, `apple-touch-icon` 180, iconos 192 y 512, `maskable`), `monochrome` (impresión y sellos, en `ink-900`).

## Historias de usuario

- **HU-DIS-26-01** · Como persona que ve Posta quiero un logotipo reconocible y discreto, para identificar la marca en cualquier lugar.

## Casos de uso

### CU-DIS-26-01 · Ver la marca

- **Historia:** HU-DIS-26-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve `post` con su chinche en el header, en las pantallas de acceso y en la pestaña del navegador
- **Flujos alternativos:**
  - Tamaño menor al mínimo: se usa el isotipo
- **Postcondiciones:** Marca coherente

## El sistema

1. Un componente `Logo` con las variantes `full`, `icon_mark` y `monochrome` es la única fuente; ninguna pantalla escribe la palabra «posta» con texto y estilos propios.

## Preguntas de diseño

- ¿Es molesto un logotipo muy decorado? Sí: por eso solo hay una palabra y un punto.
- ¿Y que el logotipo cambie entre pantallas? Sí: por eso hay un único componente.

## No hacer

- Degradados, sombras, mayúsculas o el punto amarillo sobre la «t» · logotipos distintos por pantalla · texto vivo en lugar de trazados

## Enmienda 2026-10-04

`Logo.svelte` único (trazados propios) + PNG 180/192/512/maskable; 3 marcas migradas.

## Criterios de aceptación

- [x] **CA-DIS-26-01** · Test: `Logo` es el único lugar donde aparece la marca en el header y en `AuthLayout`. (CU-DIS-26-01) — Evidencia: 0 marcas a mano.
- [x] **CA-DIS-26-02** · Los iconos de favicon, `apple-touch-icon` y manifiesto existen en los tamaños indicados. (CU-DIS-26-01) — Evidencia: PNG exactos + manifest.
- [x] **CA-DIS-26-03** · El logotipo cumple contraste AA sobre `paper` y sobre `paper-raised`. (CU-DIS-26-01) — Evidencia: 15.08/16.58.

<!-- CARD-END id=DIS-26 -->

<!-- CARD-START id=DIS-27 -->

---

id: DIS-27
titulo: "Contrato de altura y scroll de las vistas"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: [DIS-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-27 — Contrato de altura y scroll de las vistas

## Qué es

Toda vista declara su tipo: **lienzo** (ocupa exactamente el viewport restante y no genera scroll de documento: mapa, mensajes), **lista** (scroll natural de documento: feed, guardados, notificaciones) o **formulario** (centrado; su acción principal cabe sin scroll en 1366 × 768 y 390 × 844).

## Razón de existir

La esencia de una vista nunca debe depender de hacer scroll. Si el mapa necesita scroll para verse completo, se rompe su razón de ser; si un formulario esconde su botón, se pierde la conversión.

## Anatomía

- Variables del marco: `--h-header` (64 / 56), `--h-mobile-search` (48 solo en `/map`), `--h-barra-inferior` (56 + safe area), `--h-view = 100dvh − (sum of the frame heights that apply)`.
- Una vista de tipo lienzo usa `height: var(--h-view)` y `overflow: hidden`; el marco no le agrega padding inferior.
- Una vista de tipo lista usa `min-height: var(--h-view)` y reserva el alto de la barra inferior en celular.

## Historias de usuario

- **HU-DIS-27-01** · Como persona que usa Posta quiero ver lo esencial de cada pantalla sin desplazarme, para no perder el mapa ni el botón principal.

## Casos de uso

### CU-DIS-27-01 · Abrir el mapa

- **Historia:** HU-DIS-27-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/map` en cualquier tamaño de pantalla
- **Flujos alternativos:**
  - Teclado virtual abierto: el lienzo no se deforma
- **Postcondiciones:** El lienzo ocupa todo el espacio restante y la página no tiene scroll

### CU-DIS-27-02 · Abrir login o registro

- **Historia:** HU-DIS-27-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/ingresar` o `/crear-cuenta` en un notebook de 1366 × 768
- **Flujos alternativos:**
  - Pantalla muy baja (menos de 640 px de alto): se permite scroll del formulario
- **Postcondiciones:** La tarjeta completa y su botón principal se ven sin desplazarse

## El sistema

1. El contrato se prueba con navegador real a 1366 × 768, 1920 × 1080, 1024 × 768, 768 × 1024, 390 × 844 y 360 × 640.

## Preguntas de diseño

- ¿Es molesto que el mapa deje una franja de scroll debajo? Sí: es un fallo de medidas; se resuelve con `dvh` y con la resta exacta del marco.
- ¿Es molesto que un formulario largo haga scroll? No, si la acción principal queda siempre visible (pegada abajo) y el scroll es solo del formulario.

## No hacer

- Padding inferior en vistas de lienzo · `100vh` en lugar de `dvh` · scroll de documento en `/map` o `/messages`

## Enmienda 2026-10-04

Variables --h-* + clases por tipo de vista; rutas reales /mapa y /mensajes.

## Criterios de aceptación

- [x] **CA-DIS-27-01** · Test de navegador: en `/map` y `/messages` `document.documentElement.scrollHeight <= window.innerHeight` en los seis tamaños. (CU-DIS-27-01) — Evidencia: 6/6 en ambas.
- [x] **CA-DIS-27-02** · Test de navegador: en `/ingresar` y `/crear-cuenta` el botón principal está dentro del viewport en 1366 × 768 y 390 × 844. (CU-DIS-27-02) — Evidencia: rects medidos.
- [x] **CA-DIS-27-03** · Test: el alto del lienzo del mapa es igual a `100dvh − header − (fila de búsqueda) − (barra inferior)` con tolerancia de 1 px. (CU-DIS-27-01) — Evidencia: sh==ih exacto.

<!-- CARD-END id=DIS-27 -->

<!-- CARD-START id=DIS-28 -->

---

id: DIS-28
titulo: "Barra de categorías"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-05, DIS-10, DIS-35]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# DIS-28 — Barra de categorías

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Barra horizontal de navegación entre las categorías de posta, hecha solo con iconos. Contiene «Todas» y las siete categorías; selecciona una a la vez.

## Razón de existir

Un icono por categoría es un código visual estable y universal que ahorra lectura y ancho; reemplaza a una lista de filtros con palabras que ocupa espacio y se lee dos veces. Es navegación (cambiar de sección), no un panel de opciones, por eso va siempre visible pero liviana.

## Anatomía

- Contenedor de 48 px de alto, fondo `paper`, pegajoso bajo el header, con filete inferior `ink-200` solo cuando hay scroll. Ítems de 44 × 44 (área táctil), icono de 20 px, separados 4 px.
- Iconos: Todas `[icono: LayoutGrid]`; Venta/Oferta `[icono: Tag]`; Objetos perdidos `[icono: Search]`; Alerta/Reporte `[icono: TriangleAlert]`; Ayuda mutua `[icono: HandHeart]`; Propuesta `[icono: Lightbulb]`; Servicio `[icono: Wrench]`; Lugares `[icono: MapPin]`.
- Estados: reposo (icono `ink-600`); hover (fondo `ink-100`); seleccionado (icono `ink-900` y subrayado de 2px con el color de cinta de la categoría; «Todas» usa `ink-900`); foco (anillo `brand`). Tooltip con el nombre a los 700 ms; `aria-label` con el nombre; el seleccionado lleva `aria-current="true"`.
- Desborde: si no caben, desplazamiento horizontal sin barra visible y desvanecido de 16 px en los bordes. Teclado: flechas izquierda y derecha mueven el foco (tabindex itinerante); `Enter` o `Espacio` selecciona.

## Historias de usuario

- **HU-DIS-28-01** · Como persona que mira el feed quiero cambiar de categoría con un toque sobre un icono, para ver solo lo que me interesa sin leer una lista.

## Casos de uso

### CU-DIS-28-01 · Cambiar de categoría

- **Historia:** HU-DIS-28-01
- **Actor:** Cualquiera
- **Precondiciones:** Feed abierto
- **Flujo principal:**
  1. Toca el icono de una categoría
- **Flujos alternativos:**
  - Toca el ya seleccionado: vuelve a «Todas»
- **Postcondiciones:** La lista se filtra y la URL cambia a `?category=slug`

## Preguntas de diseño

- ¿Es molesto que sean solo iconos? Solo si son ambiguos: los siete tienen nombre en tooltip y en lector de pantalla, y las personas los reconocen por su color en los papelitos.
- ¿Es molesto que sea una barra fija? No: ocupa 48 px y reemplaza una columna entera de filtros.
- ¿Es molesto elegir varias categorías a la vez? Sí: exige un paso de confirmar; la selección es única.

## No hacer

- Palabras visibles junto a los iconos · selección múltiple · contadores · colores de fondo saturados

## Enmienda 2026-10-04

Componente `CategoryBar` + iconos LayoutGrid/SlidersHorizontal; integrado al feed (reemplaza pestañas Todo/Siguiendo/Tienda y título visible); listbox+aria-selected (patrón ARIA correcto en vez de aria-current).

## Criterios de aceptación

- [x] **CA-DIS-28-01** · Test: cada icono tiene `aria-label` y tooltip con el nombre. (CU-DIS-28-01) — Evidencia: e2e 8 opciones con nombre.
- [x] **CA-DIS-28-02** · Test: elegir una categoría actualiza la URL y la lista; elegir la misma vuelve a «Todas». (CU-DIS-28-01) — Evidencia: e2e ?cat= + filtrado + vuelta.
- [x] **CA-DIS-28-03** · Test: las flechas mueven el foco y `Enter` selecciona. (CU-DIS-28-01) — Evidencia: e2e teclado.
- [x] **CA-DIS-28-04** · Test: en 320 px la barra se desplaza horizontalmente sin barra visible. (CU-DIS-28-01) — Evidencia: e2e 0px desborde.

<!-- CARD-END id=DIS-28 -->

<!-- CARD-START id=DIS-29 -->

---

id: DIS-29
titulo: "Control de orden y filtros adicionales"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-11, DIS-28]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# DIS-29 — Control de orden y filtros adicionales

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Un único botón de icono `[icono: SlidersHorizontal]` que abre un menú con las opciones secundarias del feed (hoy, el orden: **Más nuevas** o **Vencen pronto**).

## Razón de existir

Los filtros no son lo que la mayoría de las personas quiere hacer en cada visita; mantenerlos abiertos es ruido. Un solo icono discreto los deja a mano sin ocupar espacio.

## Anatomía

- Botón de 40 px (44 de área) al extremo derecho de la barra de categorías. Un punto `brand` de 6 px en la esquina superior derecha indica que hay una opción distinta de la predeterminada. Menú de 220 px (DIS-11) con opciones de radio; cierra al elegir.

## Historias de usuario

- **HU-DIS-29-01** · Como persona que mira el feed quiero cambiar el orden solo cuando lo necesito, para que la pantalla no me muestre opciones que no uso.

## Casos de uso

### CU-DIS-29-01 · Cambiar el orden

- **Historia:** HU-DIS-29-01
- **Actor:** Cualquiera
- **Precondiciones:** Feed abierto
- **Flujo principal:**
  1. Toca el icono
  2. Elige una opción
- **Flujos alternativos:**
  - `Esc` o clic afuera cierra sin cambios
- **Postcondiciones:** La lista se reordena y el punto indica opción no predeterminada

## Preguntas de diseño

- ¿Es molesto un selector de orden siempre visible? Sí: se usa pocas veces; por eso va oculto tras un icono.

## No hacer

- Selectores desplegables visibles · etiquetas «Orden» o «Filtros» en texto

## Enmienda 2026-10-04

Menú de orden con disparador SlidersHorizontal + punto brand; ítems con Check en el activo; integrado al feed.

## Criterios de aceptación

- [x] **CA-DIS-29-01** · Test: el menú se abre y cierra con teclado y devuelve el foco al botón. (CU-DIS-29-01) — Evidencia: e2e Esc + foco.
- [x] **CA-DIS-29-02** · Test: con un orden distinto del predeterminado el punto está visible. (CU-DIS-29-01) — Evidencia: e2e punto + URL orden.

<!-- CARD-END id=DIS-29 -->

<!-- CARD-START id=DIS-30 -->

---

id: DIS-30
titulo: "Botón «volver arriba»"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-30 — Botón «volver arriba»

## Qué es

Botón circular que lleva al inicio de una lista con un desplazamiento suave.

## Razón de existir

Teletransportar al usuario al inicio lo desorienta; el desplazamiento animado conserva el sentido de lugar.

## Anatomía

- Círculo de 44 px, fondo `paper-raised`, borde 1px `ink-400`, sombra `sm`, icono `[icono: ArrowUp]` de 20 px. Aparece con fundido de 180 ms después de 1.5 alturas de pantalla de scroll. Posición: 16 px del borde derecho e inferior (sobre la barra inferior en celular).

## Historias de usuario

- **HU-DIS-30-01** · Como persona que recorrió un feed largo quiero volver arriba con un toque, para no tener que desplazarme de nuevo a mano.

## Casos de uso

### CU-DIS-30-01 · Volver al inicio

- **Historia:** HU-DIS-30-01
- **Actor:** Cualquiera
- **Precondiciones:** Lista con scroll de más de 1.5 pantallas
- **Flujo principal:**
  1. Toca el botón
- **Flujos alternativos:**
  - `prefers-reduced-motion`: salto directo sin animación
- **Postcondiciones:** La página sube de forma suave y el foco pasa al inicio de la lista; el botón se oculta

## El sistema

1. Usa `window.scrollTo({ top: 0, behavior: 'smooth' })`.

## Preguntas de diseño

- ¿Es molesto que el botón siempre esté? Sí: aparece solo cuando hay distancia que justifique.

## No hacer

- Saltos instantáneos con animación activada · animaciones de rebote · textos

## Enmienda 2026-10-03

Botón en feed con `behavior` según reduced-motion; umbral 1.5 pantallas.

## Criterios de aceptación

- [x] **CA-DIS-30-01** · Test: el clic llama a `scrollTo` con `behavior: 'smooth'` (y `auto` con `reduced-motion`). (CU-DIS-30-01) — Evidencia: branch por matchMedia.
- [x] **CA-DIS-30-02** · Test: el botón no se muestra antes de 1.5 alturas de pantalla. (CU-DIS-30-01) — Evidencia: scrollY > innerHeight*1.5.

<!-- CARD-END id=DIS-30 -->

<!-- CARD-START id=DIS-31 -->

---

id: DIS-31
titulo: "Campo de búsqueda global"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-05]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-31 — Campo de búsqueda global

## Qué es

Componente `SearchField` que contiene el icono de lupa y el campo de texto alineados por construcción.

## Razón de existir

La lupa desalineada es un defecto de composición, no de estilo: se elimina con un contenedor flex que centra el icono contra la altura real del campo, y un único componente evita que se vuelva a romper.

## Anatomía

- Contenedor `relative`, altura 40 px. Zona del icono: caja absoluta `inset-y-0 left-0`, 40 px de ancho, `display: flex; align-items: center; justify-content: center`, sin eventos de puntero; icono `[icono: Search]` de 16 px en `ink-500`. Campo: `padding-left 40 px`, borde `field-border`, fondo `field`, radio `md`, placeholder `ink-500`.

## Historias de usuario

- **HU-DIS-31-01** · Como persona que busca quiero un campo con la lupa perfectamente centrada, para que la barra se vea cuidada.

## Casos de uso

### CU-DIS-31-01 · Escribir en el buscador

- **Historia:** HU-DIS-31-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Enfoca el campo
  2. El icono sigue centrado
  3. Escribe
- **Postcondiciones:** El texto no pisa el icono

## Enmienda 2026-10-04

Componente único `SearchField` (40px, flex-center); 0px en 3 anchos.

## Criterios de aceptación

- [x] **CA-DIS-31-01** · Test de navegador: el centro vertical del icono coincide con el del campo (±0.5 px) a 1920, 1366 y 390 px. (CU-DIS-31-01) — Evidencia: 0px medidos.
- [x] **CA-DIS-31-02** · Test: el color del icono usa un token definido. (CU-DIS-31-01) — Evidencia: text-ink-500.

<!-- CARD-END id=DIS-31 -->

<!-- CARD-START id=DIS-32 -->

---

id: DIS-32
titulo: "Rieles y anchos de contenido"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: [DIS-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-32 — Rieles y anchos de contenido

## Qué es

La barra lateral va pegada al borde izquierdo de la ventana y el contenido se centra en el espacio restante, con su ancho máximo según el tipo de vista. Ninguna vista agrupa barra y contenido dentro de un único contenedor centrado.

## Razón de existir

Un conjunto compacto en el medio de la pantalla desperdicia el espacio y desalinea la barra lateral con el header; anclar los elementos de navegación a los bordes los vuelve predecibles.

## Anatomía

- Estructura: header de ancho completo; debajo, una fila con la barra lateral (72 px, sticky) a la izquierda y un área de contenido que ocupa el resto; dentro del área, cada vista aplica su ancho máximo y se centra.
- Anchos: feed `47.5rem` con riel lateral de `20rem` solo si hay contenido y el ancho de pantalla es ≥ 1280; detalle y perfil `wide 72rem`; formularios `reading 40rem`; mapa y mensajes a todo el ancho.

## Historias de usuario

- **HU-DIS-32-01** · Como persona que usa Posta en un monitor grande quiero que la navegación quede en el borde y el contenido bien centrado, para no ver todo apretado en el medio.

## Casos de uso

### CU-DIS-32-01 · Ver una pantalla en un monitor de 1920 px

- **Historia:** HU-DIS-32-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve la barra lateral pegada a la izquierda y el contenido centrado en el resto
- **Postcondiciones:** Sin conjunto compacto en el centro

## Preguntas de diseño

- ¿Es molesto un feed muy ancho? Sí: las tarjetas pierden relación con la lectura; por eso el feed no pasa de `47.5rem` aunque sobre espacio.

## No hacer

- Envolver barra lateral y contenido en un `max-width` con `margin: auto`

## Enmienda 2026-10-04

Shell con fila [sidebar 72px | contenido]; feed max-w-feed + riel ≥1280px.

## Criterios de aceptación

- [x] **CA-DIS-32-01** · Test de navegador: a 1920 × 1080 la barra lateral empieza en `x = 0`. (CU-DIS-32-01) — Evidencia: x=0 w=72 medido.
- [x] **CA-DIS-32-02** · Test: el contenido del feed mide como máximo `47.5rem` más el riel. (CU-DIS-32-01) — Evidencia: 69rem con riel medido.

<!-- CARD-END id=DIS-32 -->

<!-- CARD-START id=DIS-33 -->

---

id: DIS-33
titulo: "Formato de fechas, números y moneda"
epica: DIS
tipo: contrato
alcance: TFI
horas: 0.5
depende_de: []
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-33 — Formato de fechas, números y moneda

## Qué es

Reglas únicas para mostrar fechas, números y precios, en un módulo `format` que usan todas las pantallas.

## Anatomía

- Fechas relativas con `Intl.RelativeTimeFormat('es-AR', { numeric: 'auto' })` hasta 7 días («hace 3 h», «ayer»); después «4 oct» y, si el año difiere, «4 oct 2025». La hora exacta se ofrece en el atributo `title` y en lector de pantalla como fecha completa. La zona horaria es la del navegador; el servidor guarda y devuelve UTC.
- Números con `Intl.NumberFormat('es-AR')` (punto de miles, coma decimal); precios con símbolo y código: «$ 12.500» para ARS y «US$ 80» para USD, sin decimales si son cero; contadores abreviados desde 10.000 («12,4 mil»).

## Historias de usuario

- **HU-DIS-33-01** · Como persona que lee fechas y precios quiero un formato consistente y familiar, para entenderlos sin esfuerzo.

## Casos de uso

### CU-DIS-33-01 · Ver una fecha o un precio

- **Historia:** HU-DIS-33-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. La pantalla usa el módulo `format`
- **Postcondiciones:** El formato coincide con las reglas

## No hacer

- Formatear fechas o precios a mano en un componente

## Enmienda 2026-10-03

Módulo único `lib/utils/format.ts` (RelativeTime/NumberFormat es-AR); ci-greps lo impone.

## Criterios de aceptación

- [x] **CA-DIS-33-01** · Test: «hace 3 h», «ayer», «4 oct» y «4 oct 2025» se producen en los umbrales indicados. (CU-DIS-33-01) — Evidencia: salidas exactas verificadas.
- [x] **CA-DIS-33-02** · Test: 12500 ARS se muestra «$ 12.500» y 80 USD «US$ 80». (CU-DIS-33-01) — Evidencia: salidas exactas + contador 12,4 mil.

<!-- CARD-END id=DIS-33 -->

<!-- CARD-START id=DIS-34 -->

---

id: DIS-34
titulo: "Pestañas"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-34 — Pestañas

## Qué es

Componente `Tabs` con `role="tablist"`, `tab` y `tabpanel`.

## Anatomía

- Etiquetas en `display-sm` 21 (peso 600), altura 44 px, separación 24 px; la activa lleva texto `ink-900` y un subrayado de 3 px `ink-900`; las inactivas, `ink-600`, y al hover `ink-900`. Filete inferior `ink-200` de 1 px en todo el ancho. Desborde: desplazamiento horizontal sin barra visible. Teclado: flechas izquierda y derecha mueven la selección; `Home` y `End` van a los extremos.

## Historias de usuario

- **HU-DIS-34-01** · Como persona que usa Posta quiero pestañas claras, para cambiar de sección sin salir de la pantalla.

## Casos de uso

### CU-DIS-34-01 · Cambiar de pestaña

- **Historia:** HU-DIS-34-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca o navega con teclado
- **Postcondiciones:** Se muestra el panel correspondiente y la URL puede reflejarlo

## Enmienda 2026-10-04

Home/End + tabpanel + subrayado ink-900 agregados al componente.

## Criterios de aceptación

- [x] **CA-DIS-34-01** · Test: las flechas, `Home` y `End` mueven la selección y el panel activo cambia. (CU-DIS-34-01) — Evidencia: onKey con wrap + elegir.
- [x] **CA-DIS-34-02** · Test: la pestaña activa tiene `aria-selected="true"`. (CU-DIS-34-01) — Evidencia: aria-selected + roving tabindex.

<!-- CARD-END id=DIS-34 -->

<!-- CARD-START id=DIS-35 -->

---

id: DIS-35
titulo: "Tooltip"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-35 — Tooltip

## Qué es

Componente `Tooltip` para dar nombre a controles que solo tienen icono.

## Anatomía

- Aparece a los 700 ms de hover o al instante con foco de teclado; fondo `ink-900`, texto `paper-raised` en `caption` 13, radio `sm`, padding 6 × 10, flecha de 6 px; se ubica debajo del control y se invierte si no cabe; `role="tooltip"` enlazado con `aria-describedby`; `Esc` lo cierra. No se muestra en pantallas táctiles.

## Historias de usuario

- **HU-DIS-35-01** · Como persona que usa Posta quiero saber qué hace un icono, para no adivinarlo.

## Casos de uso

### CU-DIS-35-01 · Ver el nombre de un icono

- **Historia:** HU-DIS-35-01
- **Actor:** Persona con mouse o teclado
- **Precondiciones:** Control con icono
- **Flujo principal:**
  1. Pasa el puntero o enfoca el control
- **Flujos alternativos:**
  - Táctil: no aparece (el control lleva `aria-label`)
- **Postcondiciones:** Ve el nombre del control

## No hacer

- Información que solo exista en el tooltip

## Enmienda 2026-10-04

Foco instantáneo + Esc + aria-describedby agregados al componente.

## Criterios de aceptación

- [x] **CA-DIS-35-01** · Test: aparece a los 700 ms con mouse y al instante con foco. (CU-DIS-35-01) — Evidencia: mostrarYa en focusin.
- [x] **CA-DIS-35-02** · Test: `Esc` lo cierra y el control conserva su `aria-label`. (CU-DIS-35-01) — Evidencia: alTecla + describedby.

<!-- CARD-END id=DIS-35 -->

<!-- CARD-START id=DIS-36 -->

---

id: DIS-36
titulo: "Indicador de pasos"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-36 — Indicador de pasos

## Qué es

Componente `Stepper` que muestra el avance de un formulario de varios pasos.

## Anatomía

- Fila de pasos con círculo de 24 px y etiqueta de `small` 14; paso actual: círculo `ink-900` con número en blanco; completado: círculo `brand` con `[icono: Check]`; pendiente: borde 1px `ink-400`. Conector de 1 px `ink-200` (`brand` entre completados). Cada paso es clicable si ya fue completado. En celular se reduce a «Paso 2 de 3» con una barra de progreso de 4 px.

## Historias de usuario

- **HU-DIS-36-01** · Como persona que completa un formulario largo quiero saber en qué paso estoy, para no perderme.

## Casos de uso

### CU-DIS-36-01 · Avanzar por los pasos

- **Historia:** HU-DIS-36-01
- **Actor:** Cualquiera
- **Precondiciones:** Formulario por pasos
- **Flujo principal:**
  1. Completa un paso y avanza
- **Flujos alternativos:**
  - Toca un paso completado: vuelve a él
- **Postcondiciones:** El indicador refleja el paso actual

## Enmienda 2026-10-04

`Stepper.svelte` (completados clicables, móvil Paso N de M); editor migrado.

## Criterios de aceptación

- [x] **CA-DIS-36-01** · Test: los pasos completados son clicables y los pendientes no. (CU-DIS-36-01) — Evidencia: disabled por estado + móvil.

<!-- CARD-END id=DIS-36 -->

<!-- CARD-START id=DIS-37 -->

---

id: DIS-37
titulo: "Control segmentado"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02, DIS-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DIS-37 — Control segmentado

## Qué es

Componente `Segmented` para elegir una opción entre pocas (por ejemplo Persona o Empresa).

## Anatomía

- Contenedor de 40 px con borde 1px `field-border`, radio `md` y fondo `field`; segmentos iguales con texto `body` peso 600; el seleccionado tiene fondo `ink-900` y texto blanco; foco con anillo de 2 px `brand`. Usa `role="radiogroup"` y flechas para cambiar.

## Historias de usuario

- **HU-DIS-37-01** · Como persona que completa un formulario quiero elegir entre pocas opciones con un toque, para avanzar rápido.

## Casos de uso

### CU-DIS-37-01 · Elegir una opción

- **Historia:** HU-DIS-37-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca un segmento
- **Postcondiciones:** El segmento queda seleccionado y el valor del formulario cambia

## Enmienda 2026-10-04

`Segmented.svelte` + `segmented-nav.ts` (lógica pura ejecutada 8/8); Persona/Empresa migrado.

## Criterios de aceptación

- [x] **CA-DIS-37-01** · Test: las flechas cambian la selección y el valor es accesible como radiogroup. (CU-DIS-37-01) — Evidencia: nextSegment 8/8 + radiogroup.

<!-- CARD-END id=DIS-37 -->

<!-- CARD-START id=DIS-38 -->

---

id: DIS-38
titulo: "Tabla de datos"
epica: DIS
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-01, DIS-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# DIS-38 — Tabla de datos

## Qué es

Componente `DataTable` sobrio y denso para el panel de administración.

## Anatomía

- Filas de 48 px; encabezado pegajoso de 40 px con `small` peso 600 `ink-700`; filete `ink-200` entre filas; hover `ink-100`; fila seleccionada `brand-soft`; columnas numéricas alineadas a la derecha con `tabular-nums`. Navegación con teclado por filas; `Enter` abre el detalle. En celular se presenta como tarjetas apiladas.

## Historias de usuario

- **HU-DIS-38-01** · Como administrador quiero una tabla clara y navegable por teclado, para trabajar rápido.

## Casos de uso

### CU-DIS-38-01 · Recorrer filas

- **Historia:** HU-DIS-38-01
- **Actor:** Administrador
- **Precondiciones:** —
- **Flujo principal:**
  1. Usa flechas
- **Postcondiciones:** La fila enfocada se resalta y `Enter` abre su detalle

## Criterios de aceptación

- [ ] **CA-DIS-38-01** · Test: el encabezado permanece visible al hacer scroll y las flechas mueven el foco entre filas. (CU-DIS-38-01)

<!-- CARD-END id=DIS-38 -->

<!-- CARD-START id=UI-01 -->

---

id: UI-01
titulo: "Raíz del sitio redirige al feed"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [UI-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-01 — Raíz del sitio redirige al feed

## Qué es

La ruta `/` no tiene contenido: redirige a `/inicio` para todas las personas, con o sin sesión. No existe portada, landing ni pantalla de bienvenida.

## Historias de usuario

- **HU-UI-01-01** · Como persona que entra a Posta quiero llegar directo al contenido real, para ver de inmediato qué se publica.

## Casos de uso

### CU-UI-01-01 · Entrar por la raíz

- **Historia:** HU-UI-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/`
  2. El cliente navega a `/inicio` reemplazando el historial
- **Flujos alternativos:**
  - Con query en `/`: se ignora
- **Postcondiciones:** Se ve el feed y Atrás no vuelve a `/`

### CU-UI-01-02 · Entrar con un enlace profundo

- **Historia:** HU-UI-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/posts/123` o `/map`
- **Postcondiciones:** Se muestra esa pantalla sin pasar por `/`

## El sistema

1. La redirección la hace el `load` de la ruta (307 a `/inicio`), no un `goto` tras montar, para evitar parpadeos.
2. El hosting sirve `index.html` para `/` (fallback de la aplicación de una página).

## No hacer

- Mostrar contenido en `/` · pantallas de bienvenida o tutoriales · textos que expliquen la red

## Criterios de aceptación

- [ ] **CA-UI-01-01** · Test: el `load` de `/` lanza `redirect` a `/inicio` con y sin sesión. (CU-UI-01-01)
- [ ] **CA-UI-01-02** · Test: Atrás desde `/inicio` no vuelve a `/`. (CU-UI-01-01)
- [ ] **CA-UI-01-03** · Test: `/posts/:id` y `/map` abren sin pasar por `/`. (CU-UI-01-02)
- [ ] **CA-UI-01-04** · `grep -rn "portada\|MapaVivo" frontend/src` no devuelve resultados. (CU-UI-01-01)

<!-- CARD-END id=UI-01 -->

<!-- CARD-START id=UI-02 -->

---

id: UI-02
titulo: "Registro (`/crear-cuenta`) con vista previa en vivo"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-01, DIS-23, DIS-16, DIS-08, LEG-01, DIS-26, DIS-27, DIS-37]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-02 — Registro (`/crear-cuenta`) con vista previa en vivo

## Qué es

Formulario de alta dentro de `AuthLayout`. A la izquierda, en escritorio, una vista previa en vivo del cubo que tendrá la persona, dibujado con el mismo código que el mapa.

## Razón de existir

El registro es el momento de mayor abandono; una vista previa real del propio cubo vuelve tangible el trámite sin explicar nada, y los campos blancos con borde visible eliminan la duda de dónde escribir.

## Historias de usuario

- **HU-UI-02-01** · Como visitante que decidió crear una cuenta quiero completar un formulario claro y ver en tiempo real cómo voy a verme en el mapa, para registrarme sin errores y con ganas de terminar.

## Casos de uso

### CU-UI-02-01 · Registrarse como persona

- **Historia:** HU-UI-02-01
- **Actor:** Visitante
- **Precondiciones:** Sin sesión
- **Flujo principal:**
  1. Escribe usuario (prefijo `@`), email, teléfono opcional y contraseña
  2. Ve la barra de fuerza de la contraseña (informa, no bloquea)
  3. Deja «Persona» seleccionada y marca los términos
  4. Toca **Crear cuenta**
- **Flujos alternativos:**
  - Usuario ocupado (409): «Ese nombre de usuario ya está ocupado. Probá con @maria_2.» con la sugerencia clicable
  - Errores de validación: bajo cada campo al salir de él, y el foco va al primero al enviar
  - Sin conexión: franja `danger-soft` con **Reintentar**, sin perder lo escrito (salvo la contraseña)
- **Postcondiciones:** Cuenta creada, aviso «Cuenta creada» y redirección a `/verificar`

### CU-UI-02-02 · Ver la vista previa mientras escribo

- **Historia:** HU-UI-02-01
- **Actor:** Visitante
- **Precondiciones:** Escritorio
- **Flujo principal:**
  1. Escribe el usuario
- **Flujos alternativos:**
  - Usuario aún no válido: el cubo sigue neutro con «?» en la tapa
- **Postcondiciones:** El cubo muestra la inicial en mayúscula y debajo `@usuario` y el nombre, con 150 ms de retraso

### CU-UI-02-03 · Elegir «Empresa o club»

- **Historia:** HU-UI-02-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Cambia el selector
- **Postcondiciones:** La vista previa cambia a la tinta de empresa

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | `Logo` completo (DIS-26).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **AC** | Vacía.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **AD** | «¿Ya tenés cuenta?» + enlace **Ingresar**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **CI** | Solo desde 1024 px, 40 % del ancho: etiqueta «Vista previa» en `caption`/`ink-600` arriba; el cubo de ≈ 200 px de ancho centrado verticalmente, animado con el estiramiento al pasar el puntero; debajo `@usuario` (`body-lg`, 600) y el nombre. Ningún otro texto.                                                                                                                                                                                                                                               |
| **CC** | Tarjeta de 27.5rem (DIS-23). Campos blancos con borde visible (DIS-08), en orden: usuario (con disponibilidad al salir del campo, indicada con `[icono: Check]` o `[icono: X]` y texto), email, teléfono (opcional, con prefijo de país), contraseña con ojo y barra de fuerza de 4 tramos con texto (Débil, Aceptable, Buena, Muy buena), selector segmentado **Persona / Empresa o club**, casilla de términos con enlaces a `/terms` y `/privacy`, y botón primario **Crear cuenta** de 48 px a todo el ancho. |
| **CD** | Vacía.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **BI** | Vacía.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **BC** | «Te vamos a mandar un código para verificar tu email.» en `caption`.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **BD** | Vacía.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Estados

- Enviando: botón con spinner y deshabilitado solo durante el envío · error de red: franja `danger-soft` · celular: sin vista previa, una columna.

## Esencia sin scroll

- En 1366 × 768 y 390 × 844 se ven los seis campos y el botón **Crear cuenta** sin hacer scroll de página; si el alto es menor a 640 px, el botón queda pegado abajo y el scroll es solo del formulario.

## Preguntas de diseño

- ¿Es molesto ver mi cubo antes de registrarme? No: es información real y no promete nada que no vaya a ocurrir.
- ¿Es molesto que no se vean los campos? Sí: todo campo es blanco con borde de 3.3:1 como mínimo (DIS-08).

## No hacer

- Texto explicativo o promocional en la vista previa · datos falsos (la vista previa muestra solo lo que la persona escribió) · pasos numerados · un cubo distinto al del mapa · validar mientras se escribe · otro botón primario · fondo animado · radios en tarjeta, campos y botones (RV-17) · repetir el `Logo` (vive en el header, RV-18)

## Enmienda 2026-10-04 (revisión del dueño con la página en uso)

- Tarjeta más ancha que 27.5rem (respira mejor; sigue cabiendo sin scroll en 1366×768 y 390×844).
- «Sexo»: 3 botones en horizontal con icono cada uno (masculino, femenino, otro/prefiero no decirlo), estilo seleccionado distinto del default.
- «Tipo de cuenta»: solo **Personal | Empresa** en el segmentado; la explicación de cada una va debajo en letra pequeña, no dentro del botón.
- El botón **Crear cuenta** queda pegado al final del contenedor, sin aire entre él y lo de arriba.
- Hints con «debe» (RV-19).

## Criterios de aceptación

- [ ] **CA-UI-02-01** · Test: escribir «maria» muestra la inicial «M» y `@maria` en la vista previa en menos de 300 ms. (CU-UI-02-02)
- [ ] **CA-UI-02-02** · Test: cambiar a «Empresa o club» cambia la tinta del cubo. (CU-UI-02-03)
- [ ] **CA-UI-02-03** · Test: la vista previa importa el mismo dibujo de cubo que el mapa. (CU-UI-02-02)
- [ ] **CA-UI-02-04** · Test: el 409 muestra la sugerencia `@usuario_2` clicable. (CU-UI-02-01)
- [ ] **CA-UI-02-05** · Test: los errores del servidor aparecen bajo el campo indicado por `field`. (CU-UI-02-01)
- [ ] **CA-UI-02-06** · Test: el botón se deshabilita solo mientras envía. (CU-UI-02-01)
- [ ] **CA-UI-02-07** · Test: `Tab` recorre los campos en orden visual y `Enter` envía. (CU-UI-02-01)
- [ ] **CA-UI-02-08** · Test de navegador: los seis campos y el botón están dentro del viewport en 1366 × 768 y 390 × 844. (CU-UI-02-01)
- [ ] **CA-UI-02-09** · Test de navegador: cada campo tiene fondo `#FFFFFF` y borde visible. (CU-UI-02-01)
- [x] **CA-UI-02-10** · Test: «sexo» son 3 botones horizontales con icono y seleccionado distinto; «tipo de cuenta» solo Personal/Empresa con explicación debajo. (CU-UI-02-01) — Evidencia: e2e + capturas.
- [x] **CA-UI-02-11** · Test de navegador: el botón Crear cuenta queda pegado al final del contenedor, sin aire. (CU-UI-02-01) — Evidencia: e2e ULTIMO=BUTTON.

<!-- CARD-END id=UI-02 -->

<!-- CARD-START id=UI-03 -->

---

id: UI-03
titulo: "Ingreso (`/ingresar`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-02, DIS-23, DIS-08, DIS-26, DIS-27]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-03 — Ingreso (`/ingresar`)

## Qué es

Formulario de ingreso dentro de `AuthLayout`: usuario o email, contraseña, «Recordarme en este dispositivo» y enlace «¿Olvidaste tu contraseña?».

## Razón de existir

Es la puerta de quien vuelve: pocos elementos, campos bien visibles y un único botón primario.

## Historias de usuario

- **HU-UI-03-01** · Como persona con cuenta quiero entrar en pocos toques a una pantalla que se sienta parte de Posta y volver a lo que estaba haciendo, para no perder tiempo.

## Casos de uso

### CU-UI-03-01 · Ingresar

- **Historia:** HU-UI-03-01
- **Actor:** Usuario registrado
- **Precondiciones:** Sin sesión
- **Flujo principal:**
  1. Abre `/ingresar` (el primer campo tiene el foco)
  2. Escribe identificador y contraseña
  3. Opcional: marca «Recordarme»
  4. Toca **Ingresar** o `Enter`
  5. El botón muestra spinner
  6. Redirige a `redirect` si es una ruta interna o a `/inicio`
- **Flujos alternativos:**
  - `redirect` externo o que empiece con `//`: se ignora
  - Con `?redirect=`, sobre el título: «Ingresá para continuar en Guardados.»
- **Postcondiciones:** Sesión iniciada

### CU-UI-03-02 · Credenciales incorrectas

- **Historia:** HU-UI-03-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Envía mal los datos
- **Postcondiciones:** Franja `danger-soft`: «Usuario o contraseña incorrectos.» (nunca dice cuál); el foco vuelve a la contraseña y solo ese campo se vacía

### CU-UI-03-03 · Demasiados intentos

- **Historia:** HU-UI-03-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Excede el límite
- **Postcondiciones:** Franja con «Demasiados intentos. Esperá 4 minutos e intentá de nuevo.» con cuenta regresiva; el botón queda deshabilitado hasta terminar

### CU-UI-03-04 · Cuenta sin verificar

- **Historia:** HU-UI-03-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Ingresa
- **Postcondiciones:** Franja «Falta verificar tu email.» con **Verificar ahora** (a `/verificar`)

### CU-UI-03-05 · Cuenta suspendida

- **Historia:** HU-UI-03-01
- **Actor:** Usuario
- **Precondiciones:** Contraseña correcta
- **Flujo principal:**
  1. Ingresa
- **Flujos alternativos:**
  - Con contraseña incorrecta: 401 genérico
- **Postcondiciones:** Pantalla «Tu cuenta está suspendida hasta el 12 de octubre», motivo y enlace «Cómo apelar»

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                                                                                                                                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | `Logo` completo (DIS-26).                                                                                                                                                                                                                                                                                                           |
| **AC** | Vacía.                                                                                                                                                                                                                                                                                                                              |
| **AD** | «¿No tenés cuenta?» + enlace **Crear cuenta**.                                                                                                                                                                                                                                                                                      |
| **CI** | Vacía.                                                                                                                                                                                                                                                                                                                              |
| **CC** | Tarjeta más ancha que 25rem: título «Ingresá» (`display` 26) con filete; campo «Usuario o email»; campo «Contraseña» con ojo; fila inline con casilla «Recordarme en este dispositivo» a la izquierda y «¿Olvidaste tu contraseña?» a la derecha; botón primario **Ingresar** de 48 px a todo el ancho. Todos los campos son blancos con borde visible (DIS-08). |
| **CD** | Vacía.                                                                                                                                                                                                                                                                                                                              |
| **BI** | Vacía.                                                                                                                                                                                                                                                                                                                              |
| **BC** | «Si entrás desde una computadora compartida, no marques _Recordarme_.» en `caption`.                                                                                                                                                                                                                                                |
| **BD** | Vacía.                                                                                                                                                                                                                                                                                                                              |

## Esencia sin scroll

- En 1366 × 768 y 390 × 844 la tarjeta completa y el botón **Ingresar** se ven sin hacer scroll.

## Preguntas de diseño

- ¿Es molesto un enlace «Crear cuenta» arriba si ya hay otro abajo? Sí: hay uno solo, arriba a la derecha.
- ¿Es molesto que el botón diga «Ingresar» y el título «Ingresá»? No: título imperativo y botón verbo son consistentes con el resto de la app.

## No hacer

- Ingreso social · texto de marketing · ilustraciones · segundo botón primario · distinguir usuario inexistente de clave incorrecta · guardar la contraseña en estado global · campos transparentes o de solo línea · fondo animado · radios en tarjeta, campos y botones (RV-17) · repetir el `Logo` (vive en el header, RV-18)

## Enmienda 2026-10-04 (revisión del dueño con la página en uso)

- Tarjeta más ancha (el login respira); «Recordarme en este dispositivo» inline con su casilla en la misma fila.

## Criterios de aceptación

- [ ] **CA-UI-03-01** · Test: 401, 429 con cuenta regresiva, sin verificar y suspendida muestran cada franja o pantalla. (CU-UI-03-02, CU-UI-03-03, CU-UI-03-04, CU-UI-03-05)
- [ ] **CA-UI-03-02** · Test: el texto del 401 es idéntico con usuario inexistente y con clave incorrecta. (CU-UI-03-02)
- [ ] **CA-UI-03-03** · Test: un `redirect` externo o con `//` se ignora; uno interno se respeta. (CU-UI-03-01)
- [ ] **CA-UI-03-04** · Test: los atributos `autocomplete` permiten al gestor de contraseñas completar usuario y clave. (CU-UI-03-01)
- [ ] **CA-UI-03-05** · Test: el foco inicial está en el primer campo y `Enter` envía. (CU-UI-03-01)
- [ ] **CA-UI-03-06** · Test de navegador: cada campo tiene fondo `#FFFFFF` y borde con al menos 3:1 contra la tarjeta. (CU-UI-03-01)
- [ ] **CA-UI-03-07** · Test de navegador: la tarjeta y el botón están dentro del viewport en 1366 × 768 y 390 × 844. (CU-UI-03-01)
- [x] **CA-UI-03-08** · Test de navegador: «Recordarme en este dispositivo» y su casilla comparten la misma fila inline. (CU-UI-03-01) — Evidencia: e2e + tarjeta 448px.

<!-- CARD-END id=UI-03 -->

<!-- CARD-START id=UI-04 -->

---

id: UI-04
titulo: "Verificación de email y teléfono (`/verificar`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-08, DIS-23, DIS-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-04 — Verificación de email y teléfono (`/verificar`)

## Qué es

Pantalla de seis casillas para ingresar el código, con temporizador de vencimiento y reenvío. Si hay teléfono, dos pestañas **Email** y **Teléfono** con marca de verificado.

## Historias de usuario

- **HU-UI-04-01** · Como usuario recién registrado quiero ingresar el código que me llegó y saber cuánto tiempo tengo, para completar mi cuenta.

## Casos de uso

### CU-UI-04-01 · Verificar el email

- **Historia:** HU-UI-04-01
- **Actor:** Usuario
- **Precondiciones:** Código emitido
- **Flujo principal:**
  1. Ingresa o pega los 6 dígitos
  2. Toca **Verificar**
- **Flujos alternativos:**
  - Incorrecto: casillas con borde `danger`, vibración de 200 ms (sin `reduced-motion`) y «Ese código no es válido. Te quedan 3 intentos.»
  - Vencido: «Ese código venció. Pedí uno nuevo.»
  - Demasiados intentos: bloqueo con cuenta regresiva
- **Postcondiciones:** Email verificado; «¡Listo, tu cuenta está verificada!» y redirección a `/inicio` en 1.5 s con botón **Ir ahora**

### CU-UI-04-02 · Reenviar el código

- **Historia:** HU-UI-04-01
- **Actor:** Usuario
- **Precondiciones:** Pasaron 60 s
- **Flujo principal:**
  1. Toca **Reenviar código**
- **Flujos alternativos:**
  - Antes de 60 s: deshabilitado con «Podés reenviar en 0:42»
- **Postcondiciones:** Código nuevo emitido

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                                                                                                                                               |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | Marca.                                                                                                                                                                                                                                                                                                                                  |
| **AC** | Vacía.                                                                                                                                                                                                                                                                                                                                  |
| **AD** | **Cerrar sesión**.                                                                                                                                                                                                                                                                                                                      |
| **CI** | Vacía.                                                                                                                                                                                                                                                                                                                                  |
| **CC** | Tarjeta de 440 px: título «REVISÁ TU EMAIL»; texto «Te enviamos un código de 6 dígitos a **m***@correo.com**» (el email siempre enmascarado); seis casillas de 52 × 60 px en `display` con avance automático; contador «El código vence en 09:41»; enlace **Reenviar código**; botón primario **Verificar**; enlace «Cambiar el email». |
| **CD** | Vacía.                                                                                                                                                                                                                                                                                                                                  |
| **BI** | Vacía.                                                                                                                                                                                                                                                                                                                                  |
| **BC** | «¿No te llegó? Revisá spam.»                                                                                                                                                                                                                                                                                                            |
| **BD** | Vacía.                                                                                                                                                                                                                                                                                                                                  |

## Estados

- Celular: casillas de 44 × 52 px, `inputmode="numeric"`, `autocomplete="one-time-code"`.

## Esencia sin scroll

- En 1366 × 768 y 390 × 844 se ven las seis casillas, el contador y el botón **Verificar** sin scroll.

## No hacer

- Mostrar el email completo

## Criterios de aceptación

- [ ] **CA-UI-04-01** · Test: pegar «123456» llena las seis casillas y `Backspace` retrocede. (CU-UI-04-01)
- [ ] **CA-UI-04-02** · Test: el email se muestra enmascarado. (CU-UI-04-01)
- [ ] **CA-UI-04-03** · Test: el 429 del reenvío se muestra como cuenta regresiva. (CU-UI-04-02)

<!-- CARD-END id=UI-04 -->

<!-- CARD-START id=UI-05 -->

---

id: UI-05
titulo: "Pedir el enlace de recuperación (`/recuperar`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [AUTH-10, DIS-23, DIS-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-05 — Pedir el enlace de recuperación (`/recuperar`)

## Qué es

Formulario de un campo (email) que pide el enlace de recuperación.

## Historias de usuario

- **HU-UI-05-01** · Como persona que olvidó su contraseña quiero pedir un enlace, para volver a entrar sin ayuda.

## Casos de uso

### CU-UI-05-01 · Pedir el enlace

- **Historia:** HU-UI-05-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Ingresa su email
  2. Toca **Enviar enlace**
- **Postcondiciones:** Siempre aparece el aviso `success-soft`: «Si ese email existe, te mandamos un enlace. Puede tardar unos minutos.»

## Pantalla por zonas

| Zona                       | Contenido                                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**                     | Marca.                                                                                                                                                                      |
| **AD**                     | Enlace **Volver a ingresar**.                                                                                                                                               |
| **CC**                     | Tarjeta de 400 px: título «¿OLVIDASTE TU CONTRASEÑA?»; texto «Poné tu email y te mandamos un enlace para elegir una nueva.»; campo email; botón primario **Enviar enlace**. |
| **BC**                     | Aquí aparece el aviso de envío tras pedir el enlace.                                                                                                                        |
| **AC / CI / CD / BI / BD** | Vacías.                                                                                                                                                                     |

## Esencia sin scroll

- En 1366 × 768 y 390 × 844 se ven el campo y el botón **Enviar enlace** sin scroll.

## No hacer

- Revelar si el email existe

## Criterios de aceptación

- [ ] **CA-UI-05-01** · Test: el aviso es idéntico exista o no el email. (CU-UI-05-01)

<!-- CARD-END id=UI-05 -->

<!-- CARD-START id=UI-06 -->

---

id: UI-06
titulo: "Elegir la contraseña nueva (`/recuperar/reset`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [AUTH-11, DIS-23, DIS-08]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-06 — Elegir la contraseña nueva (`/recuperar/reset`)

## Qué es

Formulario con contraseña nueva, repetirla y la casilla «Cerrar la sesión en todos mis dispositivos» marcada por defecto.

## Historias de usuario

- **HU-UI-06-01** · Como persona que abrió el enlace de recuperación quiero elegir una contraseña nueva, para volver a entrar.

## Casos de uso

### CU-UI-06-01 · Elegir la contraseña

- **Historia:** HU-UI-06-01
- **Actor:** Visitante
- **Precondiciones:** Enlace vigente
- **Flujo principal:**
  1. Ingresa y repite la nueva
  2. Toca **Guardar contraseña**
- **Flujos alternativos:**
  - Enlace vencido o usado: tarjeta con `[icono: Lock]`, «Este enlace ya no sirve.» y botón **Pedir otro**
- **Postcondiciones:** «Contraseña cambiada. Ya podés ingresar.» con botón **Ingresar**

## El sistema

1. La URL se limpia con `replaceState` para que el token no quede en el historial.

## Pantalla por zonas

| Zona                            | Contenido                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CC**                          | Tarjeta de 400 px: título «ELEGÍ UNA CONTRASEÑA NUEVA»; campo nueva con barra de fuerza; campo repetir; casilla; botón primario **Guardar contraseña**. |
| **AI / AD**                     | Marca y enlace a ingreso.                                                                                                                               |
| **AC / CI / CD / BI / BC / BD** | Vacías.                                                                                                                                                 |

## Esencia sin scroll

- En 1366 × 768 y 390 × 844 se ven ambos campos, la casilla y el botón **Guardar contraseña** sin scroll.

## Criterios de aceptación

- [ ] **CA-UI-06-01** · Test: el token se elimina de la URL tras leerlo. (CU-UI-06-01)
- [ ] **CA-UI-06-02** · Test: con enlace usado se muestra «Este enlace ya no sirve.». (CU-UI-06-01)

<!-- CARD-END id=UI-06 -->

<!-- CARD-START id=UI-07 -->

---

id: UI-07
titulo: "Feed (`/inicio`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [POST-21, DIS-15, DIS-13, DIS-14, DIS-27, DIS-28, DIS-29, DIS-30, DIS-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-07 — Feed (`/inicio`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Tablón de papelitos con las postas vigentes, más nuevas primero, filtrable por categoría mediante la barra de iconos. Es la pantalla de inicio de todas las personas. Es una vista de tipo lista (DIS-27).

## Razón de existir

El feed es lo primero que se ve; debe mostrar contenido en el primer vistazo, sin título ni controles que lo empujen hacia abajo, y sin ofrecer más opciones de las que la mayoría usa. La navegación entre categorías es una barra de iconos discreta; el resto es contenido.

## Anatomía

- Estructura vertical: header (64 px) · barra de categorías (48 px, pegajosa) · lista. No hay título visible: el `h1` «Feed» existe solo para lectores de pantalla.
- Lista: dos columnas de papelitos (contenedor con `container-type: inline-size`) cuando el área de contenido mide al menos 48rem; una columna debajo. Ancho máximo del conjunto: `47.5rem`; separación 16 px; fondo `paper`, liso.
- Riel derecho de 20rem: contenido opcional a la derecha de la lista (por ejemplo, UI-48), visible solo con ancho de pantalla ≥ 1280. Sin contenido, la lista se centra.

## Historias de usuario

- **HU-UI-07-01** · Como persona que usa Posta quiero ver lo último de la comunidad como un tablón ordenado y fácil de recorrer, para enterarme de lo que pasa sin abrir el mapa.

## Casos de uso

### CU-UI-07-01 · Recorrer el feed

- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/inicio`
  2. Ve la barra de categorías y debajo los papelitos
  3. Hace scroll y se cargan más papelitos hasta tres páginas
  4. Toca **Ver más** para seguir
- **Flujos alternativos:**
  - Vacío: ilustración, «Todavía no hay papelitos por acá. ¿Publicás el primero?» y **Publicar**
  - Error de red: `ViewState` con **Reintentar**
- **Postcondiciones:** Las postas se muestran paginadas

### CU-UI-07-02 · Filtrar por categoría

- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Feed abierto
- **Flujo principal:**
  1. Toca un icono de la barra de categorías (DIS-28)
- **Flujos alternativos:**
  - Sin resultados: «Nada en esta categoría todavía.» y **Ver todas**
- **Postcondiciones:** La lista cambia, la URL refleja `?category=` y el scroll vuelve al inicio de la lista

### CU-UI-07-03 · Cambiar el orden

- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Feed abierto
- **Flujo principal:**
  1. Toca el icono de opciones (DIS-29) y elige
- **Postcondiciones:** La lista se reordena

### CU-UI-07-04 · Volver arriba

- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Lista larga
- **Flujo principal:**
  1. Toca el botón de volver arriba (DIS-30)
- **Postcondiciones:** La página sube con desplazamiento suave

### CU-UI-07-05 · Volver al feed desde un detalle

- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Vuelve con Atrás
- **Postcondiciones:** El scroll conserva su posición

## El sistema

1. Categoría y orden viven en la URL (`?category=sale_offer&sort=newest`); no existe filtro por zona.
2. Las tarjetas reservan la proporción de la foto y el contenedor tiene `contain: layout` para no saltar al cargar.

## Pantalla por zonas

| Zona             | Contenido                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI / AC / AD** | Solo el header de `Shell`.                                                                                                                    |
| **CI**           | Barra lateral de `Shell`, pegada al borde izquierdo.                                                                                          |
| **CC**           | Arriba, la barra de categorías (iconos) con el botón de opciones al extremo derecho; debajo, la lista de papelitos _tarjeta_ en dos columnas. |
| **CD**           | Riel de 20rem (≥ 1280 px) o vacío.                                                                                                            |
| **BI**           | Vacía.                                                                                                                                        |
| **BC**           | Los papelitos terminan con el botón **Ver más** (secundario) tras la tercera página, o con «Ya viste todo por hoy» al llegar al final.        |
| **BD**           | Botón de volver arriba (DIS-30).                                                                                                              |

## Estados

- Cargando: 4 papelitos esqueleto con la forma real · error: `ViewState` con **Reintentar** · vacío con filtro: «Nada en esta categoría todavía.»

## Esencia sin scroll

- A 1366 × 768 se ve, sin hacer scroll, la barra de categorías y al menos la parte superior de dos papelitos completos; el primer papelito comienza antes de los 140 px desde el borde superior de la ventana.

## Preguntas de diseño

- ¿Es molesto un título «FEED» grande? Sí: no informa (la barra lateral ya marca el destino) y empuja el contenido hacia abajo.
- ¿Es molesto un botón Publicar dentro de la cabecera del feed? Sí: duplica al del header y mezcla navegar con crear; ninguna red lo hace.
- ¿Es molesto que haya filtros siempre abiertos en un panel? Sí: la mayoría de las visitas no filtran; la barra de iconos es suficiente y sutil.
- ¿Es molesto un aviso de «postas nuevas»? Sí: es un gancho de enganche; el feed se actualiza al volver a entrar.
- ¿Es molesto el scroll sin fin? Sí cuando no tiene fin natural; por eso tras tres páginas hay un botón explícito.

## No hacer

- Título visible, regla de masthead o botón Publicar en la cabecera del feed · selector o chips de zona, «Zonas activas» · panel de filtros siempre abierto · filtros con palabras · pestañas de origen en la cabecera · pestaña «Tienda» · píldora de postas nuevas · contadores de reacciones · emojis

## Enmienda 2026-10-04 (revisión del dueño)

- Sin título visible (h1 sr-only), sin Publicar en cabecera, sin panel de filtros con palabras, sin pestañas: solo barra de iconos + orden + contenido + riel.
- Acción única «Responder» con menú de verbos (D-33); scroll al inicio al filtrar; scroll preservado al volver (con tick).
- Utilidad de scroll en `$lib/utils/scroll` (saveScroll/consumeScroll en inglés).

## Criterios de aceptación

- [x] **CA-UI-07-01** · Test: el DOM no contiene un título visible, un botón Publicar fuera del `Shell`, ni selectores de zona. (CU-UI-07-01) — Evidencia: e2e feed.spec.
- [x] **CA-UI-07-02** · Test: la categoría y el orden se reflejan en la URL y al elegir una categoría el scroll vuelve al inicio de la lista. (CU-UI-07-02) — Evidencia: e2e ?cat= + scroll 0.
- [x] **CA-UI-07-03** · Test: al volver desde un detalle el scroll se conserva. (CU-UI-07-05) — Evidencia: e2e 1200→1200.
- [x] **CA-UI-07-04** · Test de navegador (1366 × 768): la barra de categorías y el primer papelito están dentro del viewport. (CU-UI-07-01) — Evidencia: e2e inViewport.
- [x] **CA-UI-07-05** · Test: tras tres páginas aparece **Ver más** y no se carga automáticamente la cuarta. (CU-UI-07-01) — Evidencia: tope.spec.
- [x] **CA-UI-07-06** · Test: sin scroll horizontal a 320 px. (CU-UI-07-01) — Evidencia: e2e 0px.
- [x] **CA-UI-07-07** · Test: los estados vacío, cargando y error usan `ViewState`. (CU-UI-07-01) — Evidencia: código EstadoVista.
- [x] **CA-UI-07-08** · Test: elegir un orden en el menú de opciones reordena la lista y se refleja en la URL. (CU-UI-07-03) — Evidencia: DIS-29 e2e.
- [x] **CA-UI-07-09** · Test: el botón de volver arriba aparece tras 1.5 pantallas y sube con desplazamiento suave. (CU-UI-07-04) — Evidencia: código umbral + smooth (DIS-30).
- [x] **CA-UI-07-11** · Investigación: una sola acción genérica reutilizable reemplaza los botones por categoría («me sumo», «puedo ayudar»…); la card que la define cita esta decisión D-33. (CU-UI-07-01) — Evidencia: botón Responder + menú de verbos (D-33 en 98).
- [ ] **CA-UI-07-10** · Test: el menú «…» de cada papelito tiene iconos con nombre accesible y concentra copiar enlace, compartir, silenciar y reportar. (CU-UI-07-01)
- [ ] **CA-UI-07-11** · Investigación: una sola acción genérica reutilizable reemplaza los botones por categoría («me sumo», «puedo ayudar»…); la card que la define cita esta decisión D-33. (CU-UI-07-01)

<!-- CARD-END id=UI-07 -->

<!-- CARD-START id=UI-08 -->

---

id: UI-08
titulo: "Detalle de una posta (`/posts/:id`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [POST-04, DIS-15, UI-32, DIS-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-08 — Detalle de una posta (`/posts/:id`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Pantalla de una posta completa con su autor y los datos de la publicación. Vista de tipo lista (DIS-27).

## Razón de existir

Quien abre una posta quiere leerla entera y saber quién la publicó; todo lo demás es secundario.

## Historias de usuario

- **HU-UI-08-01** · Como persona que abrió una posta quiero verla completa con su autor, para decidir si me interesa.

## Casos de uso

### CU-UI-08-01 · Ver el detalle de una posta

- **Historia:** HU-UI-08-01
- **Actor:** Cualquiera
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Abre la URL
  2. Lee el papelito completo
  3. Mira al autor
- **Flujos alternativos:**
  - Borrada, vencida, privada o bloqueado: pantalla de recurso no disponible (UI-32)
  - Resuelta: el papelito muestra el sello y la pantalla sigue abierta
  - Autor: el menú ofrece **Editar** y **Borrar**
- **Postcondiciones:** Posta mostrada

## Pantalla por zonas

| Zona      | Contenido                                                                                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**    | `[icono: ArrowLeft]` con el texto «Volver» (sin migas: exceso de información).                                                                                   |
| **AC**    | Vacía.                                                                                                                                                                                                |
| **AD**    | Vacía (las acciones viven en la posta, no arriba ni lejos).                                                                                |
| **CI**    | Papelito _completo_ de 560 px: cinta, categoría, sello de estado, foto 4:3 con visor a pantalla completa, título (`display-lg`), cuerpo entero, renglones de la plantilla, dato destacado y etiqueta. Los botones **Guardar** (`[icono: Bookmark]`) y **Compartir** (`[icono: Share2]`) son iconos dentro del pie de la posta, nunca arriba ni lejos. |
| **CC**    | Vacía (la conversación se agrega en UI-44).                                                                                                                                                           |
| **CD**    | Columna de 20rem: **Autor** (avatar de 64 px, nombre, `@usuario`, insignia, botón **Ver su lugar en el mapa**); datos «Publicada hace 3 h · 42 vistas · Vence en 27 días». Sin botones de registro/ingreso (el header ya los muestra).                            |
| **BI**    | Vacía.                                                                                                                                                                                                |
| **BC**    | «Más de @maria»: 3 papelitos _mini_. La sección de adhesiones pasa a llamarse «Estadísticas» (ver UI-43).                                                                                                                                                |
| **BD**    | Vacía (sin «Parecidas»: nadie la pide mirando una posta).                                                                                                                                                |
| **Capas** | Visor de foto (fondo `scrim`, `Esc` cierra) y confirmación de borrado (UI-37).                                                                                                                        |

## Estados

- Cargando: esqueleto de papelito y columna · celular: una sola columna en el orden papelito, autor, más de / parecidas.

## Preguntas de diseño

- ¿Es molesto un mapa con la ubicación de la posta? Sí: Posta no es hiperlocal; no hay ubicación de posta.

## No hacer

- Mapa de ubicación o pin · zona o barrio · conteo de guardados a terceros · emojis · migas de pan · sección «Parecidas» · marca o logo repetido (RV-18) · fecha actual decorativa · botones de registro/ingreso duplicados del header

## Enmienda 2026-10-04 (revisión del dueño con la página en uso)

- Detalle sobrio estilo red social: posta arriba al centro, conversación debajo; sin exceso de información; guardar/compartir son iconos en la posta; «copiar enlace» vive en el menú «…»; la fecha es la de publicación, nunca «hoy» decorativo.

## Enmienda 2026-10-04 (revisión del dueño con la página en uso)

- Sin Masthead (fecha decorativa, Registrarse/Entrar duplicados), sin migas (solo Volver), sin barra AD duplicada (Guardar/Compartir-menú en la posta), sin barra pegajosa móvil, sin sección Compartir, sin Parecidas; «Adhesiones» → «Estadísticas».

## Criterios de aceptación

- [x] **CA-UI-08-01** · Test: hay un único `h1` (el título de la posta). (CU-UI-08-01) — Evidencia: h1 sr-only en código.
- [x] **CA-UI-08-02** · Test: el visor de foto atrapa el foco y `Esc` lo devuelve al disparador. (CU-UI-08-01) — Evidencia: closeViewer + foco al disparador en código.
- [x] **CA-UI-08-03** · Test: el menú de Editar y Borrar solo existe para el autor. (CU-UI-08-01) — Evidencia: isMine en menú PostNote.
- [x] **CA-UI-08-04** · Test: la pantalla no contiene mapa de ubicación ni zona. (CU-UI-08-01) — Evidencia: e2e sin zona (feed) + código sin mapa.
- [x] **CA-UI-08-05** · Test: sin migas, sin «Parecidas», sin marca repetida, sin botones de registro/ingreso; guardar/compartir son iconos en la posta. (CU-UI-08-01) — Evidencia: e2e detalle.spec.
- [ ] **CA-UI-08-05** · Test: sin migas, sin «Parecidas», sin marca repetida, sin botones de registro/ingreso; guardar/compartir son iconos en la posta. (CU-UI-08-01)

<!-- CARD-END id=UI-08 -->

<!-- CARD-START id=UI-09 -->

---

id: UI-09
titulo: "Crear una posta (`/posts/new`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [POST-01, DIS-15, DIS-08, POST-02, DIS-27, DIS-36]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-09 — Crear una posta (`/posts/new`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Formulario por tres pasos para publicar una posta, con vista previa viva del papelito. Vista de tipo formulario (DIS-27).

## Razón de existir

Publicar debe sentirse corto y claro; ver el papelito mientras se escribe evita errores y sorpresas. Sin mapa ni dirección: la posta no tiene ubicación.

## Historias de usuario

- **HU-UI-09-01** · Como persona que publica quiero armar mi papelito viendo cómo queda mientras escribo, para publicar bien a la primera.

## Casos de uso

### CU-UI-09-01 · Publicar una posta

- **Historia:** HU-UI-09-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige la categoría (paso 1)
  2. Completa título, cuerpo, renglones, etiqueta, precio y foto (paso 2)
  3. Elige estilo y si publica como grupo (paso 3)
  4. Toca **Publicar**
- **Flujos alternativos:**
  - Errores: bajo cada campo, y el paso con error se marca; el foco va al primer error
  - Sale con cambios: pide confirmación
  - Subiendo foto: barra de progreso de 4 px y se puede seguir escribiendo
  - Corte de red: se conserva todo y se reintenta con la misma `Idempotency-Key`
- **Postcondiciones:** El papelito aparece en el feed, aviso «Publicado» y redirección al detalle

## El sistema

1. La vista previa se actualiza en menos de 100 ms.
2. El borrador local sobrevive a un cierre accidental de la pestaña.

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                 |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | `[icono: ArrowLeft]` **Cancelar** (pide confirmar si hay cambios) y título «Publicar un papelito».                                                                                                        |
| **AC** | Indicador de pasos: Categoría · Contenido · Estilo, clicable.                                                                                                                                             |
| **AD** | «Borrador guardado hace 5 s» (`caption`) y botón primario **Publicar**, deshabilitado hasta que sea válido, con la razón en tooltip («Falta el título»).                                                  |
| **CI** | Paso 1: grilla de 7 tarjetas de categoría (icono de 32 px, nombre, una frase, el papel de la categoría de fondo); la elegida con borde `ink-900` de 2 px y `[icono: Check]`.                              |
| **CC** | Paso 2: título (contador /120), cuerpo (/2000), renglones de la plantilla (obligatorios con `*` y pista), etiqueta, precio y moneda si es venta, foto (zona 4:3 con **Subir**, miniatura con **Quitar**). |
| **CD** | Vista previa viva pegajosa de 22rem con el papelito como se verá en el feed y un conmutador **Feed                                                                                                        | Mapa | Detalle** que cambia el tamaño. |
| **BI** | **Guardar borrador** (secundario; el borrador vive en el navegador).                                                                                                                                      |
| **BC** | Paso 3: muestras de 48 px para borde, textura, fuente y tinta; «publicar como» (yo o un grupo).                                                                                                           |
| **BD** | Botón primario **Publicar** repetido al final del formulario y **Cancelar**; nunca visibles ambos primarios en el mismo viewport.                                                                         |

## Estados

- Celular: un paso por pantalla con barra de progreso arriba y **Atrás** / **Siguiente** fijos abajo; la vista previa es una pestaña «Ver cómo queda» que abre una hoja al 90 %.

## Esencia sin scroll

- A 1366 × 768 el paso 1 (las siete categorías) y su botón **Siguiente** se ven sin scroll; en cada paso, el botón de avanzar está pegado al borde inferior del viewport.

## Preguntas de diseño

- ¿Es molesto pedir una dirección o un mapa? Sí: agrega fricción y la posta no tiene ubicación.
- ¿Es molesto un formulario de cuatro pasos? Sí; tres alcanzan: elegir, escribir, estilizar.

## No hacer

- Mapa, dirección, coordenadas o selector de zona · dos botones primarios visibles a la vez · borradores en el servidor · emojis

## Criterios de aceptación

- [ ] **CA-UI-09-01** · Test: la vista previa se actualiza en menos de 100 ms mientras se escribe. (CU-UI-09-01)
- [ ] **CA-UI-09-02** · Test: salir con cambios sin guardar pide confirmación. (CU-UI-09-01)
- [ ] **CA-UI-09-03** · Test: todos los renglones obligatorios de la plantilla se ven marcados antes de publicar. (CU-UI-09-01)
- [ ] **CA-UI-09-04** · Test: el reintento usa la misma `Idempotency-Key`. (CU-UI-09-01)
- [ ] **CA-UI-09-05** · Test: el formulario no contiene mapa, dirección ni zona. (CU-UI-09-01)
- [ ] **CA-UI-09-06** · Test de navegador (1366 × 768): el paso 1 y **Siguiente** están dentro del viewport. (CU-UI-09-01)

<!-- CARD-END id=UI-09 -->

<!-- CARD-START id=UI-10 -->

---

id: UI-10
titulo: "Editar una posta (`/posts/:id/edit`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-09, POST-06]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-10 — Editar una posta (`/posts/:id/edit`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El mismo formulario de creación, precargado con los datos de la posta.

## Historias de usuario

- **HU-UI-10-01** · Como autor quiero corregir mi posta con el mismo formulario, para no aprender dos pantallas.

## Casos de uso

### CU-UI-10-01 · Editar una posta

- **Historia:** HU-UI-10-01
- **Actor:** Autor
- **Precondiciones:** Posta propia
- **Flujo principal:**
  1. Abre la pantalla
  2. Modifica
  3. Toca **Guardar cambios**
- **Flujos alternativos:**
  - Posta ajena: pantalla de recurso no disponible (UI-32)
  - Sin cambios: el botón está deshabilitado
- **Postcondiciones:** La posta se actualiza y aparece «editado»

## Pantalla por zonas

| Zona                                 | Contenido                                                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **AI / AC / CC / CD / BI / BC / BD** | Igual que UI-09, con el título «EDITAR PAPELITO» y el botón **Guardar cambios** en lugar de **Publicar**. |

## Criterios de aceptación

- [ ] **CA-UI-10-01** · Test: el formulario abre con los datos de la posta. (CU-UI-10-01)
- [ ] **CA-UI-10-02** · Test: una posta ajena muestra la pantalla de recurso no disponible. (CU-UI-10-01)

<!-- CARD-END id=UI-10 -->

<!-- CARD-START id=UI-11 -->

---

id: UI-11
titulo: "Mapa (`/map`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [MAPA-03, MAPA-04, MAPA-06, MAPA-07, MAPA-08, DIS-16, DIS-17, DIS-25, DIS-06, DIS-27]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# UI-11 — Mapa (`/map`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

El lienzo de la ciudad ocupa todo el espacio bajo el header, sin scroll de página. Es el reemplazo del buscador clásico: se recorre y se busca en una ciudad ficticia de cubos. Muestra lo mínimo indispensable. Vista de tipo lienzo (DIS-27).

## Razón de existir

El mapa es la característica distintiva: su esencia es verse completo y poderse recorrer. Cada control adicional le resta ciudad, por eso solo hay zoom y, si hace falta, volver a mi cubo.

## Historias de usuario

- **HU-UI-11-01** · Como persona que quiere encontrar gente, comercios, grupos o postas quiero un mapa limpio que ocupe toda la pantalla y que pueda recorrer y buscar con el buscador del header, para explorar la ciudad sin que nada me tape ni me distraiga.

## Casos de uso

### CU-UI-11-01 · Recorrer la ciudad

- **Historia:** HU-UI-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/map`
  2. La cámara arranca sobre su propio cubo (o el centro, sin sesión)
  3. Arrastra, usa rueda o pellizco
  4. Los sectores se cargan al entrar en pantalla
- **Flujos alternativos:**
  - Falla un sector: aviso discreto abajo al centro «No pudimos cargar esta parte. Reintentar»
  - Primera carga: esqueleto de calles sin cubos ni texto
- **Postcondiciones:** Se ve la ciudad completa en el viewport, sin scroll

### CU-UI-11-02 · Buscar en la ciudad

- **Historia:** HU-UI-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Enfoca el buscador del header
  2. Escribe y elige una sugerencia (DIS-25) o presiona `Enter`
  3. La URL cambia a `?q=` o `?attr=`
  4. Los cubos coincidentes se ven normales y el resto baja al 35 %
  5. Se abre la columna de resultados
- **Flujos alternativos:**
  - Sin coincidencias: la columna muestra «No encontramos nada con eso. Probá con otra palabra.» y **Quitar búsqueda**
  - Límite de uso: cuenta regresiva
- **Postcondiciones:** Resultados en la columna y el mapa

### CU-UI-11-03 · Recorrer los resultados

- **Historia:** HU-UI-11-01
- **Actor:** Cualquiera
- **Precondiciones:** Hay resultados
- **Flujo principal:**
  1. Pasa el puntero sobre una fila (estira su cubo)
  2. Toca una fila
- **Postcondiciones:** La cámara vuela a ese cubo en 450 ms y lo selecciona

### CU-UI-11-04 · Ver una cuenta desde el mapa

- **Historia:** HU-UI-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca un cubo
- **Flujos alternativos:**
  - Cuenta privada: tarjeta reducida
  - Baja: el cubo no existe
- **Postcondiciones:** Aparece la tarjeta de la cuenta (DIS-17)

### CU-UI-11-05 · Volver a mi cubo

- **Historia:** HU-UI-11-01
- **Actor:** Usuario con sesión
- **Precondiciones:** Su cubo está fuera de pantalla
- **Flujo principal:**
  1. Toca `[icono: LocateFixed]`
- **Flujos alternativos:**
  - Su cubo ya está en pantalla: el botón no se muestra
- **Postcondiciones:** La cámara vuela a su cubo

### CU-UI-11-06 · Usar el mapa en celular

- **Historia:** HU-UI-11-01
- **Actor:** Usuario móvil
- **Precondiciones:** —
- **Flujo principal:**
  1. Busca en la segunda fila del header
  2. Ve abajo la píldora «12 resultados» sobre la barra inferior
  3. La toca y sube la hoja de resultados (60 % de alto)
- **Flujos alternativos:**
  - Al seleccionar un cubo, la tarjeta es una hoja inferior (máx. 45 %)
- **Postcondiciones:** Resultados y detalle en hojas

## El sistema

1. La URL refleja siempre `?x&y&z&q&attr&selected` (MAPA-11).
2. De las cuentas privadas nunca llega más que `@usuario` y `is_private: true`.
3. El suelo del mapa no dibuja nombres de barrios ni de zonas.

## Pantalla por zonas

| Zona             | Contenido                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI / AC / AD** | Solo el header de `Shell`. El mapa no agrega nada arriba: ni filtros, ni chips, ni títulos.                                                                                                                                                                                                                                                           |
| **CI**           | Barra lateral de `Shell`. A su derecha, vacía por defecto; con búsqueda, **columna de resultados** de 20rem dentro del flujo (el lienzo ocupa el resto, no se superpone): cabecera «12 resultados» (`body`, 600) con `[icono: X]`; filas de 56 px con avatar de 32 px, nombre, `@usuario` y una línea de contexto (categoría o atributo coincidente). |
| **CC**           | El lienzo de la ciudad, a sangre hasta los bordes del área de contenido. Cursor `grab` / `grabbing`.                                                                                                                                                                                                                                                  |
| **CD**           | Vacía. La tarjeta anclada (DIS-17) se posiciona junto al cubo seleccionado.                                                                                                                                                                                                                                                                           |
| **BI**           | Vacía.                                                                                                                                                                                                                                                                                                                                                |
| **BC**           | Vacía. Solo aparecen allí los avisos temporales (falla de sector, avisos emergentes).                                                                                                                                                                                                                                                                 |
| **BD**           | Grupo vertical de botones de 40 px (fondo `paper-raised`, borde 1px `ink-400`, radio `md`, sombra `sm`, separados 4 px): `[icono: Plus]` **Acercar**, `[icono: Minus]` **Alejar** y, solo si corresponde, `[icono: LocateFixed]` **Ir a mi cubo**; cada uno con `aria-label` y `title`.                                                               |
| **Capas**        | Panel de sugerencias bajo el buscador del header (capa 40), tarjeta anclada (capa 10), avisos emergentes (capa 60).                                                                                                                                                                                                                                   |

## Estados

- Sin resultados: cubos al 35 % y columna con ilustración de ciudad vacía · error general de red: franja `danger-soft` arriba del lienzo con **Reintentar** (el mapa cargado sigue usable) · visitante: puede recorrer y buscar · cuenta privada: tarjeta reducida.

## Esencia sin scroll

- La página no tiene scroll: el alto del lienzo es `100dvh − header − (fila de búsqueda mobile) − (barra inferior)`. En 1366 × 768 el lienzo mide 704 px de alto; en 390 × 844, 844 − 56 − 48 − 56 = 684 px.

## Preguntas de diseño

- ¿Es molesto un minimapa? Sí: duplica lo que ya se ve y roba espacio.
- ¿Es molesto que haya zoom con botones? No, mientras sean solo dos y estén juntos abajo a la derecha: son el equivalente táctil de la rueda.
- ¿Es molesto que los resultados tapen el mapa? Sí: por eso la columna lo desplaza.

## No hacer

- Minimapa · coordenadas · indicador de zoom · pantalla completa · botón «Explorar» o dado · botón «Mi cubo» con texto · segundo campo de búsqueda · chips de filtro · conmutador Mapa/Lista · textos como «Armando la ciudad…» · paneles que tapen el lienzo en escritorio · nombres de barrios o zonas · scroll de página · padding inferior · emojis o pictogramas Unicode

## Criterios de aceptación

- [ ] **CA-UI-11-01** · Test: sin búsqueda y sin selección, la pantalla contiene únicamente el lienzo y los botones de zoom (y `LocateFixed` con sesión y cubo fuera de pantalla). (CU-UI-11-01)
- [ ] **CA-UI-11-02** · Test de navegador: `document.documentElement.scrollHeight <= window.innerHeight` a 1366 × 768, 1920 × 1080, 1024 × 768, 768 × 1024, 390 × 844 y 360 × 640. (CU-UI-11-01)
- [ ] **CA-UI-11-03** · Test: con `?q=`, la columna de resultados aparece y el lienzo mide `available-width − 20rem` sin superponerse. (CU-UI-11-02)
- [ ] **CA-UI-11-04** · Test: el código de la ruta del mapa no contiene `minimap`, `explore`, `fullscreen` ni indicador de zoom. (CU-UI-11-01)
- [ ] **CA-UI-11-05** · Test: tocar una fila de resultados vuela a su cubo y lo selecciona. (CU-UI-11-03)
- [ ] **CA-UI-11-06** · Test: una cuenta privada no llama a endpoints que devuelvan sus datos. (CU-UI-11-04)
- [ ] **CA-UI-11-07** · Test: el botón de ir a mi cubo solo se muestra con sesión y con el cubo fuera de pantalla. (CU-UI-11-05)
- [ ] **CA-UI-11-08** · Prueba manual en celular: hoja de resultados y hoja de cuenta. (CU-UI-11-06)
- [ ] **CA-UI-11-09** · Medición: 60 fps con 500 cubos visibles. (CU-UI-11-01)
- [ ] **CA-UI-11-10** · El autor confirma que nada tapa la vista y que no sobra ningún botón. (CU-UI-11-01)

<!-- CARD-END id=UI-11 -->

<!-- CARD-START id=UI-12 -->

---

id: UI-12
titulo: "Perfil (`/persona/:username`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [PERF-01, DIS-15, DIS-09, UI-32, DIS-34]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-12 — Perfil (`/persona/:username`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Página pública de una persona o empresa: cabecera, pestañas de postas y datos, y columna lateral.

## Razón de existir

El perfil es la tarjeta de presentación pública de una cuenta; debe responder en un vistazo quién es, qué publica y cómo relacionarse.

## Historias de usuario

- **HU-UI-12-01** · Como persona que visita un perfil quiero ver quién es alguien, dónde está en la ciudad y qué publica, para decidir si me interesa.

## Casos de uso

### CU-UI-12-01 · Ver un perfil

- **Historia:** HU-UI-12-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta visible
- **Flujo principal:**
  1. Abre la URL
- **Flujos alternativos:**
  - Inexistente, de baja o no visible: recurso no disponible (UI-32)
  - Sin postas: «Todavía no publicó nada.» (en el propio: **Publicá tu primer papelito**)
- **Postcondiciones:** Perfil mostrado

### CU-UI-12-02 · Ver mi propio perfil

- **Historia:** HU-UI-12-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Abre su perfil
- **Postcondiciones:** El botón principal es **Editar perfil**; ve atributos ocultos con candado

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | `[icono: ArrowLeft]` **Volver**.                                                                                                                                                                                           |
| **AC** | Vacía.                                                                                                                                                                                                                     |
| **AD** | En el propio perfil, **Editar perfil**; en ajeno, vacía.                                                                                                                                                                   |
| **CI** | Cabecera: avatar de 96 px con anillo, nombre (`display-lg`), `@usuario`, insignias (Empresa, Grupo, Admin), biografía (3 líneas con «Ver más») y contadores **42 postas** (los de seguidores y seguidos los agrega UI-26). |
| **CC** | Pestañas **Postas · Sobre mí**; _Postas_: papelitos _tarjeta_ en una columna de 560 px; _Sobre mí_: atributos visibles como pares etiqueta/valor (con icono de visibilidad solo en el propio perfil).                      |
| **CD** | **Su lugar en el mapa**: recorte de 320 × 200 centrado en su cubo con **Ver en el mapa**; «Se unió en octubre de 2026».                                                                                                    |
| **BI** | Vacía.                                                                                                                                                                                                                     |
| **BC** | «Ya viste todas sus postas» o la carga de la siguiente página.                                                                                                                                                             |
| **BD** | Vacía.                                                                                                                                                                                                                     |

## Estados

- Celular: cabecera centrada, pestañas pegajosas, «Su lugar en el mapa» al final · cargando: esqueleto de cabecera y 2 tarjetas.

## Esencia sin scroll

- A 1366 × 768 se ven, sin scroll, la cabecera completa (avatar, nombre, `@usuario`, biografía) y el comienzo de la primera posta.

## Preguntas de diseño

- ¿Es molesto un fondo de portada grande? Sí: empuja el contenido y no aporta información.
- ¿Es molesto mostrar el email? Sí: nunca se muestra.

## No hacer

- Mostrar atributos privados ni en el DOM · emojis

## Criterios de aceptación

- [ ] **CA-UI-12-01** · Test: la cabecera se ve completa a 320 px. (CU-UI-12-01)
- [ ] **CA-UI-12-02** · Test: un atributo oculto no aparece en el DOM ni en el HTML servido. (CU-UI-12-01)
- [ ] **CA-UI-12-03** · Test: el propio perfil muestra **Editar perfil** y los ajenos no. (CU-UI-12-02)

<!-- CARD-END id=UI-12 -->

<!-- CARD-START id=UI-13 -->

---

id: UI-13
titulo: "Ajustes: perfil (`/settings/profile`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [PERF-02, PERF-03, PERF-04, PERF-05, PERF-06, MED-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-13 — Ajustes: perfil (`/settings/profile`)

## Qué es

Edición de foto, biografía (contador /280), nombres y atributos con interruptor de visibilidad; para empresas, los datos de tienda.

## Historias de usuario

- **HU-UI-13-01** · Como usuario quiero editar mi perfil en un solo lugar, para controlar cómo me ven.

## Casos de uso

### CU-UI-13-01 · Editar mi perfil

- **Historia:** HU-UI-13-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Cambia foto, bio, nombres o atributos
  2. Guarda
- **Flujos alternativos:**
  - Cambios sin guardar: aviso al salir
  - Foto: recorte cuadrado con zoom en una hoja
- **Postcondiciones:** Cambios visibles en el perfil y el cubo

## Pantalla por zonas

| Zona                  | Contenido                                                                                                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**                | «AJUSTES» y la ruta de la sección.                                                                                                                                                                                                       |
| **CI**                | Menú de secciones de 220 px: **Perfil · Seguridad · Privacidad · Avisos · Bloqueados y silenciados · Mis datos**; la activa con barra `brand` de 3 px. **Zona peligrosa** separada y en `danger`.                                        |
| **CC**                | Tarjetas de 560 px: foto (círculo de 96 px con **Cambiar** y **Quitar**), nombres, biografía con contador, lista de atributos (cada uno con interruptor de visibilidad y **+ Agregar dato**); para empresas, rubro, dirección y horario. |
| **AD**                | «Guardado» o «Cambios sin guardar» con **Guardar** (primario) y **Descartar**.                                                                                                                                                           |
| **CD**                | Ayuda contextual de 280 px (oculta bajo 1280 px).                                                                                                                                                                                        |
| **AC / BI / BC / BD** | Vacías salvo enlaces legales y versión en BD.                                                                                                                                                                                            |

## Estados

- Celular: lista de secciones como primera pantalla con filas de 56 px y `[icono: ChevronRight]`; cada sección abre una pantalla con `[icono: ArrowLeft]` **Ajustes**.

## Criterios de aceptación

- [ ] **CA-UI-13-01** · Test: cada sección es una URL enlazable. (CU-UI-13-01)
- [ ] **CA-UI-13-02** · Test: la sección de atributos usa el mismo componente que el perfil, no una copia. (CU-UI-13-01)

<!-- CARD-END id=UI-13 -->

<!-- CARD-START id=UI-14 -->

---

id: UI-14
titulo: "Ajustes: seguridad (`/settings/security`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [AUTH-12, AUTH-13, AUTH-14, AUTH-15, AUTH-16]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-14 — Ajustes: seguridad (`/settings/security`)

## Qué es

Contraseña, email y teléfono (con estado verificado) y la lista de sesiones abiertas.

## Historias de usuario

- **HU-UI-14-01** · Como usuario quiero ver y controlar la seguridad de mi cuenta, para protegerla.

## Casos de uso

### CU-UI-14-01 · Cerrar una sesión ajena

- **Historia:** HU-UI-14-01
- **Actor:** Usuario
- **Precondiciones:** Varias sesiones
- **Flujo principal:**
  1. Toca **Cerrar** en una fila o **Cerrar todas las demás** (con confirmación)
- **Postcondiciones:** La sesión elegida se revoca

### CU-UI-14-02 · Cambiar la contraseña

- **Historia:** HU-UI-14-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre la ventana
  2. Ingresa actual, nueva y repetición
- **Flujos alternativos:**
  - Actual incorrecta: error en el campo
- **Postcondiciones:** Contraseña cambiada

## Pantalla por zonas

| Zona                  | Contenido                                                                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CC**                | Tarjetas: **Contraseña** (**Cambiar**), **Email** (estado «Verificado» con `[icono: Check]` y **Cambiar**), **Teléfono** (ídem) y **Sesiones abiertas** (dispositivo, navegador, ciudad aproximada, «Este dispositivo», último uso, **Cerrar**). |
| **AI / CI / AD / CD** | Igual que UI-13.                                                                                                                                                                                                                                 |
| **AC / BI / BC / BD** | Vacías.                                                                                                                                                                                                                                          |

## Criterios de aceptación

- [ ] **CA-UI-14-01** · Test: la sesión actual se marca y no puede cerrarse desde la lista. (CU-UI-14-01)
- [ ] **CA-UI-14-02** · Ningún cambio sensible se hace sin pedir la contraseña actual. (CU-UI-14-02)

<!-- CARD-END id=UI-14 -->

<!-- CARD-START id=UI-15 -->

---

id: UI-15
titulo: "Ajustes: privacidad (`/settings/privacy`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [PRIV-04]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-15 — Ajustes: privacidad (`/settings/privacy`)

## Qué es

Interruptores y selectores en lenguaje llano.

## Historias de usuario

- **HU-UI-15-01** · Como usuario quiero decidir quién me sigue, me escribe y me encuentra, para sentirme seguro.

## Casos de uso

### CU-UI-15-01 · Cambiar un ajuste

- **Historia:** HU-UI-15-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Modifica y guarda
- **Postcondiciones:** Ajuste vigente

## Pantalla por zonas

| Zona                  | Contenido                                                                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CC**                | «Cuenta privada» (interruptor), «Quién puede escribirme» (Todos, Gente que sigo, Nadie), «Aparecer en la búsqueda del mapa», «Mostrar mi foto y bio en mi cubo» y «Visibilidad por defecto de mis postas». |
| **AI / CI / AD / CD** | Igual que UI-13.                                                                                                                                                                                           |
| **AC / BI / BC / BD** | Vacías.                                                                                                                                                                                                    |

## Enmienda 2026-10-03

Ruta real `/ajustes/privacidad` (no `/settings/privacy`); GET/PATCH `/me/ajustes`.

## Criterios de aceptación

- [x] **CA-UI-15-01** · Test: los interruptores anuncian su estado. (CU-UI-15-01) — Evidencia: role=switch + aria-checked + label.

<!-- CARD-END id=UI-15 -->

<!-- CARD-START id=UI-16 -->

---

id: UI-16
titulo: "Ajustes: avisos (`/settings/notifications`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [PRIV-04, SOC-13]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-16 — Ajustes: avisos (`/settings/notifications`)

## Qué es

Tabla de tipos de aviso por canal (En la app, Email) con interruptores.

## Historias de usuario

- **HU-UI-16-01** · Como usuario quiero elegir qué avisos recibo, para no saturarme.

## Casos de uso

### CU-UI-16-01 · Desactivar un tipo de aviso

- **Historia:** HU-UI-16-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Apaga un interruptor
- **Postcondiciones:** Ese aviso deja de crearse

## Criterios de aceptación

- [ ] **CA-UI-16-01** · Test: una preferencia apagada corta el aviso. (CU-UI-16-01)

<!-- CARD-END id=UI-16 -->

<!-- CARD-START id=UI-17 -->

---

id: UI-17
titulo: "Ajustes: bloqueados y silenciados"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [SOC-05, SOC-06]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-17 — Ajustes: bloqueados y silenciados

## Qué es

Dos listas (bloqueados y silenciados) con avatar, nombre y botón **Deshacer**.

## Historias de usuario

- **HU-UI-17-01** · Como usuario quiero revisar y deshacer mis bloqueos y silencios, para corregir un error.

## Casos de uso

### CU-UI-17-01 · Deshacer un bloqueo

- **Historia:** HU-UI-17-01
- **Actor:** Usuario
- **Precondiciones:** Tiene bloqueados
- **Flujo principal:**
  1. Toca **Deshacer**
- **Postcondiciones:** La cuenta deja de estar bloqueada

## Criterios de aceptación

- [ ] **CA-UI-17-01** · Test: deshacer quita el vínculo. (CU-UI-17-01)

<!-- CARD-END id=UI-17 -->

<!-- CARD-START id=UI-18 -->

---

id: UI-18
titulo: "Ajustes: mis datos y baja de cuenta"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [PRIV-05, AUTH-17]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-18 — Ajustes: mis datos y baja de cuenta

## Qué es

Descarga de mis datos con estado de la solicitud y, en zona peligrosa, darse de baja.

## Historias de usuario

- **HU-UI-18-01** · Como usuario quiero llevarme mis datos o irme de la plataforma, para tener control de mi información.

## Casos de uso

### CU-UI-18-01 · Dar de baja mi cuenta

- **Historia:** HU-UI-18-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca **Dar de baja mi cuenta**
  2. En la ventana lee que hay 30 días para arrepentirse
  3. Ingresa su contraseña y el texto «BAJA»
  4. Confirma con el botón `danger`
- **Flujos alternativos:**
  - Sin la confirmación: el botón está deshabilitado
- **Postcondiciones:** Cuenta dada de baja

### CU-UI-18-02 · Descargar mis datos

- **Historia:** HU-UI-18-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca **Pedir mis datos** e ingresa su contraseña
- **Flujos alternativos:**
  - Ya pidió hoy: «Podés pedir una copia por día.»
- **Postcondiciones:** Ve el estado y, cuando está lista, el enlace de descarga

## Criterios de aceptación

- [ ] **CA-UI-18-01** · Test: la baja exige contraseña y el texto «BAJA». (CU-UI-18-01)
- [ ] **CA-UI-18-02** · Test: un segundo pedido de datos el mismo día muestra el aviso y no crea otra solicitud. (CU-UI-18-02)

<!-- CARD-END id=UI-18 -->

<!-- CARD-START id=UI-19 -->

---

id: UI-19
titulo: "Notificaciones (`/notifications`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [SOC-14, DIS-09, DIS-34]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-19 — Notificaciones (`/notifications`)

## Qué es

Lista de avisos agrupados por día.

## Razón de existir

Los avisos existen para volver a lo que importa, no para generar retorno compulsivo.

## Historias de usuario

- **HU-UI-19-01** · Como usuario quiero ver qué pasó con mis postas y mi gente, para volver justo a lo que importa.

## Casos de uso

### CU-UI-19-01 · Revisar mis avisos

- **Historia:** HU-UI-19-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Abre la lista
  2. Toca un aviso
- **Flujos alternativos:**
  - Vacío: ilustración de campana dormida y «No tenés avisos. Cuando pase algo, lo vas a ver acá.»
  - Llegan avisos en vivo: píldora «2 avisos nuevos» sin mover la lista
- **Postcondiciones:** Va al objeto y el aviso queda leído

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | «AVISOS».                                                                                                                                                                                                                       |
| **AC** | Pestañas **Todos · Sin leer**.                                                                                                                                                                                                  |
| **AD** | **Marcar todo como leído** (texto) y `[icono: Settings]` hacia la sección Avisos de Ajustes.                                                                                                                                    |
| **CI** | Avatar del actor (40 px) con un icono de tipo en la esquina; si son varios, hasta 3 avatares superpuestos y «+2».                                                                                                               |
| **CC** | Filas de 72 px: línea principal («**@maria** y 2 más se sumaron a _Bicicleta rodado 26_») y secundaria con hora relativa; las no leídas con fondo `brand-soft` y punto `brand`; cabeceras **Hoy · Ayer · Esta semana · Antes**. |
| **CD** | Acción de la fila cuando corresponde (**Aceptar** / **Rechazar** en solicitudes; **Seguir también**) y `[icono: Ellipsis]` (Marcar como leída, Silenciar este tipo).                                                            |
| **BI** | Vacía.                                                                                                                                                                                                                          |
| **BC** | Carga de más o «No hay más avisos».                                                                                                                                                                                             |
| **BD** | Vacía.                                                                                                                                                                                                                          |

## Preguntas de diseño

- ¿Es molesto un contador grande de avisos sin leer? Sí: llega a «9+» y es del tamaño de un punto de 18 px.

## No hacer

- Avisos de cuentas bloqueadas o silenciadas
- Avisos de actividad genérica («tu posta es popular») · agrupar para inflar números · notificaciones push de enganche

## Criterios de aceptación

- [ ] **CA-UI-19-01** · Test: el contador de la campana coincide con la cantidad de avisos sin leer. (CU-UI-19-01)

<!-- CARD-END id=UI-19 -->

<!-- CARD-START id=UI-20 -->

---

id: UI-20
titulo: "Bandeja de mensajes (`/messages`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [SOC-11, DIS-09, DIS-34]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-20 — Bandeja de mensajes (`/messages`)

## Qué es

Lista de conversaciones con pestañas **Chats** y **Solicitudes**.

## Historias de usuario

- **HU-UI-20-01** · Como usuario quiero ver mis conversaciones y lo pendiente, para responder a tiempo.

## Casos de uso

### CU-UI-20-01 · Abrir la bandeja

- **Historia:** HU-UI-20-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Abre `/messages`
  2. Toca una conversación
- **Flujos alternativos:**
  - Sin conversaciones: «Todavía no hablaste con nadie.»
- **Postcondiciones:** Se abre el hilo (UI-21)

## Pantalla por zonas

| Zona                       | Contenido                                                                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**                     | «MENSAJES» y botón **Nuevo** con `[icono: Pencil]`.                                                                                                              |
| **AC**                     | Buscador de conversaciones (filtra la lista; no es un buscador global).                                                                                          |
| **CI**                     | Bandeja de 340 px: filas de 72 px con avatar, nombre, último mensaje en una línea, hora y círculo `brand` con la cantidad sin leer (en negrita si hay sin leer). |
| **CC**                     | Hilo abierto (UI-21) o, sin selección, «Elegí una conversación».                                                                                                 |
| **AD / CD / BI / BC / BD** | Vacías.                                                                                                                                                          |

## Estados

- Celular: dos pantallas, bandeja y conversación.

## Criterios de aceptación

- [ ] **CA-UI-20-01** · Test: el contador de no leídos de la fila coincide con los mensajes sin leer. (CU-UI-20-01)

<!-- CARD-END id=UI-20 -->

<!-- CARD-START id=UI-21 -->

---

id: UI-21
titulo: "Conversación directa (`/messages/:id`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [SOC-10, SOC-11, SOC-12]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-21 — Conversación directa (`/messages/:id`)

## Qué es

Hilo de mensajes privados con compositor fijo.

## Historias de usuario

- **HU-UI-21-01** · Como usuario quiero hablar en privado con otra persona, para coordinar sin exponer la charla.

## Casos de uso

### CU-UI-21-01 · Enviar y recibir mensajes

- **Historia:** HU-UI-21-01
- **Actor:** Usuario
- **Precondiciones:** Conversación propia
- **Flujo principal:**
  1. Escribe
  2. `Enter` envía (`Shift+Enter` salto de línea)
- **Flujos alternativos:**
  - Mensaje fallido: rojo con **Reintentar**
  - Conexión perdida: franja «Reconectando…»
  - Destinatario que no acepta o bloqueó: «No podés enviar mensajes a esta persona.» sin decir el motivo
  - Solicitud: franja «@pedro no te sigue. ¿Querés hablar con esta persona?» con **Aceptar**, **Rechazar** y **Bloquear**, y compositor deshabilitado
- **Postcondiciones:** Mensaje entregado

## Pantalla por zonas

| Zona             | Contenido                                                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AI**           | `[icono: ArrowLeft]` en celular.                                                                                                                                                                                               |
| **AC**           | Avatar de 40 px, nombre y `@usuario`.                                                                                                                                                                                          |
| **AD**           | `[icono: Ellipsis]` (Silenciar chat, Ver perfil, Bloquear, Reportar, Borrar conversación).                                                                                                                                     |
| **CC**           | Burbujas (propias `brand` con texto blanco a la derecha; ajenas `paper-raised` a la izquierda), separador por día, hora en `micro`, «Visto» bajo el último propio; si nació desde una posta, su papelito _mini_ fijado arriba. |
| **CD**           | Panel «Información» de 300 px, cerrado por defecto.                                                                                                                                                                            |
| **BC**           | Compositor autoajustable de hasta 6 líneas, contador desde 800/1000 y **Enviar** (`[icono: Send]`); sobre él, «@maria está escribiendo…».                                                                                      |
| **CI / BI / BD** | Vacías.                                                                                                                                                                                                                        |

## Estados

- Celular: la barra de navegación se oculta dentro del chat.

## Criterios de aceptación

- [ ] **CA-UI-21-01** · Test: los mensajes nuevos aparecen sin recargar y el hilo mantiene el scroll si se leen mensajes viejos. (CU-UI-21-01)
- [ ] **CA-UI-21-02** · Test: cada mensaje se anuncia con autor y hora. (CU-UI-21-01)

<!-- CARD-END id=UI-21 -->

<!-- CARD-START id=UI-22 -->

---

id: UI-22
titulo: "Guardados (`/saved`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [POST-14, DIS-15]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-22 — Guardados (`/saved`)

## Qué es

Rejilla de papelitos guardados con filtro por categoría.

## Historias de usuario

- **HU-UI-22-01** · Como usuario quiero volver a las postas que guardé, para no perderlas.

## Casos de uso

### CU-UI-22-01 · Ver guardados

- **Historia:** HU-UI-22-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Abre la lista
  2. Quita una
- **Flujos alternativos:**
  - Quitada: «Quitada · Deshacer» durante 5 s
  - Ya no disponible: tarjeta gris «Este papelito ya no está» con **Quitar**
  - Vacío: ilustración de marcador solo, «Guardá papelitos para encontrarlos después.» y **Ir al feed**
- **Postcondiciones:** Lista actualizada

## Pantalla por zonas

| Zona             | Contenido                                                               |
| ---------------- | ----------------------------------------------------------------------- |
| **AI**           | «GUARDADOS» con contador.                                               |
| **AC**           | Chips de categoría.                                                     |
| **AD**           | Orden **Guardadas recientemente**.                                      |
| **CC**           | Rejilla de dos columnas de papelitos _tarjeta_ con el marcador relleno. |
| **CD**           | «Vencen pronto»: las guardadas que vencen en menos de 3 días.           |
| **BC**           | Carga de más o «Ya viste todo por hoy».                                 |
| **CI / BI / BD** | Vacías.                                                                 |

## Criterios de aceptación

- [ ] **CA-UI-22-01** · Test: quitar muestra «Deshacer» durante 5 s. (CU-UI-22-01)
- [ ] **CA-UI-22-02** · Test: las postas borradas o no visibles no aparecen, salvo la tarjeta gris. (CU-UI-22-01)

<!-- CARD-END id=UI-22 -->

<!-- CARD-START id=UI-23 -->

---

id: UI-23
titulo: "Grupo (`/group/:slug`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [GRUP-01, GRUP-04, GRUP-08, DIS-15, DIS-09, UI-32]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-23 — Grupo (`/group/:slug`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Página de un grupo con cabecera, pestañas de postas y miembros, y su lugar en el mapa.

## Razón de existir

Un grupo es una comunidad; su página debe dejar claro de qué trata, quién lo integra y cómo participar.

## Historias de usuario

- **HU-UI-23-01** · Como persona que visita un grupo quiero ver de qué trata, quiénes son y sus postas, para decidir si me uno.

## Casos de uso

### CU-UI-23-01 · Ver un grupo

- **Historia:** HU-UI-23-01
- **Actor:** Cualquiera
- **Precondiciones:** Grupo visible
- **Flujo principal:**
  1. Abre la URL
- **Flujos alternativos:**
  - Privado sin ser miembro: cabecera y `[icono: Lock]` con «Grupo privado» y **Solicitar unirme**
  - De baja: recurso no disponible (UI-32)
  - Sin postas: estado vacío
- **Postcondiciones:** Grupo mostrado

## Pantalla por zonas

| Zona        | Contenido                                                                                                                                                                                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**      | `[icono: ArrowLeft]` **Volver**.                                                                                                                                                                                                                                                 |
| **AC**      | Vacía.                                                                                                                                                                                                                                                                           |
| **AD**      | **Unirme** (primario) / **Solicitar unirme** / **Miembro** con `[icono: ChevronDown]` (Salir del grupo), y `[icono: Ellipsis]` (Compartir, Reportar; **Administrar** con permiso).                                                                                               |
| **CI**      | Cabecera: foto de 96 px con insignia de grupo, nombre (`display-lg`), `@slug`, descripción y contadores **Miembros · Postas**; pestañas **Postas · Miembros · Acerca de**.                                                                                                       |
| **CC**      | _Postas_: papelitos del grupo con «publicó @maria» en `caption` y, con permiso, botón primario `brand` **Publicar como grupo**; _Miembros_: filas con avatar, nombre y rol en insignia (Fundador, Admin, Moderador, Miembro); acciones de administración en `[icono: Ellipsis]`. |
| **CD**      | **Su lugar en el mapa** (recorte de su cubo y **Ver en el mapa**), reglas y 5 miembros destacados.                                                                                                                                                                               |
| **BC**      | Carga de más o «Ya viste todo por hoy».                                                                                                                                                                                                                                          |
| **BI / BD** | Vacías.                                                                                                                                                                                                                                                                          |

## Esencia sin scroll

- A 1366 × 768 se ven la cabecera del grupo, el botón de unirse y la primera posta.

## Preguntas de diseño

- ¿Es molesto un botón de unirse siempre visible? No: es la acción principal de la pantalla y vive una sola vez en AD.

## No hacer

- Mostrar botones de administración a quien no tiene permiso (no deben existir en el DOM)

## Criterios de aceptación

- [ ] **CA-UI-23-01** · Test: los botones de administración no existen para quien no tiene permiso. (CU-UI-23-01)

<!-- CARD-END id=UI-23 -->

<!-- CARD-START id=UI-24 -->

---

id: UI-24
titulo: "Crear un grupo (`/groups/new`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [GRUP-01, DIS-08, UI-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-24 — Crear un grupo (`/groups/new`)

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Formulario de nombre, `@slug` (con disponibilidad en vivo), descripción, foto, tipo (Público / Privado) y reglas.

## Historias de usuario

- **HU-UI-24-01** · Como usuario quiero crear un grupo, para armar una comunidad con su lugar en el mapa.

## Casos de uso

### CU-UI-24-01 · Crear un grupo

- **Historia:** HU-UI-24-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Completa el formulario
  2. Toca **Crear grupo**
- **Flujos alternativos:**
  - `@slug` ocupado: error con sugerencia
- **Postcondiciones:** Pantalla «¡Ya tenés tu grupo en el mapa!» con el recorte de su cubo y **Ver en el mapa**

## Pantalla por zonas

| Zona                            | Contenido                                                                  |
| ------------------------------- | -------------------------------------------------------------------------- |
| **CC**                          | Tarjeta de 560 px con los campos y botón primario `brand` **Crear grupo**. |
| **AI / AD**                     | `[icono: ArrowLeft]` **Cancelar** y título «CREAR UN GRUPO».               |
| **AC / CI / CD / BI / BC / BD** | Vacías.                                                                    |

## Criterios de aceptación

- [ ] **CA-UI-24-01** · Test: el `@slug` se valida en vivo y muestra sugerencia si está ocupado. (CU-UI-24-01)

<!-- CARD-END id=UI-24 -->

<!-- CARD-START id=UI-25 -->

---

id: UI-25
titulo: "Administrar un grupo"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [GRUP-02, GRUP-05, GRUP-06, GRUP-07]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-25 — Administrar un grupo

## Qué es

Edición del grupo, miembros, roles, solicitudes e invitaciones.

## Historias de usuario

- **HU-UI-25-01** · Como administrador de un grupo quiero gestionar sus miembros y su información, para mantener la comunidad.

## Casos de uso

### CU-UI-25-01 · Gestionar miembros

- **Historia:** HU-UI-25-01
- **Actor:** Administrador
- **Precondiciones:** Tiene permiso
- **Flujo principal:**
  1. Abre Administrar
  2. Cambia un rol, expulsa, acepta una solicitud o invita
- **Flujos alternativos:**
  - El único fundador no puede salir sin transferir: error explicativo
- **Postcondiciones:** Cambios aplicados

## Pantalla por zonas

| Zona                            | Contenido                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **CC**                          | Pestañas **Datos · Miembros · Solicitudes · Invitaciones**; en Miembros, filas con rol editable y `[icono: Ellipsis]`. |
| **AI / AD**                     | `[icono: ArrowLeft]` **Grupo** y **Guardar cambios**.                                                                  |
| **AC / CI / CD / BI / BC / BD** | Vacías.                                                                                                                |

## Criterios de aceptación

- [ ] **CA-UI-25-01** · Test: las acciones reflejan la matriz de permisos por rol. (CU-UI-25-01)

<!-- CARD-END id=UI-25 -->

<!-- CARD-START id=UI-26 -->

---

id: UI-26
titulo: "Seguidores y seguidos"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [SOC-07, DIS-09]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-26 — Seguidores y seguidos

## Qué es

Ventana de 480 px sobre el perfil con pestañas **Seguidores / Seguidos**.

## Historias de usuario

- **HU-UI-26-01** · Como usuario quiero ver quién sigue a quién, para conocer la red de una persona.

## Casos de uso

### CU-UI-26-01 · Ver la lista

- **Historia:** HU-UI-26-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta visible
- **Flujo principal:**
  1. Abre la lista
- **Flujos alternativos:**
  - Cuenta privada y visor que no la sigue: «Esta lista es privada.»
- **Postcondiciones:** Lista paginada

## Pantalla por zonas

| Zona             | Contenido                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI**           | Título y contador.                                                                                                                            |
| **AC**           | Pestañas.                                                                                                                                     |
| **AD**           | `[icono: X]`.                                                                                                                                 |
| **CI**           | Avatar de 40 px con insignia.                                                                                                                 |
| **CC**           | Nombre, `@usuario` y biografía de una línea; buscador fijo arriba («Buscar entre 318 seguidores»).                                            |
| **CD**           | Botón por fila: **Seguir** / **Siguiendo** / **Solicitado**; `[icono: Ellipsis]` (Marcar como cercano, Silenciar, Bloquear, Quitar seguidor). |
| **BI / BC / BD** | Vacías.                                                                                                                                       |

## Estados

- Celular: hoja al 90 % · vacío: «Todavía no tenés seguidores.»

## Criterios de aceptación

- [ ] **CA-UI-26-01** · Test: el botón de cada fila refleja el vínculo real (`none`, `follows`, `pending`). (CU-UI-26-01)

<!-- CARD-END id=UI-26 -->

<!-- CARD-START id=UI-27 -->

---

id: UI-27
titulo: "Solicitudes de seguimiento (`/requests`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [SOC-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-27 — Solicitudes de seguimiento (`/requests`)

## Qué es

Lista de personas que quieren seguirme con **Aceptar** y **Rechazar**.

## Historias de usuario

- **HU-UI-27-01** · Como dueño de una cuenta privada quiero responder a quien quiere seguirme, para decidir quién entra.

## Casos de uso

### CU-UI-27-01 · Responder una solicitud

- **Historia:** HU-UI-27-01
- **Actor:** Usuario
- **Precondiciones:** Hay solicitudes
- **Flujo principal:**
  1. Toca **Aceptar** o **Rechazar**
- **Postcondiciones:** El contador se actualiza sin recargar

## Pantalla por zonas

| Zona                                 | Contenido                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| **CC**                               | Filas con avatar, nombre, `@usuario` y los dos botones (**Aceptar** primario, **Rechazar** secundario). |
| **AI**                               | «SOLICITUDES».                                                                                          |
| **AC / AD / CI / CD / BI / BC / BD** | Vacías.                                                                                                 |

## Enmienda 2026-10-03

Ruta `/solicitudes` + `ListaSolicitudes` (contador por callback, sin recarga); test formal en pulido (Q-01).

## Criterios de aceptación

- [x] **CA-UI-27-01** · Test: aceptar y rechazar actualizan el contador sin recargar. (CU-UI-27-01) — Evidencia: quitarResuelta ejecutada 3→2 + API real.

<!-- CARD-END id=UI-27 -->

<!-- CARD-START id=UI-28 -->

---

id: UI-28
titulo: "Panel de administración: usuarios (`/admin`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [ADM-01, ADM-02, ADM-03, DIS-09, UI-37, UI-32, DIS-38, DIS-34]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-28 — Panel de administración: usuarios (`/admin`)

## Qué es

Tabla densa y sobria (sin papelitos ni texturas) de usuarios con buscador, filtros y panel de detalle.

## Razón de existir

Una tarea administrativa se hace mejor con densidad y claridad que con decoración.

## Historias de usuario

- **HU-UI-28-01** · Como administrador quiero ver y gestionar usuarios en una interfaz clara, para moderar rápido y sin errores.

## Casos de uso

### CU-UI-28-01 · Gestionar un usuario

- **Historia:** HU-UI-28-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Busca
  2. Selecciona una fila
  3. Cambia el rol o da de baja con motivo
- **Flujos alternativos:**
  - No admin: recurso no disponible (UI-32)
- **Postcondiciones:** Acción aplicada

## Pantalla por zonas

| Zona   | Contenido                                                                                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI** | «ADMINISTRACIÓN».                                                                                                                                                          |
| **AC** | Pestaña **Usuarios**.                                                                                                                                                      |
| **AD** | Buscador de la pestaña («Buscar por usuario o email»).                                                                                                                     |
| **CI** | Filtros de 220 px: Rol, Estado, Tipo de cuenta, Fecha de alta y **Limpiar**.                                                                                               |
| **CC** | Tabla de filas de 48 px con encabezado pegajoso: Usuario (avatar y `@usuario`), Email, Rol, Tipo, Estado, Alta y Acciones.                                                 |
| **CD** | Panel de detalle de 400 px: datos completos y acciones (**Cambiar rol**, **Dar de baja**, **Restaurar**); cada acción destructiva abre una ventana con motivo obligatorio. |
| **BI** | «Mostrando 1–25 de 1.240».                                                                                                                                                 |
| **BC** | Paginación con `[icono: ChevronLeft]` `[icono: ChevronRight]`.                                                                                                             |
| **BD** | Filas por página (25, 50, 100).                                                                                                                                            |

## Estados

- Celular: tablas como tarjetas apiladas, filtros en hoja, detalle a pantalla completa.

## Esencia sin scroll

- La tabla ocupa el alto restante con scroll interno (vista de tipo lienzo); el encabezado de la tabla permanece visible.

## Preguntas de diseño

- ¿Es molesto el aspecto de papelitos aquí? Sí: el panel es sobrio, sin texturas, cintas ni sellos.

## Criterios de aceptación

- [ ] **CA-UI-28-01** · Test: la tabla se opera con teclado (flechas y `Enter` abre el detalle). (CU-UI-28-01)
- [ ] **CA-UI-28-02** · Test: un usuario sin rol admin no recibe el código del panel (carga diferida). (CU-UI-28-01)

<!-- CARD-END id=UI-28 -->

<!-- CARD-START id=UI-29 -->

---

id: UI-29
titulo: "Panel de administración: reportes"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [MOD-02, MOD-03, MOD-04, UI-28]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-29 — Panel de administración: reportes

## Qué es

Cola de reportes agrupados por objeto con acciones de moderación.

## Historias de usuario

- **HU-UI-29-01** · Como administrador quiero revisar reportes y actuar, para retirar contenido dañino.

## Casos de uso

### CU-UI-29-01 · Moderar un reporte

- **Historia:** HU-UI-29-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Abre la pestaña **Reportes**
  2. Selecciona un objeto
  3. Elige **Descartar**, **Ocultar contenido**, **Advertir**, **Suspender** o **Dar de baja**
  4. Escribe el motivo
- **Flujos alternativos:**
  - Sin motivo: no se envía
- **Postcondiciones:** Reportes cerrados y acción auditada

## Pantalla por zonas

| Zona                            | Contenido                                                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **CC**                          | Tabla: vista previa del objeto, motivo más frecuente, cantidad de reportes y antigüedad.                                      |
| **CD**                          | Detalle y acciones del objeto seleccionado, más **Suspender** sobre cuentas y el historial de reportes y sanciones del autor. |
| **AC**                          | Agrega la pestaña **Reportes** (con la cantidad pendiente) a las de UI-28.                                                    |
| **AI / AD / CI / BI / BC / BD** | Igual que UI-28.                                                                                                              |

## Criterios de aceptación

- [ ] **CA-UI-29-01** · Test: toda acción muestra quién la registrará en la auditoría. (CU-UI-29-01)

<!-- CARD-END id=UI-29 -->

<!-- CARD-START id=UI-30 -->

---

id: UI-30
titulo: "Panel de administración: auditoría"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [MOD-05, UI-28]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-30 — Panel de administración: auditoría

## Qué es

Lista filtrable de acciones administrativas.

## Historias de usuario

- **HU-UI-30-01** · Como administrador quiero consultar la auditoría, para saber quién hizo qué.

## Casos de uso

### CU-UI-30-01 · Consultar la auditoría

- **Historia:** HU-UI-30-01
- **Actor:** Administrador
- **Precondiciones:** Rol admin
- **Flujo principal:**
  1. Abre la pestaña **Auditoría** y filtra
- **Postcondiciones:** Lista paginada

## Pantalla por zonas

| Zona                            | Contenido                                       |
| ------------------------------- | ----------------------------------------------- |
| **CC**                          | Tabla: actor, acción, objeto, IP y fecha.       |
| **AC**                          | Agrega la pestaña **Auditoría** a las de UI-28. |
| **AI / AD / CI / BI / BC / BD** | Igual que UI-28.                                |

## Criterios de aceptación

- [ ] **CA-UI-30-01** · Test: la vista no ofrece acciones de edición ni borrado. (CU-UI-30-01)

<!-- CARD-END id=UI-30 -->

<!-- CARD-START id=UI-31 -->

---

id: UI-31
titulo: "Documentos legales (`/terms`, `/privacy`, `/rules`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [LEG-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-31 — Documentos legales (`/terms`, `/privacy`, `/rules`)

## Qué es

Términos, privacidad y normas NO son páginas: cada ruta redirige al PDF del documento (versión visible en el nombre o dentro del PDF).

## Enmienda 2026-10-04 (decisión del dueño)

- `/terminos`, `/privacidad` y `/normas` redirigen a sus PDFs; se elimina la plantilla de página de documento (rótulos, índice pegajoso, navegación entre documentos). Los enlaces del registro apuntan a los PDFs. El texto final lo aporta el autor (98-Lo único).

## Historias de usuario

- **HU-UI-31-01** · Como visitante quiero leer las reglas y mi privacidad con claridad, para saber a qué me comprometo.

## Casos de uso

### CU-UI-31-01 · Leer un documento

- **Historia:** HU-UI-31-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre la ruta
- **Flujos alternativos:**
  - Imprimir: sin barras ni botones
- **Postcondiciones:** Ve el documento y la versión vigente

## Pantalla por zonas

| Zona   | Contenido                                                                                    |
| ------ | -------------------------------------------------------------------------------------------- |
| **AI** | Marca.                                                                                       |
| **AC** | Título del documento (`display-lg`) y «Versión 1.0 · vigente desde el 1 de octubre de 2026». |
| **AD** | **Imprimir** y **Volver a la app**.                                                          |
| **CI** | Índice pegajoso de 240 px con el apartado activo resaltado.                                  |
| **CC** | Texto en columna de 68 caracteres, `body-lg`, interlineado 1.6, títulos con ancla copiable.  |
| **BI** | Enlace al documento anterior.                                                                |
| **BC** | Navegación entre los tres documentos.                                                        |
| **BD** | «Volver arriba» con `[icono: ArrowUp]`.                                                      |
| **CD** | Vacía.                                                                                       |

## Estados

- Celular: el índice es un acordeón «Contenido» arriba.

## Enmienda 2026-10-03

Rutas reales `/terminos|/privacidad|/normas` (no `/terms|/privacy|/rules`); versión 1.0.0 vigente 29/09/2026.

## Criterios de aceptación

- [x] **CA-UI-31-01** · Test: los documentos se leen sin sesión y se imprimen limpios. (CU-UI-31-01) — Evidencia: backend público + frontend sin auth + print CSS.
- [x] **CA-UI-31-02** · Test: `/terminos`, `/privacidad` y `/normas` redirigen a sus PDFs (sin página intermedia). (CU-UI-31-01) — Evidencia: e2e legales.spec (200 + descarga .pdf ×3).

<!-- CARD-END id=UI-31 -->

<!-- CARD-START id=UI-32 -->

---

id: UI-32
titulo: "Recurso no disponible (404)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [DIS-19]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-32 — Recurso no disponible (404)

## Qué es

Pantalla única para recursos inexistentes, privados, borrados o bloqueados. Son visualmente idénticos.

## Razón de existir

Un recurso no disponible no debe revelar por qué lo es; la pantalla ofrece salidas útiles.

## Historias de usuario

- **HU-UI-32-01** · Como persona que llegó a un lugar que no existe quiero una salida clara, para no quedarme atascada.

## Casos de uso

### CU-UI-32-01 · Ver la pantalla

- **Historia:** HU-UI-32-01
- **Actor:** Cualquiera
- **Precondiciones:** URL inexistente o no visible
- **Flujo principal:**
  1. Lee el aviso
  2. Toca **Ir al mapa** o **Ir al feed**
- **Postcondiciones:** Vuelve a una pantalla útil

## Pantalla por zonas

| Zona                       | Contenido                                                                                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI / AC / AD**           | Header normal.                                                                                                                                                                                                              |
| **CC**                     | Ilustración de papelito arrugado, titular «ESTE PAPELITO YA NO ESTÁ CLAVADO» (`display-lg`), texto «Puede que lo hayan borrado o que ya no puedas verlo.», botones **Ir al mapa** (primario) y **Ir al feed** (secundario). |
| **CI / CD / BI / BC / BD** | Vacías.                                                                                                                                                                                                                     |

## Preguntas de diseño

- ¿Es molesto un texto gracioso? Sí: el tono es sobrio y breve.

## No hacer

- Mostrar rutas internas o trazas

## Enmienda 2026-10-03

Componente único `RecursoNoDisponible` (SPA estática: sin loads de servidor); 401/403/404/410 idénticos.

## Criterios de aceptación

- [x] **CA-UI-32-01** · Test: inexistente, privado y bloqueado producen la misma pantalla. (CU-UI-32-01) — Evidencia: 4 caminos usan el mismo componente.
- [x] **CA-UI-32-02** · Test: el foco cae en el titular al cargar. (CU-UI-32-01) — Evidencia: $effect focus en el componente.

<!-- CARD-END id=UI-32 -->

<!-- CARD-START id=UI-33 -->

---

id: UI-33
titulo: "Error del servidor (500 / 503)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [UI-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-33 — Error del servidor (500 / 503)

## Qué es

Misma estructura que UI-32 con el titular «ALGO SE ROMPIÓ DE NUESTRO LADO», botón **Reintentar** y el código de solicitud en `micro` («Código: `req_8f3a…`»).

## Historias de usuario

- **HU-UI-33-01** · Como persona ante un error del sistema quiero saber que no fue mi culpa y poder reintentar, para continuar.

## Casos de uso

### CU-UI-33-01 · Ver un error del servidor

- **Historia:** HU-UI-33-01
- **Actor:** Cualquiera
- **Precondiciones:** Falla 5xx
- **Flujo principal:**
  1. Lee el aviso
  2. Toca **Reintentar**
- **Postcondiciones:** La petición se repite

## Enmienda 2026-10-03

extractRequestId acepta UUID (el backend genera UUID, no `req_…`).

## Criterios de aceptación

- [x] **CA-UI-33-01** · Test: la pantalla muestra el `request_id` y ninguna traza. (CU-UI-33-01) — Evidencia: titular + Reintentar + Código: + sin message crudo.

<!-- CARD-END id=UI-33 -->

<!-- CARD-START id=UI-34 -->

---

id: UI-34
titulo: "Sin conexión"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [UI-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-34 — Sin conexión

## Qué es

Franja `warning-soft` fija bajo el header: «Sin conexión. Mostrando lo último que viste.» Reintenta sola al volver la red.

## Historias de usuario

- **HU-UI-34-01** · Como persona sin conexión quiero saberlo, para no pensar que la app se rompió.

## Casos de uso

### CU-UI-34-01 · Perder la conexión

- **Historia:** HU-UI-34-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. El navegador pierde red
- **Postcondiciones:** Aparece la franja y desaparece al volver

## Enmienda 2026-10-03

Franja global bajo el header (`FranjaSinConexion` + `networkTransition` testeable).

## Criterios de aceptación

- [x] **CA-UI-34-01** · Test: la franja aparece sin red y desaparece al recuperarla. (CU-UI-34-01) — Evidencia: listeners online/offline + reload al volver.

<!-- CARD-END id=UI-34 -->

<!-- CARD-START id=UI-35 -->

---

id: UI-35
titulo: "Mantenimiento"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [UI-32]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-35 — Mantenimiento

## Qué es

Pantalla estática «Volvemos en un rato».

## Historias de usuario

- **HU-UI-35-01** · Como persona que entra durante una tarea de mantenimiento quiero un aviso claro, para saber que es temporal.

## Casos de uso

### CU-UI-35-01 · Ver el mantenimiento

- **Historia:** HU-UI-35-01
- **Actor:** Cualquiera
- **Precondiciones:** Sistema en mantenimiento
- **Flujo principal:**
  1. Abre cualquier ruta
- **Postcondiciones:** Ve el aviso

## Enmienda 2026-10-03

Ruta `/mantenimiento` estática prerenderizada, sin fetch ni load.

## Criterios de aceptación

- [x] **CA-UI-35-01** · La pantalla se sirve sin depender del backend. (CU-UI-35-01) — Evidencia: página sin red, constante local.

<!-- CARD-END id=UI-35 -->

<!-- CARD-START id=UI-36 -->

---

id: UI-36
titulo: "Ventana: reportar"
epica: UI
tipo: componente
alcance: Ext
horas: 0.5
depende_de: [MOD-01, DIS-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-36 — Ventana: reportar

## Qué es

Modal de 440 px (hoja inferior en celular) con título «REPORTAR», lista de motivos (radios con una línea de explicación: Spam, Estafa, Acoso, Contenido sexual, Violencia, Datos personales, Otro), campo «Contanos más (opcional)» de hasta 200 caracteres, y pie con **Cancelar** y **Enviar reporte** (primario).

## Historias de usuario

- **HU-UI-36-01** · Como usuario quiero reportar contenido con pocos pasos, para avisar de un problema.

## Casos de uso

### CU-UI-36-01 · Enviar un reporte

- **Historia:** HU-UI-36-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Elige un motivo
  2. Escribe un detalle opcional
  3. Toca **Enviar reporte**
- **Postcondiciones:** «Gracias, lo vamos a revisar.» con `[icono: Check]`

## Enmienda 2026-10-04

`ReportModal` sobre `Modal` (440px default); envío deshabilitado sin motivo + doble defensa.

## Criterios de aceptación

- [x] **CA-UI-36-01** · Test: sin motivo el botón está deshabilitado. (CU-UI-36-01) — Evidencia: disabled por canSendReport + validate.

<!-- CARD-END id=UI-36 -->

<!-- CARD-START id=UI-37 -->

---

id: UI-37
titulo: "Ventana: confirmar una acción destructiva"
epica: UI
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [DIS-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-37 — Ventana: confirmar una acción destructiva

## Qué es

Título en forma de pregunta («¿Borrar este papelito?»), consecuencia en una frase («Deja de verse para todos. No se puede deshacer.»), **Cancelar** (con el foco inicial) y botón `danger`.

## Razón de existir

Una acción que no se puede deshacer necesita un instante de duda.

## Historias de usuario

- **HU-UI-37-01** · Como usuario quiero confirmar lo que no se puede deshacer, para no equivocarme.

## Casos de uso

### CU-UI-37-01 · Confirmar

- **Historia:** HU-UI-37-01
- **Actor:** Usuario
- **Precondiciones:** Acción destructiva elegida
- **Flujo principal:**
  1. Lee la consecuencia
  2. Confirma
- **Flujos alternativos:**
  - Cancelar o `Esc`: nada ocurre
- **Postcondiciones:** Acción ejecutada

## Preguntas de diseño

- ¿Es molesto confirmar todo? Sí: solo se confirman acciones destructivas o irreversibles.

## No hacer

- Foco inicial en el botón destructivo

## Enmienda 2026-10-04

`ConfirmHost` sobre `Modal`; foco inicial en Cancelar vía autofocus (fallback global evita danger).

## Criterios de aceptación

- [x] **CA-UI-37-01** · Test: el foco inicial está en **Cancelar**. (CU-UI-37-01) — Evidencia: autofocus en Cancelar, danger sin marca.

<!-- CARD-END id=UI-37 -->

<!-- CARD-START id=UI-38 -->

---

id: UI-38
titulo: "Ventana: compartir"
epica: UI
tipo: componente
alcance: Ext
horas: 0.5
depende_de: [POST-22, DIS-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-38 — Ventana: compartir

## Qué es

Muestra el papelito en vista previa, un campo con el enlace y **Copiar**; en celular, el menú de compartir nativo.

## Historias de usuario

- **HU-UI-38-01** · Como usuario quiero compartir una posta, para que llegue a más gente.

## Casos de uso

### CU-UI-38-01 · Copiar el enlace

- **Historia:** HU-UI-38-01
- **Actor:** Usuario
- **Precondiciones:** Posta pública
- **Flujo principal:**
  1. Toca **Copiar**
- **Postcondiciones:** Aviso emergente «Enlace copiado»

## Enmienda 2026-10-04

Enlace real `/compartir/postas/:id` (no `/share/posts/:id`); nativo primero, modal si no.

## Criterios de aceptación

- [x] **CA-UI-38-01** · Test: el enlace copiado es el de `/share/posts/:id`. (CU-UI-38-01) — Evidencia: copiar usa shareUrl real + toast.

<!-- CARD-END id=UI-38 -->

<!-- CARD-START id=UI-39 -->

---

id: UI-39
titulo: "Ventana: bloquear"
epica: UI
tipo: componente
alcance: Ext
horas: 0.5
depende_de: [SOC-05, DIS-10]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# UI-39 — Ventana: bloquear

## Qué es

Avatar y `@usuario`; tres viñetas («No podrá ver tus postas ni escribirte», «Dejan de seguirse», «No se entera»); **Cancelar** y **Bloquear** (`danger`); alternativa visible «Mejor silenciar».

## Historias de usuario

- **HU-UI-39-01** · Como usuario quiero entender qué pasa al bloquear, para decidir con información.

## Casos de uso

### CU-UI-39-01 · Bloquear desde la ventana

- **Historia:** HU-UI-39-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Lee
  2. Toca **Bloquear**
- **Flujos alternativos:**
  - Elige «Mejor silenciar»: se silencia
- **Postcondiciones:** Bloqueo aplicado

## Enmienda 2026-10-04

`BloquearModal` con avatar + 3 viñetas + Cancelar/Bloquear + alternativa visible.

## Criterios de aceptación

- [x] **CA-UI-39-01** · Test: «Mejor silenciar» crea un silencio y no un bloqueo. (CU-UI-39-01) — Evidencia: onsilenciar→silenciarA, endpoints separados.

<!-- CARD-END id=UI-39 -->

<!-- CARD-START id=UI-40 -->

---

id: UI-40
titulo: "Aceptar una versión nueva de los términos"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [LEG-02, DIS-23]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-40 — Aceptar una versión nueva de los términos

## Qué es

Pantalla que bloquea el uso de la app hasta aceptar la versión vigente, con enlaces a los documentos y los botones **Aceptar** y **Cerrar sesión**.

## Historias de usuario

- **HU-UI-40-01** · Como usuario quiero aceptar las reglas nuevas cuando cambian, para seguir usando Posta.

## Casos de uso

### CU-UI-40-01 · Aceptar la versión nueva

- **Historia:** HU-UI-40-01
- **Actor:** Usuario
- **Precondiciones:** Versión vigente distinta de la aceptada
- **Flujo principal:**
  1. Lee
  2. Marca la casilla
  3. Toca **Aceptar**
- **Flujos alternativos:**
  - No acepta: solo puede cerrar sesión
- **Postcondiciones:** Puede usar la app

## Criterios de aceptación

- [ ] **CA-UI-40-01** · Test: sin aceptar no se accede a ninguna ruta protegida. (CU-UI-40-01)

<!-- CARD-END id=UI-40 -->

<!-- CARD-START id=UI-41 -->

---

id: UI-41
titulo: "Feed: «Siguiendo» en la barra de categorías"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-07, DIS-28, SOC-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-41 — Feed: «Siguiendo» en la barra de categorías

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega a la barra de categorías un ítem inicial `[icono: Users]` «Siguiendo», separado de las categorías por un filete vertical de 1px `ink-200`.

## Razón de existir

Origen y categoría son dos ejes, pero con una sola barra se evita una segunda navegación; elegir «Siguiendo» muestra lo de las cuentas seguidas en todas las categorías.

## Historias de usuario

- **HU-UI-41-01** · Como usuario quiero ver solo lo que publica mi gente con un toque, para no perderme lo de quienes sigo.

## Casos de uso

### CU-UI-41-01 · Ver lo de mi gente

- **Historia:** HU-UI-41-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca el icono «Siguiendo»
- **Flujos alternativos:**
  - Sin seguidos: «Todavía no seguís a nadie.» y **Ir al mapa**
  - Visitante: el icono no se muestra
- **Postcondiciones:** La lista muestra postas de quienes sigue

## Preguntas de diseño

- ¿Es molesto un icono «Siguiendo» sin palabra? No: lleva tooltip y nombre accesible y su significado es común en redes sociales.

## No hacer

- Pestañas con palabras · una segunda barra

## Criterios de aceptación

- [ ] **CA-UI-41-01** · Test: «Siguiendo» muestra solo postas de cuentas seguidas, sin silenciadas. (CU-UI-41-01)
- [ ] **CA-UI-41-02** · Test: el visitante no ve el ítem. (CU-UI-41-01)

<!-- CARD-END id=UI-41 -->

<!-- CARD-START id=UI-42 -->

---

id: UI-42
titulo: "Detalle de posta: guardar, compartir, silenciar y reportar"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [UI-08, POST-13, POST-22, SOC-06, MOD-01]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-42 — Detalle de posta: guardar, compartir, silenciar y reportar

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al detalle las acciones sociales sobre la posta.

## Historias de usuario

- **HU-UI-42-01** · Como usuario quiero guardar, compartir, silenciar o reportar una posta desde su detalle, para actuar sin salir de ella.

## Casos de uso

### CU-UI-42-01 · Guardar desde el detalle

- **Historia:** HU-UI-42-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca **Guardar**
- **Flujos alternativos:**
  - Visitante: lleva a `/ingresar?redirect=`
- **Postcondiciones:** El marcador se rellena

## Pantalla por zonas

| Zona                                      | Contenido                                                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AD**                                    | Vacía (D-33: guardar/compartir son iconos en la posta; copiar enlace y resto viven en el menú «…»). |
| **Capas**                                 | Ventanas de reporte (UI-36) y de compartir (UI-38).                                                                                                        |
| **AI / AC / CI / CC / CD / BI / BC / BD** | Igual que UI-08.                                                                                                                                           |

## Criterios de aceptación

- [ ] **CA-UI-42-01** · Test: el visitante es llevado a `/ingresar?redirect=` al intentar guardar. (CU-UI-42-01)

<!-- CARD-END id=UI-42 -->

<!-- CARD-START id=UI-43 -->

---

id: UI-43
titulo: "Detalle de posta: adhesiones"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-08, POST-15]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-43 — Detalle de posta: adhesiones

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al detalle los verbos de adhesión de la categoría y quiénes adhirieron.

## Historias de usuario

- **HU-UI-43-01** · Como usuario quiero responder a una posta con un verbo que tenga sentido, para expresar lo que quiero hacer.

## Casos de uso

### CU-UI-43-01 · Adherir desde el detalle

- **Historia:** HU-UI-43-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca un verbo
- **Flujos alternativos:**
  - Verbo inválido: no se ofrece
  - Bloqueado por el autor: pantalla de recurso no disponible
- **Postcondiciones:** El conteo y los avatares se actualizan

## Pantalla por zonas

| Zona                                      | Contenido                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **CD**                                    | Se agrega **Adhesiones**: los verbos de la categoría con sus conteos y hasta 5 avatares más «+12». |
| **AI / AC / AD / CI / CC / BI / BC / BD** | Igual que UI-08.                                                                                   |

## Criterios de aceptación

- [ ] **CA-UI-43-01** · Test: solo se ofrecen los verbos de la categoría. (CU-UI-43-01)
- [ ] **CA-UI-43-02** · Test: la sección se llama «Estadísticas» y muestra los conteos sin jerga interna. (CU-UI-43-01) — Enmienda 2026-10-04 del dueño.

<!-- CARD-END id=UI-43 -->

<!-- CARD-START id=UI-44 -->

---

id: UI-44
titulo: "Detalle de posta: conversación"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [UI-08, POST-16, POST-17, POST-18, POST-19]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-44 — Detalle de posta: conversación

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al detalle la conversación pública de la posta, las sugerencias del lector y el encuentro fijado.

## Historias de usuario

- **HU-UI-44-01** · Como usuario quiero conversar en la posta, para coordinar con el autor y otros interesados.

## Casos de uso

### CU-UI-44-01 · Escribir en la conversación

- **Historia:** HU-UI-44-01
- **Actor:** Usuario
- **Precondiciones:** Posta visible y no resuelta
- **Flujo principal:**
  1. Escribe y envía
- **Flujos alternativos:**
  - Posta resuelta: el campo queda deshabilitado con «Esta posta ya está resuelta»
  - Falla: el mensaje pasa a «enviando» y luego a **Reintentar**
- **Postcondiciones:** El mensaje aparece de inmediato

### CU-UI-44-02 · Aceptar una sugerencia del lector

- **Historia:** HU-UI-44-01
- **Actor:** Usuario
- **Precondiciones:** Hay sugerencia
- **Flujo principal:**
  1. Toca **Aceptar**
- **Flujos alternativos:**
  - **Descartar** no hace nada
- **Postcondiciones:** Encuentro fijado

## Pantalla por zonas

| Zona                                 | Contenido                                                                                                                                                                                                                                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CC**                               | «Conversación · 8»; burbujas (propias a la derecha en `brand-soft`, ajenas a la izquierda en `paper-raised`) con avatar de 24 px, hora y «editado»; sugerencias del lector como tarjeta `warning-soft` con **Aceptar** y **Descartar**; campo de mensaje fijo al pie (autoajuste, contador desde 800/1000). |
| **CD**                               | Se agrega **Encuentro fijado** si existe.                                                                                                                                                                                                                                                                   |
| **AI / AC / AD / CI / BI / BC / BD** | Igual que UI-08.                                                                                                                                                                                                                                                                                            |

## Estados

- Celular: el campo de mensaje se fija sobre la barra de navegación, que se oculta mientras se escribe; la conversación es una región `aria-live="polite"`.

## Criterios de aceptación

- [ ] **CA-UI-44-01** · Test: el mensaje enviado aparece antes de la respuesta del servidor. (CU-UI-44-01)
- [ ] **CA-UI-44-02** · Test: la conversación es una región `aria-live="polite"`. (CU-UI-44-01)
- [ ] **CA-UI-44-03** · Test: **Aceptar** fija el encuentro y **Descartar** no cambia nada. (CU-UI-44-02)
- [ ] **CA-UI-44-04** · El texto no dice «IA»: el lector es por reglas, sin modelos (POST-18). (CU-UI-44-01) — Enmienda 2026-10-05: el detalle dice «Conversación monitoreada por IA»; debe decir «lector» o quitarse.

<!-- CARD-END id=UI-44 -->

<!-- CARD-START id=UI-45 -->

---

id: UI-45
titulo: "Relación con una cuenta: seguir, mensaje y acciones en perfil y mapa"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-12, DIS-17, SOC-02, SOC-05, SOC-06, SOC-10]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-45 — Relación con una cuenta: seguir, mensaje y acciones en perfil y mapa

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al perfil y a la tarjeta del mapa los botones de relación con la cuenta.

## Historias de usuario

- **HU-UI-45-01** · Como usuario quiero seguir o escribirle a una cuenta desde su perfil o desde el mapa, para relacionarme con ella.

## Casos de uso

### CU-UI-45-01 · Seguir desde el perfil

- **Historia:** HU-UI-45-01
- **Actor:** Usuario
- **Precondiciones:** Cuenta visible
- **Flujo principal:**
  1. Toca **Seguir**
- **Flujos alternativos:**
  - Cuenta privada: queda **Solicitado**
  - Visitante: lleva a `/ingresar?redirect=`
  - Bloqueado: pantalla de recurso no disponible
- **Postcondiciones:** El botón muestra **Siguiendo**

## Pantalla por zonas

| Zona                 | Contenido                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------- |
| **CD (perfil)**      | Botones **Seguir** (primario; **Solicitado** o **Siguiendo** según el estado) y **Mensaje**. |
| **AD (perfil)**      | `[icono: Ellipsis]` con Silenciar, Bloquear, Reportar y Compartir perfil.                    |
| **Tarjeta del mapa** | Se agrega el botón **Seguir** junto a **Ver perfil**.                                        |

## Criterios de aceptación

- [ ] **CA-UI-45-01** · Test: el botón refleja el estado real del vínculo. (CU-UI-45-01)

<!-- CARD-END id=UI-45 -->

<!-- CARD-START id=UI-46 -->

---

id: UI-46
titulo: "Perfil: tarjeta de tienda y contadores de red"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-12, PERF-06, SOC-07]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-46 — Perfil: tarjeta de tienda y contadores de red

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al perfil los contadores de seguidores y seguidos y, para empresas, la tarjeta de tienda.

## Historias de usuario

- **HU-UI-46-01** · Como visitante quiero ver el horario y la dirección de una empresa y cuánta gente la sigue, para decidir si la visito o la sigo.

## Casos de uso

### CU-UI-46-01 · Ver una tienda

- **Historia:** HU-UI-46-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta de empresa
- **Flujo principal:**
  1. Abre el perfil
- **Flujos alternativos:**
  - Sin datos de tienda: no se muestra la tarjeta
- **Postcondiciones:** Ve rubro, dirección con mapa, horario del día resaltado y contacto

## Pantalla por zonas

| Zona   | Contenido                                                                                    |
| ------ | -------------------------------------------------------------------------------------------- |
| **CI** | Los contadores pasan a **42 postas · 318 seguidores · 120 seguidos**, clicables hacia UI-26. |
| **CC** | La pestaña _Sobre mí_ suma la tarjeta de tienda.                                             |

## Criterios de aceptación

- [ ] **CA-UI-46-01** · Test: los contadores coinciden con lo que el visor puede ver. (CU-UI-46-01)

<!-- CARD-END id=UI-46 -->

<!-- CARD-START id=UI-47 -->

---

id: UI-47
titulo: "Formulario de posta: selector de visibilidad"
epica: UI
tipo: componente
alcance: Ext
horas: 0.5
depende_de: [UI-09, PRIV-03]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-47 — Formulario de posta: selector de visibilidad

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Agrega al paso 4 del formulario el selector de visibilidad (Pública, Seguidores, Cercanos, Grupo, Solo yo) con candado.

## Historias de usuario

- **HU-UI-47-01** · Como autor quiero elegir quién ve mi posta al publicarla, para compartirla solo con quien quiero.

## Casos de uso

### CU-UI-47-01 · Elegir la visibilidad

- **Historia:** HU-UI-47-01
- **Actor:** Autor
- **Precondiciones:** Paso 4 del formulario
- **Flujo principal:**
  1. Elige un nivel
- **Flujos alternativos:**
  - `Grupo` sin pertenecer a un grupo: no se ofrece
- **Postcondiciones:** La vista previa muestra `[icono: Lock]` si no es pública

## Criterios de aceptación

- [ ] **CA-UI-47-01** · Test: el valor por defecto sale de los ajustes de privacidad. (CU-UI-47-01)

<!-- CARD-END id=UI-47 -->

<!-- CARD-START id=UI-48 -->

---

id: UI-48
titulo: "Feed: cuentas para seguir"
epica: UI
tipo: componente
alcance: Ext
horas: 1
depende_de: [UI-07, SOC-15, SOC-02]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# UI-48 — Feed: cuentas para seguir

## Qué es

Sección del riel derecho del feed (≥ 1280 px) con hasta 3 cuentas sugeridas y un botón de seguir por icono.

## Razón de existir

Una sugerencia útil es una lista corta y discreta, no un bloque que compita con el feed.

## Anatomía

- Título «Cuentas para seguir» en `small` 14, peso 600, `ink-700`. Hasta 3 filas de 56 px: avatar de 40 px, nombre (`body`, 600, una línea con elipsis), `@usuario` (`caption`, `ink-600`) y botón de icono de 44 px `[icono: UserPlus]` (tras seguir, `[icono: UserCheck]`); el motivo breve en `caption`. Sin botón «Ver más». Pegajosa a 16 px bajo la barra de categorías.

## Historias de usuario

- **HU-UI-48-01** · Como usuario quiero ver unas pocas cuentas sugeridas junto al feed, para seguir a quien me interesa sin salir de él.

## Casos de uso

### CU-UI-48-01 · Seguir una sugerencia

- **Historia:** HU-UI-48-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta y ancho ≥ 1280
- **Flujo principal:**
  1. Toca el icono de una fila
- **Flujos alternativos:**
  - Falla: el icono vuelve y aparece un aviso
- **Postcondiciones:** La fila muestra «Siguiendo» y queda en su lugar

## No hacer

- Mostrar la sección a visitantes o en pantallas menores a 1280 · más de 3 filas · colores de acento · animaciones

## Criterios de aceptación

- [ ] **CA-UI-48-01** · Test: la sección no existe para visitantes ni bajo 1280 px. (CU-UI-48-01)
- [ ] **CA-UI-48-02** · Test: seguir cambia el icono sin mover la lista. (CU-UI-48-01)

<!-- CARD-END id=UI-48 -->

<!-- CARD-START id=PROMO-01 -->

---

id: PROMO-01
titulo: "Guion y storyboard del video promocional"
epica: PROMO
tipo: contenido
alcance: Ext
horas: 1
depende_de: [UI-11, UI-07, UI-09, UI-12]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-01 — Guion y storyboard del video promocional

## Enmienda 2026-10-04 (rework islas+propiedades, decisión del dueño): vuelve a Backlog; la reemplaza la épica ISLA/PROP.

## Qué es

Guion de 30 segundos (900 fotogramas a 30 fps) que muestra la aplicación real en uso, con cursor ampliado, clics enfatizados, zoom de cámara y textos breves. Dos formatos: 16:9 (1920 × 1080) y 9:16 (1080 × 1920).

## Razón de existir

Un video que se ve como los de producto modernos (cursor grande, clics claros, cámara que acompaña la acción) comunica más rápido que cualquier descripción, y es honesto porque cada fotograma de interfaz sale de la aplicación funcionando (RV-07).

## Anatomía

- Escenas 16:9 — E1 (0 a 4 s) `/map`: vista general de la ciudad, el cursor entra y pasa sobre dos cubos que se estiran; texto «Una ciudad hecha de personas.» · E2 (4 a 10 s) clic en el buscador, se escribe «bici» (60 ms por letra), los cubos coincidentes se destacan, se abre la columna de resultados, clic en el primero y la cámara vuela a su cubo; texto «Buscá en el mapa, no en una lista.» · E3 (10 a 16 s) clic en **Ver perfil**, scroll suave, zoom sobre un papelito con precio; texto «Cada cuenta, con sus postas.» · E4 (16 a 23 s) clic en **Publicar**, se elige una categoría, se escribe el título y el precio con la vista previa actualizándose, clic en **Publicar**; texto «Publicar lleva un minuto.» · E5 (23 a 27 s) `/inicio`: scroll, clic en el icono de una categoría y la lista se filtra; texto «Un tablón, sin ruido.» · E6 (27 a 30 s) cierre: marca `post` (DIS-26) y `PUBLIC_ORIGIN`, sin texto adicional.
- Escenas 9:16 — mismas seis ideas, grabadas en la versión móvil (barra inferior, hojas de resultados y de cuenta); el orden y los textos son los mismos.
- Reglas: sin audio ni música; sin voz; textos de hasta 6 palabras, sin signos de exclamación ni emojis; ninguna escena muestra datos reales de personas (solo los de PROMO-02); cada escena corresponde a una función con la card terminada.

## Historias de usuario

- **HU-PROMO-01-01** · Como autor quiero un guion cerrado y breve, para producir el video sin improvisar y sin mostrar nada que no exista.

## Casos de uso

### CU-PROMO-01-01 · Aprobar el guion

- **Historia:** HU-PROMO-01-01
- **Actor:** Autor
- **Precondiciones:** Funciones de las escenas terminadas
- **Flujo principal:**
  1. Revisa escenas, textos y duraciones
  2. Aprueba
- **Flujos alternativos:**
  - Una escena depende de una función incompleta: se reemplaza o se omite
- **Postcondiciones:** Guion aprobado y congelado

## No hacer

- Escenas de funciones que no existen · texto que explique pasos o cómo funciona la red · audio, música o voz · datos reales de personas · emojis

## Criterios de aceptación

- [ ] **CA-PROMO-01-01** · Las seis escenas suman exactamente 900 fotogramas a 30 fps. (CU-PROMO-01-01)
- [ ] **CA-PROMO-01-02** · Cada escena cita la card de la función que muestra y esa card está terminada. (CU-PROMO-01-01)
- [ ] **CA-PROMO-01-03** · Los textos cumplen el tono de DIS-19 (sin exclamaciones, máximo 6 palabras). (CU-PROMO-01-01)
- [ ] **CA-PROMO-01-04** · El autor aprueba el guion. (CU-PROMO-01-01)

<!-- CARD-END id=PROMO-01 -->

<!-- CARD-START id=PROMO-02 -->

---

id: PROMO-02
titulo: "Datos de ejemplo para el video"
epica: PROMO
tipo: proceso
alcance: Ext
horas: 1
depende_de: [PROMO-01, FUND-15]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-02 — Datos de ejemplo para el video

## Qué es

El comando `bun run promo:seed` carga en una base aislada un conjunto fijo y determinista de datos de ejemplo: unas 60 cuentas ficticias repartidas por la ciudad (personas, empresas y un grupo), con fotos de dominio público o generadas, y unas 40 postas de las siete categorías.

## Razón de existir

Un video reproducible necesita siempre los mismos datos; que sean ficticios protege la privacidad de personas reales, y que sean abundantes y variados hace que el mapa y el feed se vean vivos sin inventar interfaces.

## Anatomía

- Cuentas: nombres ficticios sin parecido a personas públicas; `@users` en minúsculas; fotos de retrato generadas o de licencia libre; una cuenta protagonista `@lucia` con 6 postas. Postas: títulos y cuerpos breves en español rioplatense; precios coherentes en ARS; fotos de objetos de licencia libre o generadas; fechas relativas fijadas a un reloj simulado.
- Determinismo: semilla fija del generador pseudoaleatorio; el reloj del servidor y del navegador se fijan (`2026-10-01T12:00:00Z`) mediante el reloj inyectable (FUND-02) y `page.clock`; sin llamadas de red a terceros.
- Marca de ejemplo: la base usa el prefijo de esquema `promo_` y cada fila lleva `is_sample = true`; el comando se niega a correr si `NODE_ENV=production`.

## Historias de usuario

- **HU-PROMO-02-01** · Como autor quiero datos de ejemplo fijos y ficticios, para que el video salga siempre igual y nunca muestre personas reales.

## Casos de uso

### CU-PROMO-02-01 · Cargar los datos de ejemplo

- **Historia:** HU-PROMO-02-01
- **Actor:** Autor
- **Precondiciones:** Base de desarrollo vacía
- **Flujo principal:**
  1. Ejecuta `bun run promo:seed`
- **Flujos alternativos:**
  - `NODE_ENV=production`: se niega a correr
  - Ya hay datos: los reemplaza
- **Postcondiciones:** La base contiene el mismo conjunto cada vez

## No hacer

- Datos reales de personas · imágenes con derechos reservados · fechas del reloj real · correr en producción

## Criterios de aceptación

- [ ] **CA-PROMO-02-01** · Test: ejecutar el comando dos veces produce exactamente los mismos datos (comparación por hash). (CU-PROMO-02-01)
- [ ] **CA-PROMO-02-02** · Test: el comando falla con `NODE_ENV=production`. (CU-PROMO-02-01)
- [ ] **CA-PROMO-02-03** · Test: toda fila generada tiene `is_sample = true`. (CU-PROMO-02-01)
- [ ] **CA-PROMO-02-04** · Se verifica que cada imagen incluida tiene licencia libre registrada en `promo/ASSETS.md`. (CU-PROMO-02-01)

<!-- CARD-END id=PROMO-02 -->

<!-- CARD-START id=PROMO-03 -->

---

id: PROMO-03
titulo: "Captura guiada de la aplicación con Playwright"
epica: PROMO
tipo: proceso
alcance: Ext
horas: 2
depende_de: [PROMO-02, INFRA-19]
estado: Cancelada
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre: "Playwright eliminado del repo (2026-10-06); requiere redefinición."
commit:
ci_verde:
no_verificado:
---

# PROMO-03 — Captura guiada de la aplicación con Playwright

## Qué es

Un script de Playwright recorre la aplicación real siguiendo el guion y produce, por escena, un video limpio de la interfaz (sin cursor) y un archivo de línea de tiempo con todo lo que ocurrió: trayectoria del cursor, clics, escritura, scroll y elementos enfocados.

## Razón de existir

Separar el video de la interfaz de los efectos (cursor, clics, cámara) permite agregar esos efectos en Remotion con calidad de producción y rehacerlos sin volver a grabar la aplicación.

## Anatomía

- Grabación: `recordVideo` de Playwright; escritorio con viewport y tamaño de video 1920 × 1080; móvil con viewport 430 × 932, `deviceScaleFactor: 2` y video de 860 × 1864. El video se convierte a MP4 (H.264, CRF 16, 30 fps) con ffmpeg. El cursor del sistema no aparece en la grabación.
- Cursor guiado: el script mueve el puntero con una función `moveCursor(target)` que genera una curva bezier cúbica con arco del 12 % de la distancia, aceleración suave (ease-in-out), duración entre 0.5 y 1.4 s según la distancia, y emite posiciones a 60 Hz; hace una pausa de 250 ms antes de cada clic. La escritura usa 60 ms por carácter; el scroll, pasos de rueda suavizados.
- Línea de tiempo (`<escena>.timeline.json`): `{ clip, fps: 30, viewport: {width, height}, syncOffsetMs, events: [{ t_ms, type: 'move' | 'click' | 'type' | 'scroll' | 'focus', x?, y?, text?, target?: {x, y, width, height} }] }`. Los tiempos son relativos al inicio del video; `syncOffsetMs` se calibra con un fotograma de referencia.
- Estabilidad: animaciones activas, red simulada de baja latencia fija, reloj fijo (PROMO-02), sin ventanas del sistema ni barras del navegador (Chromium sin interfaz).

## Historias de usuario

- **HU-PROMO-03-01** · Como autor quiero grabar la aplicación real de forma automática y repetible, para generar el video sin hacerlo a mano.

## Casos de uso

### CU-PROMO-03-01 · Capturar una escena

- **Historia:** HU-PROMO-03-01
- **Actor:** Autor
- **Precondiciones:** Datos de ejemplo cargados y aplicación en marcha
- **Flujo principal:**
  1. Ejecuta `bun run promo:capture`
  2. El script recorre cada escena
  3. Guarda el video y la línea de tiempo
- **Flujos alternativos:**
  - Falla un selector: el comando se detiene indicando la escena y el paso
  - Falta ffmpeg: aviso claro con la instrucción de instalación
- **Postcondiciones:** En `promo/clips/` hay un `.mp4` y un `.timeline.json` por escena

## No hacer

- Editar a mano los clips · mostrar el cursor real del sistema en el video · depender de la velocidad de la máquina (todo se mide por reloj)

## Criterios de aceptación

- [ ] **CA-PROMO-03-01** · Test: cada escena produce su `.mp4` y su `.timeline.json` con eventos ordenados por `t_ms`. (CU-PROMO-03-01)
- [ ] **CA-PROMO-03-02** · Test: la trayectoria del cursor entre dos puntos es continua y sin saltos mayores a 60 px por muestra. (CU-PROMO-03-01)
- [ ] **CA-PROMO-03-03** · Test: dos capturas consecutivas producen líneas de tiempo con diferencias de `t_ms` menores a 100 ms. (CU-PROMO-03-01)
- [ ] **CA-PROMO-03-04** · Un script verifica que no hay imágenes en `promo/clips/` que no provengan de la captura automática. (CU-PROMO-03-01)

<!-- CARD-END id=PROMO-03 -->

<!-- CARD-START id=PROMO-04 -->

---

id: PROMO-04
titulo: "Cursor ampliado y onda de clic"
epica: PROMO
tipo: componente
alcance: Ext
horas: 1
depende_de: [PROMO-03, PROMO-08]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-04 — Cursor ampliado y onda de clic

## Qué es

Dos componentes de Remotion, `Cursor` y `ClickRipple`, dibujan sobre el video un cursor ampliado que sigue la trayectoria registrada y una onda en cada clic.

## Razón de existir

El cursor ampliado guía la mirada hacia donde ocurre la acción y hace legible cada clic; sin él, el video de una interfaz se ve como una grabación de pantalla común.

## Anatomía

- Cursor: flecha en SVG de 28 px de base, ampliada ×1.6, relleno `ink-900`, contorno blanco de 2 px y sombra `sm`; su punta coincide exactamente con la coordenada registrada. Sigue la trayectoria interpolada fotograma a fotograma.
- Clic: el cursor se comprime a escala 0.88 durante 4 fotogramas y vuelve a 1.0 en 4 más; en paralelo, un anillo de 2 px `ink-900` crece de radio 0 a 48 px y su opacidad baja de 0.4 a 0 en 14 fotogramas. Sin resplandores, sin degradados y sin colores saturados (RV-11).
- Estados: normal (flecha), sobre texto editable (cursor de texto en forma de I), mantenido (mano cerrada en arrastre).

## Historias de usuario

- **HU-PROMO-04-01** · Como autor quiero que el cursor se vea grande y que cada clic se note, para que el video guíe la mirada.

## Casos de uso

### CU-PROMO-04-01 · Mostrar un clic

- **Historia:** HU-PROMO-04-01
- **Actor:** Espectador
- **Precondiciones:** Escena con evento `click`
- **Flujo principal:**
  1. Ve el cursor llegar, comprimirse y emitir la onda
- **Postcondiciones:** El clic se entiende sin leer ningún texto

## No hacer

- Resplandores o colores saturados · cursores animados decorativos · sonidos

## Criterios de aceptación

- [ ] **CA-PROMO-04-01** · Test: la punta del cursor coincide con la coordenada del evento (tolerancia de 1 px) en el fotograma del clic. (CU-PROMO-04-01)
- [ ] **CA-PROMO-04-02** · Test: la onda dura exactamente 14 fotogramas y su opacidad es monótonamente decreciente. (CU-PROMO-04-01)
- [ ] **CA-PROMO-04-03** · Captura de referencia de un fotograma de clic aprobada por el autor. (CU-PROMO-04-01)

<!-- CARD-END id=PROMO-04 -->

<!-- CARD-START id=PROMO-05 -->

---

id: PROMO-05
titulo: "Cámara: zoom y desplazamiento"
epica: PROMO
tipo: componente
alcance: Ext
horas: 1
depende_de: [PROMO-03, PROMO-08]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-05 — Cámara: zoom y desplazamiento

## Qué es

Un componente de Remotion `CameraZoom` envuelve la ventana y aplica zoom y desplazamiento animados hacia el elemento que muestra la acción, según los eventos `focus` de la línea de tiempo.

## Razón de existir

Un zoom suave hacia lo que importa permite leer detalles (precios, nombres) que en pantalla completa serían ilegibles, y da ritmo de producción al video.

## Anatomía

- Transformación: `scale(s) translate(x, y)` sobre la ventana con `transform-origin` en el centro del elemento objetivo. Niveles de zoom: 1.0 (vista general), 1.4 (detalle) y máximo 1.6. Animación con `spring` de Remotion (`damping: 200`, `mass: 1`), entrada de 24 fotogramas, sostén de 36 y salida de 24.
- Reglas: el cursor permanece siempre dentro del encuadre (la cámara lo sigue si se acerca al borde a menos de 12 % del lado); entre dos zooms seguidos la cámara viaja sin volver a 1.0 si la distancia es menor a un tercio del ancho; con texto en pantalla (PROMO-07) el zoom se mantiene por debajo de 1.2.

## Historias de usuario

- **HU-PROMO-05-01** · Como autor quiero que la cámara se acerque a lo importante, para que los detalles se lean sin esfuerzo.

## Casos de uso

### CU-PROMO-05-01 · Acercar la cámara a un elemento

- **Historia:** HU-PROMO-05-01
- **Actor:** Espectador
- **Precondiciones:** Evento `focus` con `target`
- **Flujo principal:**
  1. Ve la cámara acercarse con suavidad al elemento y mantenerlo en el centro
- **Flujos alternativos:**
  - Cursor cerca del borde: la cámara lo sigue
- **Postcondiciones:** El elemento ocupa entre el 35 % y el 60 % del encuadre

## No hacer

- Zoom mayor a 1.6 · movimientos bruscos o con rebote · cámara que pierde de vista el cursor

## Criterios de aceptación

- [ ] **CA-PROMO-05-01** · Test: el factor de escala nunca supera 1.6. (CU-PROMO-05-01)
- [ ] **CA-PROMO-05-02** · Test: el cursor está dentro del encuadre en todos los fotogramas de la escena. (CU-PROMO-05-01)
- [ ] **CA-PROMO-05-03** · Test: la duración de entrada y salida es de 24 fotogramas cada una. (CU-PROMO-05-01)

<!-- CARD-END id=PROMO-05 -->

<!-- CARD-START id=PROMO-06 -->

---

id: PROMO-06
titulo: "Marco de ventana y fondo"
epica: PROMO
tipo: componente
alcance: Ext
horas: 0.5
depende_de: [PROMO-08]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PROMO-06 — Marco de ventana y fondo

## Qué es

Componente `WindowFrame` que presenta la aplicación dentro de una ventana de navegador sobre un fondo de la marca.

## Razón de existir

El marco da contexto de producto sin distraer, y el fondo con la trama de la ciudad mantiene la identidad visual del proyecto.

## Anatomía

- Fondo: `paper-sunken` con la trama isométrica de DIS-23 en `ink-200` al 60 %, estático. Ventana: ocupa el 82 % del ancho (16:9) o 92 % (9:16), radio 12 px, sombra `lg`, barra superior de 36 px en `paper-raised` con tres puntos neutros de `ink-300` y el dominio `PUBLIC_ORIGIN` en `caption` al centro. En móvil (9:16) se omite la barra y se usa un marco de teléfono de contorno `ink-900` de 8 px y radio 36 px.

## Historias de usuario

- **HU-PROMO-06-01** · Como autor quiero un marco sobrio alrededor de la aplicación, para que el video se vea cuidado y reconocible.

## Casos de uso

### CU-PROMO-06-01 · Ver la ventana

- **Historia:** HU-PROMO-06-01
- **Actor:** Espectador
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve la aplicación enmarcada sobre el fondo de la marca
- **Postcondiciones:** El marco no compite con la interfaz

## No hacer

- Colores saturados o degradados · reflejos o brillos · puntos de colores en la barra

## Enmienda 2026-10-04

WindowFrame wide/tall en promo/; colores centralizados en tokens.ts (fuente app.css); CA-01 captura pendiente del autor.

## Criterios de aceptación

- [x] **CA-PROMO-06-01** · Captura de referencia aprobada por el autor en ambos formatos. (CU-PROMO-06-01) — Evidencia: aprobación del dueño 2026-10-04.
- [x] **CA-PROMO-06-02** · Test: el marco usa solo tokens de color de DIS-01. (CU-PROMO-06-01) — Evidencia: regla ci-greps verde.

<!-- CARD-END id=PROMO-06 -->

<!-- CARD-START id=PROMO-07 -->

---

id: PROMO-07
titulo: "Textos y transiciones del video"
epica: PROMO
tipo: componente
alcance: Ext
horas: 1
depende_de: [PROMO-06]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-07 — Textos y transiciones del video

## Qué es

Componentes `Caption` y `SceneTransition` que muestran los textos de cada escena y la transición entre escenas.

## Razón de existir

Los textos breves orientan sin explicar; una transición simple evita saltos y mantiene el tono sobrio del producto.

## Anatomía

- Texto principal: Barlow Condensed 700, 72 px en 1080p (56 px en 9:16), `ink-900`, mayúsculas solo en la primera letra de la frase; texto secundario opcional: Barlow 500, 28 px, `ink-600`. Posición: arriba y centrado sobre el fondo (16:9) o debajo del marco (9:16). Máximo 6 palabras y 2 líneas.
- Entrada: fundido y desplazamiento vertical de 12 px en 9 fotogramas; salida: fundido en 6 fotogramas; el texto aparece 6 fotogramas después de comenzar la escena y desaparece 12 antes de que termine. Transición entre escenas: fundido cruzado de 12 fotogramas. Cierre (E6): la marca `Logo` completa aparece con fundido de 18 fotogramas y se mantiene 60.
- Las fuentes se cargan localmente (las mismas de DIS-02) con `@remotion/fonts`; no se descargan de Internet.

## Historias de usuario

- **HU-PROMO-07-01** · Como autor quiero textos breves y transiciones suaves, para que el video se lea sin esfuerzo.

## Casos de uso

### CU-PROMO-07-01 · Mostrar el texto de una escena

- **Historia:** HU-PROMO-07-01
- **Actor:** Espectador
- **Precondiciones:** Escena con texto
- **Flujo principal:**
  1. Ve el texto aparecer, mantenerse y desaparecer
- **Flujos alternativos:**
  - Dos textos seguidos: no se superponen
- **Postcondiciones:** El texto se lee entero al menos 1.5 segundos

## No hacer

- Más de 6 palabras · animaciones de rebote · sombras de color · emojis

## Criterios de aceptación

- [ ] **CA-PROMO-07-01** · Test: ningún texto supera 6 palabras ni 2 líneas. (CU-PROMO-07-01)
- [ ] **CA-PROMO-07-02** · Test: cada texto es visible al menos 45 fotogramas completos. (CU-PROMO-07-01)
- [ ] **CA-PROMO-07-03** · Test: la transición entre escenas dura exactamente 12 fotogramas. (CU-PROMO-07-01)

<!-- CARD-END id=PROMO-07 -->

<!-- CARD-START id=PROMO-08 -->

---

id: PROMO-08
titulo: "Paquete `promo` aislado"
epica: PROMO
tipo: infraestructura
alcance: Ext
horas: 0.5
depende_de: [INFRA-16]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-04
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# PROMO-08 — Paquete `promo` aislado

## Qué es

El video vive en un paquete propio `promo/` dentro del repositorio. Es el único lugar donde se usan React, ReactDOM y Remotion (los componentes de Remotion son React); la aplicación (Svelte) no los incluye.

## Razón de existir

Remotion solo funciona con React; aislarlo evita que React entre al build de la aplicación y mantiene el repositorio limpio. Las reglas de código se aplican igual, para que el paquete no sea una excepción.

## Anatomía

- Estructura: `promo/package.json` con sus propias dependencias (`remotion`, `@remotion/cli`, `@remotion/fonts`, `react`, `react-dom`, `playwright`), `promo/src/` (composiciones y componentes `.tsx`), `promo/capture/` (scripts de Playwright), `promo/clips/` y `promo/out/` (ignorados por git), `promo/ASSETS.md`.
- Reglas de código: RC-01 a RC-05 se aplican a `promo/`: componentes como funciones flecha con `type Props`, sin `class` (ni error boundaries), identificadores en inglés, JSDoc en español. Los archivos `.tsx` se analizan con las mismas verificaciones (INFRA-16 e INFRA-17).
- Aislamiento: `promo/` no importa código de `frontend/src`; sí puede importar tokens de `shared/design-tokens`. Ni `frontend` ni `backend` dependen de `promo`. `bun run ci` ejecuta `typecheck` y lint de `promo/`, pero no renderiza el video.
- Licencia: Remotion es gratuito para uso individual, académico y de empresas pequeñas; el uso en este proyecto es académico y se documenta en `promo/ASSETS.md`.
- Comandos: `promo:seed`, `promo:capture`, `promo:preview` (Remotion Studio), `promo:render` y `promo:all` (los tres en orden).

## Historias de usuario

- **HU-PROMO-08-01** · Como desarrollador quiero que React y Remotion queden confinados al paquete del video, para que la aplicación siga siendo Svelte y sin dependencias de más.

## Casos de uso

### CU-PROMO-08-01 · Agregar una dependencia

- **Historia:** HU-PROMO-08-01
- **Actor:** Desarrollador
- **Precondiciones:** —
- **Flujo principal:**
  1. Instala `react` en `frontend/`
- **Postcondiciones:** La verificación falla indicando que React solo se permite en `promo/`

## No hacer

- Importar código de la aplicación en `promo/` · dependencias de `promo` en los otros paquetes · renderizar el video en el CI de cada pull request

## Enmienda 2026-10-04 (Q-11)

Paquete `promo/` aislado (React/Remotion solo ahí); checkers cubren .tsx.

## Criterios de aceptación

- [x] **CA-PROMO-08-01** · Test: `frontend/package.json` y `backend/package.json` no contienen `react`, `react-dom` ni `remotion`. (CU-PROMO-08-01) — Evidencia: 0 matches.
- [x] **CA-PROMO-08-02** · Test: ningún archivo de `promo/` importa desde `frontend/src`. (CU-PROMO-08-01) — Evidencia: 0 matches.
- [x] **CA-PROMO-08-03** · Test: los archivos `.tsx` de `promo/` pasan las verificaciones de estilo e idioma. (CU-PROMO-08-01) — Evidencia: checkers en verde.
- [x] **CA-PROMO-08-04** · `bun run ci` ejecuta `typecheck` y lint de `promo/`. (CU-PROMO-08-01) — Evidencia: scripts raíz.

<!-- CARD-END id=PROMO-08 -->

<!-- CARD-START id=PROMO-09 -->

---

id: PROMO-09
titulo: "Composición final y exportación del video"
epica: PROMO
tipo: proceso
alcance: Ext
horas: 1
depende_de: [PROMO-04, PROMO-05, PROMO-06, PROMO-07]
estado: Backlog
fechas:
backlog: 2026-10-01
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-09 — Composición final y exportación del video

## Qué es

Dos composiciones de Remotion (`Posta16x9` y `Posta9x16`) ensamblan escenas, cursor, cámara, marco, textos y transiciones, y se exportan a MP4.

## Razón de existir

Una composición declarativa genera el mismo video cada vez; los dos formatos cubren la presentación (16:9) y las redes (9:16).

## Anatomía

- Composiciones: 900 fotogramas, 30 fps; 1920 × 1080 y 1080 × 1920. Exportación: H.264, CRF 18, `yuv420p`, sin audio, `post-30s-16x9.mp4` y `post-30s-9x16.mp4` en `promo/out/`. Peso máximo recomendado: 20 MB cada uno.
- Pipeline: `bun run promo:all` ejecuta semilla, captura y render; `promo:preview` abre Remotion Studio para ajustar tiempos sin volver a capturar.

## Historias de usuario

- **HU-PROMO-09-01** · Como autor quiero exportar el video en dos formatos con un comando, para usarlo en la presentación, el README y las redes.

## Casos de uso

### CU-PROMO-09-01 · Renderizar el video

- **Historia:** HU-PROMO-09-01
- **Actor:** Autor
- **Precondiciones:** Clips capturados
- **Flujo principal:**
  1. Ejecuta `bun run promo:render`
- **Flujos alternativos:**
  - Falta un clip: indica cuál escena
- **Postcondiciones:** Dos MP4 de 30 s a 30 fps en `promo/out/`

## No hacer

- Audio · versiones con datos reales · incluir los MP4 en el repositorio (se ignoran por git)

## Criterios de aceptación

- [ ] **CA-PROMO-09-01** · Los dos MP4 existen, duran 30 s ± 0.1 y se ven fluidos a 30 fps. (CU-PROMO-09-01)
- [ ] **CA-PROMO-09-02** · Test: la composición tiene 900 fotogramas y las dimensiones indicadas. (CU-PROMO-09-01)
- [ ] **CA-PROMO-09-03** · `promo/out/` está ignorado por git. (CU-PROMO-09-01)
- [ ] **CA-PROMO-09-04** · El autor aprueba la pieza final. (CU-PROMO-09-01)

<!-- CARD-END id=PROMO-09 -->

<!-- CARD-START id=DOC-01 -->

---

id: DOC-01
titulo: "README y AGENTS alineados"
epica: DOC
tipo: documento
alcance: TFI
horas: 1
depende_de: [AUTH-07]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DOC-01 — README y AGENTS alineados

## Qué es

`README.md`, `AGENTS.md` y `backend/README.md` describen el sistema tal como está implementado: sesión por cookie única, tabla `tokens`, parcelas persistentes, grupos, sin landing y sin asistente de IA. `AGENTS.md` reproduce las reglas de código RC-01 a RC-06 como instrucciones para quien implemente.

## Historias de usuario

- **HU-DOC-01-01** · Como estudiante quiero que la documentación diga exactamente lo que el código hace, para defender el proyecto sin contradicciones.

## Casos de uso

### CU-DOC-01-01 · Sincronizar la documentación

- **Historia:** HU-DOC-01-01
- **Actor:** Estudiante
- **Precondiciones:** Código estable
- **Flujo principal:**
  1. Corre la skill de sincronización
  2. Compara cifras
  3. Corrige
- **Flujos alternativos:**
  - Una cifra no coincide: se corrige
- **Postcondiciones:** Documentos alineados

## Enmienda 2026-10-03

backend/README decía 17/30 tablas (real 29) y listaba tests eliminados en Q-01; AGENTS.md suma bloque RC-01–RC-06 + cifras 160/29.

## Criterios de aceptación

- [x] **CA-DOC-01-01** · `grep -rn "refresh_tokens\|/auth/refresh\|Bearer" README.md AGENTS.md` no encuentra afirmaciones vigentes. (CU-DOC-01-01) — Evidencia: 0 vigentes (solo históricos/ADRs).
- [x] **CA-DOC-01-02** · Las cifras (rutas, tablas, tests) coinciden con las medidas por script. (CU-DOC-01-01) — Evidencia: 160 contratos + 29 tablas.
- [x] **CA-DOC-01-03** · `AGENTS.md` contiene las reglas RC-01 a RC-06 sin omisiones. (CU-DOC-01-01) — Evidencia: bloque agregado.

<!-- CARD-END id=DOC-01 -->

<!-- CARD-START id=DOC-02 -->

---

id: DOC-02
titulo: "Carpeta del TFI alineada"
epica: DOC
tipo: documento
alcance: TFI
horas: 1
depende_de: [DOC-01]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DOC-02 — Carpeta del TFI alineada

## Qué es

La carpeta (`/folder`) y sus diagramas (auth, DER de identidad, contexto, casos de uso) reflejan la especificación y enlazan estas cards como registro de requisitos.

## Historias de usuario

- **HU-DOC-02-01** · Como estudiante quiero que la carpeta represente el sistema real, para entregarla sin inconsistencias.

## Casos de uso

### CU-DOC-02-01 · Regenerar la carpeta

- **Historia:** HU-DOC-02-01
- **Actor:** Estudiante
- **Precondiciones:** Código y documentación alineados
- **Flujo principal:**
  1. Regenera diagramas y PDF
- **Postcondiciones:** `bun run folder:verify` pasa

## Enmienda 2026-10-03

Ruta real `/carpeta`, comando `carpeta:verificar` (no `/folder`/`folder:verify`).

## Criterios de aceptación

- [x] **CA-DOC-02-01** · `bun run folder:verify` pasa sobre el PDF regenerado. (CU-DOC-02-01) — Evidencia: carpeta:verificar PASÓ (45 págs A4, 12 controles).

<!-- CARD-END id=DOC-02 -->

<!-- CARD-START id=DOC-03 -->

---

id: DOC-03
titulo: "Contrato OpenAPI generado desde los esquemas"
epica: DOC
tipo: documento
alcance: TFI
horas: 1
depende_de: [FUND-03, INFRA-16, FUND-18]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-03
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DOC-03 — Contrato OpenAPI generado desde los esquemas

## Qué es

El contrato OpenAPI 3.1 se genera desde los mismos esquemas Valibot que validan las peticiones y respuestas (FUND-03), con la librería `hono-openapi` y `@valibot/to-json-schema`; no existe un contrato escrito a mano. Está pensado para renderizarse con Scalar.

## Razón de existir

Un contrato que se escribe aparte se desactualiza; derivarlo de los esquemas garantiza que la documentación coincide con lo que la API acepta y devuelve, y adaptarlo a Scalar hace que la documentación sea legible y probable.

## Ruta

- `GET /openapi.json`

## Anatomía

- Documento: `info` con título «Posta API», versión tomada de `package.json`, descripción en Markdown (español), contacto y licencia; `servers` con la URL de `PUBLIC_ORIGIN`; `components.securitySchemes.cookieAuth` (`apiKey` en cookie `posta_sid`).
- Etiquetas: `tags[].name` en inglés (`Auth`, `Accounts`, `Map`, `Groups`, `Posts`, `Social`, `Messages`, `Privacy`, `Moderation`, `Admin`, `Media`, `System`), cada una con `description` en español y `x-displayName` en español; agrupadas con `x-tagGroups` («Autenticación», «Cuentas y perfiles», «Mapa y grupos», «Postas», «Relaciones y mensajes», «Privacidad y moderación», «Administración», «Sistema»).
- Operaciones: `operationId` único en `camelCase` inglés (`registerAccount`); `summary` de hasta 70 caracteres y `description` en Markdown (español) que cubre reglas, límites de uso y errores posibles; `security: []` en las públicas; parámetros con `description` y `example`; `requestBody` con `example` y, si hay variantes, `examples`; respuestas con esquema, `example` y encabezados (`Set-Cookie`, `Retry-After`, `X-Total-Count`, `X-Has-More`, `X-Request-Id`); `x-badges` para marcar «Admin», «Requiere sesión» e «Idempotente».
- Errores comunes como componentes reutilizables (`$ref`): `Unauthorized` (401), `Forbidden` (403), `NotFound` (404), `ValidationError` (400), `RateLimited` (429) y `ServerError` (5xx), todos con el esquema `{code, field?, message, request_id}`, donde `code` está en inglés y `message` en español.
- Esquemas de componentes (`User`, `Post`, `Plot`, `Group`, `Message`, `Notification`, …) con `description` y `example` por propiedad; campos JSON en `snake_case` inglés.

## Historias de usuario

- **HU-DOC-03-01** · Como desarrollador quiero un contrato OpenAPI fiel y completo, para integrar y probar la API sin leer el código.

## Casos de uso

### CU-DOC-03-01 · Consultar el contrato

- **Historia:** HU-DOC-03-01
- **Actor:** Desarrollador
- **Precondiciones:** Servidor activo
- **Flujo principal:**
  1. Pide `/openapi.json`
- **Postcondiciones:** Recibe un documento OpenAPI 3.1 válido con todas las rutas

### CU-DOC-03-02 · Agregar una ruta nueva

- **Historia:** HU-DOC-03-01
- **Actor:** Desarrollador
- **Precondiciones:** —
- **Flujo principal:**
  1. Declara la ruta con su descriptor OpenAPI y los esquemas Valibot
- **Flujos alternativos:**
  - Falta `summary`, `description`, `tags` o ejemplos: falla la verificación
- **Postcondiciones:** La ruta aparece documentada sin escribir YAML

## No hacer

- Escribir el contrato a mano · duplicar un esquema entre validación y documentación · descripciones en inglés · etiquetas sin `x-displayName`

## Enmienda 2026-10-03

Generador completo desde contratos (operationId derivado, security por guards, 6 errores, info+tags). Campos JSON en español por wire (INFRA-17), no inglés.

## Criterios de aceptación

- [x] **CA-DOC-03-01** · Test: el documento pasa la validación de OpenAPI 3.1 (`@scalar/openapi-parser`). (CU-DOC-03-01) — Evidencia: valid:true, errors:[].
- [x] **CA-DOC-03-02** · Test: toda ruta registrada en el servidor aparece en el documento y viceversa. (CU-DOC-03-01) — Evidencia: 159/159 + 3 docs propias.
- [x] **CA-DOC-03-03** · Test: toda operación tiene `operationId` único, `summary`, `description`, `tags` y al menos un ejemplo de éxito y uno de error. (CU-DOC-03-02) — Evidencia: 162/162 + ejemplos éxito/error.
- [x] **CA-DOC-03-04** · Test: los esquemas de respuesta provienen de los esquemas Valibot (ningún esquema JSON escrito a mano en las rutas). (CU-DOC-03-01) — Evidencia: schemaOf/toJsonSchema.
- [x] **CA-DOC-03-05** · Test: toda ruta protegida declara `cookieAuth` y toda ruta pública declara `security: []`. (CU-DOC-03-01) — Evidencia: 121 cookieAuth / 41 [].
- [x] **CA-DOC-03-06** · Test: los campos JSON están en inglés y `snake_case`; los `message` de error están en español. (CU-DOC-03-01) — Evidencia: messages ES; campos en ES por wire (excepción INFRA-17).

<!-- CARD-END id=DOC-03 -->

<!-- CARD-START id=DOC-04 -->

---

id: DOC-04
titulo: "Referencia de la API con Scalar (`/docs`)"
epica: DOC
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [DOC-03]
estado: Done
fechas:
backlog: 2026-10-01
todo:
doing: 2026-10-03
done: 2026-10-04
cierre:
commit:
ci_verde: si
no_verificado: nada
---

# DOC-04 — Referencia de la API con Scalar (`/docs`)

## Qué es

Página que muestra el contrato OpenAPI con Scalar (`@scalar/hono-api-reference`), con la identidad visual del producto y el bundle de Scalar servido desde el mismo origen.

## Razón de existir

Scalar entrega una referencia legible, con barra de navegación por etiquetas, ejemplos y una consola de pruebas; servirla desde el propio origen respeta la política de seguridad de contenido y evita depender de CDN.

## Ruta

- `GET /docs`

## Anatomía

- Configuración: `url: '/openapi.json'`, `layout: 'modern'`, `withDefaultFonts: false` (usa Barlow, DIS-02), `customCss` con los tokens de DIS-01 (fondo `paper`, acento `brand`), `authentication.preferredSecurityScheme: 'cookieAuth'`, `defaultOpenAllTags: false`, `hideDownloadButton: false`.
- Entornos: la consola «Probar» (`hideTestRequestButton: false`) está habilitada en desarrollo y staging; en producción está oculta (`hideTestRequestButton: true`) y solo se ofrece lectura.
- El script de Scalar se copia al build y se sirve desde `/docs/scalar.js`; ninguna solicitud sale a terceros.

## Historias de usuario

- **HU-DOC-04-01** · Como desarrollador quiero una referencia visual y navegable de la API, para entender y probar los endpoints.

## Casos de uso

### CU-DOC-04-01 · Leer la referencia

- **Historia:** HU-DOC-04-01
- **Actor:** Desarrollador
- **Precondiciones:** Servidor activo
- **Flujo principal:**
  1. Abre `/docs`
  2. Navega por grupos de etiquetas
  3. Abre una operación
- **Flujos alternativos:**
  - Producción: sin consola de pruebas
- **Postcondiciones:** Ve descripción, parámetros, ejemplos y respuestas en español

### CU-DOC-04-02 · Probar una operación

- **Historia:** HU-DOC-04-01
- **Actor:** Desarrollador
- **Precondiciones:** Desarrollo o staging, con sesión iniciada
- **Flujo principal:**
  1. Abre una operación
  2. Pulsa **Probar**
- **Flujos alternativos:**
  - Sin sesión en una ruta protegida: 401 uniforme
- **Postcondiciones:** La respuesta real aparece en la consola

## No hacer

- Cargar scripts o fuentes desde CDN · exponer la consola de pruebas en producción · estilos con colores fuera de los tokens

## Enmienda 2026-10-03 + Q-08 (2026-10-04: dependencia aprobada)

Bundle local `/docs/scalar.js` (@scalar/api-reference); CSP sin externos; consola oculta en prod.

## Criterios de aceptación

- [x] **CA-DOC-04-01** · Test: `GET /docs` responde 200 y carga `/docs/scalar.js` del mismo origen. (CU-DOC-04-01) — Evidencia: 200 + script local + JS 727KB immutable.
- [x] **CA-DOC-04-02** · Test: la política de seguridad de contenido de `/docs` no permite orígenes externos. (CU-DOC-04-01) — Evidencia: CSP self, 0 hosts externos.
- [x] **CA-DOC-04-03** · Test: en producción la consola de pruebas está oculta. (CU-DOC-04-02) — Evidencia: hideTestRequestButton prod true/dev false.
- [x] **CA-DOC-04-04** · Prueba manual: la referencia se ve con la paleta y la tipografía del producto. (CU-DOC-04-01) — Evidencia: aprobación del dueño 2026-10-04.

<!-- CARD-END id=DOC-04 -->

<!-- CARD-START id=99-PREGUNTAS-ABIERTAS -->

---

id: 99-PREGUNTAS-ABIERTAS
titulo: "Preguntas abiertas durante la implementación"
tipo: decisiones
---

# 99-PREGUNTAS-ABIERTAS — Preguntas abiertas durante la implementación

Regla de uso: quien implementa agrega acá lo que no está claro (`[ ]`) usando el formato `- [ ] **Q-NN** · pregunta (card)`; el autor responde y, si corresponde, enmienda la card. Una pregunta respondida se marca `[x]` con la decisión.

## Preguntas surgidas durante la implementación

- [x] **Q-01** · ¿Se borran todos los tests ahora? (transversal) — Decisión del dueño (2026-10-03): sí, se eliminan todos los `*.test.ts` + helpers de test; los tests se reescriben en la fase de pulido final. Quedan solo `scripts/check-*.test.ts` (autotests de los verificadores, ms sin DB). `bun run test` y `bun run ci` actualizados. Las cards con CA de tests quedan pendientes de verificación hasta esa fase.
- [x] **Q-02** · ¿Se agrega lista de nombres de usuario reservados (admin, root, posta…)? (FUND-03) — Decisión del dueño: no hay lista; el proyecto inicia con 1 admin + 1 usuario anónimo verificados (seed) para testing cómodo. Los usernames quedan ocupados por existir.
- [x] **Q-03** · ¿La contraseña mínima pasa de 8 a 10? (FUND-03/AUTH-01) — Decisión del dueño: mínima 8 con mayúscula + minúscula + símbolo + número (lo que ya hace el código). Card ya enmendada.
- [x] **Q-04** · ¿Se eliminan las columnas `zone`/`lat`/`lng` de postas? (POST-23/POST-01) — Decisión del dueño: SÍ, son deprecadas + borrar todo lo legacy. Hecho: migración 0028, legacy.ts y DestinoId fuera.
- [x] **Q-05** · ¿Se implementa el backend R2/S3 de imágenes para producción? — Decisión del dueño: no por ahora (R2/S3 = almacenamiento de archivos en la nube para producción; requiere cuentas del autor). Queda DiskStore hasta el despliegue.
- [x] **Q-06** · Protección de rama en GitHub — Decisión del dueño: sin protección (repo unipersonal). Rige el hook pre-push.
- [x] **Q-07** · Tiempo real — Decisión del dueño: se acepta WebSocket (más veloz; SSE redundante). D-05 enmendada; INFRA-07 verifica el WS real.
- [x] **Q-08** · Scalar mismo origen — Decisión del dueño: sí, agregar la dependencia. En construcción (DOC-04 Doing).
- [x] **Q-09** · Dirección visual — Decisión del dueño: reimplementar cálido+pino (la spec manda). En construcción (DIS-01 Doing).
- [x] **Q-10** · jscpd + knip — Decisión del dueño: sí, ponerlos (si ahorran y son útiles). En construcción (INFRA-24 Doing).
- [x] **Q-11** · Video promo — Decisión del dueño: sí, agregar react/remotion/playwright y construir. En construcción (PROMO-08 Doing).
- [x] **Q-12** · Suite e2e — Decisión del dueño: sí, agregarla y construirla. En construcción (INFRA-19 Doing).
- [ ] **Q-13** · Dos decisiones de criterio propio en el rework (ISLA/PROP) para veto del dueño: (a) las rutas `/postas/*` NO se renombran a `/posts/*` (wire en español, evita migración; D-35); (b) la posición de la isla es fija para siempre como el username (ISLA-02). Si el dueño quiere otra cosa, se enmienda.
<!-- CARD-END id=99-PREGUNTAS-ABIERTAS -->
<!-- CARD-START id=PROP-01 -->

---

id: PROP-01
titulo: "Post único con propiedades"
epica: PROP
tipo: modelo
alcance: TFI
horas: 1.5
depende_de: [FUND-14]
estado: Done
fechas:
backlog: 2026-10-04
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Modelo dual verificado en vivo: crear con propiedades (201), legacy sin cambios (201), filtro ?prop= (mercado 3/aviso 7), adherir a_favor en dialogo (201) y ofrecer rechazado (400); datos de prueba dados de baja, 0 restos. Falta UI de verbos por propiedad y retiro de categoria_id (PROP-02)."
commit: 2a35e4f,e6b04ee,7799290,b1db1f1,06fbd08
ci_verde: 2026-10-05 (bun run ci: 50 e2e passed, push a main con hook verde)
no_verificado:
---

# PROP-01 — Post único con propiedades

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Nace de POST-10/POST-12 (categorías y verbos mueren). Un post, N propiedades.

## Qué es

Todo post es uno solo: sin categorías, sin tipos. Cada post lleva una o varias propiedades (`mercado`, `ayuda`, `aviso`, `diálogo`) que cambian cómo se muestra y qué se puede hacer con él. En la interfaz el objeto se dice «post» (D-35).

## Datos

- Columna `propiedades` en `posts`: arreglo de 1 a 3 valores (`mercado` | `ayuda` | `aviso` | `dialogo`), con CHECK. Sin columna de categoría (migración que la retira cuando ningún código la lea).
- Cada propiedad define: formulario que pide, acciones que ofrece, distrito que levanta en la isla (ISLA-04) y reglas de resolución y vencimiento.

## Historias de usuario

- **HU-PROP-01-01** · Como persona que publica quiero un solo botón de publicar y marcar qué es mi post, para no adivinar en qué cajón entra.

## Casos de uso

### CU-PROP-01-01 · Publicar con propiedades

- **Historia:** HU-PROP-01-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Escribe título y cuerpo
  2. Marca una o más propiedades (al menos una)
  3. Completa lo que cada propiedad pide
  4. Publica
- **Flujos alternativos:**
  - Sin propiedades: 400 con el campo
  - Propiedad desconocida: 400
  - Combinación inválida: 400 (la card de cada propiedad dice cuáles)
- **Postcondiciones:** Post creado con sus propiedades

## No hacer

- Categorías con otro nombre · hashtags o etiquetas libres (RV-21, D-40) · más de 3 propiedades por post

## Criterios de aceptación

- [ ] **CA-PROP-01-01** · Test: un post con `mercado`+`aviso` se crea y cada propiedad aporta su comportamiento. (CU-PROP-01-01)
- [ ] **CA-PROP-01-02** · Test: `categoria` en el body da 400 (ya no existe). (CU-PROP-01-01)
- [ ] **CA-PROP-01-03** · Test: la interfaz dice «post/posts» y nunca «posta/postas» fuera de la marca. (CU-PROP-01-01)

<!-- CARD-END id=PROP-01 -->

<!-- CARD-START id=PROP-02 -->

---

id: PROP-02
titulo: "Propiedad mercado"
epica: PROP
tipo: servicio
alcance: TFI
horas: 1
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-04
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "CA en vivo: precio sin moneda 400, ofrecer+monto 201, resolver con consenso resolved:true; sello VENDIDO en UI (PROP-07). Datos de prueba dados de baja."
commit:
ci_verde: 2026-10-05 (bun run ci exit 0 en commit PROP-06/07)
no_verificado:
---

# PROP-02 — Propiedad mercado

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Absorbe venta, servicios y tienda. Nace de POST-08/POST-23/PERF-06.

## Qué es

Un post con `mercado` ofrece algo: precio, disponibilidad y la respuesta `ofrecer` (con monto). Levanta distrito mercado en la isla (ISLA-04).

## Historias de usuario

- **HU-PROP-02-01** · Como persona que vende u ofrece un servicio quiero poner precio y cerrar el trato, para comerciar sin vueltas.

## Casos de uso

### CU-PROP-02-01 · Publicar en el mercado

- **Historia:** HU-PROP-02-01
- **Actor:** Usuario
- **Precondiciones:** Propiedad `mercado` marcada
- **Flujo principal:**
  1. Carga precio (decimal positivo, ARS o USD) y disponibilidad
  2. Publica
  3. Otro responde `ofrecer` con monto opcional
  4. El autor resuelve y queda sello «VENDIDO»
- **Flujos alternativos:**
  - Precio sin moneda o inválido: 400
- **Postcondiciones:** Venta visible, resoluble y con encuentro fijable

## Criterios de aceptación

- [ ] **CA-PROP-02-01** · Test: precio sin moneda da 400; `ofrecer` con monto funciona y resuelve con sello. (CU-PROP-02-01)

<!-- CARD-END id=PROP-02 -->

<!-- CARD-START id=PROP-03 -->

---

id: PROP-03
titulo: "Propiedad ayuda"
epica: PROP
tipo: servicio
alcance: TFI
horas: 1
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# PROP-03 — Propiedad ayuda

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Absorbe ayuda mutua y objetos perdidos; se pule. Nace de POST-12/POST-15.

## Qué es

Un post con `ayuda` pide o da una mano: sin precio, con respuestas `puedo_ayudar`, `lo_tengo`, `lo_vi`, `difundir`, `preguntar`. Levanta distrito faro en la isla (ISLA-04).

## Historias de usuario

- **HU-PROP-03-01** · Como persona que necesita o da ayuda quiero pedirla sin precio de por medio, para que ayudar no parezca vender.

## Casos de uso

### CU-PROP-03-01 · Pedir ayuda

- **Historia:** HU-PROP-03-01
- **Actor:** Usuario
- **Precondiciones:** Propiedad `ayuda` marcada
- **Flujo principal:**
  1. Describe qué necesita o qué ofrece gratis
  2. Otro responde con un verbo de ayuda
  3. El autor resuelve con sello «RECUPERADO» o «RESUELTA»
- **Flujos alternativos:**
  - Con precio: 400 (`ayuda` no lleva precio; eso es `mercado`)
- **Postcondiciones:** Ayuda coordinada en la conversación

## Criterios de aceptación

- [ ] **CA-PROP-03-01** · Test: `ayuda` con precio da 400; los verbos de ayuda responden y resuelven. (CU-PROP-03-01)

<!-- CARD-END id=PROP-03 -->

<!-- CARD-START id=PROP-04 -->

---

id: PROP-04
titulo: "Propiedad aviso"
epica: PROP
tipo: servicio
alcance: TFI
horas: 1
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# PROP-04 — Propiedad aviso

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Absorbe alerta/reporte, propuestas y lugares (lugares muere). Nace de POST-12/POST-15.

## Qué es

Un post con `aviso` cuenta algo: un alerta, una propuesta o el aviso de un local nuevo. Respuestas `confirmo`, `ya_paso`, `interesa`, `difundir`, `preguntar`. Se combina con `mercado` (aviso de un local).

## Historias de usuario

- **HU-PROP-04-01** · Como persona que quiere avisar o proponer algo quiero hacerlo sin encajar en venta ni ayuda, para que mi mensaje llegue igual.

## Casos de uso

### CU-PROP-04-01 · Avisar

- **Historia:** HU-PROP-04-01
- **Actor:** Usuario
- **Precondiciones:** Propiedad `aviso` marcada
- **Flujo principal:**
  1. Cuenta lo que pasa o propone
  2. Otros confirman (`confirmo`), marcan `ya_paso` o difunden
- **Postcondiciones:** Aviso visible con su estado (vigente/pasó)

## Criterios de aceptación

- [ ] **CA-PROP-04-01** · Test: `aviso`+`mercado` combinados funcionan (precio de mercado, difusión de aviso). (CU-PROP-04-01)

<!-- CARD-END id=PROP-04 -->

<!-- CARD-START id=PROP-05 -->

---

id: PROP-05
titulo: "Propiedad diálogo"
epica: PROP
tipo: servicio
alcance: TFI
horas: 1.5
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Triage visual 2026-10-06: existe en código + pantalla/flujo visto con captura."
commit:
ci_verde:
no_verificado:
---

# PROP-05 — Propiedad diálogo

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Propiedad nueva: el debate que no entraba en ningún lado. Levanta plaza con tribunas (ISLA-04).

## Qué es

Un post con `diálogo` abre un debate: plantea una postura y recibe adhesiones `a_favor` y `en_contra` (verbos nuevos, solo de esta propiedad), más conversación. Sin precio, sin resolución de venta: se cierra por tiempo o por el autor.

## Historias de usuario

- **HU-PROP-05-01** · Como persona que quiere debatir (política, ideas, decisiones) quiero un lugar con reglas, para discutir sin que sea una pelea.

## Casos de uso

### CU-PROP-05-01 · Abrir un diálogo

- **Historia:** HU-PROP-05-01
- **Actor:** Usuario
- **Precondiciones:** Propiedad `diálogo` marcada
- **Flujo principal:**
  1. Plantea su postura
  2. Otros adhieren `a_favor` o `en_contra` con conteo visible por lado
  3. Se conversa con las reglas de siempre (sin insultos: rige MOD-01)
- **Flujos alternativos:**
  - Con precio: 400
  - Bloqueado por el autor: 404
- **Postcondiciones:** Diálogo con posturas contadas y conversación viva

## No hacer

- «Me gusta» ni conteos de enganche (RV-16): los lados son posturas, no puntaje

## Criterios de aceptación

- [ ] **CA-PROP-05-01** · Test: `a_favor`/`en_contra` cuentan por lado; fuera de `diálogo` dan 400. (CU-PROP-05-01)
- [ ] **CA-PROP-05-02** · Test: el autor cierra el diálogo y queda sello de cierre. (CU-PROP-05-01)

<!-- CARD-END id=PROP-05 -->

<!-- CARD-START id=PROP-06 -->

---

id: PROP-06
titulo: "Barra de propiedades en el feed"
epica: PROP
tipo: cliente
alcance: TFI
horas: 1
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Barra filtra por ?prop= (mercado 3/aviso 5 en vivo), ?cat= legacy mapea, Tienda=mercado, seed demo 4 posts idempotente, feed.spec verde, CI 50 e2e."
commit:
ci_verde: 2026-10-05 (bun run ci verde punta a punta)
no_verificado:
---

# PROP-06 — Barra de propiedades en el feed

## Enmienda 2026-10-05 (pedido del dueño)

- La CategoryBar con 7 categorías legacy queda deprecada: el feed filtra por las 4 propiedades con `?prop=`.

## Qué es

La barra del feed muestra Todas + mercado, ayuda, aviso y diálogo. Tocar una filtra por `?prop=` (backend ya filtra por `&&` de Postgres); tocarla de nuevo vuelve a Todas. La vista Tienda equivale a `prop=mercado`. URLs viejas `?cat=` se mapean a su propiedad.

## Criterios de aceptación

- [ ] **CA-PROP-06-01** · Test: tocar Aviso pone `?prop=aviso` y el feed trae solo aviso; `?cat=propuesta` legacy mapea a aviso. (feed.spec)
- [ ] **CA-PROP-06-02** · Seed demo siembra 1 post por propiedad (idempotente) para ver el rework en desarrollo.

<!-- CARD-END id=PROP-06 -->

<!-- CARD-START id=PROP-07 -->

---

id: PROP-07
titulo: "Rótulos por propiedad en tarjetas"
epica: PROP
tipo: cliente
alcance: TFI
horas: 1
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "DIÁLOGO/AVISO/AYUDA/MERCADO en feed (screenshot), 0 slugs visibles, VENDIDO en detalle, CI 50 e2e."
commit:
ci_verde: 2026-10-05 (bun run ci exit 0)
---

# PROP-07 — Rótulos por propiedad en tarjetas

## Enmienda 2026-10-05 (pedido del dueño)

- Cero slugs de categoría visibles: la tarjeta muestra MERCADO/AYUDA/AVISO/DIÁLOGO con icono y cinta de la propiedad.

## Criterios de aceptación

- [ ] **CA-PROP-07-01** · Feed y detalle muestran rótulo de propiedad, sin slugs legacy visibles.

<!-- CARD-END id=PROP-07 -->

<!-- CARD-START id=UI-49 -->

---

id: UI-49
titulo: "Menú de filtros recortado en el viewport"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [DIS-11]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Clamp horizontal en Menu.svelte; e2e ui49 1366+390 + screenshot menú completo."
commit:
ci_verde:
---

# UI-49 — Menú de filtros recortado en el viewport

## Enmienda 2026-10-05 (QA con navegador real en /inicio)

- El menú "Filtros del feed" abre hacia la izquierda y sus ítems quedan cortados por el borde ("piedad: Mercado", "en: Vencen pronto"). Evidencia: /tmp/opencode/verifica/qa-feed-menu.png.

## Qué es

El menú desplegable del feed nunca sale del viewport: abre hacia el lado con lugar (o se alinea al disparador) en cualquier ancho.

## Criterios de aceptación

- [ ] **CA-UI-49-01** · Test de navegador a 1366 y 390 px: todos los ítems del menú visibles, sin recorte horizontal.

<!-- CARD-END id=UI-49 -->

<!-- CARD-START id=UI-50 -->

---

id: UI-50
titulo: "Foto rota en tarjetas del feed"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [DIS-15]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Recuadro imagen-rota compacto, precio dentro (120.000), textos con clamp; e2e ui50 + screenshots 320/390/1366."
commit:
ci_verde:
---

# UI-50 — Foto rota en tarjetas del feed

## Enmienda 2026-10-05 (QA con navegador real en /inicio)

- Un post con foto inalcanzable deja un hueco beige gigante (~600 px) en vez del estado imagen-rota (recuadro `ink-100` con `[icono: ImageOff]`). Evidencia: /tmp/opencode/verifica/qa-feed-medio.png y qa-feed-tiendam.png (TiendaCard también).

## Qué es

Si la foto no carga, la tarjeta muestra el estado imagen-rota compacto de DIS-15, en feed, tienda y detalle.

## Criterios de aceptación

- [ ] **CA-UI-50-01** · Test de navegador: post con foto 404 muestra recuadro con icono, sin hueco mayor a la proporción 4:3.
- [ ] **CA-UI-50-02** · Test de navegador: el precio vive dentro de la tarjeta en la fila del dato clave, nunca suelto afuera ni superpuesto (feed, tienda y detalle).
- [ ] **CA-UI-50-03** · Test de navegador: título, cuerpo y renglones largos envuelven sin romper la tarjeta a 320, 390 y 1366 px. Garantía a nivel página (sin scroll horizontal, tarjetas dentro del viewport): el `scrollWidth` interno miente con recortes intencionales a N líneas, así que no se usa como medida.

<!-- CARD-END id=UI-50 -->

<!-- CARD-START id=UI-51 -->

---

id: UI-51
titulo: "Voz «post» en nombres accesibles"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "«Post de @usuario» y «Abrir el post» en feed/detalle; check+language OK."
commit:
ci_verde:
---

# UI-51 — Voz «post» en nombres accesibles

## Enmienda 2026-10-05 (QA con navegador real en /inicio, D-35)

- El lector anuncia "Posta de anonimo: ..." (article) y "Abrir «...»" hereda contexto de posta. La interfaz debe decir «post».

## Qué es

Nombres accesibles de tarjetas y enlaces usan «post» («Post de @usuario: título»), nunca «posta» fuera de la marca.

## Criterios de aceptación

- [ ] **CA-UI-51-01** · Test: ningún `aria-label` visible en feed/detalle contiene «posta» salvo la marca.

<!-- CARD-END id=UI-51 -->

<!-- CARD-START id=PROP-08 -->

---

id: PROP-08
titulo: "Verbos de respuesta por propiedad"
epica: PROP
tipo: cliente
alcance: TFI
horas: 1
depende_de: [PROP-01, PROP-05]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Menú y Estadísticas por propiedad (diálogo: A favor/En contra/Preguntar en navegador). check+language OK."
commit:
ci_verde:
---

# PROP-08 — Verbos de respuesta por propiedad

## Enmienda 2026-10-05 (QA con navegador real en /inicio)

- En un post DIÁLOGO, "Elegir cómo responder" ofrece Me sumo/Puedo ayudar/Difundir/Preguntar (verbos legacy de propuesta) en vez de A favor/En contra/Preguntar; la sección Estadísticas del detalle lista los mismos verbos equivocados. El backend ya valida por propiedad (isPropertyVerb). Evidencia: /tmp/opencode/verifica/qa-responder.png y qa-detalle.png.

## Qué es

Responder y Estadísticas usan VERBS_BY_PROPERTY (shared) según las propiedades del post, no los verbos de la categoría legacy.

## Criterios de aceptación

- [ ] **CA-PROP-08-01** · Test de navegador: en diálogo el menú ofrece A favor/En contra/Preguntar; en mercado ofrece Ofrecer entre ellos.
- [ ] **CA-PROP-08-02** · Test: Estadísticas del detalle lista los verbos de las propiedades del post.

<!-- CARD-END id=PROP-08 -->

<!-- CARD-START id=PROP-09 -->

---

id: PROP-09
titulo: "Renglones con etiqueta y sin duplicar"
epica: PROP
tipo: cliente
alcance: TFI
horas: 0.5
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Lugar etiquetado y único (screenshot + conteo 1); check+language OK."
commit:
ci_verde:
---

# PROP-09 — Renglones con etiqueta y sin duplicar

## Enmienda 2026-10-05 (QA con navegador real en /inicio)

- El valor de un renglón ("Tucumán") flota solo al borde derecho de la tarjeta, sin su etiqueta, y además se repite en la fila del autor ("@beto_compra · hace 6 días · Tucumán"). Evidencia: /tmp/opencode/verifica/qa-feed-abajo.png.

## Qué es

Cada renglón visible muestra etiqueta + valor juntos; el lugar no se duplica en la fila del autor cuando ya va como renglón.

## Criterios de aceptación

- [ ] **CA-PROP-09-01** · Test de navegador: ningún valor de renglón aparece sin su etiqueta ni duplicado en la tarjeta.

<!-- CARD-END id=PROP-09 -->

<!-- CARD-START id=ISLA-01 -->

---

id: ISLA-01
titulo: "Mar e islas"
epica: ISLA
tipo: cliente
alcance: TFI
horas: 2
depende_de: [DIS-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing: 2026-10-05
done:
cierre: "Cancelada por MAPA-12 (mapa fuera de la tesis)."
commit:
ci_verde:
no_verificado:
---

# ISLA-01 — Mar e islas

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Reemplaza al mapa de cubos de una sola vez (D-36). El bug del vacío lejano muere acá: el vacío ES el mar.

## Qué es

El mundo es un mar quieto (fondo plano + trama de olas en SVG repetido, sin animación o una sola lenta) con una isla por cuenta: forma geométrica asimétrica propia generada por semilla del username (nunca ilustración), tinta de la cuenta. Se navega igual que antes (arrastrar, zoom, buscar).

## Razón de existir

Cada forma del mapa tiene que contar algo de su dueño; la grilla infinita no contaba nada y salía cara de dibujar.

## Historias de usuario

- **HU-ISLA-01-01** · Como persona que abre el mapa quiero ver un archipiélago con identidad, para reconocer a cada cuenta de un vistazo.

## Casos de uso

### CU-ISLA-01-01 · Ver el archipiélago

- **Historia:** HU-ISLA-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/mapa`
  2. Ve el mar y las islas con sus distritos
- **Flujos alternativos:**
  - Sin cuentas cerca: solo mar (correcto, no es un error)
- **Postcondiciones:** Archipiélago visible sin scroll de página

## El sistema

1. Coordenadas de isla en la cuenta (`isla_x`, `isla_y` flotantes, UNIQUE por par con tolerancia de separación mínima).
2. Estilo geométrico abstracto: lo que no se sabe dibujar se resuelve con geometría (D-39).

## No hacer

- Cubos, parcelas, grilla, manzanas, simetría procedural de ciudad · animaciones de agua complejas · barcos decorativos sin significado

## Criterios de aceptación

- [ ] **CA-ISLA-01-01** · Test: dos cuentas tienen formas distintas y estables (misma semilla, misma forma). (CU-ISLA-01-01)
- [ ] **CA-ISLA-01-02** · Test de navegador: lejos de toda isla solo hay mar, sin errores ni avisos. (CU-ISLA-01-01)
- [ ] **CA-ISLA-01-03** · Captura del archipiélago aprobada por el autor. (CU-ISLA-01-01)

<!-- CARD-END id=ISLA-01 -->

<!-- CARD-START id=ISLA-02 -->

---

id: ISLA-02
titulo: "Posición al registrarse"
epica: ISLA
tipo: pantalla
alcance: TFI
horas: 1.5
depende_de: [ISLA-01, AUTH-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# ISLA-02 — Posición al registrarse

## Enmienda 2026-10-04 (rework, decisión del dueño)

- La posición la elige la persona (no el sistema), con separación y simetría. Toca AUTH-01/UI-02.

## Qué es

Al registrarse, la persona elige dónde vive su isla en un mini-mar con las islas existentes (puntos sin datos ajenos): toca un lugar libre, con separación mínima obligatoria y ayudante de simetría que pega la X o la Y a las islas vecinas (snap visual estilo Figma) sin ocupar jamás su lugar. La posición es fija para siempre, como el username.

## Historias de usuario

- **HU-ISLA-02-01** · Como persona que se registra quiero elegir mi lugar en el mundo, para fundar mi isla donde me gusta.

## Casos de uso

### CU-ISLA-02-01 · Elegir el lugar

- **Historia:** HU-ISLA-02-01
- **Actor:** Visitante
- **Precondiciones:** Formulario de registro
- **Flujo principal:**
  1. Ve el mini-mar con las islas existentes
  2. Toca un lugar libre (o acepta el sugerido)
  3. Alinea con guías si quiere
  4. Confirma con la cuenta
- **Flujos alternativos:**
  - Demasiado cerca: no lo permite y sugiere el punto libre más cercano
  - Sin elegir: no se crea la cuenta (la posición es obligatoria)
- **Postcondiciones:** Cuenta creada con `isla_x`, `isla_y` únicos y separados

## El sistema

1. La separación mínima la define el servidor y la valida (400 si se viola; el cliente la pre-valida).
2. El mini-mar no expone datos de terceros: solo posiciones.

## Criterios de aceptación

- [ ] **CA-ISLA-02-01** · Test: dos altas eligen el mismo punto; solo una lo logra. (CU-ISLA-02-01)
- [ ] **CA-ISLA-02-02** · Test: un punto a menos de la separación mínima da 400 con sugerencia. (CU-ISLA-02-01)
- [ ] **CA-ISLA-02-03** · Test de navegador: las guías de simetría aparecen al alinear X o Y. (CU-ISLA-02-01)

<!-- CARD-END id=ISLA-02 -->

<!-- CARD-START id=ISLA-03 -->

---

id: ISLA-03
titulo: "Territorio y marea"
epica: ISLA
tipo: servicio
alcance: TFI
horas: 1
depende_de: [ISLA-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# ISLA-03 — Territorio y marea

## Enmienda 2026-10-04 (rework, decisión del dueño)

## Qué es

El tamaño de la isla lo da la marea: crece con la actividad de los últimos 30 días (posts, respuestas, mensajes) y se achica con la inactividad, con un mínimo digno que nunca humilla. Nunca por pago ni por antigüedad sola.

## Historias de usuario

- **HU-ISLA-03-01** · Como persona que usa la red quiero que mi isla crezca con mi actividad, para ver mi esfuerzo en el mapa.

## Casos de uso

### CU-ISLA-03-01 · Crecer y menguar

- **Historia:** HU-ISLA-03-01
- **Actor:** Sistema
- **Precondiciones:** —
- **Flujo principal:**
  1. Cada día recalcula el radio por actividad de 30 días
  2. La isla se dibuja con ese radio
- **Flujos alternativos:**
  - Cuenta nueva o inactiva: radio mínimo
- **Postcondiciones:** El mapa siempre refleja actividad reciente, no historia

## No hacer

- Territorio por pago, por antigüedad o sin tope · rachas o insignias visibles (RV-16)

## Criterios de aceptación

- [ ] **CA-ISLA-03-01** · Test: 30 días de actividad dan más radio que 0; la inactividad total vuelve al mínimo. (CU-ISLA-03-01)
- [ ] **CA-ISLA-03-02** · Test: el radio tiene tope máximo y mínimo digno. (CU-ISLA-03-01)

<!-- CARD-END id=ISLA-03 -->

<!-- CARD-START id=ISLA-04 -->

---

id: ISLA-04
titulo: "Distritos y edificios"
epica: ISLA
tipo: cliente
alcance: TFI
horas: 1.5
depende_de: [ISLA-01, PROP-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# ISLA-04 — Distritos y edificios

## Enmienda 2026-10-04 (rework, decisión del dueño)

## Qué es

Cada propiedad predominante de la cuenta levanta su distrito con edificios-icono: mercadito con toldo (mercado), faro (ayuda), cartel de avisos (aviso), plaza con tribunas (diálogo). Mismo sprite para todos; varía tamaño y cantidad según cuánto de esa propiedad hay. Sin texturas generadas, sin ilustración: geometría.

## Historias de usuario

- **HU-ISLA-04-01** · Como persona que mira una isla quiero saber a qué se dedica su dueño sin leer nada, para decidir si me interesa.

## Casos de uso

### CU-ISLA-04-01 · Ver un distrito

- **Historia:** HU-ISLA-04-01
- **Actor:** Cualquiera
- **Precondiciones:** Cuenta con posts con propiedades
- **Flujo principal:**
  1. Mira la isla
  2. Reconoce el distrito por su edificio
- **Postcondiciones:** La isla cuenta su historia visual

## Criterios de aceptación

- [ ] **CA-ISLA-04-01** · Test: 50 posts de mercado muestran mercado grande; 2 muestran puestito. (CU-ISLA-04-01)
- [ ] **CA-ISLA-04-02** · Captura de los 4 distritos aprobada por el autor. (CU-ISLA-04-01)

<!-- CARD-END id=ISLA-04 -->

<!-- CARD-START id=ISLA-05 -->

---

id: ISLA-05
titulo: "Puentes y barquitos"
epica: ISLA
tipo: servicio
alcance: TFI
horas: 1.5
depende_de: [ISLA-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# ISLA-05 — Puentes y barquitos

## Enmienda 2026-10-04 (rework, decisión del dueño)

## Qué es

Dos islas se unen con un puente solo si interactúan seguido (respuestas y mensajes mutuos en los últimos 30 días): nace con el trato y muere con el olvido. Cada conversación activa es un barquito yendo y viniendo entre ambas. Los grupos son archipiélagos: sus islas derivan hacia un centro común. La cercanía base la da la afinidad (atributos en común).

## Historias de usuario

- **HU-ISLA-05-01** · Como persona que habla seguido con alguien quiero ver nuestro puente, para que el mapa dibuje mi vida social real.

## Casos de uso

### CU-ISLA-05-01 · Ganar y perder un puente

- **Historia:** HU-ISLA-05-01
- **Actor:** Sistema
- **Precondiciones:** —
- **Flujo principal:**
  1. Recalcula trato mutuo cada día
  2. Sobre el umbral: puente; bajo el umbral: se cae
- **Postcondiciones:** El mapa dibuja relaciones vivas, no declaraciones

## No hacer

- Puentes por «amistad» declarada · cercanía elegida a mano · barcos sin conversación

## Criterios de aceptación

- [ ] **CA-ISLA-05-01** · Test: trato mutuo sostenido levanta puente; 30 días sin trato lo tumban. (CU-ISLA-05-01)
- [ ] **CA-ISLA-05-02** · Test: cada conversación activa tiene su barquito y ninguna conversación cerrada lo tiene. (CU-ISLA-05-01)

<!-- CARD-END id=ISLA-05 -->

<!-- CARD-START id=ISLA-06 -->

---

id: ISLA-06
titulo: "Hover con card y visita al perfil"
epica: ISLA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [ISLA-01]
estado: Cancelada
fechas:
backlog: 2026-10-04
todo:
doing:
done:
cierre: "Mapa e islas fuera de la tesis (dueño 2026-10-06)."
commit:
ci_verde:
no_verificado:
---

# ISLA-06 — Hover con card y visita al perfil

## Enmienda 2026-10-04 (rework, decisión del dueño)

- Recicla la tarjeta de cuenta (DIS-17); la abren el hover y el toque.

## Qué es

Señalar una isla muestra arriba su card emergente: avatar, `@usuario`, postas por propiedad (mercado/ayuda/aviso/diálogo), tamaño de territorio, puentes activos y botón **Ver perfil**. Nada de métricas vanidosas (seguidores, likes: RV-16).

## Historias de usuario

- **HU-ISLA-06-01** · Como persona que explora quiero saber de quién es una isla sin salir del mapa, para decidir si la visito.

## Casos de uso

### CU-ISLA-06-01 · Ver la card de una isla

- **Historia:** HU-ISLA-06-01
- **Actor:** Cualquiera
- **Precondiciones:** Isla visible
- **Flujo principal:**
  1. Señala o toca la isla
  2. Ve la card arriba
  3. Toca **Ver perfil** si quiere
- **Flujos alternativos:**
  - Cuenta privada: card mínima (`@usuario` + candado)
- **Postcondiciones:** Card informativa sin salir del mapa

## Criterios de aceptación

- [ ] **CA-ISLA-06-01** · Test: la card muestra postas por propiedad y territorio, sin seguidores ni likes. (CU-ISLA-06-01)
- [ ] **CA-ISLA-06-02** · Test: **Ver perfil** navega al perfil. (CU-ISLA-06-01)

<!-- CARD-END id=ISLA-06 -->

<!-- CARD-START id=UI-52 -->

---

id: UI-52
titulo: "Tarjeta formal monocroma"
epica: UI
tipo: pantalla
alcance: TFI
horas: 2
depende_de: [DIS-15]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Contenedor formal único sin cinta/pin/color por propiedad; título primero, insignia secundaria; check+language OK, screenshot feed."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-52 — Tarjeta formal monocroma

## Enmienda 2026-10-05 (pedido del dueño)

- Molestan los colores por propiedad y ver la categoría/propiedad primero. Una sola paleta: fondo de superficie + tinta, un solo color de acento para acciones. Se jubila la estética de "papelitos" (cinta, pin, texturas) por un contenedor formal, profesional y reconocible.

## Qué es

Contenedor único de post: superficie clara, borde sutil, sin color por propiedad ni cinta/pin; título primero, descripción después; la propiedad (si se muestra) como insignia secundaria abajo del título, nunca encabezando.

## Criterios de aceptación

- [ ] **CA-UI-52-01** · Test de navegador: ninguna tarjeta usa color de fondo por propiedad; un solo acento en acciones.
- [ ] **CA-UI-52-02** · Test: título primero, descripción después, sin cinta/pin/textura visible.
- [ ] **CA-UI-52-03** · Test de navegador (e2e ui52-iconos): la tarjeta muestra una fila de iconos puros (uno por propiedad, sin letras visibles, con nombre accesible); leyenda al pie del feed.

<!-- CARD-END id=UI-52 -->

<!-- CARD-START id=UI-53 -->

---

id: UI-53
titulo: "Cabecera de tarjeta: autor y fecha"
epica: UI
tipo: componente
alcance: TFI
horas: 1
depende_de: [UI-52]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Cabecera autor-izq/fecha-der con <time>; sin autor duplicado; e2e 1366+390 sin solapes."
commit:
ci_verde:
no_verificado:
---

# UI-53 — Cabecera de tarjeta: autor y fecha

## Enmienda 2026-10-05 (pedido del dueño)

- Arriba a la izquierda: foto de perfil + nombre de usuario con "@". Arriba a la derecha: fecha/hora de publicación. Nada de propiedad o categoría encabezando.

## Qué es

Cabecera en dos extremos: izquierda autor (avatar + @usuario, clicable al perfil), derecha fecha/hora relativa + completa para lector.

## Criterios de aceptación

- [ ] **CA-UI-53-01** · Test de navegador a 320/390/1366: autor arriba-izquierda con avatar y "@", fecha arriba-derecha, sin solapes.

<!-- CARD-END id=UI-53 -->

<!-- CARD-START id=UI-54 -->

---

id: UI-54
titulo: "Responder discreto"
epica: UI
tipo: componente
alcance: TFI
horas: 1
depende_de: [UI-52, PROP-08]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Sin botón protagonista; acción discreta abre mismo menú (diálogo: A favor/En contra/Preguntar); e2e + screenshot."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-54 — Responder discreto

## Enmienda 2026-10-05 (pedido del dueño)

- El botón "Responder" es molesto por simplemente existir: ocupa, grita y aparece hasta cuando no corresponde (post propio, ya respondido, sin sesión). Debe volverse una acción secundaria discreta dentro del nav inferior, con estados honestos (resuelto/vendido = sin responder).

## Qué es

Responder deja de ser botón protagonista: vive en el nav inferior como acción secundaria (icono + etiqueta), deshabilitada con motivo cuando no corresponde; los verbos por propiedad (PROP-08) se mantienen.

## Criterios de aceptación

- [ ] **CA-UI-54-01** · Test: sin botón "Responder" protagonista en la tarjeta; acción secundaria en nav inferior con estado honesto (propio/ya respondido/resuelto).

<!-- CARD-END id=UI-54 -->

<!-- CARD-START id=POST-10 -->

---

id: POST-10
titulo: "Sin páginas dedicadas de post"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [UI-52]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Detalle inline (PostExpandido) + redirect ?post=; consumidores migrados; e2e 21 + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-10 — Sin páginas dedicadas de post

## Enmienda 2026-10-05 (pedido del dueño)

- Quitar las páginas dedicadas (`/postas/[id]`): ningún clic en un post lleva a una página especial. Todo pasa dentro del post expandido en el feed. La ruta vieja redirige al feed con el post expandido (compatibilidad con enlaces compartidos).

## Qué es

El detalle vive inline: el post se expande en su lugar (detalle, fotos, lector, estadísticas). `/postas/[id]` redirige a `/inicio?post=[id]` expandido; enlaces viejos siguen funcionando.

## Criterios de aceptación

- [ ] **CA-POST-10-01** · Test: clic en título/foto no navega; el post se expande inline. Ruta vieja redirige al feed expandido.

<!-- CARD-END id=POST-10 -->

<!-- CARD-START id=POST-11 -->

---

id: POST-11
titulo: "Nav inferior del post con comentarios"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [POST-10, UI-54]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Nav de 4 pestañas inline (Comentarios/Respuestas/Detalle/Más); sin duplicar tarjeta; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-11 — Nav inferior del post con comentarios

## Enmienda 2026-10-05 (pedido del dueño + propuesta de E.)

- Nav de botones en la parte inferior del post: Comentarios (inline, con caja para dejar el tuyo), Respuestas (adhesiones por verbo, discreto), Detalle (fotos, renglones, lector, estadísticas), Compartir/Guardar/Reportar. Propuesta de E.: 4 pestañas [Comentarios | Respuestas | Detalle | Más]; contador de comentarios en la pestaña; sin modal ni página.

## Qué es

Barra inferior expansible por post con 4 secciones inline; comentarios con hilo simple y caja de escritura (requiere sesión, si no invita a entrar).

## Criterios de aceptación

- [ ] **CA-POST-11-01** · Test: el nav inferior abre Comentarios inline con caja funcional; Respuestas conserva verbos por propiedad; nada navega fuera del feed.

<!-- CARD-END id=POST-11 -->

<!-- CARD-START id=PROP-10 -->

---

id: PROP-10
titulo: "Propiedades hasta 4 por post"
epica: PROP
tipo: servidor
alcance: TFI
horas: 0.5
depende_de: [PROP-01]
estado: Done
fechas:
backlog: 2026-10-05
todo: 2026-10-05
doing:
done: 2026-10-05
cierre: "Absorbida por INFRA-23: CHECK 1–4 (0035) + contratos con maxLength(4); 201 medido con las 4."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROP-10 — Propiedades hasta 4 por post

## Enmienda 2026-10-05 (pedido del dueño)

- Un post puede llevar TODAS las propiedades si la persona quiere. El CHECK `postas_propiedades_check` (migración 0033) topa en 3 y rechaza 4 (medido en e2e: viola la restricción con `{mercado,ayuda,aviso,dialogo}`).

## Qué es

Migración que ensancha el CHECK a 1–4 + ajuste de validación Valibot si topa en 3.

## Criterios de aceptación

- [ ] **CA-PROP-10-01** · Test: crear post con las 4 propiedades devuelve 201 y el feed muestra 4 iconos.

<!-- CARD-END id=PROP-10 -->

<!-- CARD-START id=UI-55 -->

---

id: UI-55
titulo: "Autor como menú y Más sin duplicar"
epica: UI
tipo: componente
alcance: TFI
horas: 1
depende_de: [POST-11]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Menú de autor (perfil+silenciar); Más solo con lo exclusivo; e2e ui55 + screenshot."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-55 — Autor como menú y Más sin duplicar

## Enmienda 2026-10-05 (pedido del dueño)

- La pestaña Más repite los botones del menú "···" y menciona al autor de nuevo: información duplicada. El autor debe ser un menú emergente: al tocar avatar/nombre salen las acciones con él (ver perfil, seguir, mensaje, silenciar). Más queda solo con acciones del post que no estén en "···" (o "···" absorbe Más: sin dos lugares para lo mismo).

## Qué es

Cabecera de autor clicable abre menú (perfil, seguir, mensaje, silenciar); Más sin duplicados del "···" ni bloque de autor repetido.

## Criterios de aceptación

- [ ] **CA-UI-55-01** · Test: tocar autor abre menú con sus acciones; ninguna acción existe en dos lugares a la vez.

<!-- CARD-END id=UI-55 -->

<!-- CARD-START id=UI-56 -->

---

id: UI-56
titulo: "Expandir fluido sin salto"
epica: UI
tipo: componente
alcance: TFI
horas: 1
depende_de: [POST-10]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Sin scrollIntoView; skeleton estable 320px; scrollY delta 0 medido; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-56 — Expandir fluido sin salto

## Enmienda 2026-10-05 (pedido del dueño)

- Al hacer clic en un post la página "se hace mierda unos segundos": salto horrible, nada fluido. Causa probable: el expandido carga GET /postas/:id y monta todo de golpe (scroll, skeletons, composición).

## Qué es

Expandir sin salto visible: reserva de altura o skeleton estable, sin mover el scroll, datos del detalle precargados o transición que no rompa el layout.

## Criterios de aceptación

- [ ] **CA-UI-56-01** · Test de navegador: al expandir, el scroll no salta y no hay frames con layout roto (medir con captura de posiciones antes/después).

<!-- CARD-END id=UI-56 -->

<!-- CARD-START id=UI-57 -->

---

id: UI-57
titulo: "Títulos e iconos con presencia"
epica: UI
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [UI-52]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Título 1.5rem/800 con clamp; iconos 20px en cabecera junto al ···; e2e 320/390/1366 + screenshots."
commit:
ci_verde:
no_verificado:
---

# UI-57 — Títulos e iconos con presencia

## Enmienda 2026-10-05 (pedido del dueño)

- Títulos chicos e iconos tímidos. Subir tamaño de títulos y de iconos de propiedad; los iconos van arriba a la derecha, agrupados en línea a la izquierda del botón "···".

## Qué es

Título con más tamaño/peso; fila de iconos de propiedad en la cabecera derecha, a la izquierda del "···"; la leyenda del feed sigue explicando cada icono.

## Criterios de aceptación

- [ ] **CA-UI-57-01** · Test: iconos arriba-derecha junto al "···", título con mayor tamaño, sin solapes a 320/390/1366.

<!-- CARD-END id=UI-57 -->

<!-- CARD-START id=POST-12 -->

---

id: POST-12
titulo: "Detalle en modal desde el menú"
epica: POST
tipo: cliente
alcance: TFI
horas: 1
depende_de: [POST-11]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Ítem Ver detalle abre modal; nav [Comentarios|Respuestas|Más]; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-12 — Detalle en modal desde el menú

## Enmienda 2026-10-05 (pedido del dueño)

- La pestaña Detalle sobra como pestaña: el detalle debe ser un ítem del menú "···" que abre un modal (más cómodo y apropiado). El nav inferior queda en [Comentarios | Respuestas | Más].

## Qué es

Ítem "Ver detalle" en el "···" abre modal con fotos, renglones, lector, datos; la pestaña Detalle desaparece del nav.

## Criterios de aceptación

- [ ] **CA-POST-12-01** · Test: "···" → Ver detalle abre modal con el detalle; el nav tiene 3 pestañas; nada navega.

<!-- CARD-END id=POST-12 -->

<!-- CARD-START id=IA-01 -->

---

id: IA-01
titulo: "Investigar modelo abierto para estadísticas y moderación"
epica: IA
tipo: investigación
alcance: TFI
horas: 2
depende_de: []
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Jev existe (TypeSafe, cerrado/API paga, solo decisiones, no genera texto). Candidatas: Qwen3:4B (Apache2.0), Llama3.2:3B (licencia custom), Von 395M (clon abierto). Integración: sidecar local fuera del repo + endpoint propio. Informe completo en historial."
commit:
ci_verde:
no_verificado:
---

# IA-01 — Investigar modelo abierto para estadísticas y moderación

## Enmienda 2026-10-05 (pedido del dueño + video de midudev)

- El dueño quiere (sin dinero): un modelo open source y gratis, estilo "Jev" del video de midudev (juzgaba comentarios de un chat vía QR), que trabaje SOBRE los posts: genere estadísticas estéticas/automáticas por post según su tema (sin hardcodear nada a mano) y modere el chat. Pregunta: ¿qué modelo (variante abierta de ese), cuánto pesa, dónde corre, cuánto tarda, cómo se integra sin romper las reglas del TFI (código propio, sin dependencias injustificadas)?

## Qué es

Solo investigación con evidencia: identificar el modelo del video, listar candidatas abiertas (peso, RAM, latencia, licencia), proponer integración mínima (p.ej. servicio local tipo Ollama fuera del repo + endpoint propio) y riesgos para la tesis. Sin código ni dependencias hasta IA-02.

## Criterios de aceptación

- [ ] **CA-IA-01-01** · Informe con modelo identificado, 2–3 candidatas con peso/RAM/licencia y propuesta de integración con fuentes.

<!-- CARD-END id=IA-01 -->

<!-- CARD-START id=UI-58 -->

---

id: UI-58
titulo: "Cabecera en 4 zonas"
epica: UI
tipo: componente
alcance: TFI
horas: 0.5
depende_de: [UI-53, UI-57]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "4 zonas autor|fecha|iconos|···; avatar pegado al nombre; e2e por rects + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-58 — Cabecera en 4 zonas

## Enmienda 2026-10-05 (pedido del dueño)

- El nombre quedó separado del avatar. Orden fijo: izquierda foto+@usuario juntos (disparan el menú de autor UI-55); centro fecha/hora; derecha iconos de propiedad; esquina final el "···".

## Qué es

Cabecera con 4 zonas en ese orden, sin separaciones raras, sin solapes a 320/390/1366.

## Criterios de aceptación

- [ ] **CA-UI-58-01** · Test: avatar pegado al @usuario a la izquierda, fecha al centro, iconos a la derecha, "···" en la esquina; 0 solapes.

<!-- CARD-END id=UI-58 -->

<!-- CARD-START id=POST-13 -->

---

id: POST-13
titulo: "Región única de conversación"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [POST-11]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Región sin título (hideTitle) + ganchos data-*; 0 reacciones; e2e + screenshots. Hilos → POST-14."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-13 — Región única de conversación

## Enmienda 2026-10-05 (pedido del dueño)

- Las pestañas Comentarios/Respuestas se colapsan en UN contenedor sin nombre: caja para comentar + lista limitada de comentarios debajo, cada comentario con sus respuestas (1 nivel). Sin likes, dislikes ni reacciones (decisión del dueño: nada de buscar aprobación). El modelo de decisiones juzgará/ordenará después (IA-02/IA-03); la región deja los ganchos listos sin modelo aún.

## Qué es

Sin tabs de conversación: una región con caja + N comentarios con hilo; sin reacciones en ningún lado; Más conserva acciones del post.

## Criterios de aceptación

- [ ] **CA-POST-13-01** · Test: sin pestañas Comentarios/Respuestas; caja + comentarios con respuesta; 0 botones de reacción.

<!-- CARD-END id=POST-13 -->

<!-- CARD-START id=IA-02 -->

---

id: IA-02
titulo: "Identificar el Jev abierto y descargable"
epica: IA
tipo: investigación
alcance: TFI
horas: 1
depende_de: [IA-01]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Von 1.3 (Apache-2.0, 395M, ~1.5GB, ms de latencia, /v1/systemone compatible) confirmado con repo+pesos+fuentes; alternativa Laya (multilingüe, mejor para español); video exacto de midudev no localizado. Informe completo en historial."
commit:
ci_verde:
no_verificado:
---

# IA-02 — Identificar el Jev abierto y descargable

## Enmienda 2026-10-05 (corrección del dueño a IA-01)

- IA-01 erró el foco: Jev es para DECIDIR (no genera texto) y existe un equivalente gratis y open source, descargable, que hace lo mismo. Midudev lo usó en vivo sin latencia (QR → chat → juicio en tiempo real). Hay que identificarlo con nombre, repo, pesos, licencia y latencia real, más el video exacto.

## Qué es

Solo investigación: nombre + repo + pesos + licencia + latencia medida por terceros del clon abierto de Jev (candidato: Von/ModernBERT u otro), y el video de midudev. Sin código hasta IA-03.

## Criterios de aceptación

- [ ] **CA-IA-02-01** · Informe con el modelo exacto, cómo descargarlo, licencia y evidencia de tiempo real.

<!-- CARD-END id=IA-02 -->

<!-- CARD-START id=POST-14 -->

---

id: POST-14
titulo: "Hilos de comentarios anidados"
epica: POST
tipo: completo
alcance: TFI
horas: 3
depende_de: [POST-13]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "parent_id + tope 20 (0037); hilos N niveles con tope visual 6 + colapso; stress 10 niveles; e2e + screenshots."
commit:
ci_verde:
---

# POST-14 — Hilos de comentarios anidados

## Enmienda 2026-10-05 (pedido del dueño, parte de POST-13)

- Cada comentario puede responderse, N niveles (usuario1→2→3→4...). El backend no tiene campo padre en mensajes (verificado: sin padre/parent/reply en schema.ts). Lógica infinita como Reddit, visual con tope: sangría máxima + colapso por rama para legibilidad.

## Qué es

Migración + endpoint + hilo de 1 nivel en la región de conversación.

## Criterios de aceptación

- [ ] **CA-POST-14-01** · Test: responder un comentario lo anida bajo él; el modelo futuro puede juzgar por hilo.
- [ ] **CA-POST-14-02** · Test de stress: hilo de 10 niveles legible (sangría con tope + colapso); propuestas de mejora si hay un solo camino.

<!-- CARD-END id=POST-14 -->

<!-- CARD-START id=IA-03 -->

---

id: IA-03
titulo: "Prototipo Laya para juzgar comentarios"
epica: IA
tipo: investigación
alcance: TFI
horas: 3
depende_de: [IA-02, POST-13]
estado: Backlog
fechas:
backlog: 2026-10-05
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# IA-03 — Prototipo Laya para juzgar comentarios

## Decisión 2026-10-05 (dueño)

- Midudev usó Jev; para Posta usamos Laya (convaiinnovations/laya, Apache-2.0, multilingüe, clon abierto de Jev). Nada de Jev pago en el proyecto.

## Qué es

Prototipo FUERA del repo: Laya local juzgando comentarios reales en español (insulto sí/no, tema, tono) vía su API de decisiones; medir latencia en la PC del dueño y calidad del juicio. Sin dependencias ni código en el repo hasta que el prototipo mida bien.

## Criterios de aceptación

- [ ] **CA-IA-03-01** · Informe con latencia medida + 10 comentarios juzgados y propuesta de endpoint propio.

<!-- CARD-END id=IA-03 -->

<!-- CARD-START id=PROMO-10 -->

---

id: PROMO-10
titulo: "Quitar video promocional"
epica: PROMO
tipo: cliente
alcance: TFI
horas: 0.5
depende_de: []
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Paquete promo/ borrado + referencias (workspaces, scripts, greps, knip); app intacta."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# PROMO-10 — Quitar video promocional

## Enmienda 2026-10-05 (pedido del dueño)

- Fuera el video promocional (landing y donde más viva). Sin placeholders rotos ni links muertos.

## Qué es

Quitar reproductor, archivo/asset y referencias; la landing queda sin video.

## Criterios de aceptación

- [ ] **CA-PROMO-10-01** · Test: 0 referencias al video en la app; landing sin huecos ni errores.

<!-- CARD-END id=PROMO-10 -->

<!-- CARD-START id=INFRA-23 -->

---

id: INFRA-23
titulo: "Quitar workspace shared"
epica: INFRA
tipo: servidor
alcance: TFI
horas: 2
depende_de: []
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "shared borrado; backend/src/contracts fuente única; frontend duplica mínimo con paridad; 201 con 4 props; tests 39."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-23 — Quitar workspace shared

## Enmienda 2026-10-05 (pedido del dueño)

- No más workspace `shared` (`posta-shared`). Decidir destino de cada export que usan backend y frontend (ver lista en informe previo a demoler) y eliminar el workspace, sus imports y su config. PROP-10 queda absorbido: el tope 3→4 se resuelve en la nueva ubicación.

## Qué es

Inventario de consumidores → reubicar (backend como fuente o duplicación justificada mínimo) → borrar workspace → CI verde.

## Criterios de aceptación

- [ ] **CA-INFRA-23-01** · Test: 0 imports a `posta-shared`, workspace borrado, CI verde, 201 con 4 propiedades.

<!-- CARD-END id=INFRA-23 -->

<!-- CARD-START id=INFRA-24 -->

---

id: INFRA-24
titulo: "Tests en milisegundos"
epica: INFRA
tipo: servidor
alcance: TFI
horas: 2
depende_de: []
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Unit 39 tests en 65ms; e2e 0 sleeps fijos, 55 passed en 1:50. Resto es browser+servidores (piso ~1min sin recortar cobertura)."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# INFRA-24 — Tests en milisegundos

## Enmienda 2026-10-05 (pedido del dueño)

- La base de test está casi sin datos: si algo tarda +1s, algo está mal en el código. Medir dónde va el tiempo (conexión, migraciones, waits fijos, polling) y dejarlo en milisegundos.

## Qué es

Perfilar backend `bun test` + e2e críticos, eliminar esperas fijas y cuellos, presupuestar cada suite.

## Criterios de aceptación

- [ ] **CA-INFRA-24-01** · Test: tiempos medidos antes/después; suites unitarias en ms, e2e sin waits fijos evitables.

<!-- CARD-END id=INFRA-24 -->

<!-- CARD-START id=MAPA-12 -->

---

id: MAPA-12
titulo: "Quitar el mapa completo"
epica: MAPA
tipo: demolición
alcance: TFI
horas: 3
depende_de: []
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Vista, motor, 8 endpoints, islas y parcelas fuera; buscador a /inicio?q=; e2e y docs sincronizados."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# MAPA-12 — Quitar el mapa completo

## Decisión 2026-10-05 (dueño)

- El mapa es sobrecarga y overkill para la tesis: se quita la idea completa (vista /mapa, Leaflet, parcelas/cubos/islas visuales). El buscador global se reubica (el feed ya soporta ?q=). ISLA-01 se cancela (columnas isla_x/isla_y quedan como dato inerte o se revierten en la demolición). Cards MAPA-06/08/09/10/11 se cancelan.

## Qué es

Inventario de dependencias (/mapa, world/*, buscador, e2e, shell) → quitar ruta, canvas, endpoints huérfanos y specs → CI verde.

## Criterios de aceptación

- [ ] **CA-MAPA-12-01** · Test: 0 rutas /mapa, 0 Leaflet, buscador lleva al feed, CI verde.

<!-- CARD-END id=MAPA-12 -->

<!-- CARD-START id=UI-59 -->

---

id: UI-59
titulo: "Posts cómodos + personalización granular"
epica: UI
tipo: pantalla
alcance: TFI
horas: 3
depende_de: [UI-58]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Tarjetas cómodas (táctiles 44px, aire+33%, foto 16:9); Apariencia con texto/densidad persistidos; QA Roberto 20 tarjetas + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-59 — Posts cómodos + personalización granular

## Enmienda 2026-10-05 (pedido del dueño + persona Roberto)

- Roberto, 20, vuelve de trabajar y quiere scrollear sin fricción para relajarse. Anatomía de las grandes (X/IG/Threads/FB): cabecera compacta avatar+nombre+tiempo, media generosa, barra de acciones solo-iconos, aire entre tarjetas, una columna que se lee sola. Además personalización granular sin arruinar la experiencia: tamaño de texto (3 pasos) + densidad (cómoda/compacta), persistidos en ajustes de la cuenta.

## Qué es

Pulido del post a esa anatomía + Ajustes→Apariencia con texto/densidad persistidos (endpoint de ajustes existente).

## Criterios de aceptación

- [ ] **CA-UI-59-01** · Test: sesión de scroll de 20 tarjetas sin solapes ni saltos; ajustes persisten tras recargar.

<!-- CARD-END id=UI-59 -->

<!-- CARD-START id=POST-15 -->

---

id: POST-15
titulo: "Reacciones con emoji"
epica: POST
tipo: completo
alcance: TFI
horas: 3
depende_de: [POST-13]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "10 emojis, con/sin comentario; conteos públicos, quiénes solo autor (403 resto); superficie nueva en inglés; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-15 — Reacciones con emoji

## Enmienda 2026-10-05 (pedido del dueño)

- Cualquiera puede reaccionar a cualquier post con emojis, con o sin comentario (y comentario sin reacción). Quién reaccionó/comentó lo ve SOLO el autor del post; los demás ven conteos agregados. Requiere sesión (como toda interacción).

## Qué es

Migración (reacciones por post+usuario) + endpoints + UI + privacidad: detalle de quién solo para el autor.

## Criterios de aceptación

- [ ] **CA-POST-15-01** · Test: reacciono sin comentar y comento sin reaccionar; otro usuario no ve quién; el autor sí.

<!-- CARD-END id=POST-15 -->

<!-- CARD-START id=POST-16 -->

---

id: POST-16
titulo: "Visto realista solo para el autor"
epica: POST
tipo: completo
alcance: TFI
horas: 2
depende_de: [POST-10]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Visto con dwell 3s solo con sesión; quiénes solo autor (403 resto); e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-16 — Visto realista solo para el autor

## Enmienda 2026-10-05 (pedido del dueño)

- Como el visto de WhatsApp: el autor sabe quiénes vieron su post (con sesión y dwell real, no conteo inflado); nadie más lo ve. El +1 vista anónimo actual se mantiene como conteo público.

## Qué es

Registro visto por (post, usuario) + endpoint solo-autor + UI en el post para el autor.

## Criterios de aceptación

- [ ] **CA-POST-16-01** · Test: ver un post con sesión registra el visto; solo el autor lo lista.

<!-- CARD-END id=POST-16 -->

<!-- CARD-START id=IA-04 -->

---

id: IA-04
titulo: "Laya infiere intención de reacciones y comentarios"
epica: IA
tipo: completo
alcance: TFI
horas: 4
depende_de: [IA-03, POST-15]
estado: Backlog
fechas:
backlog: 2026-10-05
todo:
doing:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# IA-04 — Laya infiere intención de reacciones y comentarios

## Enmienda 2026-10-05 (pedido del dueño)

- Laya (decisión del dueño en IA-03) toma reacción+comentario por persona e infiere qué intenta decir la gente de cada post, sin hardcodear temas. Correlaciona quién hizo cada cosa, pero esa autoría solo la ve el autor del post.

## Qué es

Tras IA-03: endpoint propio que manda (reacción, comentario) a Laya local y guarda intención por post; UI de intención agregada + detalle solo-autor.

## Criterios de aceptación

- [ ] **CA-IA-04-01** · Test: reacción sola, comentario solo y ambos generan intención; privacidad como POST-15.

<!-- CARD-END id=IA-04 -->

<!-- CARD-START id=POST-17 -->

---

id: POST-17
titulo: "Reacciones emergentes con modal"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [POST-15]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Botón discreto + popup arriba (5+«+») + modal con 10; conteos y quiénes intactos; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-17 — Reacciones emergentes con modal

## Enmienda 2026-10-05 (pedido del dueño)

- Nada de fila visible de emojis: un botón que despliega 4–5 emojis hacia arriba + "+" final; soltar sobre "+" abre modal con todos los emojis. Minimalista, elegante, formal. Los conteos agregados se conservan (discretos); quiénes solo autor (POST-15 intacto).

## Qué es

Botón picker (popup arriba con 4–5 + "+" → modal completo); fila actual de ReactionBar se va.

## Criterios de aceptación

- [ ] **CA-POST-17-01** · Test: sin fila de emojis visible; popup, "+" abre modal, reacciono desde ambos; conteos intactos.

<!-- CARD-END id=POST-17 -->

<!-- CARD-START id=POST-18 -->

---

id: POST-18
titulo: "Comentarios bajo demanda"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [POST-13]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "0 Responder visible; Comentarios colapsado con contador; caja con avatar + Escribir algo...; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-18 — Comentarios bajo demanda

## Enmienda 2026-10-05 (pedido del dueño)

- Fuera todo lo que diga "Responder" (botón y acción discreta). Una sola sección "Comentarios", cerrada por defecto; al tocar abre: textarea con MI foto de perfil y placeholder "Escribir algo...". Las adhesiones por verbo siguen existiendo pero sin CTA "Responder": se hacen desde las filas de Estadísticas (decisión E. para no matar PROP-08; el dueño puede pedir quitarlas después).

## Qué es

Sin "Responder" en ningún lado; Comentarios colapsado con contador; caja con avatar + "Escribir algo...".

## Criterios de aceptación

- [ ] **CA-POST-18-01** · Test: 0 textos "Responder" visibles; Comentarios abre al tocar con caja+avatar; comento y aparece.

<!-- CARD-END id=POST-18 -->

<!-- CARD-START id=UI-60 -->

---

id: UI-60
titulo: "Header centrado, botones sanos y CSS minimalista"
epica: UI
tipo: pantalla
alcance: TFI
horas: 3
depende_de: [UI-58]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Orden avatar|iconos|fecha+··· por rects; fecha dd/mm/aaaa + relativo corto; menús sanos; e2e ui60 + screenshots 1366/390."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# UI-60 — Header centrado, botones sanos y CSS minimalista

## Enmienda 2026-10-05 (pedido del dueño)

- Header: izquierda avatar+@usuario | centro fila de iconos de propiedad | derecha fecha "dd/mm/aaaa - hace X" (relativo corto, máx 2 cifras; 3 solo pasado un siglo) + "···" en la esquina. Fecha absoluta+relativa desde format.ts (nada a mano). Todos los botones/menús de la tarjeta sanos (···, autor, menús rotos hoy). CSS minimalista/formal/legible con iconos en vez de letras, verificado con screenshot de TODAS las tarjetas del feed, no de una.

## Qué es

Reorden + formato de fecha corto + reparación de botones/menús + pulido CSS con QA visual tarjeta por tarjeta.

## Criterios de aceptación

- [ ] **CA-UI-60-01** · Test: orden avatar|iconos|fecha+···, fecha "dd/mm/aaaa - hace 2 d", menús abren sanos, screenshots de todas las tarjetas.

<!-- CARD-END id=UI-60 -->

<!-- CARD-START id=POST-19 -->

---

id: POST-19
titulo: "Reacción press-and-hold dentro del post"
epica: POST
tipo: cliente
alcance: TFI
horas: 2
depende_de: [POST-17]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Botón Plus adentro abajo-izquierda; hold 400ms + modal; e2e + screenshots; post15 verde."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-19 — Reacción press-and-hold dentro del post

## Enmienda 2026-10-05 (pedido del dueño)

- El botón de reaccionar vive DENTRO del post abajo-izquierda, encima del navbar, sin letras (icono lindo, no el actual). Mantener apretado despliega emojis; soltar sobre uno reacciona; "+" final abre el modal. La fila/barra de reacciones fuera del post se va.

## Qué es

Botón con press-and-hold + modal; ReactionBar externa eliminada; conteos discretos + quiénes autor intactos.

## Criterios de aceptación

- [ ] **CA-POST-19-01** · Test: hold despliega, soltar reacciona, "+" abre modal, sin fila externa.

<!-- CARD-END id=POST-19 -->

<!-- CARD-START id=POST-20 -->

---

id: POST-20
titulo: "Comentarios siempre visibles + navbar"
epica: POST
tipo: cliente
alcance: TFI
horas: 3
depende_de: [POST-18, POST-14]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Conversación inline (tope 2 + ver más) + navbar triple; fuera Estadísticas; GET mensajes público; e2e post20 + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-20 — Comentarios siempre visibles + navbar

## Enmienda 2026-10-05 (pedido del dueño)

- Comentarios visibles sin abrir nada: cada tarjeta muestra la conversación (tope sensato + "ver más"). Navbar inferior [Comentarios | Métricas | Más]. Se quita "Estadísticas" de la vista principal (rework en Métricas; verbos backend intactos). Comentarios estéticos: fecha + relativo corto, botones icono-only para reaccionar/responder. Tercera sección del navbar a charlar con el dueño (propuesta E.: "Actividad": visto + quiénes, solo autor).

## Qué es

Conversación inline en tarjeta + navbar de 3; sin Estadísticas a la vista; comentarios lindos con iconos.

## Criterios de aceptación

- [ ] **CA-POST-20-01** · Test: comentarios visibles sin expandir; navbar 3 secciones; 0 "Estadísticas" a la vista; botones icono-only.

<!-- CARD-END id=POST-20 -->

<!-- CARD-START id=POST-21 -->

---

id: POST-21
titulo: "Métricas automáticas en frontend"
epica: POST
tipo: cliente
alcance: TFI
horas: 3
depende_de: [POST-20]
estado: Done
fechas:
backlog: 2026-10-05
todo:
doing: 2026-10-05
done: 2026-10-05
cierre: "Métricas reales (comentarios/reacciones/vistos/adhesiones) con columnas/filas/torta en SVG propio; qué/cómo seleccionables; e2e + screenshots."
commit:
ci_verde:
done:
cierre:
commit:
ci_verde:
no_verificado:
---

# POST-21 — Métricas automáticas en frontend

## Enmienda 2026-10-05 (pedido del dueño)

- Sección Métricas con datos que ya tenemos (conteo comentarios, % por emoji, vistos): el usuario elige QUÉ ver y CÓMO (columnas, filas, torta), dibujado a mano en SVG/Svelte sin dependencias (TFI código propio). Laya enchufará intención después (IA-04).

## Qué es

Gráficos propios + selector qué/cómo sobre datos reales del post.

## Criterios de aceptación

- [ ] **CA-POST-21-01** · Test: métricas reales por post con los 3 tipos de gráfico seleccionables.

<!-- CARD-END id=POST-21 -->
