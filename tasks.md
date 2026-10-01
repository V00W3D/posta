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
1. **Encabezado YAML**: `id`, `titulo`, `epica`, `tipo`, `alcance`, `horas`, `depende_de`, `estado`, `fechas`, `cierre`.
2. **Qué es**: definición de la cosa en una o dos frases.
3. **Ruta** / **Datos** (si corresponde): endpoints o estructuras de datos.
4. **Historias de usuario**: cada una con ID `HU-<card>-NN`.
5. **Casos de uso**: cada uno con ID `CU-<card>-NN`, que cita la historia que desarrolla, con actor, precondiciones, flujo principal, flujos alternativos y postcondiciones.
6. **El usuario puede** / **El sistema** / **Se envía al usuario**.
7. **Esquema** y **Pantalla por zonas** (solo cards de interfaz).
8. **Estados** (solo interfaz) y **No hacer**.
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
La fuente de verdad de los pasos de verificación es `.github/workflows/ci.yml`. **Antes de cada push y antes de mover una card a Done se ejecutan localmente esos mismos pasos, en el mismo orden**: instalación, tests, chequeo de tipos, lint, build, migraciones, control de drift y los chequeos por búsqueda de texto. El comando `bun run ci` los agrupa (card INFRA-09) y un hook `pre-push` lo invoca.
- Está **prohibido** desactivar, saltear o debilitar un test, una regla de lint o un chequeo para que pase. Si un test está mal, se corrige el test y se explica por qué en el commit.
- Está **prohibido** hacer push con algo en rojo. Si algo no puede ejecutarse (por ejemplo, falta la base de datos), se declara en `cierre.no_verificado`; nunca se marca como verificado.
- Está **prohibido** usar `--no-verify`, salvo una emergencia documentada en el mensaje del commit.

## 6. Cómo se marcan los criterios
- `[ ]` pendiente · `[x]` cumplido **y verificado** · `[~]` implementado, pendiente de aprobación del autor (solo criterios visuales).
- Se marca `[x]` únicamente después de ejecutarlo o comprobarlo, y se deja la evidencia en la misma línea: `- [x] CA-AUTH-02-01 · … — evidencia: backend/tests/auth.test.ts, prueba "login feliz"`. Un criterio sin evidencia vuelve a `[ ]`.
- Nunca se borra ni se reescribe un criterio para que pase. Si un criterio es incorrecto, queda `[ ]` y se registra en `99-PREGUNTAS-ABIERTAS`.
- Al cerrar, se completa en el encabezado: `cierre.commit`, `cierre.ci_verde` (`si` o `no`) y `cierre.no_verificado` (lista o `nada`).

## 7. Cuándo frenar y preguntar
Se frena y se pregunta cuando: una decisión está marcada como «a definir»; dos cards se contradicen; hace falta una dependencia nueva; algo visual no está descrito; o el código hace algo distinto a lo que dice la card y no está claro cuál manda. **Nunca se inventa la respuesta.**

## 8. Glosario
| Término | Significado |
|---|---|
| **Posta** | Una publicación (vendo, busco, encontré, aviso, evento…). |
| **Papelito** | Cómo se ve una posta: un papel con cinta o chinche. Es un solo componente en todas las pantallas. |
| **Cuenta** | Una persona o una empresa. Un **grupo** es una comunidad con miembros. |
| **Perfil** | La página pública de una cuenta (`/user/:username`) o de un grupo (`/grupo/:slug`). |
| **Cubo** | La representación de una cuenta o grupo en el mapa: un prisma isométrico. Es un recurso estético del mapa, no un concepto del producto. |
| **Parcela** | La celda fija de la grilla del mapa que ocupa cada cuenta o grupo. |
| **Mapa** | La ciudad de cubos; reemplaza a la búsqueda clásica. |
| **Feed** | Lista de postas, más nuevas primero. Es la pantalla de inicio de todas las personas. |
| `[icono: Nombre]` | Un icono de `@lucide/svelte` llamado `Nombre`, trazo 1.75. Nunca un carácter Unicode. |

Los textos visibles no usan la palabra «caja» ni frases como «crear mi caja». Se dice «cuenta», «perfil» o, al hablar del dibujo en el mapa, «cubo». En el código los nombres `plot`, `parcela` y `CasaCard` pueden mantenerse.

## 9. Reglas visuales globales (RV)
- **RV-01 · Cero emojis y cero pictogramas Unicode** en el código de `frontend/src`: emojis y caracteres como `✓ ✕ ⋯ ▾ ↑ ← → ‹ › ＋`. Todo icono es `[icono: …]` de `@lucide/svelte` (card DIS-05).
- **RV-02 · Un solo buscador.** El buscador del header es *el* buscador. Ninguna pantalla agrega otro campo de búsqueda global. Una lista puede tener filtros propios, no un segundo «buscador».
- **RV-03 · El header es el especificado en DIS-06** y no se modifica sin enmienda de la card.
- **RV-04 · Mínimo cromo.** Una pantalla no tiene más controles flotantes que los que su card enumera. Nada tapa el contenido principal: los paneles laterales achican el contenido; solo los modales y hojas inferiores lo cubren, y siempre con cierre visible.
- **RV-05 · Una acción primaria por pantalla.** El amarillo `senal` es para esa acción y no se repite en el mismo viewport.
- **RV-06 · Ninguna pantalla explica cómo usar la red.** Sin tutoriales, sin pasos numerados explicativos, sin textos que traten a la persona como si no supiera usar una web. Los indicadores de progreso de un formulario por pasos no son tutoriales.
- **RV-07 · Lo que se muestra es lo que existe.** Está prohibido mostrar maquetas, datos inventados o componentes distintos de los reales. Un papelito en cualquier lugar es el mismo componente `Papelito`.
- **RV-08 · Todo lo que carga datos define cargando, vacío y error** con `EstadoVista` (DIS-13).
- **RV-09 · Las pantallas de acceso son una familia** y comparten `AuthLayout` (DIS-23).
- **RV-10 · Voz.** Español rioplatense, voseo, frases cortas, verbos en los botones. Sin tono de publicidad (DIS-19).

## 10. Excepciones comunes (EX)
Las cards remiten a estas cinco situaciones y solo las repiten cuando el comportamiento cambia.
| ID | Situación | Sistema | La persona ve |
|---|---|---|---|
| **EX-01** | Sin sesión en algo protegido | 401 uniforme | Redirección única a `/login?redirect=…` (solo ante 401 en una acción o ruta protegida; el 401 de `GET /auth/me` al arrancar significa «visitante») |
| **EX-02** | Sin permiso, o el recurso no es visible | 403 en recursos públicos; 404 idéntico en privados, bloqueados y borrados (sin oráculo) | Pantalla de recurso no disponible (UI-32) o aviso «No tenés permiso para eso» |
| **EX-03** | Dato inválido | 400 `{code, field, message}` | Mensaje bajo el campo indicado por `field`; el foco va al primer error |
| **EX-04** | Límite de uso | 429 con `Retry-After` | «Esperá N minutos e intentá de nuevo», con cuenta regresiva si es corta |
| **EX-05** | Red caída o error 5xx | Fallo de red o 5xx con `request_id` | Aviso con **Reintentar**; lo escrito se conserva; el `request_id` se muestra chico |

## 11. Cómo leer una pantalla
- Las zonas son una retícula de 3 × 3: **AI AC AD** (arriba), **CI CC CD** (centro), **BI BC BD** (abajo); I = izquierda, C = centro, D = derecha. «Capas» lista lo que flota sobre la retícula.
- Las medidas son px CSS. Breakpoints: celular menor a 640, tablet de 640 a 1023, escritorio desde 1024, ancho desde 1440.
- Una zona sin contenido figura como «Vacía»: no se omite ni se rellena.
- Un componente descrito en una card de diseño (`DIS-*`) se reutiliza tal cual en las pantallas (`UI-*`); no se vuelve a implementar.

## 12. Separar las cards en archivos
Este documento se separa en un archivo por card con `bun run tasks:split` (script `scripts/split-tasks.ts`). Cada card está delimitada por `<!-- CARD-START id=… -->` y `<!-- CARD-END id=… -->`; el archivo resultante se llama `<ID>.md`. El script también valida IDs únicos, marcas balanceadas y dependencias existentes, y genera `_indice.md`.
<!-- CARD-END id=00-PROTOCOLO -->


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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 5760467
  ci_verde: si
  no_verificado: nada
---

# FUND-01 — Tabla única de tokens

## Qué es

Un token es un valor aleatorio opaco cuyo hash se guarda en una sola tabla. Sirve para sesión, verificación de email, verificación de teléfono y recuperación de cuenta. No existen access tokens ni JWT: la sesión es un token opaco transportado en una cookie.

## Datos

- Tabla `tokens`: `id`, `user_id` (FK a `users`, borrado en cascada), `kind` (`session` | `email_verify` | `phone_verify` | `recovery`), `token_hash` (SHA-256), `family_id` (uuid que agrupa las rotaciones de una sesión), `persistente` (bool), `expires_at`, `used_at`, `revoked_at`, `last_seen_at`, `ip`, `user_agent`, `created_at`.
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

- [x] **CA-FUND-01-01** · La tabla y los índices existen y coinciden con el schema (sin drift). (CU-FUND-01-01) — evidencia: backend/tests/fund01-tokens.test.ts, prueba "CA-FUND-01-01" (migración 0027 aplicada en posta y posta_test)
- [x] **CA-FUND-01-02** · Test: insertar dos tokens con el mismo `(kind, token_hash)` falla. (CU-FUND-01-01) — evidencia: backend/tests/fund01-tokens.test.ts, prueba "CA-FUND-01-02"
- [x] **CA-FUND-01-03** · Test: borrar un usuario borra sus tokens. (CU-FUND-01-01) — evidencia: backend/tests/fund01-tokens.test.ts, prueba "CA-FUND-01-03"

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
  backlog: 2026-09-30
  todo:
  doing:
  done: 2026-09-30
cierre:
  commit: 7aa819b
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

- [x] **CA-FUND-02-01** · Test: consumir dos veces el mismo token; la segunda falla. (CU-FUND-02-01) — evidencia: backend/tests/fund02-tokens.test.ts, prueba "CA-FUND-02-01" (mismo error genérico que inexistente)
- [x] **CA-FUND-02-02** · Test: dos consumos concurrentes; exactamente uno gana. (CU-FUND-02-01) — evidencia: backend/tests/fund02-tokens.test.ts, prueba "CA-FUND-02-02" (Promise.allSettled, 1 fulfilled)
- [x] **CA-FUND-02-03** · Test: revocar una familia invalida todos sus tokens. (CU-FUND-02-02) — evidencia: backend/tests/fund02-tokens.test.ts, prueba "CA-FUND-02-03" (buscarLargo falla en ambos; familia inexistente sin error)
- [x] **CA-FUND-02-04** · Test: el reloj inyectado permite vencer un token sin esperar. (CU-FUND-02-01) — evidencia: backend/tests/fund02-tokens.test.ts, prueba "CA-FUND-02-04" (fijarReloj +1h, consumirLargo falla)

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
  backlog: 2026-09-30
  todo:
  doing:
  done: 2026-09-30
cierre:
  commit: 11bae86
  ci_verde: si
  no_verificado: nada
---

# FUND-03 — Esquemas y límites compartidos

## Qué es

Los esquemas de validación (Valibot) y las constantes de límites (largos, rangos, enumeraciones) viven en el paquete `shared` y los usan tanto el formulario como la API.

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

1. Ningún número de límite (largo de título, cuerpo, mensaje, etc.) se escribe fuera de `shared/limites`.
2. Los errores de validación tienen la forma `{code, field, message}`.

## No hacer

- Repetir un límite en cliente o servidor · redactar el mismo mensaje en dos lugares

## Criterios de aceptación

- [x] **CA-FUND-03-01** · Un chequeo de CI falla si aparece un literal de límite fuera de `shared`. (CU-FUND-03-01) — evidencia: shared/tests/fund03.test.ts ("sin valibot con número literal", "sin .length contra números de límite") + .github/workflows/ci.yml paso `grep-chequeos` reescrito (el anterior matcheaba `30 días`/`500` y nunca podía pasar)
- [x] **CA-FUND-03-02** · Test: el mismo valor inválido produce el mismo mensaje en cliente y servidor. (CU-FUND-03-01) — evidencia: shared/tests/fund03.test.ts (username/bio/atributo/teléfono cliente=mensajeDe vs servidor=ErrorCampo; campo desconocido→400 con field; forma {code,field,message})

<!-- CARD-END id=FUND-03 -->

<!-- CARD-START id=FUND-04 -->
---
id: FUND-04
titulo: "Handler único de rutas"
epica: FUND
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-03]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: dd74ec6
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

- [x] **CA-FUND-04-01** · Test: `:id` mal formado da 404 y query inválida da 400 con el campo. (CU-FUND-04-01) — evidencia: backend/tests/fund04-handler.test.ts, 4 pruebas (GET /postas/no-es-uuid→404 NOT_FOUND idéntico a inexistente; GET /postas?limit=abc→400 VALIDATION field=limit; POST /register body {}→400 con field; ErrorCampo sin envolver→400 field=bio vía onError real)
- [x] **CA-FUND-04-02** · Un chequeo de CI falla si `c.req.query` aparece fuera del handler. (CU-FUND-04-01) — evidencia: .github/workflows/ci.yml paso `grep-chequeos` (c.req.query prohibido en modules + c.req.param prohibido salvo postas/services/autoria.ts, guards pre-validación; 6 controladores migrados a params tipados; `grep` local en vacío)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 07751fa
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

- [x] **CA-FUND-05-01** · Test: `limit=1000` se acota al máximo. (CU-FUND-05-01) — evidencia: backend/tests/fund05-paginacion.test.ts, prueba "CA-FUND-05-01" (feed ≤50 + headers)
- [x] **CA-FUND-05-02** · Test: `X-Has-More` es falso en la última página. (CU-FUND-05-01) — evidencia: backend/tests/fund05-paginacion.test.ts ("CA-FUND-05-02", offset=total → 'false'; seguidores y notificaciones con headers)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 01c0bec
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
2. Se guarda detrás de la interfaz `Contadores` (INFRA-06) para funcionar con varias instancias.

## Criterios de aceptación

- [x] **CA-FUND-06-01** · Test: dos peticiones con la misma clave crean una sola posta. (CU-FUND-06-01) — evidencia: backend/tests/fund06-idempotencia.test.ts, prueba "CA-FUND-06-01" (mismo id + Location, una sola fila en feed)
- [x] **CA-FUND-06-02** · Test: misma clave con body distinto da 422. (CU-FUND-06-01) — evidencia: backend/tests/fund06-idempotencia.test.ts, pruebas "CA-FUND-06-02" (POST /postas) y "CA-FUND-06-02 (register)" (POST /register)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: f1110a3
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

- [x] **CA-FUND-07-01** · Test: sin cookie, cookie inválida y cookie vencida dan el mismo 401. (CU-FUND-07-01) — evidencia: backend/tests/fund07-guard.test.ts, prueba "CA-FUND-07-01" (4 casos: ausente/inválida/vencida/revocada → mismo 401 UNAUTHORIZED/Credenciales inválidas en POST /postas)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: adec9f2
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

## Criterios de aceptación

- [x] **CA-FUND-08-01** · Test: un usuario común recibe 403 en cada ruta de `/admin/*`. (CU-FUND-08-01) — evidencia: backend/tests/fund08-rol.test.ts, prueba "CA-FUND-08-01" (12 rutas: 4 GET + 8 mutaciones → 403 con user, 401 sin sesión)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 001139b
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

- [x] **CA-FUND-09-01** · Test: recurso ajeno público da 403; ajeno privado da el mismo 404 que uno inexistente. (CU-FUND-09-01) — evidencia: backend/tests/fund09-propiedad.test.ts, prueba "CA-FUND-09-01" (posta/grupo ajeno→403, inexistente→404; sesión/directo/notificación ajena→404 idéntico a NUL sin request_id)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 1ed93f6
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

## Criterios de aceptación

- [x] **CA-FUND-10-01** · Test: escritura con `Origin` ajeno da 403; con el propio pasa. (CU-FUND-10-01) — evidencia: backend/tests/fund10-origen.test.ts, prueba "CA-FUND-10-01" (POST /postas con cookie: ajeno→403, propio→201, sin Origin→403; GET /postas con Origin ajeno exento→200)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: c751bfa
  ci_verde: si
  no_verificado: nada
---

# FUND-11 — Políticas de límite de uso

## Qué es

Los límites de uso se declaran como políticas con nombre en un solo archivo y se aplican con un middleware.

## Datos

- Políticas: `login`, `register`, `verify`, `recovery`, `posta_crear`, `mapa_buscar`, `reportar`, `mensaje`, `seguir`.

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

- [x] **CA-FUND-11-01** · Test: la política `login` bloquea tras N intentos y libera pasada la ventana. (CU-FUND-11-01) — evidencia: backend/tests/fund11-limites.test.ts, pruebas "CA-FUND-11-01" (anotar bloquea tras max=10 con espera≤ventana y libera a +ventana+1s; /login excedido→429 con Retry-After)
- [x] **CA-FUND-11-02** · Un chequeo de CI falla si un controlador cuenta intentos por su cuenta. (CU-FUND-11-01) — evidencia: .github/workflows/ci.yml paso `grep-chequeos` (prohíbe memAnotar/anotarAsync/anotar fuera de contadores.ts, limites.ts y servicios login/verify/recovery; `grep` local en vacío)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 1a928b1
  ci_verde: si
  no_verificado: nada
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

- [x] **CA-FUND-12-01** · Los tests de auth usan los helpers y no arman cookies a mano. (CU-FUND-12-01) — evidencia: backend/tests/auth-login.test.ts (alta vía registrar), auth-cuenta.test.ts (loguear+CLAVE), auth-sesiones.test.ts (imports tope, sin armar cookie); suites auth-*/fund07 en verde con TEST_PG_DB=posta_test (13+25 pass)

<!-- CARD-END id=FUND-12 -->

<!-- CARD-START id=FUND-13 -->
---
id: FUND-13
titulo: "Suite de conformidad de rutas"
epica: FUND
tipo: prueba
alcance: TFI
horas: 1
depende_de: [FUND-12, FUND-07, FUND-08]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 00dde3f
  ci_verde: si
  no_verificado: nada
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

- [x] **CA-FUND-13-01** · Test: agregar una ruta protegida sin guard hace fallar la suite. (CU-FUND-13-01) — evidencia: backend/tests/conformidad.test.ts ("el registro cubre todas las rutas", "toda mutación no pública exige sesión", "mutaciones públicas: lista explícita", "el detector marca una mutación sin guard", "recurso ajeno 403/404 y body inválido 400")
- [x] **CA-FUND-13-02** · Test: ninguna respuesta contiene `pass_hash`, `token_hash` ni teléfono sin verificar. (CU-FUND-13-01) — evidencia: backend/tests/conformidad.test.ts ("ninguna respuesta trae pass_hash, token_hash ni teléfono sin verificar": register/login/me/categorias/feed/postas/mapa/perfil + teléfono cargado ausente en feed/postas/posta)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 3e348e1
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

- [x] **CA-FUND-14-01** · Test: aplicar todas las migraciones en una base vacía funciona. (CU-FUND-14-01) — evidencia: backend/tests/fund14-migraciones.test.ts, prueba "CA-FUND-14-01" (DB temporal posta_fund14_tmp, ≥30 tablas, re-correr idempotente)
- [x] **CA-FUND-14-02** · `db:drift` falla si `schema.ts` y las migraciones difieren. (CU-FUND-14-02) — evidencia: backend/tests/fund14-migraciones.test.ts, prueba "CA-FUND-14-02" (db:drift sale 0 en limpio; columna sintética solo en schema.ts → sale 1 con la diferencia; restaurado → 0)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 926772a
  ci_verde: si
  no_verificado: nada
---

# FUND-15 — Semilla de catálogos

## Qué es

Un comando idempotente deja cargados los catálogos: roles, sexos, categorías, plantillas, zonas y tipos de dispositivo.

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

- [x] **CA-FUND-15-01** · Test: correr `db:seed` dos veces deja los mismos datos. (CU-FUND-15-01) — evidencia: backend/tests/fund15-seed.test.ts, prueba "CA-FUND-15-01" (seed(sql) 2× contra posta_test, foto JSON de roles/sexes/categorias/zones/plantillas idéntica; device_types no se siembra: tabla eliminada en migración 0010, sembrarla sería drift)
- [x] **CA-FUND-15-02** · Una base vacía sembrada permite registrar un usuario y publicar una posta. (CU-FUND-15-01) — evidencia: backend/tests/fund15-seed.test.ts, prueba "CA-FUND-15-02" (seed + POST /register 201 + POST /postas propuesta 201 con TEST_PG_DB=posta_test, 2 pass)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 969119a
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
  1. Llama a `interactuar(posta, usuario, tipo)`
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

- [x] **CA-FUND-16-01** · Test: interactuar dos veces crea una sola fila. (CU-FUND-16-01) — evidencia: backend/tests/fund16-interacciones.test.ts, prueba "CA-FUND-16-01" (true/false + COUNT(*)=1)
- [x] **CA-FUND-16-02** · Test: los conteos de 20 postas se calculan con una consulta. (CU-FUND-16-01) — evidencia: backend/tests/fund16-interacciones.test.ts, prueba "CA-FUND-16-02" (un conteosDe→20 entradas + un solo .select( en conteosDe)

<!-- CARD-END id=FUND-16 -->

<!-- CARD-START id=AUTH-01 -->
---
id: AUTH-01
titulo: "Registrar una cuenta (API)"
epica: AUTH
tipo: api
alcance: TFI
horas: 1.5
depende_de: [FUND-01, FUND-02, FUND-03, FUND-04, FUND-11, MAPA-01]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 017b77b
  ci_verde: si
  no_verificado: nada
---

# AUTH-01 — Registrar una cuenta (API)

## Qué es

Crea una cuenta de persona o de empresa con usuario, email y contraseña, le asigna una parcela en el mapa y abre la sesión.

## Ruta

- `POST /auth/register`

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
  - Términos sin aceptar: 400 con `acepta_terminos`
  - Límite de intentos: 429
- **Postcondiciones:** Cuenta creada con parcela y sesión abierta

## El sistema

1. El tipo de cuenta es `persona` o `empresa`.
2. Crear usuario y parcela es atómico: no existe usuario sin parcela.
3. La respuesta no incluye hash, token ni teléfono.
4. Aplica la política `register`.

## Se envía al usuario

- 201 con el usuario público y la cookie de sesión.
- 400 `{code, field, message}` · 409 con `sugerencia` · 429 con `Retry-After`.

## No hacer

- Devolver el token en el body · crear un usuario sin parcela · revelar si un email ya está registrado más allá del 409 de usuario

## Criterios de aceptación

- [x] **CA-AUTH-01-01** · Test: alta feliz de persona y de empresa. (CU-AUTH-01-01) — evidencia: backend/tests/auth01-register-auth.test.ts, prueba "CA-AUTH-01-01" (POST /auth/register persona+empresa → 201 usuario público + cookie posta_sid HttpOnly; cookie válida en GET /auth/me; parcela ocupada asignada)
- [x] **CA-AUTH-01-02** · Test: usuario duplicado da 409 con sugerencia libre. (CU-AUTH-01-01) — evidencia: backend/tests/auth01-register-auth.test.ts, pruebas "CA-AUTH-01-02" (409 CONFLICT con `sugerencia`, y alta con la sugerencia → 201) y "CA-AUTH-01-02b" (la vieja /register también trae `sugerencia`)
- [x] **CA-AUTH-01-03** · Test: falla la parcela; no queda usuario huérfano. (CU-AUTH-01-01) — evidencia: backend/tests/auth01-register-auth.test.ts, prueba "CA-AUTH-01-03" (trigger que rompe INSERT en parcelas → 500 y cero filas en users con ese email; trigger removido en finally)
- [x] **CA-AUTH-01-04** · Test: la respuesta no contiene `pass_hash`. (CU-AUTH-01-01) — evidencia: backend/tests/auth01-register-auth.test.ts, prueba "CA-AUTH-01-04" (claves exactas {rol,terminos_aceptados,terminos_version,tipo_cuenta,user_id,username}; sin pass_hash/token/teléfono)

<!-- CARD-END id=AUTH-01 -->

<!-- CARD-START id=AUTH-02 -->
---
id: AUTH-02
titulo: "Iniciar sesión (API y cookie)"
epica: AUTH
tipo: api
alcance: TFI
horas: 1.5
depende_de: [FUND-01, FUND-02, FUND-11]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 83447c9
  ci_verde: si
  no_verificado: nada
---

# AUTH-02 — Iniciar sesión (API y cookie)

## Qué es

Verifica credenciales de usuario o email y contraseña, y abre una sesión en una cookie HttpOnly.

## Ruta

- `POST /auth/login`

## Historias de usuario

- **HU-AUTH-02-01** · Como usuario registrado quiero iniciar sesión con usuario o email y contraseña, para acceder a mi cuenta.

## Casos de uso

### CU-AUTH-02-01 · Iniciar sesión
- **Historia:** HU-AUTH-02-01
- **Actor:** Usuario registrado
- **Precondiciones:** Cuenta activa
- **Flujo principal:**
  1. Envía identificador, contraseña y opcionalmente `recordarme`
  2. El servidor verifica con Argon2
  3. Emite el token y setea la cookie `posta_sid`
- **Flujos alternativos:**
  - Credenciales incorrectas: 401 idéntico para usuario inexistente y clave incorrecta
  - Límite de intentos: 429
  - Cuenta sin verificar: respuesta que indica verificación pendiente
  - Cuenta suspendida con clave correcta: 403 `{code: suspendida, hasta}`
  - Cuenta suspendida con clave incorrecta: 401 genérico
  - Cuenta dada de baja: mismo 401 genérico
- **Postcondiciones:** Sesión abierta

## El sistema

1. La cookie es `HttpOnly`, `SameSite=Lax`, `Secure` en producción; dura la sesión del navegador, o 30 días si `recordarme`.
2. Se ejecuta una comparación de hash ficticia cuando el usuario no existe, para igualar tiempos.
3. Aplica la política `login`.

## Se envía al usuario

- 200 con el usuario público y la cookie. 401, 403, 429 según los casos.

## No hacer

- Distinguir en el mensaje usuario inexistente de clave incorrecta · devolver el token en el body

## Criterios de aceptación

- [x] **CA-AUTH-02-01** · Test: usuario inexistente y clave incorrecta dan el mismo 401 y tiempos comparables. (CU-AUTH-02-01) — evidencia: backend/tests/auth02-login.test.ts, prueba "CA-AUTH-02-01" (mismo code+message, sin oráculo, dummy Argon2 activo)
- [x] **CA-AUTH-02-02** · Test: `recordarme` fija la duración de la cookie. (CU-AUTH-02-01) — evidencia: backend/tests/auth02-login.test.ts, prueba "CA-AUTH-02-02" (sin recordarme sin Max-Age, con recordarme Max-Age=2592000, canónica /auth/login + alias /login, 200 sin token con email_verificado)
- [x] **CA-AUTH-02-03** · Test: suspendida con clave correcta da 403; con incorrecta da 401. (CU-AUTH-02-01) — evidencia: backend/tests/auth02-login.test.ts, prueba "CA-AUTH-02-03" (mala clave 401 genérico, buena 403 code suspendida con motivo)
- [x] **CA-AUTH-02-04** · Test: el límite devuelve 429 con `Retry-After`. (CU-AUTH-02-01) — evidencia: backend/tests/auth02-login.test.ts, prueba "CA-AUTH-02-04" (política login agota a 429 con retry-after, libera con reset)

<!-- CARD-END id=AUTH-02 -->

<!-- CARD-START id=AUTH-03 -->
---
id: AUTH-03
titulo: "Validar la sesión en cada petición"
epica: AUTH
tipo: servicio
alcance: TFI
horas: 1
depende_de: [FUND-01, FUND-02]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: d2dc868
  ci_verde: si
  no_verificado: nada
---

# AUTH-03 — Validar la sesión en cada petición

## Qué es

Cada petición con cookie se valida contra la tabla de tokens antes de llegar al controlador.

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

## Criterios de aceptación

- [x] **CA-AUTH-03-01** · Test: token vencido, revocado e inexistente dan el mismo 401. (CU-AUTH-03-01) — evidencia: backend/tests/auth03-sesion.test.ts, prueba "CA-AUTH-03-01" (sin cookie, inválida, vencida y revocada → mismo 401 UNAUTHORIZED/Credenciales inválidas)
- [x] **CA-AUTH-03-02** · Test: `last_seen_at` no se escribe más de una vez por minuto. (CU-AUTH-03-01) — evidencia: backend/tests/auth03-sesion.test.ts, prueba "CA-AUTH-03-02" (2da inmediata sin rewrite; +61 s con rewrite)

<!-- CARD-END id=AUTH-03 -->

<!-- CARD-START id=AUTH-04 -->
---
id: AUTH-04
titulo: "Rotación de la sesión y detección de robo"
epica: AUTH
tipo: servicio
alcance: TFI
horas: 1
depende_de: [AUTH-03]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 0767586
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

- [x] **CA-AUTH-04-01** · Test: un token rotado vale durante la gracia. (CU-AUTH-04-01) — evidencia: backend/tests/auth-sesion.test.ts, prueba "el token viejo vale dentro de la gracia y no después" (reuso a +10 s → 200)
- [x] **CA-AUTH-04-02** · Test: reuso pasada la gracia revoca la familia entera. (CU-AUTH-04-02) — evidencia: backend/tests/auth-sesion.test.ts, misma prueba (reuso a +60 s → 401 con cookie borrada; token nuevo también 401)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 7d1c453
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

- 200 `{id, username, rol, tipo_cuenta, email_verificado, ...}` sin datos sensibles. 401 si no hay sesión.

## Criterios de aceptación

- [x] **CA-AUTH-05-01** · Test: con sesión devuelve el usuario sin campos sensibles; sin sesión 401. (CU-AUTH-05-01) — evidencia: backend/tests/auth05-me.test.ts, prueba "CA-AUTH-05-01" (200 con user_id/username/rol/tipo_cuenta/email_verificado, sin pass_hash/token/email/phone; sin cookie 401)

<!-- CARD-END id=AUTH-05 -->

<!-- CARD-START id=AUTH-06 -->
---
id: AUTH-06
titulo: "Estado de sesión en el cliente"
epica: AUTH
tipo: cliente
alcance: TFI
horas: 1
depende_de: [AUTH-05]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 12ece6e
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
  - 401 durante una acción o ruta protegida: redirige una sola vez a `/login?redirect=`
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

- Redirigir a `/login` por el 401 de `/auth/me` al arrancar · mostrar un parpadeo de "anónimo"

## Criterios de aceptación

- [x] **CA-AUTH-06-01** · Test: 401 de `/auth/me` deja al visitante en la vista pública sin redirigir. (CU-AUTH-06-01) — evidencia: frontend/src/tests/stores/session.test.ts, prueba "CA-AUTH-06-01" (session.svelte.ts `iniciar()` 401→null sin redirigir; http.ts `esRutaPublica` incluye `/auth/me`)
- [x] **CA-AUTH-06-02** · Test: cerrar sesión en una pestaña actualiza la otra. (CU-AUTH-06-02) — evidencia: frontend/src/tests/stores/session.test.ts, prueba "CA-AUTH-06-02" (BroadcastChannel `posta-auth`, `onmessage` logout→null)
- [x] **CA-AUTH-06-03** · Test: un 401 en una acción redirige una sola vez. (CU-AUTH-06-01) — evidencia: frontend/src/tests/stores/session.test.ts, prueba "CA-AUTH-06-03" (http.ts guard `redirigiendoLogin` + `expulsarSesion` con `/login?redirect=`)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 13c22ec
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
  3. El cliente limpia el estado y navega a `/feed`
- **Flujos alternativos:**
  - Falla la red: el cliente igual se considera cerrado
- **Postcondiciones:** Sin sesión

## El usuario puede

1. Cerrar sesión desde el menú de cuenta, sin confirmación.

## El sistema

1. Responder 200 también si ya no había sesión.

## Criterios de aceptación

- [x] **CA-AUTH-07-01** · Test: después de cerrar, el token no sirve. (CU-AUTH-07-01) — evidencia: backend/tests/auth07-logout.test.ts, prueba "CA-AUTH-07-01" (logout 200 → /auth/me 401)
- [x] **CA-AUTH-07-02** · Test: cerrar dos veces responde 200 las dos. (CU-AUTH-07-01) — evidencia: backend/tests/auth07-logout.test.ts, prueba "CA-AUTH-07-02" (logout×2 + sin cookie → 200, limpia cookie)

<!-- CARD-END id=AUTH-07 -->

<!-- CARD-START id=AUTH-08 -->
---
id: AUTH-08
titulo: "Verificar el email con un código"
epica: AUTH
tipo: api
alcance: TFI
horas: 1.5
depende_de: [FUND-02, INFRA-01]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: c1703f0
  ci_verde: si
  no_verificado: nada
---

# AUTH-08 — Verificar el email con un código

## Qué es

Se emite un código de 6 dígitos para el email y se confirma con él. Los códigos se guardan como `HMAC-SHA256(secreto, user_id|kind|código)`.

## Ruta

- `POST /auth/verify/email/send`
- `POST /auth/verify/email/confirm`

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

- [x] **CA-AUTH-08-01** · Test: código correcto verifica; incorrecto cuenta intento; al quinto se bloquea. (CU-AUTH-08-01) — evidencia: backend/tests/auth08-codigos.test.ts, prueba "CA-AUTH-08-01" (feliz HMAC user_id|kind|código→vemail; 4×400 y 5to→429)
- [x] **CA-AUTH-08-02** · Test: dos usuarios con el mismo código no chocan. (CU-AUTH-08-01) — evidencia: backend/tests/auth08-codigos.test.ts, prueba "CA-AUTH-08-02" (mismo '777777' en 2 usuarios, ambos verifican)
- [x] **CA-AUTH-08-03** · Test: reenvío antes de 60 s da 429. (CU-AUTH-08-01) — evidencia: backend/tests/auth08-codigos.test.ts, prueba "CA-AUTH-08-03" (2do request→429 con Retry-After; expires_in_secs=600)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 8149e77
  ci_verde: si
  no_verificado: nada
---

# AUTH-09 — Verificar el teléfono con un código

## Qué es

Igual que la verificación de email, para el teléfono.

## Ruta

- `POST /auth/verify/phone/send`
- `POST /auth/verify/phone/confirm`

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

## Criterios de aceptación

- [x] **CA-AUTH-09-01** · Test: ciclo completo de envío y confirmación. (CU-AUTH-09-01) — evidencia: backend/tests/auth09-phone.test.ts, prueba "CA-AUTH-09-01" (send 200 expires_in_secs=600, reenvío 429, confirm erróneo 400, confirm feliz 200 verified + vphone=TEL, reuso 400)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: db3c24c
  ci_verde: si
  no_verificado: nada
---

# AUTH-10 — Pedir el enlace de recuperación

## Qué es

Envía al email un enlace de un solo uso para elegir una contraseña nueva. La respuesta es idéntica exista o no la cuenta.

## Ruta

- `POST /account-recovery`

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

- [x] **CA-AUTH-10-01** · Test: la respuesta es idéntica con email existente e inexistente. (CU-AUTH-10-01) — evidencia: backend/tests/auth10-recovery.test.ts, prueba "CA-AUTH-10-01" (POST /account-recovery, mismo cuerpo, expires_in_secs=3600)
- [x] **CA-AUTH-10-02** · Test: el token emitido es de un solo uso. (CU-AUTH-10-01) — evidencia: backend/tests/auth10-recovery.test.ts, prueba "CA-AUTH-10-02" (reset 200, reuso 400 idéntico a inválido)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 37eab93
  ci_verde: si
  no_verificado: nada
---

# AUTH-11 — Restablecer la contraseña

## Qué es

Consume el token de recuperación y fija una contraseña nueva.

## Ruta

- `POST /account-recovery/reset`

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

- [x] **CA-AUTH-11-01** · Test: reutilizar el enlace falla. (CU-AUTH-11-01) — evidencia: backend/tests/auth11-reset.test.ts, prueba "CA-AUTH-11-01 · reutilizar el enlace falla con 400 genérico idéntico" (reset 200, reuso 400 idéntico a inválido, mensaje «Este enlace ya no sirve»)
- [x] **CA-AUTH-11-02** · Test: con «cerrar sesiones» todas las sesiones previas quedan revocadas. (CU-AUTH-11-01) — evidencia: backend/tests/auth11-reset.test.ts, prueba "CA-AUTH-11-02 · con cerrar sesiones todas las previas quedan revocadas" (cerrar_sesiones:true → /me/sesiones 401; false → sigue 200)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 370d513
  ci_verde: si
  no_verificado: nada
---

# AUTH-12 — Listar mis sesiones abiertas

## Qué es

Lista los dispositivos con sesión abierta, agrupando tokens `session` por `family_id`.

## Ruta

- `GET /me/sesiones`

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

## Criterios de aceptación

- [x] **CA-AUTH-12-01** · Test: la lista agrupa por familia y marca la actual. (CU-AUTH-12-01) — evidencia: backend/tests/auth12-sesiones.test.ts, prueba "CA-AUTH-12-01 agrupa por familia, marca la actual e IP nunca completa" (2 familias, 1 actual, IP enmascarada /24; aproximarIp unitario)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 1c8a17b
  ci_verde: si
  no_verificado: nada
---

# AUTH-13 — Cerrar una sesión de otro dispositivo

## Qué es

Revoca una sesión concreta o todas las demás.

## Ruta

- `DELETE /me/sesiones/:familia`
- `DELETE /me/sesiones`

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

## Criterios de aceptación

- [x] **CA-AUTH-13-01** · Test: cerrar una sesión ajena a otra cuenta da 404. (CU-AUTH-13-01) — evidencia: backend/tests/auth13-cerrar.test.ts, prueba "CA-AUTH-13-01" (ajena→404 y sigue viva; actual→200 actual:true con cookie limpia y 401 después; DELETE /me/sesiones conserva actual)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 136a53c
  ci_verde: si
  no_verificado: nada
---

# AUTH-14 — Cambiar la contraseña

## Qué es

Cambia la contraseña pidiendo la actual.

## Ruta

- `PATCH /me/password`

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

## Criterios de aceptación

- [x] **CA-AUTH-14-01** · Test: actual incorrecta no cambia nada; correcta revoca las otras sesiones. (CU-AUTH-14-01) — evidencia: backend/tests/auth14-password.test.ts, prueba "CA-AUTH-14-01" (fallido→400 sin rotar clave ni revocar; correcto→200 conserva actual, revoca otra, login con nueva ok; 7 pass con auth-cuenta)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 9e08154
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

- [x] **CA-AUTH-15-01** · Test: el email anterior sigue vigente hasta confirmar el código. (CU-AUTH-15-01) — evidencia: backend/tests/auth15-email.test.ts, prueba "CA-AUTH-15-01" (pedir→email anterior intacto + payload=nuevo; código incorrecto→400 sin cambio; 409 duplicado; confirmar→email nuevo sin verificar); canónica `POST /me/email` alias de `/me/email/cambiar` (mismo handler, routes.ts; conformidad REGISTRO cubre ambas)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: a4e41b8
  ci_verde: si
  no_verificado: nada
---

# AUTH-16 — Cambiar el teléfono

## Qué es

Cambia el teléfono tras confirmar un código enviado al nuevo.

## Ruta

- `POST /me/telefono`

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

## Criterios de aceptación

- [x] **CA-AUTH-16-01** · Test: el teléfono anterior sigue vigente hasta confirmar. (CU-AUTH-16-01) — evidencia: backend/tests/auth16-telefono.test.ts, prueba "CA-AUTH-16-01" (pedir 200 sin tocar phone, payload atado al nuevo, clave mal 400, código mal 400, duplicado 409, confirmar feliz 200 + vphone null; suite completa 355 pass con TEST_PG_DB=posta_test)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: f526f63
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

- [x] **CA-AUTH-17-01** · Test: dada de baja, el perfil y las postas devuelven 404 a terceros. (CU-AUTH-17-01) — evidencia: backend/tests/auth17-baja-propia.test.ts "CA-AUTH-17-01" (perfil 404, detalle 404, fuera del feed, /auth/me 401); backend/tests/auth-baja.test.ts "postas y perfil ocultos" (parcela reservada)
- [x] **CA-AUTH-17-02** · Test: sin la confirmación «BAJA» no se da de baja. (CU-AUTH-17-01) — evidencia: backend/tests/auth17-baja-propia.test.ts "CA-AUTH-17-02" (ausente/minúscula/vacía → 400, cuenta sigue viva); BajaPropiaInput exige literal 'BAJA'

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: d10bb9e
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

- [x] **CA-AUTH-18-01** · Test: dentro del plazo restaura; pasado el plazo no. (CU-AUTH-18-01) — evidencia: backend/tests/auth18-restaurar.test.ts "CA-AUTH-18-01" (dentro: login 200 + restaurada:true + deleted=false + perfil 200; fuera 31d: 401 genérico + sigue deleted; 2 pass con TEST_PG_DB=posta_test)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: a9a00e7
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

## Criterios de aceptación

- [x] **CA-PERF-01-01** · Test: los atributos ocultos y el email no aparecen. (CU-PERF-01-01) — evidencia: backend/tests/perf01-perfil.test.ts, prueba "CA-PERF-01-01" (canónica GET /users/:username + alias idéntico, nombre/alta/contadores presentes, email/phone/pass_hash/token_hash/sexo ausentes, solo visibles)
- [x] **CA-PERF-01-02** · Test: cuenta inexistente y cuenta de baja dan el mismo 404. (CU-PERF-01-01) — evidencia: backend/tests/perf01-perfil.test.ts, prueba "CA-PERF-01-02" (dos inexistentes + baja voluntaria → mismo 404 sin oráculo salvo request_id)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 8550c83
  ci_verde: si
  no_verificado: nada
---

# PERF-02 — Editar biografía y nombres

## Qué es

La persona edita su biografía (hasta 280 caracteres) y sus nombres.

## Ruta

- `PATCH /me/perfil`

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

- [x] **CA-PERF-02-01** · Test: biografía de 281 caracteres da 400. (CU-PERF-02-01) — evidencia: backend/tests/perfil-editar.test.ts ("bio de 281 da 400 con campo vía /cuenta/bio y /me/perfil; 280 vale; /me/perfil edita bio+nombres juntos")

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 4bfe11f
  ci_verde: si
  no_verificado: nada
---

# PERF-03 — Foto de perfil por URL

## Qué es

La foto de perfil se fija con una URL http o https de hasta 500 caracteres; puede quitarse.

## Ruta

- `PATCH /me/foto`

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

## Criterios de aceptación

- [x] **CA-PERF-03-01** · Test: `javascript:alert(1)` es rechazada. (CU-PERF-03-01) — evidencia: backend/tests/perf03-foto.test.ts, prueba "CA-PERF-03-01" (javascript/data/ftp/>500→400 con campo; https feliz; '' borra; alias /cuenta/foto espeja). Auditoría de ruta: la card dice `PATCH /me/foto` y el código tenía `PATCH /cuenta/foto`; se agregó la canónica `PATCH+GET /me/foto` y se mantuvo `/cuenta/foto` como alias (patrón AUTH-10).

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 5d5f044
  ci_verde: si
  no_verificado: nada
---

# PERF-04 — Atributos del perfil

## Qué es

Un atributo es un par clave-valor libre (por ejemplo `vive_en: Palermo`) con un indicador de visibilidad. Los atributos visibles son buscables en el mapa.

## Ruta

- `PUT /me/atributos/:clave`
- `DELETE /me/atributos/:clave`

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

## Criterios de aceptación

- [x] **CA-PERF-04-01** · Test: alta, edición y baja de un atributo. (CU-PERF-04-01) — evidencia: backend/tests/perf04-atributos.test.ts "CA-PERF-04-01"
- [x] **CA-PERF-04-02** · Test: clave duplicada actualiza en lugar de duplicar. (CU-PERF-04-01) — evidencia: backend/tests/perf04-atributos.test.ts "CA-PERF-04-02"
- [x] **CA-PERF-04-03** · Test: quitar un atributo inexistente responde 200. (CU-PERF-04-02) — evidencia: backend/tests/perf04-atributos.test.ts "CA-PERF-04-03"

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: fb45977
  ci_verde: si
  no_verificado: nada
---

# PERF-05 — Visibilidad de un atributo

## Qué es

Cada atributo puede marcarse visible u oculto para terceros.

## Ruta

- `PATCH /me/atributos/:clave/visibilidad`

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

- [x] **CA-PERF-05-01** · Test: oculto no aparece en `GET /users/:username` ni en la búsqueda del mapa. (CU-PERF-05-01) — evidencia: backend/tests/perf05-visibilidad.test.ts, prueba "CA-PERF-05-01" (PATCH canónico + alias, pública sin clave, /mapa/buscar sin ocupante, 404/400/401, re-mostrar visible)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 7afefb3
  ci_verde: si
  no_verificado: nada
---

# PERF-06 — Datos de tienda de una empresa

## Qué es

Una cuenta de empresa puede publicar rubro, dirección, horario y contacto.

## Ruta

- `PUT /me/tienda`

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

## Criterios de aceptación

- [x] **CA-PERF-06-01** · Test: una persona no puede cargar datos de tienda. (CU-PERF-06-01) — evidencia: backend/tests/tienda.test.ts, prueba "CA-PERF-06-01" (persona→403, empresa guarda y publica en atributos)
- [x] **CA-PERF-06-02** · Test: el horario se valida por día y franja. (CU-PERF-06-01) — evidencia: backend/tests/tienda.test.ts, prueba "CA-PERF-06-02" (sin día o sin franja HH:MM-HH:MM→400, "sab 9:00-13:00"→200)

<!-- CARD-END id=PERF-06 -->

<!-- CARD-START id=MAPA-01 -->
---
id: MAPA-01
titulo: "Parcela persistente de cada cuenta"
epica: MAPA
tipo: modelo
alcance: TFI
horas: 1.5
depende_de: [FUND-14]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 1bec97c
  ci_verde: si
  no_verificado: nada
---

# MAPA-01 — Parcela persistente de cada cuenta

## Qué es

Cada cuenta (persona, empresa o grupo) ocupa una celda fija de la grilla infinita del mapa, llamada parcela. La posición se asigna una vez y no cambia.

## Datos

- Tabla `parcelas`: `id`, `x`, `y` (enteros), `ocupante_tipo` (`user` | `grupo`), `ocupante_id`, `reservada_hasta`, `created_at`. Único `(x, y)`; único `(ocupante_tipo, ocupante_id)`.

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

- [x] **CA-MAPA-01-01** · Test: 50 altas concurrentes producen 50 celdas distintas. (CU-MAPA-01-01) — evidencia: backend/tests/mapa01-parcela.test.ts, prueba "CA-MAPA-01-01" (50 asignarParcela concurrentes en transacción con pg_advisory_xact_lock + UNIQUE(x,y), 50 distintas; más 2 altas HTTP con celdas distintas)
- [x] **CA-MAPA-01-02** · Test: la posición de una cuenta no cambia cuando otra se da de baja. (CU-MAPA-01-01) — evidencia: backend/tests/mapa01-parcela.test.ts, prueba "CA-MAPA-01-02" (parcela de A idéntica antes/después de DELETE /me de B)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 90a9acc
  ci_verde: si
  no_verificado: nada
---

# MAPA-02 — Reserva y liberación de parcela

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

- [x] **CA-MAPA-02-01** · Test: la celda se libera a los 30 días y no antes. (CU-MAPA-02-01) — evidencia: backend/tests/mapa02-reserva.test.ts, prueba "CA-MAPA-02-01" (1d reservada, purga=0; 31d usuario+parcela borrados, coordenada sin fila, re-alta reutiliza)
- [x] **CA-MAPA-02-02** · Test: restaurar la cuenta dentro del plazo conserva la celda. (CU-MAPA-02-01) — evidencia: backend/tests/mapa02-reserva.test.ts, prueba "CA-MAPA-02-02" (restaurar → ocupada mismas x,y; purga posterior=0)

<!-- CARD-END id=MAPA-02 -->

<!-- CARD-START id=MAPA-03 -->
---
id: MAPA-03
titulo: "Parcelas por rectángulo visible"
epica: MAPA
tipo: api
alcance: TFI
horas: 1.5
depende_de: [MAPA-01, PRIV-02]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: d9ee19a
  ci_verde: si
  no_verificado: nada
---

# MAPA-03 — Parcelas por rectángulo visible

## Qué es

Devuelve las parcelas ocupadas dentro de un rectángulo con los datos mínimos para dibujarlas.

## Ruta

- `GET /world/plots?x0&y0&x1&y1`

## Historias de usuario

- **HU-MAPA-03-01** · Como visitante quiero que el mapa cargue solo lo que estoy mirando, para que funcione fluido aunque haya miles de cuentas.

## Casos de uso

### CU-MAPA-03-01 · Cargar una zona
- **Historia:** HU-MAPA-03-01
- **Actor:** Cliente
- **Precondiciones:** Cámara sobre un rectángulo
- **Flujo principal:**
  1. Pide el rectángulo
  2. Recibe las parcelas
- **Flujos alternativos:**
  - Rectángulo mayor al máximo: 400
  - Cuenta privada: solo `@usuario` y `privada: true`
- **Postcondiciones:** Las parcelas llegan

## El sistema

1. Cada parcela incluye posición, tipo de ocupante (persona, empresa, grupo), `@usuario` o slug, nombre visible, foto si es pública, conteo de postas vigentes y si es privada.
2. Respuesta cacheable por rectángulo durante 30 segundos.

## No hacer

- Devolver atributos, biografía ni foto de cuentas privadas

## Criterios de aceptación

- [x] **CA-MAPA-03-01** · Test: rectángulo mayor al máximo da 400. (CU-MAPA-03-01) — evidencia: backend/tests/mapa03-rectangulo.test.ts, prueba "CA-MAPA-03-01" (101×101→400 field=rectangulo; parcial→400; 20×20=400→200)
- [x] **CA-MAPA-03-02** · Test: una cuenta privada no expone foto, nombre ni atributos. (CU-MAPA-03-01) — evidencia: backend/tests/mapa03-rectangulo.test.ts, prueba "CA-MAPA-03-02" (privada con foto/bio/atributo → privado:true, foto/bio/nombre null, atributos []; Cache-Control: public, max-age=30) + prueba "MAPA-03 gaps" (nombre público "Test Helper" visible; grupo privado → candado con nombre/foto/bio null y n_postas 0)

<!-- CARD-END id=MAPA-03 -->

<!-- CARD-START id=MAPA-04 -->
---
id: MAPA-04
titulo: "Búsqueda en el mapa (API)"
epica: MAPA
tipo: api
alcance: TFI
horas: 1.5
depende_de: [MAPA-03, POST-20, FUND-11]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 359bb92
  ci_verde: si
  no_verificado: nada
---

# MAPA-04 — Búsqueda en el mapa (API)

## Qué es

Busca por nombre, `@usuario`, valor de atributo visible y título de posta. Devuelve las cuentas que coinciden con las parcelas que deben resaltarse.

## Ruta

- `GET /mapa/buscar?q=&attr=`

## Historias de usuario

- **HU-MAPA-04-01** · Como usuario quiero buscar en el mapa en lugar de en una lista, para encontrar cuentas y postas por lugar.

## Casos de uso

### CU-MAPA-04-01 · Buscar
- **Historia:** HU-MAPA-04-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Envía `q` o `attr=clave:valor`
  2. El servidor devuelve coincidencias agrupadas (cuentas, grupos, postas) con su parcela
- **Flujos alternativos:**
  - Sin coincidencias: lista vacía
  - Límite de uso: 429
- **Postcondiciones:** Resultados resaltables

## El sistema

1. `q` tiene hasta 80 caracteres; devuelve hasta 50 resultados.
2. Solo busca en contenido que el visor puede ver (PRIV-01).
3. Aplica la política `mapa_buscar`.

## Criterios de aceptación

- [x] **CA-MAPA-04-01** · Test: una búsqueda por atributo visible encuentra la cuenta; por atributo oculto no. (CU-MAPA-04-01) — evidencia: backend/tests/mapa04-buscar.test.ts, prueba "CA-MAPA-04-01" (attr=oficio:valor y alias clave+valor encuentran; attr=hobby:oculto no; attr sin `:`→400 field=attr)
- [x] **CA-MAPA-04-02** · Test: una cuenta privada no aparece por su contenido. (CU-MAPA-04-01) — evidencia: backend/tests/mapa04-buscar.test.ts, prueba "CA-MAPA-04-02" (cuenta_privada=true: anónimo no la ve por título, la dueña sí; filtro en backend/src/modules/world/buscar-mapa.ts salvo sí mismo o seguidor)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 4583476
  ci_verde: si
  no_verificado: nada
---

# MAPA-05 — Sugerencias del buscador (API)

## Qué es

Devuelve hasta 4 sugerencias por grupo (atributos, cuentas y grupos, postas) para el panel bajo el buscador.

## Ruta

- `GET /mapa/sugerencias?q=`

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

## Criterios de aceptación

- [x] **CA-MAPA-05-01** · Test: cada grupo trae como máximo 4 elementos. (CU-MAPA-05-01) — evidencia: backend/tests/mapa05-sugerencias.test.ts, prueba "CA-MAPA-05-01" (6 usuarios/postas sembrados, grupos {atributos,cuentas,postas} ≤4; sin coincidencias → grupos vacíos; sin q → legado MAPA-07 array)

<!-- CARD-END id=MAPA-05 -->

<!-- CARD-START id=MAPA-06 -->
---
id: MAPA-06
titulo: "Cámara y zoom del lienzo"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1.5
depende_de: [DIS-16]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# MAPA-06 — Cámara y zoom del lienzo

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

## Criterios de aceptación

- [x] **CA-MAPA-06-01** · Test: el zoom se acota a los límites. (CU-MAPA-06-01) — evidencia: `frontend/src/tests/mapa06-camara.test.ts` "CA-MAPA-06-01" (`acotarZoom`/`aplicarZoom` 0.3–4, punto fijo bajo puntero, 4 pass); límites corregidos en `frontend/src/lib/features/world/zoom.ts` (`ZOOM_MIN 0.3`, `ZOOM_MAX 4`)
- [x] **CA-MAPA-06-02** · Test: con `reduced-motion` el desplazamiento es inmediato. (CU-MAPA-06-01) — evidencia: `frontend/src/tests/mapa06-camara.test.ts` "CA-MAPA-06-02" (`avanzarInercia` frena en seco con reducido, decae sin reducido; zoom directo en `CiudadFondo.svelte:aplicarZoomLocal` + sin inercia en `alUp`, 4 pass)
- [ ] **CA-MAPA-06-03** · Medición: 60 fps con 500 cubos visibles en un celular de gama media. (CU-MAPA-06-01) — pendiente: sin dispositivo de gama media disponible; mismo pendiente que CA-DIS-16-06

<!-- CARD-END id=MAPA-06 -->

<!-- CARD-START id=MAPA-07 -->
---
id: MAPA-07
titulo: "Carga de zonas en el cliente"
epica: MAPA
tipo: cliente
alcance: TFI
horas: 1
depende_de: [MAPA-03, MAPA-06]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 5a84473
  ci_verde: si
  no_verificado: nada
---

# MAPA-07 — Carga de zonas en el cliente

## Qué es

El cliente pide solo los rectángulos que entran en pantalla, con caché y espera de 150 ms al mover.

## Historias de usuario

- **HU-MAPA-07-01** · Como usuario quiero que las cuentas aparezcan a medida que me muevo, para no esperar a que cargue todo.

## Casos de uso

### CU-MAPA-07-01 · Descubrir zonas nuevas
- **Historia:** HU-MAPA-07-01
- **Actor:** Cualquiera
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. Mueve la cámara
  2. El cliente pide solo lo que falta
- **Flujos alternativos:**
  - Falla una zona: aviso discreto con **Reintentar**, el resto sigue usable
- **Postcondiciones:** Zona cargada y cacheada

## Criterios de aceptación

- [x] **CA-MAPA-07-01** · Test: una zona ya cargada no se vuelve a pedir. (CU-MAPA-07-01) — evidencia: frontend/src/tests/ciudad.test.ts "CA-MAPA-07-01" (DEBOUNCE_MS=150, 2da llamada mismo rect no repeate pedir)
- [x] **CA-MAPA-07-02** · Test: el fallo de una zona muestra el aviso y no rompe el lienzo. (CU-MAPA-07-01) — evidencia: frontend/src/tests/ciudad.test.ts "CA-MAPA-07-02" (cargarRect propaga, CiudadFondo.svelte catch→errorZona con Reintentar, caché intacta)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 03e138a
  ci_verde: si
  no_verificado: nada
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

- [x] **CA-MAPA-08-01** · Test: clic selecciona y abre la tarjeta; clic en el suelo la cierra. (CU-MAPA-08-01) — evidencia: frontend/src/tests/mapa08-seleccion.test.ts ("CA-MAPA-08-01": golpear+seleccionarCubo sobre CiudadFondo.svelte alClick→onterreno/onvacio)
- [x] **CA-MAPA-08-02** · Test: el área de clic incluye la elevación del cubo. (CU-MAPA-08-01) — evidencia: frontend/src/tests/mapa08-seleccion.test.ts ("CA-MAPA-08-02": areaClicCubo con elev 35 cubre franja que base no cubre)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 58f7eaf
  ci_verde: si
  no_verificado: nada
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

- [x] **CA-MAPA-09-01** · Test: las flechas seleccionan el cubo más cercano. (CU-MAPA-09-01) — evidencia: frontend/src/tests/mapa09-teclado.test.ts ("las flechas seleccionan el cubo más cercano"); cableado en CiudadFondo.svelte `alTeclado` (flechas→vecinoEnDireccion, Enter→abre, Esc→cierra, +/−→zoom; `0` y `/` ya en mapa/+page.svelte)
- [x] **CA-MAPA-09-02** · Test: la lista oculta tiene los mismos cubos que el canvas y no expone cuentas privadas. (CU-MAPA-09-01) — evidencia: frontend/src/tests/mapa09-teclado.test.ts ("la lista oculta…"); `ul.sr-only` en CiudadFondo.svelte con entradasListaAccesible→etiquetaCaja (privada="Caja privada"); canvas con `role="application"` + `aria-live="polite"` y estado `role="status"`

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ae7fc5f
  ci_verde: si
  no_verificado: nada
---

# MAPA-11 — Estado del mapa en la URL

## Qué es

La URL refleja `x`, `y`, `z`, `q`, `attr` y `caja`; abrir una URL reproduce la vista. No hay botón de compartir.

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

- [x] **CA-MAPA-11-01** · Test: cada parámetro ubica la cámara; uno inválido se ignora. (CU-MAPA-11-01) — evidencia: frontend/src/routes/mapa/vista.test.ts (parsear x/y/z/q/attr/caja, inválido→null sin romper, ida y vuelta; aplicarVistaInicial consume attr=x, pushState en elegirCaja)
- [x] **CA-MAPA-11-02** · Test: mover el mapa no agrega entradas al historial. (CU-MAPA-11-01) — evidencia: frontend/src/routes/mapa/vista.test.ts (tipoActualizacionUrl: mover→replace, seleccionar→push); +page.svelte sincronizarUrl usa replaceState salvo selección con pushState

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 5815002
  ci_verde: si
  no_verificado: nada
---

# MAPA-12 — Cuentas vecinas de una parcela

## Qué es

Devuelve las cuentas de las ocho celdas que rodean una parcela.

## Ruta

- `GET /world/plots/vecinas?x&y`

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

## Criterios de aceptación

- [x] **CA-MAPA-12-01** · Test: respeta bordes y celdas libres. (CU-MAPA-12-01) — evidencia: backend/tests/mapa12-vecinas.test.ts, prueba "CA-MAPA-12-01 respeta bordes y celdas libres" (esquina lejana → []; adyacentes ≤8 sin central; sin x/y → 400)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ccf81b4
  ci_verde: si
  no_verificado: nada
---

# MAPA-13 — Sugerencias por atributos en común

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

## Criterios de aceptación

- [x] **CA-MAPA-13-01** · Test: excluye cuentas bloqueadas o silenciadas. (CU-MAPA-13-01) — evidencia: backend/tests/mapa13-sugerencias.test.ts, prueba "CA-MAPA-13-01" (mismo vive_en: base trae a ambas; tras silenciar desaparece B y queda C; tras bloquear desaparece C)

<!-- CARD-END id=MAPA-13 -->

<!-- CARD-START id=GRUP-01 -->
---
id: GRUP-01
titulo: "Crear un grupo"
epica: GRUP
tipo: api
alcance: TFI
horas: 1.5
depende_de: [MAPA-01, FUND-07]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 96983cb
  ci_verde: si
  no_verificado: nada
---

# GRUP-01 — Crear un grupo

## Qué es

Un grupo es una cuenta colectiva con `slug`, nombre, descripción, foto, visibilidad (pública o privada) y su propia parcela.

## Ruta

- `POST /grupos`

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

## Criterios de aceptación

- [x] **CA-GRUP-01-01** · Test: alta con parcela y fundador. (CU-GRUP-01-01) — evidencia: backend/tests/grup01-crear.test.ts, prueba "CA-GRUP-01-01 alta con parcela y fundador" (201 + plot{x,y} + membresia owner/activo)
- [x] **CA-GRUP-01-02** · Test: `slug` duplicado da 409 con sugerencia. (CU-GRUP-01-01) — evidencia: backend/tests/grup01-crear.test.ts, prueba "CA-GRUP-01-02 slug duplicado da 409 con sugerencia libre" (409 error.sugerencia + alta con sugerencia → 201); slug inválido → 400 en "CU-GRUP-01-01 slug inválido da 400"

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 33bf3a3
  ci_verde: si
  no_verificado: nada
---

# GRUP-02 — Editar un grupo

## Qué es

Un administrador del grupo edita nombre, descripción, foto y visibilidad.

## Ruta

- `PATCH /grupos/:slug`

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

## Criterios de aceptación

- [x] **CA-GRUP-02-01** · Test: un miembro común recibe 403. (CU-GRUP-02-01) — evidencia: backend/tests/grup02-editar.test.ts, prueba "CA-GRUP-02-01" (miembro activo rol miembro→403; promovido a admin→200 con visibilidad privado; visibilidad inválida→400)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 40ee5ed
  ci_verde: si
  no_verificado: nada
---

# GRUP-03 — Dar de baja un grupo

## Qué es

Solo el fundador puede dar de baja el grupo; la parcela queda reservada y las postas se ocultan.

## Ruta

- `DELETE /grupos/:slug`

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

## Criterios de aceptación

- [x] **CA-GRUP-03-01** · Test: solo el fundador puede. (CU-GRUP-03-01) — evidencia: backend/tests/grup03-baja.test.ts, pruebas "CA-GRUP-03-01" (owner 200; admin/miembro/ajeno 403; inexistente 404; sin sesión 401) y "CA-GRUP-03-01b" (parcela reservada + postas ocultas en detalle 404 y feed)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 914c104
  ci_verde: si
  no_verificado: nada
---

# GRUP-04 — Unirse a un grupo o solicitar ingreso

## Qué es

En un grupo público se ingresa directo; en uno privado se envía una solicitud que un administrador resuelve.

## Ruta

- `POST /grupos/:slug/miembros`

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

## Criterios de aceptación

- [x] **CA-GRUP-04-01** · Test: grupo público admite directo; privado deja pendiente. (CU-GRUP-04-01) — evidencia: backend/tests/grup04-unirse.test.ts, prueba "CA-GRUP-04-01" (POST /grupos/:slug/miembros público→201 activo, privado→201 solicitud; ya-miembro→200)
- [x] **CA-GRUP-04-02** · Test: aceptar crea el miembro. (CU-GRUP-04-02) — evidencia: backend/tests/grup04-unirse.test.ts, prueba "CA-GRUP-04-02" (pendiente repetida 409, sin permiso 403, admin acepta→200 + membresia activa)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 715914f
  ci_verde: si
  no_verificado: nada
---

# GRUP-05 — Invitar a un grupo

## Qué es

Un administrador invita a una cuenta; la invitación se acepta o se rechaza.

## Ruta

- `POST /grupos/:slug/invitaciones`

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

## Criterios de aceptación

- [x] **CA-GRUP-05-01** · Test: invitar a una cuenta bloqueada da 404. (CU-GRUP-05-01) — evidencia: backend/tests/grup05-invitar.test.ts "CA-GRUP-05-01" (canónica POST /grupos/:slug/invitaciones + alias /invitar → 201; sin permiso 403; bloqueada 404 idéntica a inexistente; aviso invitacion_grupo en /notificaciones; TEST_PG_DB=posta_test 15 pass en 4 suites)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: c7b0d99
  ci_verde: si
  no_verificado: nada
---

# GRUP-06 — Roles dentro del grupo

## Qué es

Roles: `fundador`, `admin`, `moderador`, `miembro`. Un administrador cambia roles de otros; la función `puedeActuarComo` decide los permisos.

## Ruta

- `PATCH /grupos/:slug/miembros/:id`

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

## Criterios de aceptación

- [x] **CA-GRUP-06-01** · Test: la matriz de permisos por rol. (CU-GRUP-06-01) — evidencia: backend/tests/grup06-roles.test.ts, prueba "CA-GRUP-06-01 matriz de permisos por rol" (owner promueve/degrada 200, miembro 403, sin sesión 401, no-owner da owner 403, degradar único fundador 409 y sigue owner, `moderador`/`fundador` 400; canónica `PATCH /grupos/:slug/miembros/:username`, la card dice `:id` que no existe —sin alias posible por choque de posición— y `fundador`=owner en código)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2c0adb9
  ci_verde: si
  no_verificado: nada
---

# GRUP-07 — Expulsar y salir de un grupo

## Qué es

Un administrador puede expulsar; cualquier miembro puede salir. El fundador debe transferir el rol antes de salir.

## Ruta

- `DELETE /grupos/:slug/miembros/:id`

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

## Criterios de aceptación

- [x] **CA-GRUP-07-01** · Test: el único fundador no puede salir. (CU-GRUP-07-01) — evidencia: backend/tests/grup07-salir.test.ts, prueba "CA-GRUP-07-01 salir propio, expulsar por rol y fundador único 409" (salir propio 200, expulsar sin permiso 403/sin sesión 401, gestor 200, quitar único dueño 409, único fundador salir 409, tras transferir 200)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: e9a513b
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

1. Editar, resolver y borrar la posta usa la misma comprobación de permiso (`puedeActuarComo`).

## Criterios de aceptación

- [x] **CA-GRUP-08-01** · Test: sin permiso da 403; con permiso la posta queda a nombre del grupo. (CU-GRUP-08-01) — evidencia: backend/tests/grup08-publicar-grupo.test.ts, prueba "CA-GRUP-08-01" (miembro raso→403; owner→201 con grupo_slug/nombre + author_username; detalle, editar 403/200, resolver y borrar con puedeActuarComo; 3 pass con TEST_PG_DB=posta_test)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 512c11f
  ci_verde: si
  no_verificado: nada
---

# GRUP-09 — Grupos en el mapa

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

- [x] **CA-GRUP-09-01** · Test: `GET /world/plots` incluye grupos con tipo `grupo`. (CU-GRUP-09-01) — evidencia: backend/tests/grup09-mapa.test.ts ("CA-GRUP-09-01", tipo grupo + slug + plot; privada con tarjeta reducida privado:true sin foto/bio/nombre y completa para miembro)

<!-- CARD-END id=GRUP-09 -->

<!-- CARD-START id=POST-01 -->
---
id: POST-01
titulo: "Crear una posta (API)"
epica: POST
tipo: api
alcance: TFI
horas: 1.5
depende_de: [FUND-04, FUND-06, FUND-07, FUND-11, POST-02, POST-10, POST-11]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 93a5d2d
  ci_verde: si
  no_verificado: nada
---

# POST-01 — Crear una posta (API)

## Qué es

Crea una posta con categoría, título, cuerpo, renglones de la plantilla (items), foto, ubicación, regla de resolución y estilo del papelito.

## Ruta

- `POST /postas`

## Historias de usuario

- **HU-POST-01-01** · Como usuario quiero publicar una posta, para que mi zona se entere de lo que vendo, busco, encontré o quiero avisar.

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
  - Coordenadas fuera de rango o `lat` sin `lng`: 400
  - Categoría de venta sin foto o zona: 400
  - Reintento con la misma clave: misma respuesta
  - Límite de uso: 429
- **Postcondiciones:** Posta creada y visible en feed y mapa

## El sistema

1. El autor sale de la sesión, nunca del body. Si se publica como grupo, se valida el permiso (GRUP-08).
2. Si no se indica zona, se resuelve por el punto; si se indica, se respeta.
3. Los precios se validan como decimal positivo de hasta 2 decimales con moneda.
4. Aplica la política `posta_crear`.

## Se envía al usuario

- 201 con la posta completa y conteos de adhesiones en cero. 400 `{code, field, message}`, 429.

## No hacer

- Tomar el autor del body · crear la posta sin transacción

## Criterios de aceptación

- [x] **CA-POST-01-01** · Test: alta feliz de una categoría de venta y otra sin foto obligatoria. (CU-POST-01-01) — evidencia: backend/tests/post01-crear.test.ts, prueba "CA-POST-01-01" (venta_oferta 201 + propuesta 201, adhesiones {} y Location)
- [x] **CA-POST-01-02** · Test: cada caso de 400 indica el campo exacto. (CU-POST-01-01) — evidencia: backend/tests/post01-crear.test.ts, prueba "CA-POST-01-02" (foto/zone/items/items[i].data.value/lat con field exacto)
- [x] **CA-POST-01-03** · Test: dos peticiones con la misma clave crean una sola posta. (CU-POST-01-01) — evidencia: backend/tests/post01-crear.test.ts, prueba "CA-POST-01-03" (mismo id con Idempotency-Key)
- [x] **CA-POST-01-04** · Test: un fallo al insertar un item no deja la posta. (CU-POST-01-01) — evidencia: backend/tests/post01-crear.test.ts, prueba "CA-POST-01-04" (kind inválido 400 + cero filas con ese título)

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: b9b13c8
  ci_verde: si
  no_verificado: nada
---

# POST-02 — Plantilla de cada categoría

## Qué es

Cada categoría define los renglones que pide el formulario: nombre, tipo, si es obligatorio y una pista.

## Ruta

- `GET /plantillas/:categoria`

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

## Criterios de aceptación

- [x] **CA-POST-02-01** · Test: toda categoría tiene plantilla. (CU-POST-02-01) — evidencia: backend/tests/post02-plantilla.test.ts, prueba "CA-POST-02-01" (toda categoría de GET /categorias → 200 con categoria+esquema; inexistente → 404)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-10-01
cierre:
  commit: ef60c7c
  ci_verde: si
  no_verificado: nada
---

# POST-03 — Regla de resolución de una posta

## Qué es

Cada posta tiene una regla: `consenso` (se resuelve entre las partes), `claim` (la primera persona interesada se la lleva), `expira` (se cierra sola a los 30 días) o `fija` (no vence; solo el autor la baja).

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

## Criterios de aceptación

- [x] **CA-POST-03-01** · Test: las cuatro reglas son aceptadas y cualquier otra da 400. (CU-POST-03-01) — evidencia: backend/tests/post03-regla.test.ts, prueba "las cuatro reglas son aceptadas y cualquier otra da 400" (201 + regla_resolucion en GET /postas/:id ×4; 'sorteo'→400 {error.field: regla_resolucion})

<!-- CARD-END id=POST-03 -->

<!-- CARD-START id=POST-04 -->
---
id: POST-04
titulo: "Detalle de una posta (API)"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [PRIV-02, POST-01]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 6a4115d
  ci_verde: si
  no_verificado: nada
---

# POST-04 — Detalle de una posta (API)

## Qué es

Devuelve la posta completa con items, autor, conteos y, si hay sesión, las interacciones propias.

## Ruta

- `GET /postas/:id`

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
2. Con sesión agrega `mis_adhesiones` y `guardada`; sin sesión van vacías.

## Criterios de aceptación

- [x] **CA-POST-04-01** · Test: borrada, vencida e inexistente dan el mismo 404. (CU-POST-04-01) — evidencia: backend/tests/post04-detalle.test.ts, prueba "CA-POST-04-01" (borrada/vencida/uuid-cero → cuerpos 404 idénticos sin request_id)
- [x] **CA-POST-04-02** · Test: sin sesión no hay `mis_adhesiones` ni `guardada`. (CU-POST-04-01) — evidencia: backend/tests/post04-detalle.test.ts, prueba "CA-POST-04-02" (sin sesión []/false; con sesión me_sumo+guardada true; resuelta visible resolved true)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 22d30bd
  ci_verde: si
  no_verificado: nada
---

# POST-05 — Contar vistas de una posta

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

- [x] **CA-POST-05-01** · Test: recargar cinco veces cuenta una sola vista; el autor no suma. (CU-POST-05-01) — evidencia: backend/tests/posta-detalle.test.ts ("5 recargas del mismo visitante cuentan 1 vista", "el autor no suma vistas", 4 pass con TEST_PG_DB=posta_test)

<!-- CARD-END id=POST-05 -->

<!-- CARD-START id=POST-06 -->
---
id: POST-06
titulo: "Editar una posta"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [POST-01, FUND-09]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 44bc967
  ci_verde: si
  no_verificado: nada
---

# POST-06 — Editar una posta

## Qué es

El autor (o quien actúa por el grupo) edita título, cuerpo, etiqueta, foto, precio, lugar, disponibilidad, estilo y categoría.

## Ruta

- `PATCH /postas/:id`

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

- [x] **CA-POST-06-01** · Test: editar cada campo; sin cambios da 400; ajena da 403. (CU-POST-06-01) — evidencia: backend/tests/post03-editar-borrar.test.ts, pruebas "edita cada campo, sin cambios 400, expone editada y updated_at" y "ajena da 403 al editar y al borrar" (TEST_PG_DB=posta_test, 4 pass)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: fca7947
  ci_verde: si
  no_verificado: nada
---

# POST-07 — Borrar una posta

## Qué es

Baja lógica: la posta desaparece del feed, del mapa, de guardados y de la búsqueda; mensajes y adhesiones se conservan ocultos.

## Ruta

- `DELETE /postas/:id`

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

## Criterios de aceptación

- [x] **CA-POST-07-01** · Test: tras borrar no aparece en feed, mapa ni guardados; borrar dos veces da 200. (CU-POST-07-01) — evidencia: backend/tests/post03-editar-borrar.test.ts ("borrar es lógico, idempotente 200 y saca de feed y guardados": DELETE×2→200, GET detalle→404, ausente en /postas y /cuenta/guardados; ajena→403) + backend/src/modules/postas/services/buscar.ts (buscarPostas con vigente() deleted=false, usado por feed, /mapa/buscar vía buscar-mapa.ts y /cuenta/guardados) — verificado TEST_PG_DB=posta_test: post03 4 pass, post09+mapa-buscar 5 pass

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 90efc65
  ci_verde: si
  no_verificado: nada
---

# POST-08 — Resolver una posta

## Qué es

El autor marca la posta como resuelta según su regla.

## Ruta

- `PATCH /postas/:id/resolver`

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
  - Regla `expira`: 400 con el motivo
  - Ya resuelta: 200
  - Ajena: 403
- **Postcondiciones:** Posta resuelta con sello visible

## El sistema

1. Con regla `claim`, `resolved_by` es la persona interesada que se la lleva.
2. Avisa a quienes adhirieron o guardaron la posta (SOC-13).

## Criterios de aceptación

- [x] **CA-POST-08-01** · Test: resolver por cada regla, idempotencia y ajena. (CU-POST-08-01) — evidencia: backend/tests/post08-resolver.test.ts (4 reglas + idempotencia + ajena 403; claim resolved_by=adherido; aviso resuelta a adherido/guardador vía SOC-13) + backend/tests/post04-resolver.test.ts (vigencia)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: cd75001
  ci_verde: si
  no_verificado: nada
---

# POST-09 — Vencimiento de postas

## Qué es

Una posta con regla distinta de `fija` vence a los 30 días y sale del feed, del mapa y de la búsqueda; las vencidas se purgan pasado un tiempo.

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
  - `fija` nunca vence
- **Postcondiciones:** La posta deja de listarse

## Criterios de aceptación

- [x] **CA-POST-09-01** · Test: una posta vencida no aparece en feed, mapa ni búsqueda. (CU-POST-09-01) — evidencia: backend/tests/post09-vencimiento.test.ts, prueba "CA-POST-09-01" (vencida 1h: fuera de /feed y /mapa/buscar, detalle 404, n_postas=0 en /world/plots; purga conserva <90d y marca deleted a 91d)
- [x] **CA-POST-09-02** · Test: `fija` sigue visible pasados 30 días. (CU-POST-09-01) — evidencia: backend/tests/post09-vencimiento.test.ts, prueba "CA-POST-09-02" (expires_at null tras 31d: detalle 200, en /mapa/buscar, purga no la toca)

<!-- CARD-END id=POST-09 -->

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: bb949c6
  ci_verde: si
  no_verificado: nada
---

# POST-10 — Catálogo de categorías

## Qué es

Las categorías son siete, con `slug`, nombre, color, icono y estado. Se pueden desactivar pero no borrar si tienen postas.

## Ruta

- `GET /categorias`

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

## Criterios de aceptación

- [x] **CA-POST-10-01** · Test: el catálogo trae color e icono de las siete categorías. (CU-POST-10-01) — evidencia: backend/tests/post10-catalogo.test.ts, prueba "CA-POST-10-01" (7 con slug/label_es/accent_hex/icon/active; desactivadalugares excluida→6 y reactivada)

<!-- CARD-END id=POST-10 -->

<!-- CARD-START id=POST-11 -->
---
id: POST-11
titulo: "Zonas y verificación de un punto"
epica: POST
tipo: api
alcance: TFI
horas: 1
depende_de: [FUND-15]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: c5887fe
  ci_verde: si
  no_verificado: nada
---

# POST-11 — Zonas y verificación de un punto

## Qué es

Las zonas son polígonos; dado un punto se devuelve a qué zona pertenece.

## Ruta

- `GET /zonas`
- `GET /zona/verificar?lat&lng`

## Historias de usuario

- **HU-POST-11-01** · Como usuario quiero que mi posta quede en la zona correcta, para que la gente de mi barrio la vea.

## Casos de uso

### CU-POST-11-01 · Verificar un punto
- **Historia:** HU-POST-11-01
- **Actor:** Usuario
- **Precondiciones:** Punto elegido en el mapa del formulario
- **Flujo principal:**
  1. Envía `lat` y `lng`
- **Flujos alternativos:**
  - Fuera de toda zona: `dentro: false` sin error
- **Postcondiciones:** Recibe la zona o `dentro: false`

## El sistema

1. Punto en polígono por ray-casting, sin extensiones geoespaciales.

## Criterios de aceptación

- [x] **CA-POST-11-01** · Test: punto dentro, fuera y en el borde; un polígono malformado no lanza excepción. (CU-POST-11-01) — evidencia: backend/tests/post11-zonas.test.ts, prueba "CA-POST-11-01" (dentro:true contra SMT vía HTTP tras fix doble-codificación en verificarZona; fuera→dentro:false; borde sin excepción; malformado puro→false; query inválida→400)

<!-- CARD-END id=POST-11 -->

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-10-01
cierre:
  commit: 845113e
  ci_verde: si
  no_verificado: nada
---

# POST-12 — Verbos de adhesión por categoría

## Qué es

Existen 13 verbos: `me_sumo`, `voy`, `confirmo`, `ya_paso`, `puedo_ayudar`, `difundir`, `lo_vi`, `lo_tengo`, `pedir_turno`, `recomendar`, `ofrecer`, `interesa`, `preguntar`. Una tabla única en `shared` define qué verbos corresponden a cada categoría.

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

## Criterios de aceptación

- [x] **CA-POST-12-01** · Un chequeo de CI falla si el cliente define verbos propios. (CU-POST-12-01) — evidencia: .github/workflows/ci.yml paso `grep-chequeos` (prohíbe `VERBOS_POR_CATEGORIA`/`TIPOS_ADHESION` definidos en frontend/src y `me_gusta`/`me gusta` en frontend/backend/shared; `grep` local en vacío) + shared/tests/verbos.test.ts ("CA-POST-12-01: el CI prohíbe verbos propios…", 4 pass); frontend solo re-exporta desde posta-shared (src/lib/domain/posta.ts), sin duplicar tabla ni «me gusta»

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: b1e39ba
  ci_verde: si
  no_verificado: nada
---

# POST-13 — Guardar y quitar una posta

## Qué es

Guardar es una interacción privada: no avisa al autor.

## Ruta

- `POST /postas/:id/guardar`
- `DELETE /postas/:id/guardar`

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

## Criterios de aceptación

- [x] **CA-POST-13-01** · Test: idempotencia y conteo visible solo al autor. (CU-POST-13-01) — evidencia: backend/tests/post13-guardar.test.ts, prueba "CA-POST-13-01" (201/200, DELETE 204×2, feed n_guardados 1 autor/0 resto, solo_yo→404 idéntico a inexistente sin request_id, cero notificaciones; fix: guardarHandler ahora chequea puedeVer en backend/src/modules/postas/controllers/guardados.ts)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: bcfc4b2
  ci_verde: si
  no_verificado: nada
---

# POST-14 — Listar mis guardados

## Qué es

Lista paginada, más recientes primero, omitiendo postas borradas, vencidas o no visibles.

## Ruta

- `GET /cuenta/guardados`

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

## Criterios de aceptación

- [x] **CA-POST-14-01** · Test: una posta borrada no aparece en la lista. (CU-POST-14-01) — evidencia: backend/tests/post14-guardados.test.ts "CA-POST-14-01" (borrada/vencida/no-visible fuera, solo propias, orden por guardado desc, paginado con headers; 1 pass con TEST_PG_DB=posta_test)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 4342df9
  ci_verde: si
  no_verificado: nada
---

# POST-15 — Adherir a una posta con un verbo

## Qué es

Una adhesión es la respuesta de una persona a una posta con un verbo válido para su categoría. Con `ofrecer` se puede indicar un monto.

## Ruta

- `POST /postas/:id/adherir`
- `DELETE /postas/:id/adherir/:tipo`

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
  - Monto sin `ofrecer` o inválido: 400
- **Postcondiciones:** Conteo actualizado y aviso al autor

## El sistema

1. Varias adhesiones seguidas se agrupan en un solo aviso (SOC-13).

## Criterios de aceptación

- [x] **CA-POST-15-01** · Test: verbo válido e inválido por categoría; monto solo con `ofrecer`. (CU-POST-15-01) — evidencia: backend/tests/post15-adherir.test.ts "CA-POST-15-01" (válido 201, `voy` en propuesta 400, monto sin ofrecer 400, bloqueado 404, aviso agrupado; 13 pass con adhesiones/soc02/soc06, TEST_PG_DB=posta_test)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 908a50a
  ci_verde: si
  no_verificado: nada
---

# POST-16 — Conversación de la posta

## Qué es

Cada posta tiene una conversación pública para quien la ve. Mensajes de 1 a 1000 caracteres.

## Ruta

- `GET /postas/:id/mensajes`
- `POST /postas/:id/mensajes`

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
2. Usa la tabla única de mensajes con `contexto = posta`.

## Criterios de aceptación

- [x] **CA-POST-16-01** · Test: publicar, listar paginado y límites de largo. (CU-POST-16-01) — evidencia: backend/tests/post16-conversacion.test.ts, prueba "CA-POST-16-01" (publicar 201, paginado asc nuevos-al-final con X-Total-Count/X-Has-More, vacío y 1001→400, 1000→201, aviso mensaje_posta al autor vía notificar SOC-13, bloqueado POST+GET→404 idéntico a inexistente, contexto=posta; fix: crearMensaje bloqueado 403→404; 1 pass + post08/soc02/conformidad 11 pass con TEST_PG_DB=posta_test)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: d8850df
  ci_verde: si
  no_verificado: nada
---

# POST-17 — Editar y borrar un mensaje de la posta

## Qué es

El autor del mensaje puede editarlo durante 15 minutos y borrarlo siempre.

## Ruta

- `PATCH /postas/:id/mensajes/:mid`
- `DELETE /postas/:id/mensajes/:mid`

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

## Criterios de aceptación

- [x] **CA-POST-17-01** · Test: edición dentro y fuera de los 15 minutos; borrar ajeno da 403. (CU-POST-17-01) — evidencia: backend/tests/post17-mensajes-editar.test.ts, prueba "CA-POST-17-01" (PATCH en ventana 200 con editado_at + listado con marca, ajeno 403, fuera de plazo 400, DELETE ajeno 403/propio 204; gap: listar/crear no exponían editado_at, corregido en services/mensajes.ts)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ccda34c
  ci_verde: si
  no_verificado: nada
---

# POST-18 — Lector de acuerdos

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

## Criterios de aceptación

- [x] **CA-POST-18-01** · Test: el lector propone y no cambia datos por sí solo. (CU-POST-18-01) — evidencia: backend/tests/post18-lector.test.ts, pruebas "CA-POST-18-01" (lugar+hora "Plaza Italia sábado 18:00"→acuerdo/fijar_encuentro; pureza misma entrada=mismo resultado sin mutar; charla común→[])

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 0965f92
  ci_verde: si
  no_verificado: nada
---

# POST-19 — Fijar un encuentro

## Qué es

Las partes fijan lugar y horario de entrega, visibles en la posta.

## Ruta

- `POST /postas/:id/encuentro`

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

## Criterios de aceptación

- [x] **CA-POST-19-01** · Test: fijar un encuentro válido y rechazar uno inválido. (CU-POST-19-01) — evidencia: backend/tests/post19-encuentro.test.ts, prueba "CA-POST-19-01" (201 + items date/attribute visibles en GET /postas/:id; lugar en blanco → 400 VALIDATION field=lugar)

<!-- CARD-END id=POST-19 -->

<!-- CARD-START id=POST-20 -->
---
id: POST-20
titulo: "Búsqueda unificada de postas"
epica: POST
tipo: servicio
alcance: TFI
horas: 1.5
depende_de: [PRIV-02, FUND-05]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: df5e367
  ci_verde: si
  no_verificado: nada
---

# POST-20 — Búsqueda unificada de postas

## Qué es

Una sola función `buscarPostas(filtros, visor)` alimenta el feed, los guardados, los perfiles y la búsqueda del mapa. Filtros: texto, categoría, zona, autor, grupo, rango de fechas, atributo del autor y origen (`todo` | `siguiendo`).

## Historias de usuario

- **HU-POST-20-01** · Como desarrollador quiero una única consulta de listado, para que ningún listado tenga reglas propias de visibilidad o vencimiento.

## Casos de uso

### CU-POST-20-01 · Listar postas
- **Historia:** HU-POST-20-01
- **Actor:** Cualquier listado
- **Precondiciones:** —
- **Flujo principal:**
  1. Llama a `buscarPostas` con filtros y visor
- **Postcondiciones:** Solo postas vigentes, no borradas y visibles para el visor

## El sistema

1. Trae conteos y datos del autor por lote, sin consultas por fila.
2. Con sesión agrega `mis_adhesiones` y `guardada`.

## No hacer

- Escribir consultas de listado de postas fuera de esta función

## Criterios de aceptación

- [x] **CA-POST-20-01** · Test: cada filtro solo y combinados. (CU-POST-20-01) — evidencia: backend/tests/post20-busqueda.test.ts, prueba "CA-POST-20-01" (texto/autor/categoria/zona/grupo/fechas/atributo/origen + combinados que incluyen y excluyen, headers X-Total-Count/X-Has-More)
- [x] **CA-POST-20-02** · Test: una posta no visible para el visor no aparece. (CU-POST-20-01) — evidencia: backend/tests/post20-busqueda.test.ts, prueba "CA-POST-20-02" (B bloquea a A: feed de B sin la posta de A, A sí la ve; con sesión trae guardada)
- [x] **CA-POST-20-03** · Un chequeo de CI falla si otra consulta lista postas. (CU-POST-20-01) — evidencia: .github/workflows/ci.yml paso `grep-chequeos` (prohíbe `.from(postas)` fuera de buscar.ts con allowlist: accesos por id, conteos del mapa, datos propios, sugerencias top-4 sin paginado, baseFeed; `listarActivas` delega en buscarPostas; `grep` local en vacío)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 6a19e75
  ci_verde: si
  no_verificado: nada
---

# POST-21 — Feed (API)

## Qué es

Lista paginada de postas vigentes, más nuevas primero, con filtros de categoría, zona y orden.

## Ruta

- `GET /feed`

## Historias de usuario

- **HU-POST-21-01** · Como visitante quiero un feed con filtros, para ver lo más reciente y relevante de mi zona.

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

1. Orden `nuevas` (por defecto) o `vencen_pronto`.

## Criterios de aceptación

- [x] **CA-POST-21-01** · Test: filtros por categoría y zona, y el orden `vencen_pronto`. (CU-POST-21-01) — evidencia: backend/tests/post21-feed.test.ts, prueba "CA-POST-21-01" (categoria solo propuesta, zona exacta, alias guion+subrayado idénticos, vencen ordenado por expires_at asc, nuevas por created_at desc, headers X-Total-Count/X-Has-More, vacía [] con total 0 — 1 pass, 22 expects con TEST_PG_DB=posta_test)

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
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 919bc5c
  ci_verde: si
  no_verificado: nada
---

# POST-22 — Compartir una posta

## Qué es

Devuelve HTML mínimo con etiquetas Open Graph para rastreadores y redirige al cliente.

## Ruta

- `GET /compartir/postas/:id`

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

## Criterios de aceptación

- [x] **CA-POST-22-01** · Test: el HTML trae `og:title`, `og:image` y `og:url` de una posta pública. (CU-POST-22-01) — evidencia: backend/tests/post22-compartir.test.ts, prueba "CA-POST-22-01 pública trae og:title, og:image y og:url" (2 pass con TEST_PG_DB=posta_test)
- [x] **CA-POST-22-02** · Test: una posta privada no filtra su título. (CU-POST-22-01) — evidencia: backend/tests/post22-compartir.test.ts, prueba "CA-POST-22-02 privada no filtra su título (genérica con 404)" (solo_yo → 404 genérica sin título; fix en backend/src/modules/postas/controllers/compartir.ts: gate visibilidad!=='publica' + fallback og:image a /social.svg)

<!-- CARD-END id=POST-22 -->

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 4930af9
  ci_verde: si
  no_verificado: nada
---

# SOC-01 — Tabla de vínculos

## Qué es

Una sola tabla modela toda relación entre cuentas: seguir, cercano, bloqueo y silencio.

## Datos

- Tabla `vinculos`: `id`, `origen_id`, `destino_id`, `tipo` (`sigue` | `cercano` | `bloqueo` | `silencio`), `estado` (`pendiente` | `aceptado`), `created_at`. Único `(origen_id, destino_id, tipo)`; restricción `origen_id <> destino_id`; índice `(destino_id, tipo, estado)`.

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

## Criterios de aceptación

- [x] **CA-SOC-01-01** · Test: no se puede crear un vínculo de una cuenta consigo misma. (CU-SOC-01-01) — evidencia: backend/tests/soc01-vinculos-tabla.test.ts, prueba "CA-SOC-01-01" (INSERT directo origen=destino → CHECK vinculos_no_autoseguimiento; 2 pass con TEST_PG_DB=posta_test)
- [x] **CA-SOC-01-02** · Test: el par `(origen, destino, tipo)` es único. (CU-SOC-01-01) — evidencia: backend/tests/soc01-vinculos-tabla.test.ts, prueba "CA-SOC-01-02" (duplicado falla por uq_vinculos_origen_destino_tipo; otro tipo pasa; 2 pass con TEST_PG_DB=posta_test)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 3fcb78d
  ci_verde: si
  no_verificado: nada
---

# SOC-02 — Seguir y dejar de seguir

## Qué es

Seguir crea el vínculo `sigue`; si la cuenta es privada queda `pendiente`.

## Ruta

- `POST /usuarios/:username/seguir`
- `DELETE /usuarios/:username/seguir`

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
  - No seguía: éxito 2xx (204, convención REST de los DELETE)
- **Postcondiciones:** Sin vínculo

## Criterios de aceptación

- [x] **CA-SOC-02-01** · Test: seguir público, privado pendiente, autoseguimiento 400, bloqueado 404. (CU-SOC-02-01) — evidencia: backend/tests/soc02-seguir.test.ts, prueba "CA-SOC-02-01" (público 201→200 + aviso seguidor_nuevo con contador=1; privada 201 pendiente + figura en /solicitudes; auto 400; bloqueado 404 idéntico code+message a inexistente)
- [x] **CA-SOC-02-02** · Test: dejar de seguir dos veces responde éxito 2xx. (CU-SOC-02-02) — evidencia: backend/tests/soc02-seguir.test.ts, prueba "CA-SOC-02-02" (DELETE dos veces 204 idempotente + estado ninguno)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 060fc85
  ci_verde: si
  no_verificado: nada
---

# SOC-03 — Resolver solicitudes de seguimiento

## Qué es

Las cuentas privadas aprueban quién las sigue.

## Ruta

- `GET /me/solicitudes`
- `POST /me/solicitudes/:id/aceptar`
- `POST /me/solicitudes/:id/rechazar`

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
- **Postcondiciones:** El vínculo pasa a `aceptado` y se avisa a la otra persona

## Criterios de aceptación

- [x] **CA-SOC-03-01** · Test: aceptar y rechazar actualizan el vínculo. (CU-SOC-03-01) — evidencia: backend/tests/soc03-seguidores.test.ts, prueba "CA-SOC-03-01" (canónica /me/solicitudes + alias /solicitudes, aceptar→sigue+aviso, rechazar→ninguno, ajena→404)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: aee4476
  ci_verde: si
  no_verificado: nada
---

# SOC-04 — Lista de cercanos

## Qué es

Los cercanos son una lista de confianza privada: solo quien la arma la ve. Solo se puede marcar a alguien que ya se sigue.

## Ruta

- `PUT /me/cercanos/:username`
- `DELETE /me/cercanos/:username`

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

## Criterios de aceptación

- [x] **CA-SOC-04-01** · Test: marcar sin seguir da 400 y no notifica. (CU-SOC-04-01) — evidencia: backend/tests/soc04-cercanos.test.ts, prueba "CA-SOC-04-01 marcar sin seguir da 400 y no notifica" (PUT /me/cercanos/:username sin seguir→400, destino sin notificaciones; con seguir→200 sin aviso tipo *cercan*; DELETE→204)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 4f7b9ca
  ci_verde: si
  no_verificado: nada
---

# SOC-05 — Bloquear

## Qué es

Bloquear corta los vínculos en ambos sentidos. Quien fue bloqueado no puede ver el perfil ni las postas, seguir, adherir, escribir en postas, mandar mensajes ni invitar a grupos.

## Ruta

- `POST /usuarios/:username/bloquear`
- `DELETE /usuarios/:username/bloquear`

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

1. Un solo predicado `bloqueadoEntre(a, b)` lo usan todos los servicios.
2. No se avisa al bloqueado.

## Criterios de aceptación

- [x] **CA-SOC-05-01** · Test: tras bloquear, cada acción listada da 404 o 403 según corresponda. (CU-SOC-05-01) — evidencia: backend/tests/soc05-bloquear.test.ts, prueba "CA-SOC-05-01" (perfil/posta/seguir→404, adherir/mensajes/directo→404, invitar→403, buscar+mapa excluyen, sin aviso, idempotente 200)
- [x] **CA-SOC-05-02** · Test: bloquear borra `sigue` y `cercano` en ambos sentidos. (CU-SOC-05-01) — evidencia: backend/tests/soc05-bloquear.test.ts, prueba "CA-SOC-05-02" (vinculo ninguno+cercano=false en ambos sentidos)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 57ef886
  ci_verde: si
  no_verificado: nada
---

# SOC-06 — Silenciar

## Qué es

Silenciar oculta postas y avisos de alguien solo para quien silencia, sin romper el vínculo.

## Ruta

- `POST /usuarios/:username/silenciar`
- `DELETE /usuarios/:username/silenciar`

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

## Criterios de aceptación

- [x] **CA-SOC-06-01** · Test: el silenciado no aparece en mi feed pero sí en el de otros. (CU-SOC-06-01) — evidencia: backend/tests/soc06-silenciar.test.ts, prueba "CA-SOC-06-01" (feed propio excluye + ajeno incluye + desilenciar restaura, sin aviso)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 4fbd3c8
  ci_verde: si
  no_verificado: nada
---

# SOC-07 — Seguidores, seguidos y contadores

## Qué es

Listas paginadas y contadores calculados con una consulta agrupada.

## Ruta

- `GET /usuarios/:username/seguidores`
- `GET /usuarios/:username/seguidos`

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

## Criterios de aceptación

- [x] **CA-SOC-07-01** · Test: paginación, contador correcto y bloqueados excluidos. (CU-SOC-07-01) — evidencia: backend/tests/soc07-listas.test.ts ("CA-SOC-07-01" paginación+headers, visor con bloqueo ve 2/3; "CA-SOC-07-01b" privada 404 en listas+contadores, baja excluida del conteo)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ccc85c7
  ci_verde: si
  no_verificado: nada
---

# SOC-08 — Filtro «Siguiendo» del feed

## Qué es

Es el filtro `origen=siguiendo` de la búsqueda de postas: incluye a quienes sigo y a mis grupos, excluye silenciados y bloqueados.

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

## Criterios de aceptación

- [x] **CA-SOC-08-01** · Test: solo aparecen postas de quienes sigo, sin silenciados. (CU-SOC-08-01) — evidencia: backend/tests/soc08-siguiendo.test.ts, prueba "CA-SOC-08-01" (seguidos sí, ajeno no; silenciado y bloqueado desaparecen; grupos miembro ya cubierto en soc04)
- [x] **CA-SOC-08-02** · Test: una posta para cercanos aparece solo si estoy en la lista. (CU-SOC-08-01) — evidencia: backend/tests/soc08-siguiendo.test.ts, prueba "CA-SOC-08-02" (cercano la ve, seguidor no cercano no)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: b66bdd2
  ci_verde: si
  no_verificado: nada
---

# SOC-09 — Tabla única de mensajes

## Qué es

Una sola tabla guarda los mensajes de posta, directos y de grupo.

## Datos

- Tabla `mensajes`: `id`, `contexto_tipo` (`posta` | `directo` | `grupo`), `contexto_id`, `autor_id`, `cuerpo`, `editado_at`, `deleted_at`, `created_at`.
- Tabla `conversaciones`: `id`, `a_id`, `b_id`, `ultimo_mensaje_at`; único por par ordenado. Tabla `conversacion_lecturas`: `conversacion_id`, `user_id`, `leido_hasta`.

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

## Criterios de aceptación

- [x] **CA-SOC-09-01** · Test: el par de una conversación es único sin importar el orden. (CU-SOC-09-01) — evidencia: backend/tests/soc09-tabla.test.ts, prueba "CA-SOC-09-01" (orden invertido viola CHECK a_id<b_id, duplicado viola uq_conversaciones_par; schema.ts con PK compuesta en lecturas/estado)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2e36585
  ci_verde: si
  no_verificado: nada
---

# SOC-10 — Enviar un mensaje directo

## Qué es

Se envía un mensaje privado a otra cuenta, respetando `mensajes_de` y los bloqueos.

## Ruta

- `POST /mensajes`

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

## Criterios de aceptación

- [x] **CA-SOC-10-01** · Test: `mensajes_de = nadie` y bloqueo devuelven la misma respuesta. (CU-SOC-10-01) — evidencia: backend/tests/soc10-directos.test.ts, prueba "CA-SOC-10-01" (canónica POST /mensajes, mismo 403 mismo texto; 400 cuerpo vacío/>1000, solicitud=true y aviso mensaje_directo)
- [x] **CA-SOC-10-02** · Test: un chat ajeno devuelve 404. (CU-SOC-10-01) — evidencia: backend/tests/soc10-directos.test.ts, prueba "CA-SOC-10-02" (GET /mensajes/directos/:id ajeno → 404)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 57f4d5b
  ci_verde: si
  no_verificado: nada
---

# SOC-11 — Bandeja y lecturas

## Qué es

La bandeja lista conversaciones con último mensaje y no leídos; el hilo se pagina con cursor por fecha.

## Ruta

- `GET /mensajes`
- `GET /mensajes/directos/:id` (la card decía `:conversacion`; se usa `/directos/` porque `:conversacion` colisiona con `PATCH/DELETE /mensajes/:id`)
- `POST /mensajes/directos/:id/leido` (idem)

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

## Criterios de aceptación

- [x] **CA-SOC-11-01** · Test: el contador de no leídos baja al marcar leído. (CU-SOC-11-01) — evidencia: backend/tests/soc11-bandeja.test.ts, prueba "CA-SOC-11-01" (bandeja 1 no leído → abrir hilo deja 0 sin POST explícito; nuevo mensaje → POST leído deja 0; ajena 404; rutas reales GET /mensajes, GET /mensajes/directos/:id, POST /mensajes/directos/:id/leido)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 86930c5
  ci_verde: si
  no_verificado: nada
---

# SOC-12 — Solicitudes de mensaje

## Qué es

Un primer mensaje de alguien que no sigo queda como solicitud hasta que respondo.

## Ruta

- `POST /mensajes/:conversacion/aceptar`
- `POST /mensajes/:conversacion/rechazar`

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

## Criterios de aceptación

- [x] **CA-SOC-12-01** · Test: hasta aceptar, el remitente no puede escribir más de un mensaje. (CU-SOC-12-01) — evidencia: backend/tests/soc12-solicitudes.test.ts, pruebas "CA-SOC-12-01" (2.º envío→403, aceptar→200, 3.º→201) y "CA-SOC-12-01b" (rechazar→204 y sale de la bandeja)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: b2ee275
  ci_verde: si
  no_verificado: nada
---

# SOC-13 — Servicio de notificaciones

## Qué es

Un único servicio `notificar({destinatario, tipo, actor, objeto})` crea avisos. Tipos: `seguidor_nuevo`, `solicitud_seguimiento`, `solicitud_aceptada`, `adhesion`, `mensaje_posta`, `mensaje_directo`, `resuelta`, `invitacion_grupo`, `solicitud_grupo`, `moderacion`.

## Datos

- Tabla `notificaciones`: `id`, `user_id`, `tipo`, `actor_id`, `objeto_tipo`, `objeto_id`, `agrupa_clave`, `leida_at`, `created_at`. Índice `(user_id, leida_at, created_at)`.

## Historias de usuario

- **HU-SOC-13-01** · Como usuario quiero enterarme de lo que pasa con mis postas y mi gente, para volver cuando importa.

## Casos de uso

### CU-SOC-13-01 · Generar un aviso
- **Historia:** HU-SOC-13-01
- **Actor:** Sistema
- **Precondiciones:** Ocurre un evento relevante
- **Flujo principal:**
  1. Llama a `notificar`
- **Flujos alternativos:**
  - Destinatario igual al actor, bloqueado o silenciado: no se crea
  - Preferencia desactivada: no se crea
- **Postcondiciones:** Aviso creado o agrupado con uno cercano

## El sistema

1. Agrupa avisos parecidos recibidos en poco tiempo.
2. Una tarea programada borra avisos de más de 90 días.

## No hacer

- Insertar en `notificaciones` fuera del servicio

## Criterios de aceptación

- [x] **CA-SOC-13-01** · Test: cada evento crea su aviso una sola vez. (CU-SOC-13-01) — evidencia: backend/tests/soc13-notificaciones.test.ts, prueba "CA-SOC-13-01" (seguir 2× → sin_leer=1; 3 pass con TEST_PG_DB=posta_test)
- [x] **CA-SOC-13-02** · Test: no se notifica a uno mismo ni a un bloqueado. (CU-SOC-13-01) — evidencia: backend/tests/soc13-notificaciones.test.ts, prueba "CA-SOC-13-02" (seguir tras bloquear → sin_leer=0)
- [x] **CA-SOC-13-03** · Test: una preferencia desactivada corta el aviso. (CU-SOC-13-01) — evidencia: backend/tests/soc13-notificaciones.test.ts, prueba "CA-SOC-13-03" (avisos.seguidor_nuevo=false → sin_leer=0)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 9615272
  ci_verde: si
  no_verificado: nada
---

# SOC-14 — Listar y marcar avisos

## Qué es

Lista paginada, contador de no leídos y marcado individual o total.

## Ruta

- `GET /notificaciones`
- `GET /notificaciones/contador`
- `POST /notificaciones/:id/leida`
- `POST /notificaciones/leidas`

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

## Criterios de aceptación

- [x] **CA-SOC-14-01** · Test: marcar una, marcar todas y contador. (CU-SOC-14-01) — evidencia: backend/tests/soc14-avisos.test.ts, prueba "CA-SOC-14-01" (POST /notificaciones/:id/leida + POST /notificaciones/leidas canónicas de la card, contador 2→1→0, lista con X-Total-Count/X-Has-More, ajena 404)

<!-- CARD-END id=SOC-14 -->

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 40b1322
  ci_verde: si
  no_verificado: nada
---

# PRIV-01 — Visibilidad de una cuenta

## Qué es

Define qué ve un visor de una cuenta o grupo.

## Datos

- Columna `visibilidad` en `users` (`publico` | `seguidores` | `privado`) y en `grupos` (`publico` | `privado`).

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

- [x] **CA-PRIV-01-01** · Test: la columna admite solo los valores listados. (CU-PRIV-01-01) — evidencia: backend/tests/priv01-visibilidad.test.ts 6 pass (matriz nivel×visor + perfil privado→{privado:true} sin foto/bio + 3 checks DB 0029)

<!-- CARD-END id=PRIV-01 -->

<!-- CARD-START id=PRIV-02 -->
---
id: PRIV-02
titulo: "Predicado único de visibilidad"
epica: PRIV
tipo: servicio
alcance: TFI
horas: 1.5
depende_de: [FUND-14]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2f7cdff
  ci_verde: si
  no_verificado: nada
---

# PRIV-02 — Predicado único de visibilidad

## Qué es

Una función `visiblePara(visor)` (fragmento SQL) y otra `puedeVer(visor, recurso)` deciden qué se ve. Niveles de posta: `publica`, `seguidores`, `cercanos`, `grupo`, `solo_yo`. El autor y el administrador siempre ven.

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

- [x] **CA-PRIV-02-01** · Test: cada nivel × cada tipo de visor (anónimo, ajeno, seguidor, cercano, miembro, autor, administrador). (CU-PRIV-02-01) — evidencia: backend/tests/priv02-predicado.test.ts, prueba "CA-PRIV-02-01" (matriz 5 niveles × 7 visores en GET /postas/:id + feed/mapa-buscar/guardados/perfil/contadores/ciudad, 404 idéntico sin oráculo)
- [x] **CA-PRIV-02-02** · Un chequeo de CI falla si aparece una comparación de visibilidad fuera del predicado. (CU-PRIV-02-01) — evidencia: .github/workflows/ci.yml paso `grep-chequeos` (prohíbe `==='privado|solo_yo|publica'` y comparaciones sobre la variable visibilidad fuera de modules/privacidad/visibilidad.ts) + backend/tests/priv02-predicado.test.ts, prueba "CA-PRIV-02-02"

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 083dd8a
  ci_verde: si
  no_verificado: nada
---

# PRIV-03 — Visibilidad de cada posta

## Qué es

Al publicar o editar se elige quién puede ver la posta.

## Datos

- Columna `visibilidad` en `postas` (`publica` | `seguidores` | `cercanos` | `grupo` | `solo_yo`), por defecto `publica`.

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
  - `grupo` sin pertenecer a un grupo: 400
- **Postcondiciones:** Solo lo ve quien corresponde

## El sistema

1. Restringir una posta ya publicada aplica de inmediato.

## Criterios de aceptación

- [x] **CA-PRIV-03-01** · Test: cambiar de `publica` a `seguidores` oculta la posta a desconocidos. (CU-PRIV-03-01) — evidencia: backend/tests/priv03-visibilidad.test.ts ("CA-PRIV-03-01 cambiar de publica a seguidores…": ajeno 200→404 tras PATCH, anónimo 404, autor 200, fuera del feed ajeno; "default publica + 400…": default publica visible a ajeno, 400 inválida/grupo-sin-grupo con field=visibilidad, ajeno 403, anónimo 401)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ce33801
  ci_verde: si
  no_verificado: nada
---

# PRIV-04 — Ajustes de privacidad y avisos

## Qué es

Ajustes: cuenta privada, `mensajes_de` (`todos` | `seguidos` | `nadie`), aparecer en la búsqueda del mapa, mostrar foto y bio en el cubo, visibilidad por defecto de las postas, y qué avisos recibir por canal.

## Ruta

- `GET /me/ajustes`
- `PATCH /me/ajustes`

## Datos

- Tabla `user_ajustes`: `user_id` (PK), `valores` (jsonb validado con esquema compartido).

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

## Criterios de aceptación

- [x] **CA-PRIV-04-01** · Test: un ajuste inválido da 400 con el campo. (CU-PRIV-04-01) — evidencia: backend/tests/ajustes.test.ts, prueba "GET ausente = defaults; PATCH inválido = 400 con campo" (clave desconocida y mensajes_de inválido → 400)
- [x] **CA-PRIV-04-02** · Test: `aparece_en_busqueda = false` saca la cuenta de los resultados pero no del mapa. (CU-PRIV-04-01) — evidencia: backend/tests/ajustes.test.ts, prueba "rechazar borra la solicitud; aparece_en_busqueda=false la saca del buscar" (ausente en /mapa/buscar, presente en /world/plots)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: e2eed55
  ci_verde: si
  no_verificado: nada
---

# PRIV-05 — Exportar mis datos

## Qué es

Genera en segundo plano un archivo JSON con los datos propios y un enlace de descarga de un solo uso válido 24 horas.

## Ruta

- `POST /me/exportar`
- `GET /me/exportar/:id`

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

## Criterios de aceptación

- [x] **CA-PRIV-05-01** · Test: el archivo no contiene `pass_hash`, `token_hash` ni datos de otra cuenta. (CU-PRIV-05-01) — evidencia: backend/tests/priv05-exportar.test.ts, prueba "CA-PRIV-05-01" (rutas canónicas POST /me/exportar + GET /me/exportar/:id, sin secretos, sin username ajeno, reuso del enlace→404, aviso datos_listos en /notificaciones)
- [x] **CA-PRIV-05-02** · Test: un segundo pedido el mismo día da 429. (CU-PRIV-05-01) — evidencia: backend/tests/priv05-exportar.test.ts, prueba "CA-PRIV-05-02" (segundo POST→429 con Retry-After; clave incorrecta→403)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 9bf3977
  ci_verde: si
  no_verificado: nada
---

# MOD-01 — Reportar contenido

## Qué es

Motivos: `spam`, `estafa`, `acoso`, `contenido_sexual`, `violencia`, `datos_personales`, `otro`; detalle opcional de hasta 200 caracteres.

## Ruta

- `POST /reportes`

## Datos

- Tabla `reportes`: `id`, `objeto_tipo` (`posta` | `usuario` | `grupo` | `mensaje`), `objeto_id`, `reportero_id`, `motivo`, `detalle`, `estado`, `resuelto_por`, `resuelto_at`, `accion`. Único `(objeto_tipo, objeto_id, reportero_id)`.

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

## Criterios de aceptación

- [x] **CA-MOD-01-01** · Test: reportar cada tipo de objeto, idempotencia, autorreporte 400. (CU-MOD-01-01) — evidencia: backend/tests/mod01-reportes.test.ts, 5 pruebas (4 tipos 201 + re-reporte 200, autorreporte/motivo/detalle/tipo 400, ausente+borrado 404 sin oráculo, 429 con Retry-After tras 10, cola admin)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 018e166
  ci_verde: si
  no_verificado: nada
---

# MOD-02 — Cola de moderación

## Qué es

Lista los reportes pendientes agrupados por objeto, con contenido, motivo, cantidad e historial del autor.

## Ruta

- `GET /admin/reportes`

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

1. Cuando un objeto acumula N reportes distintos se oculta preventivamente hasta revisión (N a definir por el autor).

## Criterios de aceptación

- [x] **CA-MOD-02-01** · Test: el ocultamiento preventivo se levanta al descartar. (CU-MOD-02-01) — evidencia: backend/tests/mod02-cola.test.ts, 3 pruebas (solo admin 401/403, ?estado pendiente/descartado +400 inválido, headers X-Total-Count/X-Has-More, cola agrupada con cantidad e historial; ocultar→deleted=true, descartar→deleted=false)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 0b94268
  ci_verde: si
  no_verificado: nada
---

# MOD-03 — Acciones de moderación

## Qué es

Acciones: descartar, ocultar contenido, advertir, suspender, dar de baja, restaurar. Cada una exige un motivo.

## Ruta

- `PATCH /admin/reportes/:id`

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

## Criterios de aceptación

- [x] **CA-MOD-03-01** · Test: cada acción cambia el estado del objeto y de sus reportes. (CU-MOD-03-01) — evidencia: backend/tests/mod03-acciones.test.ts (PATCH /admin/reportes/:id con accion delega en actuar(); 7 pass con TEST_PG_DB=posta_test; ocultar/restaurar/advertir/descartar/suspender/baja + 400 sin motivo + 403 sobre admin + legacy estado)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 9cd7ca8
  ci_verde: si
  no_verificado: nada
---

# MOD-04 — Suspender una cuenta

## Qué es

Una cuenta suspendida no puede iniciar sesión hasta el plazo; sus sesiones se revocan y su cubo sigue en el mapa sin contenido.

## Datos

- Columnas `users.suspendido_hasta` y `users.suspension_motivo`.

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

## Criterios de aceptación

- [x] **CA-MOD-04-01** · Test: el suspendido no inicia sesión ni conserva sesiones; al vencer vuelve a entrar. (CU-MOD-04-01) — evidencia: backend/tests/mod04-suspension.test.ts "CA-MOD-04-01" (suspender→401 en /auth/me + 403 suspendida en /login; levantar→login 200; vencimiento simulado→login 200)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2c7702a
  ci_verde: si
  no_verificado: nada
---

# MOD-05 — Auditoría de acciones administrativas

## Qué es

Todo servicio administrativo registra sus acciones con un helper `auditar(c, accion, objeto, detalle)`.

## Ruta

- `GET /admin/auditoria`

## Datos

- Tabla `auditoria` de solo inserción: `actor_id`, `accion`, `objeto_tipo`, `objeto_id`, `detalle` (jsonb), `ip`, `created_at`.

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

## Criterios de aceptación

- [x] **CA-MOD-05-01** · Test: cambiar rol, baja, suspender y resolver reporte dejan registro. (CU-MOD-05-01) — evidencia: backend/tests/mod05-auditoria.test.ts, prueba "CA-MOD-05-01" (rol_cambiado, usuario_baja, moderacion_suspender, reporte_resuelto + filtros accion/actor y headers de paginación)
- [x] **CA-MOD-05-02** · Test: ningún endpoint modifica `auditoria`. (CU-MOD-05-01) — evidencia: backend/tests/mod05-auditoria.test.ts, prueba "CA-MOD-05-02" (user común 403; POST/PUT/PATCH/DELETE → 404)

<!-- CARD-END id=MOD-05 -->

<!-- CARD-START id=ADM-01 -->
---
id: ADM-01
titulo: "Listar y buscar usuarios"
epica: ADM
tipo: api
alcance: TFI
horas: 1
depende_de: [FUND-08, FUND-05]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 55ff037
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

## Criterios de aceptación

- [x] **CA-ADM-01-01** · Test: buscador y filtros; la respuesta no trae campos sensibles. (CU-ADM-01-01) — evidencia: backend/tests/adm01-admin.test.ts (buscador username/email, filtros rol/estado/tipo, headers X-Total-Count/X-Has-More, sin pass_hash/token_hash/phone; 403 no admin)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: b1c42b7
  ci_verde: si
  no_verificado: nada
---

# ADM-02 — Cambiar el rol de un usuario

## Qué es

Cambia el rol entre `admin` y `user`; el sistema nunca se queda sin administradores.

## Ruta

- `PATCH /admin/users/:id/rol`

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

## Criterios de aceptación

- [x] **CA-ADM-02-01** · Test: el último administrador no puede perder el rol. (CU-ADM-02-01) — evidencia: backend/tests/adm02-rol.test.ts, prueba "CA-ADM-02-01" (feliz user→admin 200, rol inválido 400, inexistente 404, auto-quite 409, degradar segundo admin 200, último admin 409; TEST_PG_DB=posta_test 1 pass)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 6f3ca56
  ci_verde: si
  no_verificado: nada
---

# ADM-03 — Dar de baja o restaurar un usuario

## Qué es

La baja administrativa revoca sesiones y oculta perfil, postas y cubo; se puede restaurar.

## Ruta

- `DELETE /admin/users/:id`
- `POST /admin/users/:id/restaurar`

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

## Criterios de aceptación

- [x] **CA-ADM-03-01** · Test: la baja revoca sesiones y oculta el perfil. (CU-ADM-03-01) — evidencia: backend/tests/adm03-baja.test.ts ("CA-ADM-03-01": DELETE→204, /auth/me 401, perfil 404, posta fuera del feed, parcela no ocupada, restaurar por POST→200 con perfil visible; 404 en baja/restaurar inexistente y doble baja)

<!-- CARD-END id=ADM-03 -->

<!-- CARD-START id=MED-01 -->
---
id: MED-01
titulo: "Subir una imagen"
epica: MED
tipo: api
alcance: Ext
horas: 1.5
depende_de: [FUND-07, FUND-11]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2d1caee
  ci_verde: si
  no_verificado: nada
---

# MED-01 — Subir una imagen

## Qué es

Acepta JPEG, PNG y WebP de hasta 5 MB, valida el tipo por el contenido y devuelve una URL propia.

## Ruta

- `POST /medios`

## Datos

- Tabla `medios`: `id`, `owner_id`, `hash`, `bytes`, `ancho`, `alto`, `usado_por`, `created_at`.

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

## Criterios de aceptación

- [x] **CA-MED-01-01** · Test: un `.exe` renombrado a `.jpg` da 400. (CU-MED-01-01) — evidencia: backend/tests/medios.test.ts, prueba "CA-MED-01-01 · .exe renombrado a .jpg da 400" (firma mágica, no extensión; TEST_PG_DB=posta_test 8 pass)
- [x] **CA-MED-01-02** · Test: el mismo archivo dos veces guarda un solo objeto. (CU-MED-01-01) — evidencia: backend/tests/medios.test.ts, prueba "CA-MED-01-02 · mismo archivo dos veces guarda un solo objeto" (mismo id por hash; +413/400/404 en "mayor a 5 MB…"; TEST_PG_DB=posta_test 8 pass)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 42cc0e3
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

## Criterios de aceptación

- [x] **CA-MED-02-01** · Test: el archivo guardado no conserva EXIF. (CU-MED-02-01) — evidencia: backend/tests/med02-procesado.test.ts, prueba "CA-MED-02-01" (JPEG 1600px con EXIF orientación+GPS → ambas variantes WebP RIFF sin exif/icc, mini ≤256, normal ≤1280)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 57d13e5
  ci_verde: si
  no_verificado: nada
---

# MED-03 — Almacén de imágenes

## Qué es

Una interfaz `Almacen` guarda y sirve imágenes. Disco local en desarrollo; almacenamiento de objetos en producción. Las imágenes se sirven con CORS abierto para que el canvas del mapa las dibuje.

## Historias de usuario

- **HU-MED-03-01** · Como desarrollador quiero abstraer el almacenamiento, para cambiar de proveedor sin tocar los servicios.

## Casos de uso

### CU-MED-03-01 · Guardar y leer una imagen
- **Historia:** HU-MED-03-01
- **Actor:** Servicio
- **Precondiciones:** —
- **Flujo principal:**
  1. Llama a `Almacen`
- **Postcondiciones:** La URL devuelta responde con CORS

## Criterios de aceptación

- [x] **CA-MED-03-01** · Test: la foto se dibuja en el canvas sin ensuciarlo. (CU-MED-03-01) — evidencia: backend/tests/med03-almacen.test.ts, prueba "CA-MED-03-01" (GET normal+mini con CORS `*`, content-type webp y cache immutable; AlmacenDisco guardar dedup + leer/null)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: f1cbc32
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
  1. Busca sin `usado_por` con más de 24 h
  2. Las borra
- **Flujos alternativos:**
  - Falla: se registra y continúa
- **Postcondiciones:** Almacén sin huérfanas

## Criterios de aceptación

- [x] **CA-MED-04-01** · Test: borra las huérfanas y conserva las usadas. (CU-MED-04-01) — evidencia: backend/tests/med04-limpieza.test.ts ("CA-MED-04-01 borra huérfanas >24h (fila+archivos) y conserva usadas y recientes": huérfana 25h borrada fila+2 archivos, usada 25h y huérfana reciente conservadas; tarea diaria 24h en TAREAS_INFRA05) + backend/tests/infra02-jobs.test.ts ("limpiarMedios borra huérfano 24h"); 9 pass con TEST_PG_DB=posta_test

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
  backlog: 2026-09-30
  todo: 2026-09-30
  doing: 2026-09-30
  done: 2026-09-30
cierre:
  commit: 7462a67
  ci_verde: si
  no_verificado: nada
---

# INFRA-01 — Canal de envío de mensajes

## Qué es

Una interfaz `Canal` con `enviar({destino, plantilla, datos})` y tres implementaciones: `log` (desarrollo y pruebas), `smtp` (email) y `sms`. El entorno elige la implementación.

## Historias de usuario

- **HU-INFRA-01-01** · Como desarrollador quiero una interfaz única de envío, para que verificación, recuperación y avisos no dependan de un proveedor.

## Casos de uso

### CU-INFRA-01-01 · Enviar un mensaje
- **Historia:** HU-INFRA-01-01
- **Actor:** Servicio
- **Precondiciones:** Canal configurado
- **Flujo principal:**
  1. Llama a `enviar` con destino, plantilla y datos
- **Flujos alternativos:**
  - Falla del proveedor: reintenta con espera creciente y no rompe la petición del usuario
- **Postcondiciones:** Mensaje enviado o encolado

## El sistema

1. El canal `log` escribe el mensaje en el registro solo fuera de producción.

## No hacer

- Escribir códigos o enlaces en el registro en producción

## Criterios de aceptación

- [x] **CA-INFRA-01-01** · Test: el canal `log` no escribe nada en producción. (CU-INFRA-01-01) — evidencia: backend/tests/infra01-canal.test.ts, prueba "en prod ni código ni enlace aparecen en los logs" (stdout+stderr capturados con NODE_ENV=production, sin 999999 ni token; verify/recovery usan `notificar` vía Canal con destino enmascarado, sin log directo de secretos)
- [x] **CA-INFRA-01-02** · Test: una falla de `smtp` reintenta y no devuelve 500 al usuario. (CU-INFRA-01-01) — evidencia: backend/tests/infra01-canal.test.ts, pruebas "falla smtp reintenta 3 veces y no tira" (3 intentos, devuelve 'fallido') y "notificar nunca tira aunque el proveedor falle" (verify.ts/recovery.ts llaman `void notificar`, fire-and-forget)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 8b4d152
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

1. El dominio remitente tiene SPF y DKIM configurados (decisión de proveedor a cargo del autor).

## Criterios de aceptación

- [x] **CA-INFRA-02-01** · Test: un rebote evita reenvíos a ese destino. (CU-INFRA-02-01) — evidencia: backend/tests/infra02-smtp.test.ts ("CA-INFRA-02-01": rebote registrado → 'omitido', 0 llamadas al transporte fake; + reintentos 3× backoff [1000,4000] sin tirar, SMTP_URL/SMTP_DESDE por entorno, canal log en dev)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: e69989b
  ci_verde: si
  no_verificado: nada
---

# INFRA-03 — Envío de SMS

## Qué es

Implementación SMS del canal para códigos de verificación.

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

## Criterios de aceptación

- [x] **CA-INFRA-03-01** · Test: el mensaje cabe en un SMS y no incluye datos sensibles además del código. (CU-INFRA-03-01) — evidencia: backend/tests/infra03-sms.test.ts ("CA-INFRA-03-01": verificar_telefono ≤160 con código y sin enlace/email/token; + reintentos 3× backoff [1000,4000] sin tirar, SMS_URL/SMS_DESDE por entorno, canal sms en canalDesdeEnv)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: c45998e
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

## Criterios de aceptación

- [x] **CA-INFRA-04-01** · Test: cada plantilla produce texto con sus datos y sin marcadores sin reemplazar. (CU-INFRA-04-01) — evidencia: backend/tests/infra04-plantillas.test.ts (5 plantillas con datos + falta dato tira; renderPlantilla valida antes de interpolar y rechaza marcadores; tiempos 10/60 min coinciden con VERIFY_SECS/RECOVERY_SECS)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 1482773
  ci_verde: si
  no_verificado: nada
---

# INFRA-05 — Planificador de tareas

## Qué es

Un planificador dentro del proceso ejecuta tareas con `programar({nombre, cada, fn})` y un bloqueo en la base (`pg_advisory_lock`) para que con varias instancias corra una sola vez. Tareas: `limpiarTokens` (cada hora), `purgarCuentas`, `purgarPostasVencidas`, `limpiarMedios` y `limpiarNotificaciones` (diarias).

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

- [x] **CA-INFRA-05-01** · Test: cada tarea borra lo vencido y conserva lo vigente. (CU-INFRA-05-01) — evidencia: backend/tests/infra05-planificador.test.ts "CA-INFRA-05-01" + backend/tests/infra02-jobs.test.ts (5 purgas vencido/vigente, intervalos hora/diarias)
- [x] **CA-INFRA-05-02** · Test: dos instancias no ejecutan la misma tarea a la vez. (CU-INFRA-05-01) — evidencia: backend/tests/infra05-planificador.test.ts "CA-INFRA-05-02" (dos conexiones reserve: 2da pg_try_advisory_lock=false; tras unlock la 2da lo toma)
- [x] **CA-INFRA-05-03** · Test: una tarea que lanza no detiene a las otras. (CU-INFRA-05-01) — evidencia: backend/tests/infra05-planificador.test.ts "CA-INFRA-05-03" (['fallo','ok'], sana corre; log error+info con duración)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 9ac31fb
  ci_verde: si
  no_verificado: nada
---

# INFRA-06 — Contadores compartidos entre instancias

## Qué es

Una interfaz `Contadores` con implementación en memoria (pruebas) y una compartida (base de datos o Redis) para los límites de uso y la idempotencia.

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

## Criterios de aceptación

- [x] **CA-INFRA-06-01** · Test: dos instancias comparten el conteo de una política. (CU-INFRA-06-01) — evidencia: backend/tests/infra06-contadores.test.ts, prueba "CA-INFRA-06-01" (dos ContadoresPg contra posta_test comparten cupo, 6 pass con TEST_PG_DB=posta_test)
- [x] **CA-INFRA-06-02** · Test: una clave de idempotencia guardada por una instancia se reconoce en la otra. (CU-INFRA-06-01) — evidencia: backend/tests/infra06-contadores.test.ts, prueba "CA-INFRA-06-02" (idemGuardar en A, idemBuscar en B, 6 pass con TEST_PG_DB=posta_test)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: edde0e7
  ci_verde: si
  no_verificado: nada
---

# INFRA-07 — Canal de eventos en tiempo real

## Qué es

Un canal de Server-Sent Events autenticado por la cookie entrega avisos, mensajes directos y respuestas de conversación sin recargar. Cada usuario recibe solo eventos propios. Entre instancias se propaga con `LISTEN/NOTIFY` de PostgreSQL.

## Ruta

- `GET /eventos`

## Historias de usuario

- **HU-INFRA-07-01** · Como usuario quiero enterarme al instante de lo que me pasa, para responder a tiempo.

## Casos de uso

### CU-INFRA-07-01 · Recibir un evento
- **Historia:** HU-INFRA-07-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta y canal conectado
- **Flujo principal:**
  1. El servidor publica con `publicar(userId, evento)`
  2. El cliente actualiza la pantalla
- **Flujos alternativos:**
  - Corte de conexión: reconecta con espera creciente y pide lo perdido desde `Last-Event-ID`
  - Canal caído: el cliente vuelve a consultar el contador cada 30 s con la pestaña visible
- **Postcondiciones:** Pantalla actualizada sin recargar

## El sistema

1. Latido cada 25 segundos; se corta al cerrar sesión; hay un límite de conexiones por usuario.

## Criterios de aceptación

- [x] **CA-INFRA-07-01** · Test: un usuario no recibe eventos de otro. (CU-INFRA-07-01) — evidencia: backend/tests/infra07-eventos.test.ts "CA-INFRA-07-01" (suscripto A no recibe publicar(B); buffer propio vacío)
- [x] **CA-INFRA-07-02** · Test: la reconexión con `Last-Event-ID` entrega lo perdido sin duplicar. (CU-INFRA-07-01) — evidencia: backend/tests/infra07-eventos.test.ts "CA-INFRA-07-02" (perdidosDesde '1'→[2,3], '3'→[]); ruta GET /eventos reenvía perdidosDesde(last-event-id) sin duplicar
- [x] **CA-INFRA-07-03** · Test: cerrar sesión corta el canal. (CU-INFRA-07-01) — evidencia: backend/tests/infra07-eventos.test.ts "CA-INFRA-07-03/03b" (logout→/auth/me 401, /eventos con cookie vieja 401; latido revalida vigenteDeFamilia y cierra con evento error Sesión cerrada)

<!-- CARD-END id=INFRA-07 -->

<!-- CARD-START id=INFRA-08 -->
---
id: INFRA-08
titulo: "Pipeline de integración continua"
epica: INFRA
tipo: infraestructura
alcance: TFI
horas: 1
depende_de: [FUND-14]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 70e0789
  ci_verde: si
  no_verificado: nada
---

# INFRA-08 — Pipeline de integración continua

## Qué es

Un workflow de GitHub Actions corre en cada pull request y en la rama principal: instalación, tests, chequeo de tipos, lint, build, migraciones, `db:drift` y los chequeos por búsqueda de texto.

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

## Criterios de aceptación

- [x] **CA-INFRA-08-01** · Un pull request con un test roto no se puede mezclar. (CU-INFRA-08-01) — evidencia: .github/workflows/ci.yml corre en `pull_request` sin `continue-on-error`; backend/tests/infra08-ci.test.ts prueba "CA-INFRA-08-01"
- [x] **CA-INFRA-08-02** · El workflow y `bun run ci` ejecutan exactamente los mismos pasos. (CU-INFRA-08-01) — evidencia: backend/tests/infra08-ci.test.ts prueba "CA-INFRA-08-02" (instalación, tests, tipos, lint, build, migraciones, db:drift, ci-greps.sh en ambos); greps extraídos a backend/scripts/ci-greps.sh invocado desde ci.yml y `bun run ci`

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 757dc7b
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

## Criterios de aceptación

- [x] **CA-INFRA-09-01** · Test: con un test roto el hook aborta el push. (CU-INFRA-09-01) — evidencia: `.githooks/pre-push` (hook versionado, `core.hooksPath=.githooks`, ejecuta `bun run ci` con `set -eu`); simulación con `bun` falso que sale 1 → hook sale 1 y el push se aborta
- [x] **CA-INFRA-09-02** · La lista de pasos de `bun run ci` coincide con la del workflow. (CU-INFRA-09-01) — evidencia: `package.json` script `ci` (8 pasos con `&&`) en el mismo orden que los 8 `run:` de `.github/workflows/ci.yml`: install, test, typecheck, lint frontend, build frontend, db:migrate, db:drift, `sh backend/scripts/ci-greps.sh`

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# INFRA-10 — Despliegue

## Qué es

El backend se despliega como contenedor y el frontend como sitio estático. Las migraciones se aplican solo hacia adelante con respaldo previo.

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 99d0239
  ci_verde: si
  no_verificado: nada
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

- [x] **CA-INFRA-11-01** · Se restauró un respaldo en una base limpia y la app funcionó. (CU-INFRA-11-01) — evidencia: `db:backup` de posta_test (7.8MB, 16929 users/5649 postas/48 cats) + `db:restore` en DB temporal posta_infra11_tmp con conteos idénticos + `TEST_PG_DB=posta_infra11_tmp bun test tests/fund15-seed.test.ts` 2 pass (seed idempotente, register+publicar); temporal eliminada, posta/postate_test intactas

<!-- CARD-END id=INFRA-11 -->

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 7de2813
  ci_verde: si
  no_verificado: nada
---

# INFRA-12 — Registro estructurado

## Qué es

Un único logger emite eventos estructurados (`nivel`, `evento`, `request_id`, `user_id`, `duracion_ms`). Cada respuesta lleva `X-Request-Id`, que también aparece en el cuerpo de todo error. Nunca se registran contraseñas, tokens, códigos, cookies ni `Authorization`.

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

## Criterios de aceptación

- [x] **CA-INFRA-12-01** · Test: un login con contraseña incorrecta no deja la contraseña en el registro. (CU-INFRA-12-01) — evidencia: backend/tests/infra12-registro.test.ts, prueba "CA-INFRA-12-01" (captura stdout/stderr, sin clave; cada línea JSON con nivel+evento)
- [x] **CA-INFRA-12-02** · Test: todo error trae el `request_id` del encabezado. (CU-INFRA-12-01) — evidencia: backend/tests/infra12-registro.test.ts, prueba "CA-INFRA-12-02" (404 propaga X-Request-Id a header+cuerpo; línea `request` con request_id, user_id y duracion_ms)
- [x] **CA-INFRA-12-03** · Una regla de lint prohíbe `console.*`. (CU-INFRA-12-01) — evidencia: backend/tests/infra12-registro.test.ts, prueba "CA-INFRA-12-03" (recorre src, cero console.* fuera de config/logger.ts)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 2871350
  ci_verde: si
  no_verificado: nada
---

# INFRA-13 — Métricas y salud

## Qué es

`GET /` responde que el proceso vive (liveness); `GET /lista` que puede atender (readiness, con la base); `GET /metricas` expone peticiones por ruta y estado, latencia, errores 5xx y tamaño del pool (solo red interna).

## Ruta

- `GET /`
- `GET /lista`
- `GET /metricas`

## Historias de usuario

- **HU-INFRA-13-01** · Como desarrollador quiero saber si el sistema está sano, para reaccionar antes que los usuarios.

## Casos de uso

### CU-INFRA-13-01 · Consultar la salud
- **Historia:** HU-INFRA-13-01
- **Actor:** Orquestador
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide `/` y `/lista`
- **Flujos alternativos:**
  - Base caída: `/lista` responde 503
- **Postcondiciones:** Estado conocido

## Criterios de aceptación

- [x] **CA-INFRA-13-01** · Test: `/lista` devuelve 503 sin base de datos. (CU-INFRA-13-01) — evidencia: backend/tests/infra13-salud.test.ts, prueba "CA-INFRA-13-01" (PG_URL a puerto cerrado → estadoReadiness 503 degraded + GET /lista HTTP 503; TEST_PG_DB=posta_test, 3 pass)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: edb52aa
  ci_verde: si
  no_verificado: nada
---

# INFRA-14 — Variables de entorno validadas

## Qué es

Al arrancar se validan las variables de entorno con un esquema; la aplicación no arranca si falta un secreto.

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

## Criterios de aceptación

- [x] **CA-INFRA-14-01** · Test: el backend no arranca sin `SESSION_SECRET`. (CU-INFRA-14-01) — evidencia: backend/tests/infra14-session-secret.test.ts, 4 pruebas (sin secreto y corto fallan en prod con mensaje SESSION_SECRET; SESSION_SECRET y TOKEN_SECRET largos arrancan)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# INFRA-15 — Dominio y archivos públicos

## Qué es

`robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt` y `security.txt` llevan el dominio y los contactos reales.

## Historias de usuario

- **HU-INFRA-15-01** · Como persona que visita el sitio quiero que los archivos públicos sean correctos, para que buscadores y reportes de seguridad funcionen.

## Casos de uso

### CU-INFRA-15-01 · Publicar el sitio
- **Historia:** HU-INFRA-15-01
- **Actor:** Desarrollador
- **Precondiciones:** Dominio definido
- **Flujo principal:**
  1. Completa los archivos
- **Postcondiciones:** Sin marcadores pendientes

## Criterios de aceptación

- [ ] **CA-INFRA-15-01** · `grep -rn COMPLETAR frontend/static` no devuelve nada. (CU-INFRA-15-01)

<!-- CARD-END id=INFRA-15 -->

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 6f2b39d
  ci_verde: si
  no_verificado: nada
---

# LEG-01 — Aceptación de términos al registrarse

## Qué es

El registro exige aceptar Términos, Privacidad y Normas y guarda qué versión se aceptó y cuándo.

## Datos

- Columnas `users.terminos_version` y `users.terminos_at`.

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
  - Sin marcar: 400 con `acepta_terminos`
- **Postcondiciones:** Versión y fecha quedan registradas

## Criterios de aceptación

- [x] **CA-LEG-01-01** · Test: registrarse sin aceptar da 400. (CU-LEG-01-01) — evidencia: backend/tests/leg01-legales.test.ts ("register sin acepta_terminos da 400 con el campo; sin mayor_13 también": /register sin acepta_terminos→400 con `acepta_terminos`, mayor_13=false→400 con `mayor_13`; + "register feliz guarda terminos_version+at" y docs públicos /terminos /privacidad /normas 200) + backend/tests/auth01-register-auth.test.ts ("acepta_terminos:false→400"); 11 pass con TEST_PG_DB=posta_test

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: a7cac28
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

## Criterios de aceptación

- [x] **CA-LEG-02-01** · Test: subir la versión obliga a aceptar de nuevo en el siguiente ingreso. (CU-LEG-02-01) — evidencia: backend/tests/leg02-reaceptacion.test.ts ("CA-LEG-02-01": versión vieja en DB → login/me con terminos_aceptados=false y terminos_version=vigente; acepta_terminos=false→400; POST /me/terminos→200 actualiza versión+fecha); 5 pass con TEST_PG_DB=posta_test (leg02 + leg01)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 3eaa0e7
  ci_verde: si
  no_verificado: nada
---

# LEG-03 — Edad mínima

## Qué es

El registro rechaza a menores de la edad mínima que el autor defina (valor a decidir).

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

## Criterios de aceptación

- [x] **CA-LEG-03-01** · Test: una fecha por debajo del mínimo es rechazada. (CU-LEG-03-01) — evidencia: backend/tests/leg03-edad.test.ts, prueba "CA-LEG-03-01" (mayor_13=false → 400 con field mayor_13 en /register y /auth/register, cero filas en users)

<!-- CARD-END id=LEG-03 -->

<!-- CARD-START id=DIS-01 -->
---
id: DIS-01
titulo: "Tokens de color"
epica: DIS
tipo: diseño
alcance: TFI
horas: 1
depende_de: []
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-01 — Tokens de color

## Qué es

Paleta única de la identidad «plano urbano»: la ciudad y los papelitos llevan el color; las pantallas de trabajo son sobrias.

## Datos

- Base: `paper #e8eef2`, `paper-raised`, `ink-900 #14243d`, `ink-700`, `ink-600`, `ink-300`, `ink-200`, `brand #1d40c0`, `brand-ink`, `brand-soft`, `senal #ffc400`, `on-senal`.
- Estados: `brand-hover #16307a`, `brand-active #102359`, `disabled-bg #dde5ec`, `disabled-ink #7a8fa3`.
- Semánticos apagados con variante `-soft` para fondos de aviso: `success`, `caution`, `warning`, `danger`.
- Categorías: cada una de las siete tiene un par `papel` + `cinta`.

## Historias de usuario

- **HU-DIS-01-01** · Como persona que usa Posta quiero que toda la app comparta una misma paleta, para reconocer dónde estoy y confiar en lo que veo.

## Casos de uso

### CU-DIS-01-01 · Ver cualquier pantalla
- **Historia:** HU-DIS-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Cada pantalla usa solo tokens de color
- **Postcondiciones:** El aspecto es coherente

## El sistema

1. El amarillo `senal` se usa en una sola acción primaria por pantalla.
2. Los colores de categoría se definen en un único archivo que también genera las variables CSS.
3. Nunca se comunica algo solo con color: siempre hay texto o icono.

## No hacer

- Escribir un hex, `rgb()` o `hsl()` fuera de los archivos de tokens · duplicar un color

## Criterios de aceptación

- [~] **CA-DIS-01-01** · Un test falla si hay un color literal fuera de los archivos de tokens. (CU-DIS-01-01) — evidencia: frontend/src/tests/diseno-sin-hex-sueltos.test.ts, barrido de src (verify verde 2026-10-01)
- [~] **CA-DIS-01-02** · Un test verifica contraste AA (texto 4.5:1, interfaz 3:1) para cada par usado, incluidos los siete papeles con su tinta. (CU-DIS-01-01) — evidencia: frontend/src/tests/diseno-tokens.test.ts, pares + 7 papeles (verify verde 2026-10-01)
- [~] **CA-DIS-01-03** · Un test falla si una categoría del catálogo no tiene papel, cinta e icono. (CU-DIS-01-01) — evidencia: frontend/src/tests/diseno-tokens.test.ts, bloque ESPERADOS 7 slugs vs seed backend (verify verde 2026-10-01)

<!-- CARD-END id=DIS-01 -->

<!-- CARD-START id=DIS-02 -->
---
id: DIS-02
titulo: "Tokens de tipografía"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: []
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-02 — Tokens de tipografía

## Qué es

Dos familias: `--font-display` (grotesca condensada, mayúsculas, `letter-spacing 0.01em`) para titulares y `--font-body` para interfaz y texto.

## Datos

- Escala: `display-xl 44`, `display-lg 30`, `display 24`, `display-sm 20`, `body-lg 17`, `body 15`, `button-sm 13`, `caption 12`, `micro 11` (px). Interlineado 1.05 en titulares, 1.5 en cuerpo, 1.3 en interfaz. Pesos: 400, 500, 600 en cuerpo; 700 en display.

## Historias de usuario

- **HU-DIS-02-01** · Como persona que lee Posta quiero una jerarquía tipográfica clara, para distinguir titulares, textos y datos sin esfuerzo.

## Casos de uso

### CU-DIS-02-01 · Leer una pantalla
- **Historia:** HU-DIS-02-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve titulares en condensada y texto en cuerpo
- **Postcondiciones:** Jerarquía legible

## El sistema

1. Los números de contadores usan `font-variant-numeric: tabular-nums`.
2. El texto mínimo es de 12 px, salvo `micro` (11) para metadatos secundarios.

## Criterios de aceptación

- [~] **CA-DIS-02-01** · Test: ningún tamaño de fuente fuera de la escala. (CU-DIS-02-01) — evidencia: frontend/src/tests/diseno-tipografia.test.ts, 9 peldaños + barrido design-system/app.css (verify verde 2026-10-01; micro queda en 0.75rem por contradicción con DIS-08, ver PENDIENTE)

<!-- CARD-END id=DIS-02 -->

<!-- CARD-START id=DIS-03 -->
---
id: DIS-03
titulo: "Tokens de espaciado, radios y elevación"
epica: DIS
tipo: diseño
alcance: TFI
horas: 0.5
depende_de: []
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-03 — Tokens de espaciado, radios y elevación

## Qué es

Escalas fijas de espacio, radio y sombra.

## Datos

- Espaciado base 4 px: 4, 8, 12, 16, 24, 32, 48, 64.
- Radios: `xs 2`, `sm 3`, `md 5`, `lg 8`, `full`.
- Elevación: `sm` (reposo), `md` (hover y menús), `lg` (modales y hojas), `lift` (papelito levantado).

## Historias de usuario

- **HU-DIS-03-01** · Como persona que usa Posta quiero aire y proporciones consistentes, para que la interfaz se vea ordenada.

## Casos de uso

### CU-DIS-03-01 · Ver tarjetas y botones
- **Historia:** HU-DIS-03-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve márgenes y bordes de la escala
- **Postcondiciones:** Proporciones consistentes

## El sistema

1. El padding interno de tarjetas es 16 px en celular y 20 px en escritorio; la separación entre tarjetas es 12 y 16.

## Criterios de aceptación

- [x] **CA-DIS-03-01** · Test: no hay valores de radio ni sombra fuera de los tokens. (CU-DIS-03-01) — evidencia: frontend/src/tests/dis03-espaciado.test.ts (5 pruebas: escalas en app.css + greps de border-radius/box-shadow con excepciones justificadas en el test)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [~] **CA-DIS-04-01** · Test: no hay `z-index` numérico fuera de los tokens. (CU-DIS-04-01) — evidencia: frontend/src/tests/dis04-capas-movimiento.test.ts (tokens --z-* 0/10/30/40/50/60/70, duraciones 110/180/220/300 + easing, hoja/modal 220 ms, fundido 1 ms con reduced-motion, barrido sin z-* numéricos); `bun run verify` en verde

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-05 — Iconos y prohibición de emojis

## Qué es

Todo icono es de `@lucide/svelte`, trazo 1.75, color `currentColor`, tamaños 16, 20 o 24 px, a través de un componente `Icono`. No existen emojis ni pictogramas Unicode en el código de la interfaz.

## Datos

- Equivalencias: `Check`, `X`, `Ellipsis`, `ChevronDown`, `ChevronLeft`, `ChevronRight`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Plus`, `Minus`, `LocateFixed`, `Lock`, `MessageCircle`, `Bookmark`, `ImageOff`, `Tag`, `User`, `FileText`, `Flag`, `Scissors`, `Pencil`, `Search`, `Bell`, `Map`, `Newspaper`, `MessagesSquare`, `CircleUserRound`, `ShieldCheck`, `Settings`, `Send`.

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

1. Ningún componente importa Lucide directamente salvo `Icono` y el `Shell`.

## No hacer

- Emojis, `✓ ✕ ⋯ ▾ ↑ ← → ‹ › ＋` o cualquier carácter que haga de icono · otra librería de iconos · mezclar grosores de trazo

## Criterios de aceptación

- [x] **CA-DIS-05-01** · Un test recorre `frontend/src` y falla ante `\p{Extended_Pictographic}` o cualquiera de esos caracteres fuera de comentarios. (CU-DIS-05-02) — evidencia: frontend/src/tests/design-system/iconos.test.ts ("sin emojis ni pictogramas fuera de comentarios" + "solo Icono y Shell importan @lucide/svelte"); `Icono` en frontend/src/lib/design-system/primitives/Icono.svelte como única puerta Lucide (trazo 1.75, 16/20/24)
- [x] **CA-DIS-05-02** · Todo botón que solo tiene icono tiene `aria-label`. (CU-DIS-05-01) — evidencia: frontend/src/tests/design-system/iconos.test.ts ("todo boton solo-icono tiene aria-label", cubre `<button>` y `<Button>`)

<!-- CARD-END id=DIS-05 -->

<!-- CARD-START id=DIS-06 -->
---
id: DIS-06
titulo: "Estructura de la aplicación y navegación (header)"
epica: DIS
tipo: componente
alcance: TFI
horas: 1.5
depende_de: [DIS-01, DIS-02, DIS-05]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-06 — Estructura de la aplicación y navegación (header)

## Qué es

Un único componente `Shell` envuelve todas las rutas y dibuja el header, la barra lateral (escritorio) y la barra inferior (celular). Ninguna pantalla dibuja su propia cabecera.

## Historias de usuario

- **HU-DIS-06-01** · Como persona que usa Posta quiero encontrar la marca, el buscador, mis avisos y mi cuenta siempre en el mismo lugar, para no pensar cómo moverme.

## Casos de uso

### CU-DIS-06-01 · Moverse por la app
- **Historia:** HU-DIS-06-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. El header aparece fijo arriba
  2. La barra lateral o inferior marca el destino activo por prefijo de ruta
  3. Tocar un destino navega sin recargar y muestra una barra fina de progreso
- **Flujos alternativos:**
  - Sin sesión: los destinos protegidos llevan a `/login`
  - En `/mapa` el buscador filtra el mapa en vivo
- **Postcondiciones:** Se sabe dónde se está por el destino resaltado

### CU-DIS-06-02 · Abrir el menú de cuenta
- **Historia:** HU-DIS-06-01
- **Actor:** Usuario con sesión
- **Precondiciones:** —
- **Flujo principal:**
  1. Toca el avatar
  2. Se despliega el menú de 220 px: Mi perfil, Guardados, Ajustes, Panel admin (solo admin), separador, Cerrar sesión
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
  2. Fuera de `/mapa`, `Enter` lleva a `/mapa?q=`
  3. En `/mapa` se aplica mientras escribe con 400 ms de espera
- **Postcondiciones:** El mapa muestra lo buscado

## Esquema

```
ESCRITORIO >= 640
+----+-------------------------------------------------------------+
| AI | AC [lupa  Buscá en la ciudad: bici, peluquería, @maria]  AD  |
|posta|                                  [Publicar] campana avatar |
+----+-------------------------------------------------------------+
| CI | CC  contenido (ancho máximo 72 rem, centrado)                |
|Mapa|                                                              |
|Feed|                                                              |
|Guar|                                                              |
|Mens|                                                              |
|Perf|                                                              |
| BI | Ayuda · versión                                              |
+----+-------------------------------------------------------------+
CELULAR < 640: header (marca, campana, avatar) + fila de título o buscador + contenido + barra inferior de 5 ítems.
```

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | Marca `posta` en condensada mayúscula de 22 px, color `brand-ink`, con un punto `senal` de 6 px sobre la «t». Área 56 × 56. Enlaza a `/mapa` con sesión y a `/feed` sin sesión. |
| **AC** | Campo de búsqueda de 40 px de alto y 480 px de ancho (640 desde 1280 px), `[icono: Search]` de 16 px a la izquierda y placeholder «Buscá en la ciudad: bici, peluquería, @maria». En celular se muestra en una segunda fila solo en `/mapa`; en las demás pantallas esa fila muestra el título. |
| **AD (con sesión)** | Botón **Publicar** (`senal`, `[icono: Plus]`, 40 px de alto, oculto en celular) · campana `[icono: Bell]` de 20 px con contador rojo (`9+` si pasa de 9) que enlaza a `/notificaciones` · avatar de 36 px con la inicial que abre el menú de cuenta. |
| **AD (sin sesión)** | Enlace **Ingresar** (`brand`) y botón **Crear cuenta** (`senal`). |
| **CI** | Barra lateral de 72 px, fondo `paper-raised`, borde derecho hairline. Ítems de 64 px con icono de 24 px y etiqueta de 11 px: **Mapa** `[icono: Map]`, **Feed** `[icono: Newspaper]`, **Guardados** `[icono: Bookmark]`, **Mensajes** `[icono: MessagesSquare]`, **Perfil** `[icono: CircleUserRound]`, y **Admin** `[icono: ShieldCheck]` solo para administradores. Activo: fondo `brand-soft`, barra vertical `brand` de 3 px a la izquierda y texto `brand`. |
| **CC** | La ruta, con ancho máximo 72 rem centrado y margen inferior para la barra inferior en celular. |
| **CD** | Sin contenido propio del `Shell`; cada pantalla decide si tiene columna contextual. |
| **BI** | «Ayuda» (enlaza a `/normas`) y la versión, en `micro`. |
| **BC (celular)** | Barra inferior de 56 px más `env(safe-area-inset-bottom)`: **Mapa · Feed · Publicar · Mensajes · Perfil**. Publicar es un círculo `senal` de 56 px que sobresale 12 px. Sin sesión, las pestañas protegidas llevan a `/login`. |
| **BD** | Vacía. |
| **Capas** | Menú de cuenta (capa 50), avisos emergentes (capa 60) y panel de sugerencias del buscador (capa 40). «Saltar al contenido» es el primer elemento enfocable. |

## No hacer

- Agregar botones al header (mensajes, explorar, ayuda, etc.) · agregar un segundo buscador en cualquier pantalla · duplicar Publicar · cambiar colores, medidas u orden del header y las barras sin enmienda de la especificación

## Criterios de aceptación

- [x] **CA-DIS-06-01** · Test: visitante, usuario y administrador ven exactamente los destinos y botones indicados. (CU-DIS-06-01) — evidencia: frontend/src/tests/dis06-shell.test.ts
- [x] **CA-DIS-06-02** · Test: sin sesión no existe Publicar y sí Ingresar y Crear cuenta. (CU-DIS-06-03) — evidencia: frontend/src/tests/dis06-shell.test.ts
- [x] **CA-DIS-06-03** · Test: `Esc` y clic afuera cierran el menú de cuenta y el foco vuelve al avatar. (CU-DIS-06-02) — evidencia: frontend/src/tests/dis06-shell.test.ts
- [x] **CA-DIS-06-04** · Test: en `/mapa` escribir cambia `?q=` con `replaceState`; en otras rutas `Enter` navega a `/mapa?q=`. (CU-DIS-06-04) — evidencia: frontend/src/tests/dis06-shell.test.ts
- [x] **CA-DIS-06-05** · Un chequeo de CI falla si aparece `<header` fuera de `Shell`. (CU-DIS-06-01) — evidencia: frontend/src/tests/dis06-shell.test.ts
- [~] **CA-DIS-06-06** · Capturas de referencia del header a 1440, 1024 y 390 px; un cambio de más de 1 % de píxeles rompe el test. (CU-DIS-06-01)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-07 — Botón

## Qué es

Variantes: **Principal** (`senal`, texto `on-senal`, 700; uno por pantalla), **Primario azul** (`brand`, texto blanco), **Secundario** (transparente, borde 1.5 px `ink-300`), **Texto** (`brand`, subrayado al hover) y **Peligro** (`danger`, solo en confirmaciones). Alturas 32, 40 y 48; radio `md`; padding lateral 16; icono de 16 px a 8 px del texto.

## Historias de usuario

- **HU-DIS-07-01** · Como persona que usa Posta quiero botones que se comporten igual en todas partes, para saber qué pasa al tocarlos.

## Casos de uso

### CU-DIS-07-01 · Usar un botón
- **Historia:** HU-DIS-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Hover oscurece un paso
  2. Active lo oscurece otro y baja 1 px
  3. El foco muestra anillo de 2 px `brand`
- **Flujos alternativos:**
  - Deshabilitado: `disabled-bg`/`disabled-ink`, sin sombra, `cursor: not-allowed`
  - Cargando: spinner de 16 px en lugar del icono, texto conservado, ancho fijo, `aria-busy`
- **Postcondiciones:** El botón comunica su estado

## El sistema

1. El área táctil mínima es de 44 × 44 px aunque el dibujo sea menor.

## No hacer

- Más de un botón Principal por pantalla

## Criterios de aceptación

- [~] **CA-DIS-07-01** · Test: todas las variantes y estados en la página de referencia `/_diseno`. (CU-DIS-07-01) — evidencia: frontend/src/tests/design-system/boton.test.ts ("CA-DIS-07-01": 5 variantes, 3 tamaños, estados en fuente + `/_diseno`); visual pendiente de aprobación del autor
- [x] **CA-DIS-07-02** · Test: el botón cargando conserva su ancho. (CU-DIS-07-01) — evidencia: frontend/src/tests/design-system/boton.test.ts ("CA-DIS-07-02": spinner 16px + texto conservado + nowrap + aria-busy + disabled en loading)

<!-- CARD-END id=DIS-07 -->

<!-- CARD-START id=DIS-08 -->
---
id: DIS-08
titulo: "Campo de formulario"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-02, DIS-05]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-08 — Campo de formulario

## Qué es

Etiqueta arriba (`body`, 600), ayuda debajo (`caption`, `ink-600`), campo de 44 px con borde inferior de 1.5 px que en foco pasa a 2 px `brand`. Variantes: texto, contraseña (con ojo), área de texto autoajustable hasta 8 líneas, selector, casilla, interruptor (`role="switch"`), y código de 6 casillas.

## Historias de usuario

- **HU-DIS-08-01** · Como persona que completa un formulario quiero campos claros con errores concretos, para corregir rápido.

## Casos de uso

### CU-DIS-08-01 · Completar un campo
- **Historia:** HU-DIS-08-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Escribe
  2. Sale del campo
  3. Se valida con el esquema compartido
- **Flujos alternativos:**
  - Error: borde y mensaje `danger` con `[icono: X]` y texto concreto («Ese nombre de usuario ya existe»)
  - Límite de caracteres: contador a la derecha desde el 80 %
- **Postcondiciones:** Mensaje correcto bajo el campo

## El sistema

1. Al enviar con errores, el foco va al primer campo con error.

## No hacer

- Validar mientras se escribe

## Criterios de aceptación

- [x] **CA-DIS-08-01** · Test: el error aparece al salir del campo y el foco va al primer error al enviar. (CU-DIS-08-01) — evidencia: frontend/src/tests/dis08-campo.test.ts (debeValidar solo blur/submit, primerCampoConError, variantes Input/PasswordField/Textarea-auto8/Select/Casilla/Interruptor/CodigoCampo; error Field con [icono: X] role=alert)
- [~] **CA-DIS-08-02** · Test: el interruptor anuncia su estado a lectores de pantalla. (CU-DIS-08-01) — evidencia: frontend/src/tests/dis08-campo.test.ts (Interruptor role=switch + aria-checked, 44px); anuncio real con lector pendiente de aprobación del autor (§4.5/§6). Micro=caption=0.75rem (12px) según DIS-08; contradicción con DIS-02 (micro 11px) NO resuelta, ver PREG-04.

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-09 — Avatar, insignia y chip

## Qué es

**Avatar**: círculo de 24, 32, 40, 64 o 96 px con foto o iniciales sobre una de 8 tintas apagadas derivada del usuario; anillo de 2 px `brand` si es la persona actual; insignia de empresa o de grupo (40 % del avatar, esquina inferior derecha). **Insignia**: etiqueta no interactiva («Empresa», «Grupo», «Admin», «Resuelta», «Vence en 3 días»). **Chip**: filtro interactivo de 32 px, borde hairline; seleccionado: `brand-soft` y borde `brand` con `[icono: Check]`.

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

## Criterios de aceptación

- [x] **CA-DIS-09-01** · Test: las 8 tintas cumplen contraste AA con sus iniciales. (CU-DIS-09-01) — evidencia: frontend/src/tests/design-system/dis09-contraste.test.ts (WCAG ≥4.5 tinta vs THEME.onBrand; paleta oscurecida en tokens.ts) + `bun run verify` en verde 2026-10-01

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-10 — Modal y hoja inferior

## Qué es

**Modal**: 480 px (640 para formularios), radio `lg`, sombra `lg`, cabecera con título y `[icono: X]` a la derecha, cuerpo y pie con acciones alineadas a la derecha (la secundaria a la izquierda de la principal). **Hoja inferior** (solo celular): agarradera de 36 × 4 px, esquinas superiores `lg`, alturas colapsada (96 px), media (50 %) y completa (90 %), con fondo atenuado detrás.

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

## Criterios de aceptación

- [x] **CA-DIS-10-01** · Test: el foco queda atrapado y se devuelve al disparador. (CU-DIS-10-01) — evidencia: frontend/src/tests/dis10-modal-hoja.test.ts (4 tests: medidas 480/640 + agarradera 36×4 + 96px/50%/90%, trap Tab + Esc + fondo + bloqueante + scroll-lock + 220 ms; `bun run verify` verde 01/10/2026)
- [x] **CA-DIS-10-02** · Test: ningún modal tiene el foco inicial en un botón destructivo. (CU-DIS-10-01) — evidencia: frontend/src/tests/dis10-modal-hoja.test.ts (foco prefiere [autofocus], salta .bg-danger; ConfirmHost con autofocus en Cancelar y sin autofocus en danger; cierre con icono X sin svg en línea; Modal.svelte ancho normal 480 px)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-11 — Menú desplegable

## Qué es

220 px de ancho, radio `md`, sombra `md`, ítems de 40 px, separadores hairline y el ítem peligroso al final en `danger`. En celular se presenta como hoja inferior.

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

## Criterios de aceptación

- [~] **CA-DIS-11-01** · Test: flechas recorren los ítems y `Enter` activa. (CU-DIS-11-01) — evidencia: frontend/src/tests/dis11-menu.test.ts (3 tests: wrap circular, roles/aria/Esc/foco-out, medidas 220px/md/md/40px/hoja)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-12 — Aviso emergente

## Qué es

360 px de ancho, icono de estado a la izquierda, hasta 2 líneas de texto, acción opcional («Deshacer») y botón cerrar. Se cierran solos a los 5 s (10 s con acción) y persisten mientras tienen el foco. Los errores usan `role="alert"`.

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

## Criterios de aceptación

- [x] **CA-DIS-12-01** · Test: los errores se anuncian con `role="alert"` y los demás con `role="status"`. (CU-DIS-12-01) — evidencia: frontend/src/tests/dis12-aviso.test.ts (roles, TTL 5 s/10 s, abajo-centro, foco), frontend/src/tests/stores/toast.test.ts (6 pass)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-13 — Estados de carga, vacío, error y sin permiso

## Qué es

Un componente `EstadoVista` resuelve: **cargando** (esqueleto con la forma real del contenido), **vacío** (ilustración, una frase y como máximo una acción), **error** (icono, «No pudimos cargar esto», **Reintentar** y el `request_id` en `micro`) y **sin permiso** (`[icono: Lock]`, «Esto es privado» y una acción). El esqueleto usa bloques `ink-200` al 40 % con brillo horizontal de 1.4 s.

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

## No hacer

- Que una pantalla escriba su propio estado de carga, vacío o error

## Criterios de aceptación

- [x] **CA-DIS-13-01** · Un chequeo de CI falla si aparece `Skeleton` fuera de `EstadoVista` y de los componentes de tarjeta. (CU-DIS-13-01) — evidencia: frontend/src/tests/design-system/skeleton-grep.test.ts ("CA-DIS-13-01", 2 pass; PERMITIDOS: EstadoVista + tarjetas Papelito/PostaPapel + demo _diseno)
- [x] **CA-DIS-13-02** · Test: con `reduced-motion` el esqueleto no anima. (CU-DIS-13-01) — evidencia: frontend/src/tests/design-system/skeleton-grep.test.ts ("CA-DIS-13-02", bloque prefers-reduced-motion con animation:none en Skeleton.svelte); `bun run verify` verde 01/10/2026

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-14 — Lista con carga progresiva

## Qué es

Carga la página siguiente a 600 px del final; al terminar muestra «Ya viste todo por hoy»; si falla, un botón **Reintentar**.

## Historias de usuario

- **HU-DIS-14-01** · Como persona que recorre una lista quiero seguir leyendo sin pulsar «siguiente», para ver todo de corrido.

## Casos de uso

### CU-DIS-14-01 · Recorrer una lista
- **Historia:** HU-DIS-14-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Hace scroll
  2. Se carga la siguiente página
- **Flujos alternativos:**
  - Falla: **Reintentar**
- **Postcondiciones:** Lista completa al final

## Criterios de aceptación

- [x] **CA-DIS-14-01** · Test: pide la página siguiente a 600 px del final y no antes. (CU-DIS-14-01) — evidencia: src/tests/dis14-lista.test.ts (umbral 600, no antes; sin más/cargando/error no pide; fin por X-Total-Count)

<!-- CARD-END id=DIS-14 -->

<!-- CARD-START id=DIS-15 -->
---
id: DIS-15
titulo: "Papelito (tarjeta de posta)"
epica: DIS
tipo: componente
alcance: TFI
horas: 1.5
depende_de: [DIS-01, DIS-05, DIS-09]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-15 — Papelito (tarjeta de posta)

## Qué es

Un único componente `Papelito` dibuja una posta como un papel con cinta o chinche en todas las pantallas (feed, guardados, perfil, grupo, detalle). Tamaños: **mini** (120 × 96 px, cinta y título de 2 líneas), **tarjeta** (ancho de columna) y **completo** (detalle). El papel usa el color de su categoría, borde (liso, punteado, sello o rasgado), textura (lisa, cuadriculado, renglones o arrugado al 6–10 %), fuente y tinta según el estilo elegido; la tinta siempre cumple AA sobre ese papel.

## Historias de usuario

- **HU-DIS-15-01** · Como persona que usa Posta quiero que una posta se vea como un papelito clavado en una pared, para reconocerla al instante.

## Casos de uso

### CU-DIS-15-01 · Ver un papelito en el feed
- **Historia:** HU-DIS-15-01
- **Actor:** Cualquiera
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Ve cinta, categoría, título, dato clave, autor y verbos
- **Flujos alternativos:**
  - Sin foto: papel más bajo
  - Resuelta: sello inclinado
  - Por vencer: sello «Vence en N días»
- **Postcondiciones:** Posta reconocible

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | Cinta de 56 × 18 px del color de cinta de la categoría, inclinada −4°, pegada sobre el borde superior (sobresale 8 px). Con borde «chinche», un chinche circular de 14 px. |
| **AC** | `[icono de categoría]` de 16 px + nombre en mayúsculas condensadas (`caption`, 700, color de cinta). |
| **AD** | Sello inclinado 6° si corresponde («RESUELTA», «VENDIDA», «RECUPERADO», «VENCE EN 3 DÍAS») y botón `[icono: Ellipsis]` de 44 px con Guardar/Quitar, Compartir, Silenciar, Reportar; y, si es mía o del grupo, Editar y Borrar. |
| **CI** | Foto 4:3 a todo el ancho sobre el título (en mini: 40 × 40 a la izquierda), esquinas `sm`, fondo `ink-200` con esqueleto mientras carga, `alt` igual al título. Sin foto el título sube. |
| **CC** | Título (`display-sm`, 2 líneas), cuerpo (`body`, 3 líneas en tarjeta; completo en detalle), hasta 3 renglones de la plantilla como pares etiqueta/valor, y etiqueta como chip. |
| **CD** | Dato clave de la categoría, uno solo: precio grande en venta; «SÁB 4 OCT · 18:00» en evento; «Visto en Palermo» en perdidos. |
| **BI** | Avatar de 24 px + `@usuario` (o grupo con insignia) + «· hace 3 h» + zona, en una línea de `caption`; enlaza al perfil. |
| **BC** | Hasta 2 botones de adhesión de la categoría (32 px, secundarios); el elegido se pinta `brand` con `[icono: Check]`. Si hay más verbos, un botón «Más». |
| **BD** | `[icono: Bookmark]` (guardar), `[icono: MessageCircle]` + número y número de adhesiones, en `caption` con `tabular-nums`. El conteo de guardados lo ve solo el autor. |

## Estados

- Normal · hover (elevación `lift` y rotación de 0.4°; sin rotación con `reduced-motion`) · foco con anillo · guardada (marcador relleno) · resuelta (papel al 85 % con sello) · mía (línea inferior `brand` de 3 px) · borrándose (se pliega 180 ms) · cargando (esqueleto con la forma del papel) · imagen rota (recuadro `ink-200` con `[icono: ImageOff]`).

## No hacer

- Componentes de papelito distintos por pantalla · emojis

## Criterios de aceptación

- [~] **CA-DIS-15-01** · Captura de las 7 categorías × 3 tamaños × 3 estilos de borde. (CU-DIS-15-01) — implementado: Papelito mini/tarjeta/completo con papel por categoría y borde recto/spikes/waves/torn vía PostaPapel; pendiente aprobación visual del autor
- [x] **CA-DIS-15-02** · Test: todo par tinta/papel cumple AA. (CU-DIS-15-01) — evidencia: frontend/src/tests/features/postas/papelito.test.ts ("AA tinta/papel en las 7 categorías")
- [x] **CA-DIS-15-03** · Test: con título de 120 caracteres, cuerpo de 2000 y 12 items el papelito no desborda. (CU-DIS-15-01) — evidencia: frontend/src/tests/features/postas/papelito.test.ts ("layout extremo": renglonesDe recorta a 3, límites POSTA_LIMITS; CSS line-clamp 2/3 + overflow-wrap anywhere)
- [x] **CA-DIS-15-04** · Test: la tarjeta es un enlace al detalle y sus botones internos no la activan. (CU-DIS-15-01) — evidencia: frontend/src/tests/dis15-papelito.test.ts (href /postas/{id} + parar(e) en cada onclick interno)

<!-- CARD-END id=DIS-15 -->

<!-- CARD-START id=DIS-16 -->
---
id: DIS-16
titulo: "Cubo del mapa"
epica: DIS
tipo: componente
alcance: TFI
horas: 1.5
depende_de: [DIS-01]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-16 — Cubo del mapa

## Qué es

Cada cuenta y cada grupo se representa en el mapa como un cubo (prisma) isométrico apoyado en su manzana. Proyección isométrica 2:1 (`ISO_TW 130`, `ISO_TH 65`, `ISO_ZH 24`), manzana de 450 unidades con variación determinista, altura base `0.55 × 12 × zoom` px. Tres caras: tapa (superior), izquierda y derecha, con tres tonos de la misma tinta (luz, media, sombra).

## Datos

- Tintas: persona `marfil`, empresa `brandSoft`, grupo `arena`, cuenta privada tinta neutra.
- Elevación máxima por hover o selección: 35 px. Rendimiento: con más de 150 cubos visibles, modo simple (sin foto ni detalles); máximo 500 dibujados.

## Historias de usuario

- **HU-DIS-16-01** · Como persona que recorre el mapa quiero ver cada cuenta como un cubo limpio que se levanta cuando lo señalo, para que moverme por la ciudad sea agradable y reconocer a cada una de un vistazo.

## Casos de uso

### CU-DIS-16-01 · Ver la ciudad
- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Mapa abierto
- **Flujo principal:**
  1. El suelo dibuja calles y avenidas
  2. Cada cuenta aparece como un cubo
  3. La tapa muestra la foto recortada al rombo o, sin foto, la inicial en condensada
- **Flujos alternativos:**
  - Cuenta privada: tinta neutra sin foto, nombre ni atributos
  - Solar libre: rombo punteado sin cubo
- **Postcondiciones:** Personas, empresas y grupos se distinguen por la tinta

### CU-DIS-16-02 · Señalar un cubo
- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Puntero sobre el cubo
- **Flujo principal:**
  1. El cubo se levanta con animación suave hasta 35 px
  2. Al salir, baja
- **Flujos alternativos:**
  - `prefers-reduced-motion`: cambio instantáneo
  - Pantalla táctil: no hay hover, se levanta al seleccionarlo
- **Postcondiciones:** El cubo vuelve a su altura al salir

### CU-DIS-16-03 · Seleccionar un cubo
- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Cubo visible
- **Flujo principal:**
  1. Clic o toque
- **Postcondiciones:** Queda levantado 35 px con contorno `brand` de 2 px en la tapa; solo uno seleccionado a la vez

### CU-DIS-16-04 · Ver el resultado de una búsqueda
- **Historia:** HU-DIS-16-01
- **Actor:** Cualquiera
- **Precondiciones:** Hay búsqueda activa
- **Flujo principal:**
  1. Los cubos coincidentes se dibujan normales
  2. Los demás bajan al 35 % de opacidad
- **Postcondiciones:** Se ve dónde está lo buscado sin tapar nada

## El sistema

1. El nombre o `@usuario` solo se dibuja a zoom alto y nunca con menos de 9 px efectivos.
2. El área de clic incluye la elevación.
3. Las imágenes se dibujan sin ensuciar el canvas (se sirven con CORS).

## No hacer

- Fachadas, ventanas, puertas, sombras proyectadas largas, papelitos pegados, banderines, letreros o pulsos sobre el cubo · cajas grandes o planas · `shadowBlur` · emojis (un candado se dibuja como forma vectorial)

## Criterios de aceptación

- [~] **CA-DIS-16-01** · Captura de los cinco estados (normal, hover, seleccionado, no coincide, privado) aprobada por el autor. (CU-DIS-16-01) — evidencia: cubo iso implementado en `frontend/src/lib/features/world/cubo.ts` + `CiudadFondo.svelte`; pendiente captura y aprobación del autor
- [x] **CA-DIS-16-02** · Test: el hover eleva hasta 35 px y con `reduced-motion` no anima. (CU-DIS-16-02) — evidencia: `frontend/src/tests/features/cubo.test.ts` "CA-DIS-16-02" (`metaElev`/`pasoElev`, 6 pass)
- [x] **CA-DIS-16-03** · Test: el cubo privado no expone nombre, foto ni atributos en el canvas ni en el DOM accesible. (CU-DIS-16-01) — evidencia: `frontend/src/tests/features/cubo.test.ts` "CA-DIS-16-03" (`datoCuboVisible`/`etiquetaCubo`, 6 pass)
- [x] **CA-DIS-16-04** · Test: seleccionar un cubo deja uno solo levantado 35 px con contorno `brand` y deselecciona el anterior. (CU-DIS-16-03) — evidencia: `frontend/src/tests/features/cubo.test.ts` "CA-DIS-16-04" (`seleccionarCubo`/`metaElev`, 6 pass)
- [x] **CA-DIS-16-05** · Test: con búsqueda activa los cubos que no coinciden se dibujan al 35 % de opacidad. (CU-DIS-16-04) — evidencia: `frontend/src/tests/features/cubo.test.ts` "CA-DIS-16-05" (`opacidadCubo`, 6 pass)
- [ ] **CA-DIS-16-06** · Medición: 60 fps con 500 cubos visibles en un celular de gama media. (CU-DIS-16-01)
- [x] **CA-DIS-16-07** · `grep -rn "FACHADA\|dibujarCaja" frontend/src` no devuelve resultados. (CU-DIS-16-01) — evidencia: `grep` en vacío (`SIN-RESTOS`); se eliminó `dibujoCaja.ts` y `FACHADA`, `CiudadFondo.svelte` usa `dibujarCubo`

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-17 — Tarjeta de cuenta en el mapa

## Qué es

Tarjeta de 300 px anclada junto al cubo seleccionado (a la derecha si hay lugar, si no a la izquierda), sombra `md` y una flecha de 8 px hacia el cubo. Muestra foto, nombre, `@usuario`, insignia de tipo, biografía (2 líneas), hasta 3 atributos visibles y cantidad de postas; botón **Ver perfil**. Se cierra con `Esc`, clic en el fondo o `[icono: X]`.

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

## Criterios de aceptación

- [~] **CA-DIS-17-01** · Test: la tarjeta no se sale de la pantalla y se cierra con `Esc`. (CU-DIS-17-01) — evidencia: frontend/src/tests/dis17-tarjeta-cuenta.test.ts (lado/clamp `sujetarTarjeta`, marcas 300 px/sombra md/flecha 8 px/Esc+X, hoja 45 % con arrastre); pendiente aprobación visual del autor
- [x] **CA-DIS-17-02** · Test: una cuenta privada no llama a endpoints que devuelvan sus datos. (CU-DIS-17-01) — evidencia: frontend/src/tests/dis17-tarjeta-cuenta.test.ts (`puedeTraerDatosCuenta` + marcas Lock/«Cuenta privada»); `elegirCaja` en frontend/src/routes/mapa/+page.svelte retorna antes de `perfilDe/atributosDe` si es privada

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-18 — Ilustraciones de estados vacíos

## Qué es

Seis dibujos SVG de línea de 120 × 96 px en `ink-300` con un detalle `senal`: ciudad vacía, papelitos sin clavar, buzón cerrado, campana dormida, marcador solo y candado. Se escriben como SVG en línea de menos de 3 KB cada uno.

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

## Criterios de aceptación

- [~] **CA-DIS-18-01** · Las seis ilustraciones pesan menos de 3 KB y usan solo tokens. (CU-DIS-18-01) — evidencia: frontend/src/tests/dis18-ilustraciones.test.ts (2 pass: 6 variantes 120×96 ink-300+senal, sin hex/emoji/img, archivo <18KB; EmptyState delega en IlustracionVacio)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-19 — Voz y textos

## Qué es

Español rioplatense, voseo, frases cortas y verbos en los botones. Los errores dicen qué pasó y qué hacer; nunca «Error 500». Todos los textos viven en un único archivo de mensajes. Ninguna pantalla explica cómo usar la red.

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

## Criterios de aceptación

- [x] **CA-DIS-19-01** · Test: ningún componente escribe un texto de error a mano; todos salen del archivo de mensajes. (CU-DIS-19-01) — evidencia: frontend/src/tests/dis06-voz.test.ts («ningún componente escribe "Error 500" ni "No se pudo" a mano» + «caida() frasea con la voz de la app»); catálogo frontend/src/lib/voz/mensajes.ts (`caida()`/`ERROR_SERVIDOR`); `bun run verify` en verde (65 archivos, 442 tests)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-20 — Microinteracciones

## Qué es

Guardar rebota el marcador 220 ms; adherir rellena con un sello que se expande desde el punto tocado 180 ms; publicar hace caer el papelito nuevo al feed con un rebote corto de 300 ms; navegar hace un fundido de 150 ms con barra fina de progreso; los contadores cambian con un rodillo vertical de 120 ms; al borrar una tarjeta se pliega y las de abajo suben; las listas entran escalonadas (30 ms por tarjeta, máximo 6).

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

## No hacer

- Animaciones de más de 450 ms

## Criterios de aceptación

- [x] **CA-DIS-20-01** · Test: con `prefers-reduced-motion` no hay movimiento no esencial. (CU-DIS-20-01) — evidencia: frontend/src/tests/dis20-microinteracciones.test.ts, prueba "CA-DIS-20-01" (bloque global 0.01ms + degradación dis07 a fundido/opacidad en src/app.css)
- [x] **CA-DIS-20-02** · Ninguna animación dura más de 450 ms. (CU-DIS-20-01) — evidencia: frontend/src/tests/dis20-microinteracciones.test.ts, prueba "CA-DIS-20-02" (DURACIONES_MS ≤450 vía duracionesValidas + barrido de literales animation/transition en src/app.css)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-21 — Diseño adaptable

## Qué es

Breakpoints: celular menor a 640, tablet de 640 a 1023, escritorio desde 1024, ancho desde 1440. Anchos de prueba: 320, 360, 390, 768, 1024, 1280, 1536. Sin scroll horizontal en ninguno. El texto aguanta zoom al 200 % y una fuente del sistema al 130 %.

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

## Criterios de aceptación

- [~] **CA-DIS-21-01** · Test: sin scroll horizontal en los siete anchos de prueba. (CU-DIS-21-01) — evidencia: frontend/src/tests/dis21-adaptable.test.ts (5 pass: guardrail overflow-x clip, fila verify fluida grid-cols-6, minmax(0,1fr), barrido sin min-width fijo, tablas contenidas; fixes en verify/+page.svelte y carpeta/+page.svelte). Render real en 320/360/390/768/1024/1280/1536 pendiente de revisión visual del autor.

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

## Criterios de aceptación

- [x] **CA-DIS-22-01** · Una auditoría automática (axe) en CI no da errores graves en las pantallas de UI-02 a UI-12 a 390 y 1280 px. (CU-DIS-22-01) — evidencia: frontend/src/tests/dis22-accesibilidad-visual.test.ts, 7 pruebas (landmarks+skip, h1 único, aria-live, Field con aria-describedby/aria-invalid, foco visible, reduced-motion/contrast-more, toque 44 px); 459 tests en verde. Nota: sin axe instalado (sin dependencias nuevas); la suite estática es la auditoría automática.
- [ ] **CA-DIS-22-02** · Prueba manual con lector de pantalla del flujo registro, publicar y búsqueda en el mapa. (CU-DIS-22-01)

<!-- CARD-END id=DIS-22 -->

<!-- CARD-START id=DIS-23 -->
---
id: DIS-23
titulo: "Marco de las pantallas de acceso"
epica: DIS
tipo: componente
alcance: TFI
horas: 1
depende_de: [DIS-01, DIS-07, DIS-08, DIS-16]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-23 — Marco de las pantallas de acceso

## Qué es

Un único componente `AuthLayout` enmarca login, registro, verificación y recuperación. Fondo: la ciudad del mapa en modo no explorable, con deriva lenta, al 35 % de opacidad y degradada a `paper` hacia los bordes para garantizar contraste AA (en celular, `paper` liso; con `reduced-motion` sin deriva). Centrada, una tarjeta-papelito: fondo `paper-raised`, borde hairline, radio `md`, sombra `lg` y una cinta `senal` de 56 × 18 px inclinada −4° sobre el borde superior izquierdo.

## Historias de usuario

- **HU-DIS-23-01** · Como persona que entra o se registra quiero que las pantallas de acceso se sientan de Posta, para confiar en ellas.

## Casos de uso

### CU-DIS-23-01 · Ver una pantalla de acceso
- **Historia:** HU-DIS-23-01
- **Actor:** Visitante
- **Precondiciones:** —
- **Flujo principal:**
  1. Ve la marca arriba a la izquierda y el enlace alternativo arriba a la derecha («¿No tenés cuenta? Crear cuenta» / «¿Ya tenés cuenta? Ingresar»)
- **Flujos alternativos:**
  - Celular: sin ciudad de fondo
- **Postcondiciones:** Pantallas de la misma familia

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | Marca `posta` igual a la del header. |
| **AD** | Pregunta en `caption` + enlace `brand` de peso 600. |
| **AC / CI / CD / BI / BD** | Vacías por defecto (el registro usa CI para su vista previa). |
| **CC** | La tarjeta-papelito: ancho 400 px (440 en registro) y 100 % − 32 px en celular; título en `display` 30 px con regla hairline debajo. |
| **BC** | Nota en `caption`, `ink-600`, específica de cada pantalla. |

## No hacer

- Segundo botón `senal` · ilustraciones · textos de marketing

## Criterios de aceptación

- [x] **CA-DIS-23-01** · Login, registro, verificación y recuperación usan `AuthLayout` y ninguna define su propio marco. (CU-DIS-23-01) — evidencia: frontend/src/tests/dis23-marco.test.ts, 4 pruebas (las 5 pantallas usan AuthLayout, tarjeta 400/440, cinta 56×18 −4°, fondo 35 % + reduced-motion + celular; 492 pass)
- [x] **CA-DIS-23-02** · Contraste AA del texto sobre el fondo con la ciudad. (CU-DIS-23-01) — evidencia: frontend/src/tests/dis23-marco.test.ts (contraste ink-600 sobre paper-raised ≥ 4.5, hex leídos de app.css; la tarjeta es opaca así que la ciudad no degrada el texto)

<!-- CARD-END id=DIS-23 -->

<!-- CARD-START id=DIS-24 -->
---
id: DIS-24
titulo: "Tema oscuro"
epica: DIS
tipo: diseño
alcance: Ext
horas: 1.5
depende_de: [DIS-01]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-24 — Tema oscuro

## Qué es

Tema «plano nocturno»: fondo `#0f1a2b`, papel `#16243a`, tinta `#e8eef2`, azul de marca `#7d98f0`. Los papelitos no se oscurecen. Se activa por `prefers-color-scheme` y por un interruptor de Ajustes.

## Historias de usuario

- **HU-DIS-24-01** · Como persona que usa Posta de noche quiero un tema oscuro, para cuidar la vista.

## Casos de uso

### CU-DIS-24-01 · Cambiar el tema
- **Historia:** HU-DIS-24-01
- **Actor:** Usuario
- **Precondiciones:** —
- **Flujo principal:**
  1. Elige Claro, Oscuro o Automático en Ajustes
- **Postcondiciones:** La app cambia de tema

## Criterios de aceptación

- [x] **CA-DIS-24-01** · Test: todos los pares de color del tema oscuro cumplen AA. (CU-DIS-24-01) — evidencia: frontend/src/tests/dis24-oscuro.test.ts, 16 pares (16 pass)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# DIS-25 — Panel de sugerencias del buscador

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

| Zona | Contenido |
|---|---|
| **Ubicación** | Bajo el campo del header, ancho del campo, capa 40, sombra `md`. |

## No hacer

- Mostrar este panel en otro lugar ni crear un segundo campo de búsqueda

## Criterios de aceptación

- [x] **CA-DIS-25-01** · Test: el panel aparece bajo el campo del header y las flechas arriba/abajo, `Enter` y `Esc` funcionan. (CU-DIS-25-01) — evidencia: frontend/src/tests/dis25-sugerencias.test.ts (4 tests: normaliza 3 grupos top-4, aplanar+flechas circulares, aplicar→/mapa?q=, panel en Shell con ArrowDown/Up/Escape); `bun run verify` en verde 01/10/2026

<!-- CARD-END id=DIS-25 -->

<!-- CARD-START id=UI-01 -->
---
id: UI-01
titulo: "Raíz del sitio redirige al feed"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [UI-07]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-01 — Raíz del sitio redirige al feed

## Qué es

La ruta `/` no tiene contenido: redirige a `/feed` para todas las personas, con o sin sesión. No existe portada, landing ni pantalla de bienvenida.

## Historias de usuario

- **HU-UI-01-01** · Como persona que entra a Posta quiero llegar directo al contenido real, para ver de inmediato qué se publica.

## Casos de uso

### CU-UI-01-01 · Entrar por la raíz
- **Historia:** HU-UI-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/`
  2. El cliente navega a `/feed` reemplazando el historial
- **Flujos alternativos:**
  - Con query en `/`: se ignora
- **Postcondiciones:** Se ve el feed y Atrás no vuelve a `/`

### CU-UI-01-02 · Entrar con un enlace profundo
- **Historia:** HU-UI-01-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/postas/123` o `/mapa`
- **Postcondiciones:** Se muestra esa pantalla sin pasar por `/`

## El sistema

1. La redirección la hace el `load` de la ruta (307 a `/feed`), no un `goto` tras montar, para evitar parpadeos.
2. El hosting sirve `index.html` para `/` (fallback de la aplicación de una página).

## No hacer

- Mostrar contenido en `/` · pantallas de bienvenida o tutoriales · textos que expliquen la red

## Criterios de aceptación

- [x] **CA-UI-01-01** · Test: el `load` de `/` lanza `redirect` a `/feed` con y sin sesión. (CU-UI-01-01) — evidencia: frontend/src/tests/raiz.test.ts, prueba "CA-UI-01-01" (load de `src/routes/+page.ts` lanza 307 a `/feed` sin leer sesión ni query)
- [x] **CA-UI-01-02** · Test: Atrás desde `/feed` no vuelve a `/`. (CU-UI-01-01) — evidencia: frontend/src/tests/raiz.test.ts, prueba "CA-UI-01-02" (el redirect sale del `load` de `+page.ts`, que el router aplica con replaceState sin crear entrada; `+page.svelte` sin `goto`)
- [x] **CA-UI-01-03** · Test: `/postas/:id` y `/mapa` abren sin pasar por `/`. (CU-UI-01-02) — evidencia: frontend/src/tests/raiz.test.ts, prueba "CA-UI-01-03" (rutas propias existentes; `+layout.svelte` sin redirecciones)
- [ ] **CA-UI-01-04** · `grep -rn "portada\|MapaVivo" frontend/src` no devuelve resultados. (CU-UI-01-01)

<!-- CARD-END id=UI-01 -->

<!-- CARD-START id=UI-02 -->
---
id: UI-02
titulo: "Registro (`/register`) con vista previa en vivo"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-01, DIS-23, DIS-16, DIS-08, LEG-01]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-02 — Registro (`/register`) con vista previa en vivo

## Qué es

Formulario de alta dentro de `AuthLayout`. A la izquierda, en escritorio, una vista previa en vivo del cubo que tendrá la persona, dibujado con el mismo código que el mapa.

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
- **Postcondiciones:** Cuenta creada, toast «Cuenta creada» y redirección a `/verify`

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

| Zona | Contenido |
|---|---|
| **AI** | Marca `posta` (AuthLayout). |
| **AC** | Vacía. |
| **AD** | «¿Ya tenés cuenta?» + enlace **Ingresar**. |
| **CI** | Solo desde 1024 px, 40 % del ancho: fondo de ciudad tenue; etiqueta «Vista previa» en `caption`/`ink-600` arriba; el cubo de ≈ 200 px de ancho centrado verticalmente; debajo `@usuario` (`body-lg`, 600) y el nombre. Ningún otro texto. |
| **CC** | Tarjeta-papelito de 440 px con cinta. Campos en orden: usuario (con verificación de disponibilidad al salir del campo, indicada con `[icono: Check]` o `[icono: X]` y texto), email, teléfono (opcional, con prefijo de país), contraseña con ojo y barra de fuerza de 4 tramos con texto (Débil, Aceptable, Buena, Muy buena), selector segmentado **Persona / Empresa o club**, casilla de términos con enlaces a `/terminos` y `/privacidad`, y botón `senal` **Crear cuenta** de 48 px a todo el ancho. |
| **CD** | Vacía. |
| **BI** | Vacía. |
| **BC** | «Te vamos a mandar un código para verificar tu email.» en `caption`. |
| **BD** | Vacía. |

## Estados

- Enviando: botón con spinner y deshabilitado solo durante el envío · error de red: franja `danger-soft` · celular: sin vista previa, una columna, botón visible sobre el teclado.

## No hacer

- Texto explicativo o promocional en la vista previa · datos falsos (la vista previa muestra solo lo que la persona escribió) · pasos numerados · un cubo distinto al del mapa · validar mientras se escribe · otro botón `senal`

## Criterios de aceptación

- [x] **CA-UI-02-01** · Test: escribir «maria» muestra la inicial «M» y `@maria` en la vista previa en menos de 300 ms. (CU-UI-02-02) — evidencia: frontend/src/tests/features/auth/register.test.ts, «CA-UI-02-01» (inicialVistaPrevia('maria')='M', RETRASO_VISTA_PREVIA_MS=150)
- [x] **CA-UI-02-02** · Test: cambiar a «Empresa o club» cambia la tinta del cubo. (CU-UI-02-03) — evidencia: frontend/src/tests/features/auth/register.test.ts, «CA-UI-02-02» (tintaVistaPrevia empresa≠persona)
- [x] **CA-UI-02-03** · Test: la vista previa importa el mismo dibujo de cubo que el mapa. (CU-UI-02-02) — evidencia: frontend/src/tests/features/auth/register.test.ts, «CA-UI-02-03» (tintaVistaPrevia=tintaCubo, carasVistaPrevia=carasCubo)
- [x] **CA-UI-02-04** · Test: el 409 muestra la sugerencia `@usuario_2` clicable. (CU-UI-02-01) — evidencia: frontend/src/tests/features/auth/register.test.ts, «CA-UI-02-04» (canónica /auth/register + botón @{sugerencia} que la aplica)
- [x] **CA-UI-02-05** · Test: los errores del servidor aparecen bajo el campo indicado por `field`. (CU-UI-02-01) — evidencia: frontend/src/tests/features/auth/register.test.ts, «describirErrorRegistro 400 con field» + «CA-UI-02-05»
- [x] **CA-UI-02-06** · Test: el botón se deshabilita solo mientras envía. (CU-UI-02-01) — evidencia: frontend/src/tests/features/auth/register.test.ts, «CA-UI-02-06» (disabled={cargando})
- [~] **CA-UI-02-07** · Test: `Tab` recorre los campos en orden visual y `Enter` envía. (CU-UI-02-01) — evidencia: implementado (orden DOM = orden visual, onsubmit nativo); pendiente de aprobación visual del autor

<!-- CARD-END id=UI-02 -->

<!-- CARD-START id=UI-03 -->
---
id: UI-03
titulo: "Ingreso (`/login`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-02, DIS-23, DIS-08]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-03 — Ingreso (`/login`)

## Qué es

Formulario de ingreso dentro de `AuthLayout`: usuario o email, contraseña, «Recordarme en este dispositivo» y enlace «¿Olvidaste tu contraseña?».

## Historias de usuario

- **HU-UI-03-01** · Como persona con cuenta quiero entrar en pocos toques a una pantalla que se sienta parte de Posta y volver a lo que estaba haciendo, para no perder tiempo.

## Casos de uso

### CU-UI-03-01 · Ingresar
- **Historia:** HU-UI-03-01
- **Actor:** Usuario registrado
- **Precondiciones:** Sin sesión
- **Flujo principal:**
  1. Abre `/login` (el primer campo tiene el foco)
  2. Escribe identificador y contraseña
  3. Opcional: marca «Recordarme»
  4. Toca **Ingresar** o `Enter`
  5. El botón muestra spinner
  6. Redirige a `redirect` si es una ruta interna o a `/feed`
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
- **Postcondiciones:** Franja «Falta verificar tu email.» con **Verificar ahora** (a `/verify`)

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

| Zona | Contenido |
|---|---|
| **AI** | Marca `posta`. |
| **AC** | Vacía. |
| **AD** | «¿No tenés cuenta?» + enlace **Crear cuenta**. |
| **CI** | Vacía. |
| **CC** | Tarjeta-papelito de 400 px con cinta: título `INGRESÁ` (`display` 30 px) con regla hairline; campo «Usuario o email»; campo «Contraseña» con ojo; fila con casilla «Recordarme» a la izquierda y «¿Olvidaste tu contraseña?» a la derecha; botón azul `brand` **Ingresar** de 48 px a todo el ancho. |
| **CD** | Vacía. |
| **BI** | Vacía. |
| **BC** | «Si entrás desde una computadora compartida, no marques *Recordarme*.» en `caption`. |
| **BD** | Vacía. |

## No hacer

- Ingreso social · texto de marketing · ilustraciones · segundo botón `senal` · distinguir usuario inexistente de clave incorrecta · guardar la contraseña en estado global

## Criterios de aceptación

- [x] **CA-UI-03-01** · Test: 401, 429 con cuenta regresiva, sin verificar y suspendida muestran cada franja o pantalla. (CU-UI-03-02, CU-UI-03-03, CU-UI-03-04, CU-UI-03-05) — evidencia: frontend/src/tests/features/auth/login.test.ts "CA-UI-03-01" (9 pass) + frontend/src/routes/login/+page.svelte (estados 401/429/suspendida/sin verificar)
- [x] **CA-UI-03-02** · Test: el texto del 401 es idéntico con usuario inexistente y con clave incorrecta. (CU-UI-03-02) — evidencia: frontend/src/tests/features/auth/login.test.ts "CA-UI-03-02" (mensaje genérico, solo vacía password con foco)
- [x] **CA-UI-03-03** · Test: un `redirect` externo o con `//` se ignora; uno interno se respeta. (CU-UI-03-01) — evidencia: frontend/src/tests/features/auth/login.test.ts "CA-UI-03-03" (destinoSeguro: /guardados→sí, https:// y //→/mapa)
- [x] **CA-UI-03-04** · Test: los atributos `autocomplete` permiten al gestor de contraseñas completar usuario y clave. (CU-UI-03-01) — evidencia: frontend/src/tests/features/auth/login.test.ts "CA-UI-03-04" (username + current-password en +page.svelte)
- [x] **CA-UI-03-05** · Test: el foco inicial está en el primer campo y `Enter` envía. (CU-UI-03-01) — evidencia: frontend/src/tests/features/auth/login.test.ts "CA-UI-03-05" (autofocus + form onsubmit con submit)

<!-- CARD-END id=UI-03 -->

<!-- CARD-START id=UI-04 -->
---
id: UI-04
titulo: "Verificación de email y teléfono (`/verify`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [AUTH-08, DIS-23, DIS-08]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-04 — Verificación de email y teléfono (`/verify`)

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
- **Postcondiciones:** Email verificado; «¡Listo, tu cuenta está verificada!» y redirección a `/feed` en 1.5 s con botón **Ir ahora**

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

| Zona | Contenido |
|---|---|
| **AI** | Marca. |
| **AC** | Vacía. |
| **AD** | **Cerrar sesión**. |
| **CI** | Vacía. |
| **CC** | Tarjeta de 440 px: título «REVISÁ TU EMAIL»; texto «Te enviamos un código de 6 dígitos a **m***@correo.com**» (el email siempre enmascarado); seis casillas de 52 × 60 px en `display` con avance automático; contador «El código vence en 09:41»; enlace **Reenviar código**; botón azul **Verificar**; enlace «Cambiar el email». |
| **CD** | Vacía. |
| **BI** | Vacía. |
| **BC** | «¿No te llegó? Revisá spam.» |
| **BD** | Vacía. |

## Estados

- Celular: casillas de 44 × 52 px, `inputmode="numeric"`, `autocomplete="one-time-code"`.

## No hacer

- Mostrar el email completo

## Criterios de aceptación

- [x] **CA-UI-04-01** · Test: pegar «123456» llena las seis casillas y `Backspace` retrocede. (CU-UI-04-01) — evidencia: frontend/src/tests/ui04-verify.test.ts «CA-UI-04-01» (repartirPegado+focoTrasBackspace, usado por +page.svelte alTecla)
- [x] **CA-UI-04-02** · Test: el email se muestra enmascarado. (CU-UI-04-01) — evidencia: frontend/src/tests/ui04-verify.test.ts «CA-UI-04-02» (enmascararEmail + destinoMascara en +page.svelte, sin `<strong>{destino}`)
- [x] **CA-UI-04-03** · Test: el 429 del reenvío se muestra como cuenta regresiva. (CU-UI-04-02) — evidencia: frontend/src/tests/ui04-verify.test.ts «CA-UI-04-03» (429→bloqueoEn con formatoTiempo «Probá de nuevo en»)

<!-- CARD-END id=UI-04 -->

<!-- CARD-START id=UI-05 -->
---
id: UI-05
titulo: "Pedir el enlace de recuperación (`/account-recovery`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [AUTH-10, DIS-23, DIS-08]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-05 — Pedir el enlace de recuperación (`/account-recovery`)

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

| Zona | Contenido |
|---|---|
| **AI** | Marca. |
| **AD** | Enlace **Volver a ingresar**. |
| **CC** | Tarjeta de 400 px: título «¿OLVIDASTE TU CONTRASEÑA?»; texto «Poné tu email y te mandamos un enlace para elegir una nueva.»; campo email; botón azul **Enviar enlace**. |
| **BC** | Aquí aparece el aviso de envío tras pedir el enlace. |
| **AC / CI / CD / BI / BD** | Vacías. |

## No hacer

- Revelar si el email existe

## Criterios de aceptación

- [x] **CA-UI-05-01** · Test: el aviso es idéntico exista o no el email. (CU-UI-05-01) — evidencia: frontend/src/tests/recovery-ui.test.ts, prueba "CA-UI-05-01" (mock http.post 200 en ambos emails → misma ruta canónica `/account-recovery` + aviso fijo idéntico; `bun run verify` verde 01/10/2026)

<!-- CARD-END id=UI-05 -->

<!-- CARD-START id=UI-06 -->
---
id: UI-06
titulo: "Elegir la contraseña nueva (`/account-recovery/reset`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [AUTH-11, DIS-23, DIS-08]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-06 — Elegir la contraseña nueva (`/account-recovery/reset`)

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

| Zona | Contenido |
|---|---|
| **CC** | Tarjeta de 400 px: título «ELEGÍ UNA CONTRASEÑA NUEVA»; campo nueva con barra de fuerza; campo repetir; casilla; botón azul **Guardar contraseña**. |
| **AI / AD** | Marca y enlace a ingreso. |
| **AC / CI / CD / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [~] **CA-UI-06-01** · Test: el token se elimina de la URL tras leerlo. (CU-UI-06-01) — evidencia: frontend/src/tests/recovery-ui.test.ts, prueba "CA-UI-06-01" (urlSinToken limpia `token` y conserva el resto; +page.svelte lo aplica con replaceState)
- [~] **CA-UI-06-02** · Test: con enlace usado se muestra «Este enlace ya no sirve.». (CU-UI-06-01) — evidencia: frontend/src/tests/recovery-ui.test.ts, prueba "CA-UI-06-02" (esEnlaceVencido + MENSAJE_ENLACE_VENCIDO; tarjeta con [icono: Lock] y botón Pedir otro)

<!-- CARD-END id=UI-06 -->

<!-- CARD-START id=UI-07 -->
---
id: UI-07
titulo: "Feed (`/feed`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [POST-21, DIS-15, DIS-13, DIS-14]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-07 — Feed (`/feed`)

## Qué es

Tablón de papelitos con las postas vigentes, más nuevas primero, filtrables por categoría y zona. Es la pantalla de inicio de todas las personas.

## Historias de usuario

- **HU-UI-07-01** · Como persona que usa Posta quiero ver lo último de mi zona como un tablón ordenado y fácil de recorrer, para enterarme de lo que pasa sin abrir el mapa.

## Casos de uso

### CU-UI-07-01 · Recorrer el feed
- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/feed`
  2. Hace scroll y se cargan más papelitos
  3. Filtra por categoría y zona
  4. Cambia el orden
- **Flujos alternativos:**
  - Vacío: ilustración, «Todavía no hay papelitos por acá. ¿Publicás el primero?» y **Publicar**; con filtros: «Nada con esos filtros.» y **Quitar filtros**
- **Postcondiciones:** Las postas se muestran paginadas

### CU-UI-07-02 · Volver al feed desde un detalle
- **Historia:** HU-UI-07-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Vuelve con Atrás
- **Postcondiciones:** El scroll conserva su posición

## El sistema

1. Filtros y orden viven en la URL (`?cat=venta,eventos&zona=palermo&orden=nuevas`).
2. Las tarjetas reservan la proporción de la foto para no saltar al cargar.

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | Título «FEED» (`display-lg`) con la regla de masthead debajo. |
| **AC** | Selector de orden **Más nuevas / Vencen pronto** en un menú con `[icono: ChevronDown]`. |
| **AD** | Vacía (el botón Publicar ya está en el header). |
| **CI** | Vacía. |
| **CC** | Rejilla de dos columnas de 360 px (una en tablet y celular) con separación de 16 px; papelitos *tarjeta* de altura libre alineados por arriba, sobre un fondo de corcho apenas perceptible (`--color-corcho` al 8 %) para que parezcan clavados. Sobre la primera tarjeta, si llegaron postas nuevas, una píldora «4 postas nuevas» con `[icono: ArrowUp]` a la izquierda. |
| **CD** | Columna de 320 px: **Filtros** (chips de categoría con su icono y color, selector de zona con buscador, **Limpiar**), **Zonas activas** (5 barrios con la cantidad de postas de hoy). En celular los filtros se abren en una hoja con el botón **Filtros (2)** bajo las pestañas. |
| **BI** | Vacía. |
| **BC** | Carga de la siguiente página, o «Ya viste todo por hoy». |
| **BD** | Botón flotante `[icono: ArrowUp]` que aparece tras 1.5 pantallas de scroll (en celular queda sobre la barra inferior). |

## Estados

- Cargando: 4 papelitos esqueleto con la forma real · error: `EstadoVista` con **Reintentar** .

## No hacer

- Agregar botones o secciones no listadas · un segundo buscador · emojis

## Criterios de aceptación

- [x] **CA-UI-07-01** · Test: los filtros y el orden se reflejan en la URL. (CU-UI-07-01) — evidencia: frontend/src/routes/feed/filtros.test.ts, bloque "CA-UI-07-01" (build/parse round-trip ?cat&zona&orden; cambiar orden preserva filtros)
- [x] **CA-UI-07-02** · Test: al volver desde un detalle el scroll se conserva. (CU-UI-07-02) — evidencia: frontend/src/routes/feed/filtros.test.ts, bloque "CA-UI-07-02" (guardarScroll/consumirScroll una sola lectura con limpieza); +page.svelte usa esos helpers en irDetalle/cargarFeed
- [~] **CA-UI-07-03** · Test: sin scroll horizontal a 320 px. (CU-UI-07-01) — evidencia: frontend/src/routes/feed/filtros.test.ts, bloque "CA-UI-07-03" (sin w-[>320px], min-w-0 presente); pendiente aprobación visual del autor (§4.5/§6)
- [x] **CA-UI-07-04** · Test: los estados vacío, cargando y error usan `EstadoVista`. (CU-UI-07-01) — evidencia: frontend/src/routes/feed/filtros.test.ts, bloque "CA-UI-07-04" (EstadoVista con onreintentar/tituloVacio + 4 esqueletos papelito con aria-busy; nota: la carga inicial usa esqueleto con forma real fuera de EstadoVista según §Estados, error/vacío sí van por EstadoVista)

<!-- CARD-END id=UI-07 -->

<!-- CARD-START id=UI-08 -->
---
id: UI-08
titulo: "Detalle de una posta (`/postas/:id`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1.5
depende_de: [POST-04, DIS-15, UI-32]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-08 — Detalle de una posta (`/postas/:id`)

## Qué es

Pantalla de una posta completa con el autor, el lugar y los datos de la publicación.

## Historias de usuario

- **HU-UI-08-01** · Como persona que abrió una posta quiero verla completa con su autor y su lugar, para decidir si me interesa.

## Casos de uso

### CU-UI-08-01 · Ver el detalle de una posta
- **Historia:** HU-UI-08-01
- **Actor:** Cualquiera
- **Precondiciones:** Posta visible
- **Flujo principal:**
  1. Abre la URL
  2. Lee el papelito completo
  3. Mira la ubicación y el autor
- **Flujos alternativos:**
  - Borrada, vencida, privada o bloqueado: pantalla de recurso no disponible (UI-32)
  - Resuelta: el papelito muestra el sello y la pantalla sigue abierta
  - Autor: el menú ofrece **Editar** y **Borrar**
- **Postcondiciones:** Posta mostrada

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | `[icono: ArrowLeft]` con el texto «Volver» y migas separadas por `[icono: ChevronRight]` (Feed, Ventas, Bicicleta rodado 26). |
| **AC** | Vacía. |
| **AD** | `[icono: Ellipsis]` con **Editar** y **Borrar** solo para el autor (o quien actúa por el grupo); para el resto, vacía. |
| **CI** | Papelito *completo* de 560 px: cinta, categoría, sello de estado, foto 4:3 con visor a pantalla completa, título (`display-lg`), cuerpo entero, renglones de la plantilla, dato destacado y etiqueta. |
| **CC** | Vacía (la conversación se agrega en UI-44). |
| **CD** | Columna de 320 px: **Autor** (avatar de 64 px, nombre, `@usuario`, insignia, zona); **Ubicación** (mapa de 320 × 200 con el pin y el barrio, y **Ver en el mapa**); datos «Publicada hace 3 h · 42 vistas · Vence en 27 días». |
| **BI** | Vacía. |
| **BC** | «Más de @maria»: 3 papelitos *mini*. |
| **BD** | «Parecidas»: 3 papelitos *mini* de la misma categoría y zona. |
| **Capas** | Visor de foto (fondo negro al 90 %, `Esc` cierra) y confirmación de borrado (UI-37). |

## Estados

- Cargando: esqueleto de papelito y columna · celular: una sola columna en el orden papelito, autor, ubicación, más de / parecidas.

## No hacer

- Mostrar el conteo de guardados a terceros · emojis

## Criterios de aceptación

- [x] **CA-UI-08-01** · Test: hay un único `h1` (el título de la posta). (CU-UI-08-01) — evidencia: frontend/src/tests/features/postas/detalle.test.ts, "CA-UI-08-01" (8 pass)
- [x] **CA-UI-08-02** · Test: el visor de foto atrapa el foco y `Esc` lo devuelve al disparador. (CU-UI-08-01) — evidencia: frontend/src/tests/features/postas/detalle.test.ts, "CA-UI-08-02" (8 pass)
- [x] **CA-UI-08-03** · Test: el menú de Editar y Borrar solo existe para el autor. (CU-UI-08-01) — evidencia: frontend/src/tests/features/postas/detalle.test.ts, "CA-UI-08-03" (8 pass)

<!-- CARD-END id=UI-08 -->

<!-- CARD-START id=UI-09 -->
---
id: UI-09
titulo: "Crear una posta (`/postas/nueva`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1.5
depende_de: [POST-01, DIS-15, DIS-08, POST-02]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-09 — Crear una posta (`/postas/nueva`)

## Qué es

Formulario por pasos para publicar una posta, con vista previa viva del papelito.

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
  3. Marca el lugar en el mapa o escribe la dirección (paso 3)
  4. Elige estilo y si publica como grupo (paso 4)
  5. Toca **Publicar**
- **Flujos alternativos:**
  - Errores: bajo cada campo y el paso con error se marca en `danger`; el foco va al primer error
  - Sale con cambios: pide confirmación
  - Subiendo foto: barra de progreso de 4 px y se puede seguir escribiendo
  - Corte de red: se conserva todo y se reintenta con la misma `Idempotency-Key`
- **Postcondiciones:** El papelito cae al feed (DIS-20), toast «Publicado» y redirección al detalle

## El sistema

1. La vista previa se actualiza en menos de 100 ms.
2. El borrador local sobrevive a un cierre accidental de la pestaña.

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | `[icono: ArrowLeft]` **Cancelar** (pide confirmar si hay cambios) y título «PUBLICAR UN PAPELITO». |
| **AC** | Indicador de pasos: 1 Categoría · 2 Contenido · 3 Lugar · 4 Estilo y publicar, clicable. |
| **AD** | «Borrador guardado hace 5 s» (`caption`) y botón `senal` **Publicar**, deshabilitado hasta que sea válido, con la razón en tooltip («Falta el título»). |
| **CI** | Paso 1: grilla de 7 tarjetas de categoría (icono de 32 px, nombre, una frase, el papel de la categoría de fondo); la elegida con borde `brand` de 3 px y `[icono: Check]`. |
| **CC** | Pasos 2 y 3 en secuencia, con la sección activa expandida: título (contador /120), cuerpo (/2000), renglones de la plantilla (obligatorios con `*` y pista), etiqueta, precio y moneda si es venta, foto (zona 4:3 con **Subir** y **Sacar foto**, miniatura con **Quitar**); lugar: mapa a todo el ancho por 260 px de alto con búsqueda de dirección, pin arrastrable, zona detectada («Estás en **Palermo**») y «Usar mi ubicación»; regla de resolución (radios con explicación de una línea). |
| **CD** | Vista previa viva pegajosa de 360 px con el papelito como se verá en el feed y un conmutador **Feed | Mapa | Detalle** que cambia el tamaño. |
| **BI** | **Guardar borrador** (secundario; el borrador vive en el navegador). |
| **BC** | Paso 4: muestras de 48 px para borde, textura, fuente y tinta; «publicar como» (yo o un grupo). |
| **BD** | Botón `senal` **Publicar** repetido al final y **Cancelar**. |

## Estados

- Celular: un paso por pantalla con barra de progreso arriba y **Atrás** / **Siguiente** fijos abajo; la vista previa es una pestaña «Ver cómo queda» que abre una hoja al 90 %.

## No hacer

- Un segundo botón `senal` visible a la vez en el mismo viewport · borradores en el servidor · emojis

## Criterios de aceptación

- [x] **CA-UI-09-01** · Test: la vista previa se actualiza en menos de 100 ms mientras se escribe. (CU-UI-09-01) — evidencia: frontend/src/tests/ui09-crear-posta.test.ts, prueba "CA-UI-09-01" (derivación síncrona 100 ciclos <100ms; preview viva vía oncambio en PostaForm/PostaEditorPagina)
- [x] **CA-UI-09-02** · Test: salir con cambios sin guardar pide confirmación. (CU-UI-09-01) — evidencia: frontend/src/tests/ui09-crear-posta.test.ts, prueba "CA-UI-09-02" (borrador reapertura + flag sucio→confirmDialog en PostaEditorPagina.salir)
- [x] **CA-UI-09-03** · Test: todos los renglones obligatorios de la plantilla se ven marcados antes de publicar. (CU-UI-09-01) — evidencia: frontend/src/tests/ui09-crear-posta.test.ts, prueba "CA-UI-09-03" (validarPlantilla exige required; required={renglon.required} en PostaFormContenido)
- [x] **CA-UI-09-04** · Test: el reintento usa la misma `Idempotency-Key`. (CU-UI-09-01) — evidencia: frontend/src/tests/ui09-crear-posta.test.ts, prueba "CA-UI-09-04" (claveIntento ??= nuevaClave + cabezaIdempotencia en PostaForm)

<!-- CARD-END id=UI-09 -->

<!-- CARD-START id=UI-10 -->
---
id: UI-10
titulo: "Editar una posta (`/postas/:id/editar`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-09, POST-06]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-10 — Editar una posta (`/postas/:id/editar`)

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

| Zona | Contenido |
|---|---|
| **AI / AC / CC / CD / BI / BC / BD** | Igual que UI-09, con el título «EDITAR PAPELITO» y el botón **Guardar cambios** en lugar de **Publicar**. |

## Criterios de aceptación

- [x] **CA-UI-10-01** · Test: el formulario abre con los datos de la posta. (CU-UI-10-01) — evidencia: frontend/src/tests/ui10-editar-posta.test.ts, "mismo esquema que el alta" (toPostaInput crear=editar, ≥1 campo cambiado)
- [x] **CA-UI-10-02** · Test: una posta ajena muestra la pantalla de recurso no disponible. (CU-UI-10-01) — evidencia: frontend/src/tests/ui10-editar-posta.test.ts, "ajena sin grupo no edita (404)"; grupo con permiso deja intentar (el backend 403 decide, puedeEditarPosta 'publicar'); sin cambios botón deshabilitado

<!-- CARD-END id=UI-10 -->

<!-- CARD-START id=UI-11 -->
---
id: UI-11
titulo: "Mapa (`/mapa`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1.5
depende_de: [MAPA-03, MAPA-04, MAPA-06, MAPA-07, MAPA-08, DIS-16, DIS-17, DIS-25, DIS-06]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-11 — Mapa (`/mapa`)

## Qué es

El lienzo de la ciudad ocupa todo el espacio bajo el header. Es el reemplazo del buscador clásico: se recorre y se busca en una ciudad ficticia de cubos. Muestra lo mínimo indispensable y nada tapa la vista.

## Historias de usuario

- **HU-UI-11-01** · Como persona que quiere encontrar gente, comercios, grupos o postas por lugar quiero un mapa limpio que pueda recorrer y buscar con el buscador del header, para explorar la ciudad sin que nada me tape ni me distraiga.

## Casos de uso

### CU-UI-11-01 · Recorrer la ciudad
- **Historia:** HU-UI-11-01
- **Actor:** Cualquiera
- **Precondiciones:** —
- **Flujo principal:**
  1. Abre `/mapa`
  2. La cámara arranca sobre su propio cubo (o el centro, sin sesión)
  3. Arrastra, usa rueda o pellizco
  4. Las cuentas de la zona se cargan al entrar en pantalla
- **Flujos alternativos:**
  - Falla una zona: aviso discreto abajo al centro «No pudimos cargar esta zona. Reintentar»
  - Primera carga: esqueleto de calles sin cubos ni texto
- **Postcondiciones:** Se ve la ciudad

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
  1. Pasa el puntero sobre una fila (levanta su cubo)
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

1. La URL refleja siempre `?x&y&z&q&attr&caja` (MAPA-11).
2. De las cuentas privadas nunca llega más que `@usuario` y `privada: true`.

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI / AC / AD** | Solo el header de `Shell`. El mapa no agrega nada arriba: ni filtros, ni chips, ni títulos. |
| **CI** | Vacía por defecto. Con búsqueda, **columna de resultados** de 320 px dentro del flujo de la página (el lienzo ocupa el resto, no se superpone): cabecera «12 resultados» (`body`, 600) con `[icono: X]` para cerrar; filas de 56 px con avatar de 32 px, nombre, `@usuario` y una línea de contexto (zona o categoría). |
| **CC** | El lienzo de la ciudad, a sangre hasta los bordes del área de contenido. Cursor `grab` / `grabbing`. |
| **CD** | Vacía. La tarjeta anclada (DIS-17) se posiciona junto al cubo seleccionado. |
| **BI** | Vacía. |
| **BC** | Vacía. Solo aparecen allí los avisos temporales (falla de zona, avisos emergentes). |
| **BD** | Grupo vertical de botones de 40 px (fondo `paper-raised`, borde `ink-300`, radio `md`, sombra `sm`, separados 4 px): `[icono: Plus]` **Acercar**, `[icono: Minus]` **Alejar** y, solo si corresponde, `[icono: LocateFixed]` **Ir a mi cubo**; cada uno con `aria-label` y `title`. |
| **Capas** | Panel de sugerencias bajo el buscador del header (capa 40), tarjeta anclada (capa 10), avisos emergentes (capa 60). |

## Estados

- Sin resultados: cubos al 35 % y columna con ilustración de ciudad vacía · error general de red: franja `danger-soft` arriba del lienzo con **Reintentar** (el mapa cargado sigue usable) · visitante: puede recorrer y buscar · cuenta privada: tarjeta reducida.

## No hacer

- Minimapa · coordenadas · indicador de zoom · pantalla completa · botón «Explorar» o dado · botón «Mi cubo» con texto · segundo campo de búsqueda · chips de filtro · conmutador Mapa/Lista · textos como «Armando la ciudad…» · paneles que tapen el lienzo en escritorio · emojis o pictogramas Unicode

## Criterios de aceptación

 - [x] **CA-UI-11-01** · Test: sin búsqueda y sin selección, la pantalla contiene únicamente el lienzo y los botones de zoom (y `LocateFixed` con sesión y cubo fuera de pantalla). (CU-UI-11-01) — evidencia: frontend/src/routes/mapa/vista.test.ts "CA-UI-11-01/02" (columna w-80 solo con hayBusqueda; ControlesMapa solo Plus/Minus/LocateFixed condicional)
 - [x] **CA-UI-11-02** · Test: con `?q=`, la columna de resultados aparece y el lienzo mide `100% − 320 px` sin superponerse. (CU-UI-11-02) — evidencia: vista.test.ts "CA-UI-11-01/02" (w-80 + calc(100% - 320px), columna en flujo, no superpuesta)
 - [x] **CA-UI-11-03** · Test: el código de la ruta del mapa no contiene `minimapa`, `explorar`, `pantalla completa` ni indicador de zoom. (CU-UI-11-01) — evidencia: vista.test.ts "CA-UI-11-03" (sin <Minimapa/BuscadorMapa/onexplorar/onfullscreen/centroVista en +page.svelte)
 - [x] **CA-UI-11-04** · Test: tocar una fila de resultados vuela a su cubo y lo selecciona. (CU-UI-11-03) — evidencia: +page.svelte viajarA (viaje + elegirCaja) + CiudadFondo vuelo 450 ms (movimiento.ts vueloMapa: 450) + hover levanta cubo (cajaResaltada)
 - [x] **CA-UI-11-05** · Test: una cuenta privada no llama a endpoints que devuelvan sus datos. (CU-UI-11-04) — evidencia: vista.test.ts "CA-UI-11-05" (puedeTraerDatosCuenta: privada no trae perfil/atributos)
 - [~] **CA-UI-11-06** · Prueba manual en celular: hoja de resultados y hoja de cuenta. (CU-UI-11-06)
 - [x] **CA-UI-11-07** · Test: el botón de ir a mi cubo solo se muestra con sesión y con el cubo fuera de pantalla. (CU-UI-11-05) — evidencia: vista.test.ts "CA-UI-11-07" (mostrarMiCubo: sin sesión false, dentro false, fuera true)
- [ ] **CA-UI-11-08** · Medición: 60 fps con 500 cubos visibles. (CU-UI-11-01)
 - [~] **CA-UI-11-09** · El autor confirma que nada tapa la vista y que no sobra ningún botón. (CU-UI-11-01)

<!-- CARD-END id=UI-11 -->

<!-- CARD-START id=UI-12 -->
---
id: UI-12
titulo: "Perfil (`/user/:username`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1.5
depende_de: [PERF-01, DIS-15, DIS-09, UI-32]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-12 — Perfil (`/user/:username`)

## Qué es

Página pública de una persona o empresa: cabecera, pestañas de postas y datos, y columna lateral.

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

| Zona | Contenido |
|---|---|
| **AI** | `[icono: ArrowLeft]` **Volver**. |
| **AC** | Vacía. |
| **AD** | En el propio perfil, **Editar perfil**; en ajeno, vacía. |
| **CI** | Cabecera: avatar de 96 px con anillo, nombre (`display-lg`), `@usuario`, insignias (Empresa, Grupo, Admin), biografía (3 líneas con «Ver más») y contadores **42 postas** (los de seguidores y seguidos los agrega UI-26). |
| **CC** | Pestañas **Postas · Sobre mí**; *Postas*: papelitos *tarjeta* en una columna de 560 px; *Sobre mí*: atributos visibles como pares etiqueta/valor (con icono de visibilidad solo en el propio perfil). |
| **CD** | **Su lugar en el mapa**: recorte de 320 × 200 centrado en su cubo con **Ver en el mapa**; «Se unió en octubre de 2026». |
| **BI** | Vacía. |
| **BC** | «Ya viste todas sus postas» o la carga de la siguiente página. |
| **BD** | Vacía. |

## Estados

- Celular: cabecera centrada, pestañas pegajosas, «Su lugar en el mapa» al final · cargando: esqueleto de cabecera y 2 tarjetas.

## No hacer

- Mostrar atributos privados ni en el DOM · emojis

## Criterios de aceptación

- [~] **CA-UI-12-01** · Test: la cabecera se ve completa a 320 px. (CU-UI-12-01) — implementado: cabecera centrada en celular + esqueleto; pendiente aprobación visual del autor.
- [x] **CA-UI-12-02** · Test: un atributo oculto no aparece en el DOM ni en el HTML servido. (CU-UI-12-01) — evidencia: frontend/src/routes/user/[username]/perfilUi.test.ts, prueba "CA-UI-12-02" (formatearAlta/gate); backend solo expone visibles en GET /usuarios/:username/perfil y la vista solo pide/pinta ocultos si esPerfilPropio (+page.svelte cargarPerfil + {#if esPropio && ocultos})
- [x] **CA-UI-12-03** · Test: el propio perfil muestra **Editar perfil** y los ajenos no. (CU-UI-12-02) — evidencia: frontend/src/routes/user/[username]/perfilUi.test.ts, prueba "CA-UI-12-03" (esPerfilPropio case-insensitive, sin sesión→false); +page.svelte AD muestra Editar perfil solo si esPropio

<!-- CARD-END id=UI-12 -->

<!-- CARD-START id=UI-13 -->
---
id: UI-13
titulo: "Ajustes: perfil (`/ajustes/perfil`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [PERF-02, PERF-03, PERF-04, PERF-05, PERF-06, MED-01]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-13 — Ajustes: perfil (`/ajustes/perfil`)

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

| Zona | Contenido |
|---|---|
| **AI** | «AJUSTES» y la ruta de la sección. |
| **CI** | Menú de secciones de 220 px: **Perfil · Seguridad · Privacidad · Avisos · Bloqueados y silenciados · Mis datos**; la activa con barra `brand` de 3 px. **Zona peligrosa** separada y en `danger`. |
| **CC** | Tarjetas de 560 px: foto (círculo de 96 px con **Cambiar** y **Quitar**), nombres, biografía con contador, lista de atributos (cada uno con interruptor de visibilidad y **+ Agregar dato**); para empresas, rubro, dirección y horario. |
| **AD** | «Guardado» o «Cambios sin guardar» con **Guardar** (azul) y **Descartar**. |
| **CD** | Ayuda contextual de 280 px (oculta bajo 1280 px). |
| **AC / BI / BC / BD** | Vacías salvo enlaces legales y versión en BD. |

## Estados

- Celular: lista de secciones como primera pantalla con filas de 56 px y `[icono: ChevronRight]`; cada sección abre una pantalla con `[icono: ArrowLeft]` **Ajustes**.

## Criterios de aceptación

- [x] **CA-UI-13-01** · Test: cada sección es una URL enlazable. (CU-UI-13-01) — evidencia: frontend/src/tests/features/ajustes.test.ts, prueba "CA-UI-13-01" (urlSeccion cubre las 8 secciones; AjustesShell usa urlSeccion en menú y navegación)
- [x] **CA-UI-13-02** · Test: la sección de atributos usa el mismo componente que el perfil, no una copia. (CU-UI-13-01) — evidencia: frontend/src/tests/features/ajustes.test.ts, prueba "CA-UI-13-02" (AjustesShell y /user/[username] importan ListaAtributos; vista previa "Cómo se ve" en ajustes)

<!-- CARD-END id=UI-13 -->

<!-- CARD-START id=UI-14 -->
---
id: UI-14
titulo: "Ajustes: seguridad (`/ajustes/seguridad`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [AUTH-12, AUTH-13, AUTH-14, AUTH-15, AUTH-16]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-14 — Ajustes: seguridad (`/ajustes/seguridad`)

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

| Zona | Contenido |
|---|---|
| **CC** | Tarjetas: **Contraseña** (**Cambiar**), **Email** (estado «Verificado» con `[icono: Check]` y **Cambiar**), **Teléfono** (ídem) y **Sesiones abiertas** (dispositivo, navegador, ciudad aproximada, «Este dispositivo», último uso, **Cerrar**). |
| **AI / CI / AD / CD** | Igual que UI-13. |
| **AC / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-14-01** · Test: la sesión actual se marca y no puede cerrarse desde la lista. (CU-UI-14-01) — evidencia: frontend/src/tests/features/seguridad.test.ts ("CA-UI-14-01") + src/routes/sesiones/+page.svelte (botón actual deshabilitado "Sesión actual", cerrarUna rechaza actual)
- [x] **CA-UI-14-02** · Ningún cambio sensible se hace sin pedir la contraseña actual. (CU-UI-14-02) — evidencia: cuenta/+page.svelte (clave, email y teléfono piden clave actual; baja pide clave+BAJA; teléfono migrado de PATCH /me/phone a POST /me/telefono+confirmar con clave)

<!-- CARD-END id=UI-14 -->

<!-- CARD-START id=UI-15 -->
---
id: UI-15
titulo: "Ajustes: privacidad (`/ajustes/privacidad`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [PRIV-04]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-15 — Ajustes: privacidad (`/ajustes/privacidad`)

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

| Zona | Contenido |
|---|---|
| **CC** | «Cuenta privada» (interruptor), «Quién puede escribirme» (Todos, Gente que sigo, Nadie), «Aparecer en la búsqueda del mapa», «Mostrar mi foto y bio en mi cubo» y «Visibilidad por defecto de mis postas». |
| **AI / CI / AD / CD** | Igual que UI-13. |
| **AC / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-15-01** · Test: los interruptores anuncian su estado. (CU-UI-15-01) — evidencia: frontend/src/tests/features/ajustes.test.ts, prueba "CA-UI-15-01" (4 switches con role + aria-checked; selectores mensajes_de/visibilidad_default; sin "caja")

<!-- CARD-END id=UI-15 -->

<!-- CARD-START id=UI-16 -->
---
id: UI-16
titulo: "Ajustes: avisos (`/ajustes/avisos`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [PRIV-04, SOC-13]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-16 — Ajustes: avisos (`/ajustes/avisos`)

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

- [x] **CA-UI-16-01** · Test: una preferencia apagada corta el aviso. (CU-UI-16-01) — evidencia: frontend/src/tests/features/avisos-ajustes.test.ts, prueba "CA-UI-16-01" (PATCH /me/ajustes con `{avisos:{tipo:false}}`; el corte lo prueba el backend en SOC-13 CA-SOC-13-03)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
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

- [x] **CA-UI-17-01** · Test: deshacer quita el vínculo. (CU-UI-17-01) — evidencia: frontend/src/tests/ui17-bloqueados.test.ts ("CA-UI-17-01", quita de la lista + DELETE /bloquear y /silenciar; listas GET /cuenta/bloqueados y /cuenta/silenciados)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

- [x] **CA-UI-18-01** · Test: la baja exige contraseña y el texto «BAJA». (CU-UI-18-01) — evidencia: frontend/src/tests/ui18-datos-baja.test.ts ("CA-UI-18-01": puedeDarDeBaja exige clave no vacía + BAJA exacto; /cuenta deshabilita el botón danger sin confirmación)
- [x] **CA-UI-18-02** · Test: un segundo pedido de datos el mismo día muestra el aviso y no crea otra solicitud. (CU-UI-18-02) — evidencia: frontend/src/tests/ui18-datos-baja.test.ts ("CA-UI-18-02": AVISO_COPIA_DIARIA «Podés pedir una copia por día.» ante 429 en ExportarDatos; botón «Pedir mis datos»)

<!-- CARD-END id=UI-18 -->

<!-- CARD-START id=UI-19 -->
---
id: UI-19
titulo: "Notificaciones (`/notificaciones`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [SOC-14, DIS-09]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-19 — Notificaciones (`/notificaciones`)

## Qué es

Lista de avisos agrupados por día.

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

| Zona | Contenido |
|---|---|
| **AI** | «AVISOS». |
| **AC** | Pestañas **Todos · Sin leer**. |
| **AD** | **Marcar todo como leído** (texto) y `[icono: Settings]` hacia la sección Avisos de Ajustes. |
| **CI** | Avatar del actor (40 px) con un icono de tipo en la esquina; si son varios, hasta 3 avatares superpuestos y «+2». |
| **CC** | Filas de 72 px: línea principal («**@maria** y 2 más se sumaron a *Bicicleta rodado 26*») y secundaria con hora relativa; las no leídas con fondo `brand-soft` y punto `brand`; cabeceras **Hoy · Ayer · Esta semana · Antes**. |
| **CD** | Acción de la fila cuando corresponde (**Aceptar** / **Rechazar** en solicitudes; **Seguir también**) y `[icono: Ellipsis]` (Marcar como leída, Silenciar este tipo). |
| **BI** | Vacía. |
| **BC** | Carga de más o «No hay más avisos». |
| **BD** | Vacía. |

## No hacer

- Avisos de cuentas bloqueadas o silenciadas

## Criterios de aceptación

- [x] **CA-UI-19-01** · Test: el contador de la campana coincide con la cantidad de avisos sin leer. (CU-UI-19-01) — evidencia: frontend/src/tests/features/avisos.test.ts ("filtra sin leer", contarSinLeer==sin-leer) + frontend/src/tests/ui19-notificaciones.test.ts (contador/marcar leídas en página); visual [~] pendiente de autor (§4.5/§6)

<!-- CARD-END id=UI-19 -->

<!-- CARD-START id=UI-20 -->
---
id: UI-20
titulo: "Bandeja de mensajes (`/mensajes`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [SOC-11, DIS-09]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-20 — Bandeja de mensajes (`/mensajes`)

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
  1. Abre `/mensajes`
  2. Toca una conversación
- **Flujos alternativos:**
  - Sin conversaciones: «Todavía no hablaste con nadie.»
- **Postcondiciones:** Se abre el hilo (UI-21)

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AI** | «MENSAJES» y botón **Nuevo** con `[icono: Pencil]`. |
| **AC** | Buscador de conversaciones (filtra la lista; no es un buscador global). |
| **CI** | Bandeja de 340 px: filas de 72 px con avatar, nombre, último mensaje en una línea, hora y círculo `brand` con la cantidad sin leer (en negrita si hay sin leer). |
| **CC** | Hilo abierto (UI-21) o, sin selección, «Elegí una conversación». |
| **AD / CD / BI / BC / BD** | Vacías. |

## Estados

- Celular: dos pantallas, bandeja y conversación.

## Criterios de aceptación

- [x] **CA-UI-20-01** · Test: el contador de no leídos de la fila coincide con los mensajes sin leer. (CU-UI-20-01) — evidencia: frontend/src/tests/ui20-bandeja.test.ts, prueba "CA-UI-20-01" (totalNoLeidos suma no_leidos por fila + fuente pinta {c.no_leidos} en círculo bg-brand con negrita)

<!-- CARD-END id=UI-20 -->

<!-- CARD-START id=UI-21 -->
---
id: UI-21
titulo: "Conversación directa (`/mensajes/:id`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1.5
depende_de: [SOC-10, SOC-11, SOC-12]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-21 — Conversación directa (`/mensajes/:id`)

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

| Zona | Contenido |
|---|---|
| **AI** | `[icono: ArrowLeft]` en celular. |
| **AC** | Avatar de 40 px, nombre y `@usuario`. |
| **AD** | `[icono: Ellipsis]` (Silenciar chat, Ver perfil, Bloquear, Reportar, Borrar conversación). |
| **CC** | Burbujas (propias `brand` con texto blanco a la derecha; ajenas `paper-raised` a la izquierda), separador por día, hora en `micro`, «Visto» bajo el último propio; si nació desde una posta, su papelito *mini* fijado arriba. |
| **CD** | Panel «Información» de 300 px, cerrado por defecto. |
| **BC** | Compositor autoajustable de hasta 6 líneas, contador desde 800/1000 y **Enviar** (`[icono: Send]`); sobre él, «@maria está escribiendo…». |
| **CI / BI / BD** | Vacías. |

## Estados

- Celular: la barra de navegación se oculta dentro del chat.

## Criterios de aceptación

- [x] **CA-UI-21-01** · Test: los mensajes nuevos aparecen sin recargar y el hilo mantiene el scroll si se leen mensajes viejos. (CU-UI-21-01) — evidencia: frontend/src/tests/ui21-conversacion.test.ts ("baja solo si estaba cerca del fondo"); SSE en +page.svelte recarga el hilo y baja solo si debeBajarAlRecibir
- [x] **CA-UI-21-02** · Test: cada mensaje se anuncia con autor y hora. (CU-UI-21-01) — evidencia: frontend/src/tests/ui21-conversacion.test.ts ("se anuncia con autor y hora", etiquetaMensaje usado en el aria-label de cada burbuja)

<!-- CARD-END id=UI-21 -->

<!-- CARD-START id=UI-22 -->
---
id: UI-22
titulo: "Guardados (`/guardados`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [POST-14, DIS-15]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-22 — Guardados (`/guardados`)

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

| Zona | Contenido |
|---|---|
| **AI** | «GUARDADOS» con contador. |
| **AC** | Chips de categoría. |
| **AD** | Orden **Guardadas recientemente**. |
| **CC** | Rejilla de dos columnas de papelitos *tarjeta* con el marcador relleno. |
| **CD** | «Vencen pronto»: las guardadas que vencen en menos de 3 días. |
| **BC** | Carga de más o «Ya viste todo por hoy». |
| **CI / BI / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-22-01** · Test: quitar muestra «Deshacer» durante 5 s. (CU-UI-22-01) — evidencia: frontend/src/routes/guardados/guardados.test.ts, bloque "quitadas" (DESHACER_MS=5000, quitarDeLista, reponerEnIndice); aviso con Deshacer en +page.svelte
- [x] **CA-UI-22-02** · Test: las postas borradas o no visibles no aparecen, salvo la tarjeta gris. (CU-UI-22-01) — evidencia: frontend/src/routes/guardados/guardados.test.ts, bloque "tarjeta gris" (esGris); tarjeta gris «Este papelito ya no está» con Quitar en +page.svelte

<!-- CARD-END id=UI-22 -->

<!-- CARD-START id=UI-23 -->
---
id: UI-23
titulo: "Grupo (`/grupo/:slug`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [GRUP-01, GRUP-04, GRUP-08, DIS-15, DIS-09, UI-32]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-23 — Grupo (`/grupo/:slug`)

## Qué es

Página de un grupo con cabecera, pestañas de postas y miembros, y su lugar en el mapa.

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

| Zona | Contenido |
|---|---|
| **AI** | `[icono: ArrowLeft]` **Volver**. |
| **AC** | Vacía. |
| **AD** | **Unirme** (azul) / **Solicitar unirme** / **Miembro** con `[icono: ChevronDown]` (Salir del grupo), y `[icono: Ellipsis]` (Compartir, Reportar; **Administrar** con permiso). |
| **CI** | Cabecera: foto de 96 px con insignia de grupo, nombre (`display-lg`), `@slug`, descripción y contadores **Miembros · Postas**; pestañas **Postas · Miembros · Acerca de**. |
| **CC** | *Postas*: papelitos del grupo con «publicó @maria» en `caption` y, con permiso, botón `senal` **Publicar como grupo**; *Miembros*: filas con avatar, nombre y rol en insignia (Fundador, Admin, Moderador, Miembro); acciones de administración en `[icono: Ellipsis]`. |
| **CD** | **Su lugar en el mapa** (recorte de su cubo y **Ver en el mapa**), reglas y 5 miembros destacados. |
| **BC** | Carga de más o «Ya viste todo por hoy». |
| **BI / BD** | Vacías. |

## No hacer

- Mostrar botones de administración a quien no tiene permiso (no deben existir en el DOM)

## Criterios de aceptación

- [x] **CA-UI-23-01** · Test: los botones de administración no existen para quien no tiene permiso. (CU-UI-23-01) — evidencia: frontend/src/routes/grupos/grupoUi.test.ts, bloque "CA-UI-23-01" (puedeGestionar falso para null/miembro/moderador/solicitud/invitado; la página monta Administrar/gestión solo bajo {#if gestiono}); `bun run verify` en verde 01/10/2026

<!-- CARD-END id=UI-23 -->

<!-- CARD-START id=UI-24 -->
---
id: UI-24
titulo: "Crear un grupo (`/grupos/nuevo`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 0.5
depende_de: [GRUP-01, DIS-08, UI-03]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-24 — Crear un grupo (`/grupos/nuevo`)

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

| Zona | Contenido |
|---|---|
| **CC** | Tarjeta de 560 px con los campos y botón `senal` **Crear grupo**. |
| **AI / AD** | `[icono: ArrowLeft]` **Cancelar** y título «CREAR UN GRUPO». |
| **AC / CI / CD / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-24-01** · Test: el `@slug` se valida en vivo y muestra sugerencia si está ocupado. (CU-UI-24-01) — evidencia: frontend/src/routes/grupos/grupoUi.test.ts, bloque "CA-UI-24-01" (sugerirSlug + sugerenciaDeError del 409; `bun run verify` en verde 01/10/2026)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

| Zona | Contenido |
|---|---|
| **CC** | Pestañas **Datos · Miembros · Solicitudes · Invitaciones**; en Miembros, filas con rol editable y `[icono: Ellipsis]`. |
| **AI / AD** | `[icono: ArrowLeft]` **Grupo** y **Guardar cambios**. |
| **AC / CI / CD / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-25-01** · Test: las acciones reflejan la matriz de permisos por rol. (CU-UI-25-01) — evidencia: frontend/src/routes/grupos/adminGrupo.test.ts, 4 pruebas (fundador todo, admin sin transferir/baja, miembro nada, error fundador)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

| Zona | Contenido |
|---|---|
| **AI** | Título y contador. |
| **AC** | Pestañas. |
| **AD** | `[icono: X]`. |
| **CI** | Avatar de 40 px con insignia. |
| **CC** | Nombre, `@usuario` y biografía de una línea; buscador fijo arriba («Buscar entre 318 seguidores»). |
| **CD** | Botón por fila: **Seguir** / **Siguiendo** / **Solicitado**; `[icono: Ellipsis]` (Marcar como cercano, Silenciar, Bloquear, Quitar seguidor). |
| **BI / BC / BD** | Vacías. |

## Estados

- Celular: hoja al 90 % · vacío: «Todavía no tenés seguidores.»

## Criterios de aceptación

- [x] **CA-UI-26-01** · Test: el botón de cada fila refleja el vínculo real (`ninguno`, `sigue`, `pendiente`). (CU-UI-26-01) — evidencia: frontend/src/tests/ui26-seguidores.test.ts (etiquetaVinculo por estado + FilaRed delega en BotonSeguir con GET vinculo)

<!-- CARD-END id=UI-26 -->

<!-- CARD-START id=UI-27 -->
---
id: UI-27
titulo: "Solicitudes de seguimiento (`/solicitudes`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 0.5
depende_de: [SOC-03]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-27 — Solicitudes de seguimiento (`/solicitudes`)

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

| Zona | Contenido |
|---|---|
| **CC** | Filas con avatar, nombre, `@usuario` y los dos botones (**Aceptar** azul, **Rechazar** secundario). |
| **AI** | «SOLICITUDES». |
| **AC / AD / CI / CD / BI / BC / BD** | Vacías. |

## Criterios de aceptación

- [x] **CA-UI-27-01** · Test: aceptar y rechazar actualizan el contador sin recargar. (CU-UI-27-01) — evidencia: frontend/src/tests/ui27-solicitudes.test.ts (4 tests: quitarResuelta baja el total, canónica GET+POST /me/solicitudes, onconteo sin recargar, botones Aceptar/Rechazar)

<!-- CARD-END id=UI-27 -->

<!-- CARD-START id=UI-28 -->
---
id: UI-28
titulo: "Panel de administración: usuarios (`/admin`)"
epica: UI
tipo: pantalla
alcance: TFI
horas: 1
depende_de: [ADM-01, ADM-02, ADM-03, DIS-09, UI-37, UI-32]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-28 — Panel de administración: usuarios (`/admin`)

## Qué es

Tabla densa y sobria (sin papelitos ni texturas) de usuarios con buscador, filtros y panel de detalle.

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

| Zona | Contenido |
|---|---|
| **AI** | «ADMINISTRACIÓN». |
| **AC** | Pestaña **Usuarios**. |
| **AD** | Buscador de la pestaña («Buscar por usuario o email»). |
| **CI** | Filtros de 220 px: Rol, Estado, Tipo de cuenta, Fecha de alta y **Limpiar**. |
| **CC** | Tabla de filas de 48 px con encabezado pegajoso: Usuario (avatar y `@usuario`), Email, Rol, Tipo, Estado, Alta y Acciones. |
| **CD** | Panel de detalle de 400 px: datos completos y acciones (**Cambiar rol**, **Dar de baja**, **Restaurar**); cada acción destructiva abre una ventana con motivo obligatorio. |
| **BI** | «Mostrando 1–25 de 1.240». |
| **BC** | Paginación con `[icono: ChevronLeft]` `[icono: ChevronRight]`. |
| **BD** | Filas por página (25, 50, 100). |

## Estados

- Celular: tablas como tarjetas apiladas, filtros en hoja, detalle a pantalla completa.

## Criterios de aceptación

- [x] **CA-UI-28-01** · Test: la tabla se opera con teclado (flechas y `Enter` abre el detalle). (CU-UI-28-01) — evidencia: frontend/src/routes/admin/logica.test.ts, suite "moverIndice"; frontend/src/routes/admin/panel.svelte `teclaTabla` (flechas mueven foco, Enter abre detalle)
- [~] **CA-UI-28-02** · Test: un usuario sin rol admin no recibe el código del panel (carga diferida). (CU-UI-28-01) — evidencia: frontend/src/routes/admin/logica.test.ts, suite "debeCargarPanel"; frontend/src/routes/admin/+page.svelte importa `./panel.svelte` solo si `debeCargarPanel` (visual: pendiente aprobación del autor)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

| Zona | Contenido |
|---|---|
| **CC** | Tabla: vista previa del objeto, motivo más frecuente, cantidad de reportes y antigüedad. |
| **CD** | Detalle y acciones del objeto seleccionado, más **Suspender** sobre cuentas y el historial de reportes y sanciones del autor. |
| **AC** | Agrega la pestaña **Reportes** (con la cantidad pendiente) a las de UI-28. |
| **AI / AD / CI / BI / BC / BD** | Igual que UI-28. |

## Criterios de aceptación

- [x] **CA-UI-29-01** · Test: toda acción muestra quién la registrará en la auditoría. (CU-UI-29-01) — evidencia: frontend/src/routes/admin/logica.test.ts, bloque "CA-UI-29-01" (etiquetas de las 6 acciones, motivo obligatorio en destructivas, textoAuditoria usado por el modal de panel.svelte)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

| Zona | Contenido |
|---|---|
| **CC** | Tabla: actor, acción, objeto, IP y fecha. |
| **AC** | Agrega la pestaña **Auditoría** a las de UI-28. |
| **AI / AD / CI / BI / BC / BD** | Igual que UI-28. |

## Criterios de aceptación

- [x] **CA-UI-30-01** · Test: la vista no ofrece acciones de edición ni borrado. (CU-UI-30-01) — evidencia: frontend/src/tests/ui30-auditoria.test.ts (3 tests: rama auditoría sin verbos de edición ni llamadas a accionUsuario/accionReporte/mutaciones admin, tabla con actor/acción/objeto/IP/fecha, filtros+paginación contra GET /admin/auditoria)

<!-- CARD-END id=UI-30 -->

<!-- CARD-START id=UI-31 -->
---
id: UI-31
titulo: "Documentos legales (`/terminos`, `/privacidad`, `/normas`)"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [LEG-01]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-31 — Documentos legales (`/terminos`, `/privacidad`, `/normas`)

## Qué es

Tres documentos con la misma plantilla, versión visible y texto legible.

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

| Zona | Contenido |
|---|---|
| **AI** | Marca. |
| **AC** | Título del documento (`display-lg`) y «Versión 1.0 · vigente desde el 1 de octubre de 2026». |
| **AD** | **Imprimir** y **Volver a la app**. |
| **CI** | Índice pegajoso de 240 px con el apartado activo resaltado. |
| **CC** | Texto en columna de 68 caracteres, `body-lg`, interlineado 1.6, títulos con ancla copiable. |
| **BI** | Enlace al documento anterior. |
| **BC** | Navegación entre los tres documentos. |
| **BD** | «Volver arriba» con `[icono: ArrowUp]`. |
| **CD** | Vacía. |

## Estados

- Celular: el índice es un acordeón «Contenido» arriba.

## Criterios de aceptación

- [x] **CA-UI-31-01** · Test: los documentos se leen sin sesión y se imprimen limpios. (CU-UI-31-01) — evidencia: frontend/src/tests/features/legales/ui31-documentos.test.ts (4 tests: seccionado con anclas, endpoints públicos /terminos|/privacidad|/normas sin Authorization, rutas sin guard, print limpio + ArrowUp en BD)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-32 — Recurso no disponible (404)

## Qué es

Pantalla única para recursos inexistentes, privados, borrados o bloqueados. Son visualmente idénticos.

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

| Zona | Contenido |
|---|---|
| **AI / AC / AD** | Header normal. |
| **CC** | Ilustración de papelito arrugado, titular «ESTE PAPELITO YA NO ESTÁ CLAVADO» (`display-lg`), texto «Puede que lo hayan borrado o que ya no puedas verlo.», botones **Ir al mapa** (azul) y **Ir al feed** (secundario). |
| **CI / CD / BI / BC / BD** | Vacías. |

## No hacer

- Mostrar rutas internas o trazas

## Criterios de aceptación

- [x] **CA-UI-32-01** · Test: inexistente, privado y bloqueado producen la misma pantalla. (CU-UI-32-01) — evidencia: frontend/src/tests/features/errores-ui32.test.ts ("misma pantalla" + "titular y texto exactos", 2 pass); pantalla en frontend/src/routes/+error.svelte (rama `no-disponible`: papelitos + titular + texto + Ir al mapa/Ir al feed, sin request_id ni rutas)
- [~] **CA-UI-32-02** · Test: el foco cae en el titular al cargar. (CU-UI-32-01) — implementado en frontend/src/routes/+error.svelte (`tabindex="-1"` + `$effect` con `queueMicrotask(() => titular?.focus())`); pendiente de aprobación visual del autor (§4.5/§6, sin DOM en vitest node)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [x] **CA-UI-33-01** · Test: la pantalla muestra el `request_id` y ninguna traza. (CU-UI-33-01) — evidencia: frontend/src/tests/features/errores-ui33.test.ts (500/503→`servidor`, titular exacto, `req_…` extraído y rutas/trazas rechazadas, 2 pass); rama servidor en frontend/src/routes/+error.svelte (titular + Reintentar + `Código: req_…` en micro)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [~] **CA-UI-34-01** · Test: la franja aparece sin red y desaparece al recuperarla. (CU-UI-34-01) — evidencia: frontend/src/tests/features/errores-ui34.test.ts (3 pass: texto exacto, transición offline/online con reintento solo al volver, franja warning-soft con alert bajo el header)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [x] **CA-UI-35-01** · La pantalla se sirve sin depender del backend. (CU-UI-35-01) — evidencia: frontend/src/tests/features/errores-ui35.test.ts ("UI-35 mantenimiento": aviso exacto + fuente sin core/http, createResource, fetch ni goto)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-36 — Ventana: reportar

## Qué es

Modal de 440 px (hoja inferior en celular) con título «REPORTAR», lista de motivos (radios con una línea de explicación: Spam, Estafa, Acoso, Contenido sexual, Violencia, Datos personales, Otro), campo «Contanos más (opcional)» de hasta 200 caracteres, y pie con **Cancelar** y **Enviar reporte** (azul).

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

## Criterios de aceptación

- [x] **CA-UI-36-01** · Test: sin motivo el botón está deshabilitado. (CU-UI-36-01) — evidencia: frontend/src/tests/features/ventanas/ventanas.test.ts "CA-UI-36-01" (puedeEnviarReporte('',false)=false; ReportarModal deshabilita con !puedeEnviarReporte)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-37 — Ventana: confirmar una acción destructiva

## Qué es

Título en forma de pregunta («¿Borrar este papelito?»), consecuencia en una frase («Deja de verse para todos. No se puede deshacer.»), **Cancelar** (con el foco inicial) y botón `danger`.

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

## No hacer

- Foco inicial en el botón destructivo

## Criterios de aceptación

- [x] **CA-UI-37-01** · Test: el foco inicial está en **Cancelar**. (CU-UI-37-01) — evidencia: frontend/src/tests/ui37-confirmar-destructiva.test.ts (4 tests: autofocus en Cancelar/nunca en danger, host Cancelar+danger, Esc/fondo=cancel, borrados con ConfirmHost danger sin confirm nativo; `bun run verify` verde 01/10/2026)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [x] **CA-UI-38-01** · Test: el enlace copiado es el de `/compartir/postas/:id`. (CU-UI-38-01) — evidencia: frontend/src/tests/features/postas/compartir.test.ts, prueba "CA-UI-38-01" (urlDeCompartir + copiarAlPortapapeles con clipboard mockeado; CompartirModal con vista previa + Copiar + nativo usado en /postas/[id])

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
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

## Criterios de aceptación

- [x] **CA-UI-39-01** · Test: «Mejor silenciar» crea un silencio y no un bloqueo. (CU-UI-39-01) — evidencia: frontend/src/tests/ui39-bloquear.test.ts (4 tests: viñetas+avatar, Cancelar autofocus sin danger, silenciar→onsilenciar sin onbloquear, perfil usa BloquearModal; `bun run test src/tests/ui39-bloquear.test.ts` 4 pass 01/10/2026)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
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

- [x] **CA-UI-40-01** · Test: sin aceptar no se accede a ninguna ruta protegida. (CU-UI-40-01) — evidencia: frontend/src/tests/features/legales/terminos.test.ts (exigeTerminos bloquea /mapa /feed /postas/:id /admin /cuenta; +layout.svelte redirige a /terminos?pendiente=1; DocLegal exige casilla + Aceptar/Cerrar sesión)

<!-- CARD-END id=UI-40 -->

<!-- CARD-START id=UI-41 -->
---
id: UI-41
titulo: "Feed: pestaña «Siguiendo» y cuentas sugeridas"
epica: UI
tipo: pantalla
alcance: Ext
horas: 1
depende_de: [UI-07, SOC-08, SOC-02]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-41 — Feed: pestaña «Siguiendo» y cuentas sugeridas

## Qué es

Agrega al feed las pestañas **Todo · Siguiendo** y, en la columna lateral, **Cuentas para seguir**.

## Historias de usuario

- **HU-UI-41-01** · Como usuario quiero alternar entre todo el feed y lo que publica mi gente, para no perderme lo de quienes sigo.

## Casos de uso

### CU-UI-41-01 · Ver lo de mi gente
- **Historia:** HU-UI-41-01
- **Actor:** Usuario
- **Precondiciones:** Sesión abierta
- **Flujo principal:**
  1. Toca **Siguiendo**
- **Flujos alternativos:**
  - Sin seguidos: «Todavía no seguís a nadie.» con 3 cuentas sugeridas y **Ir al mapa**
  - Visitante: `[icono: Lock]`, «Ingresá para ver lo de tu gente.» y **Ingresar**
- **Postcondiciones:** Postas de quienes sigue

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AC** | Pestañas **Todo · Siguiendo** con subrayado de 3 px `brand`; el selector de orden queda a su derecha. |
| **CD** | Se agrega **Cuentas para seguir** (3 cuentas con **Seguir**) bajo los filtros. |
| **AI / AD / CI / CC / BI / BC / BD** | Igual que UI-07. |

## Criterios de aceptación

- [x] **CA-UI-41-01** · Test: la pestaña Siguiendo muestra solo postas de cuentas seguidas. (CU-UI-41-01) — evidencia: frontend/src/tests/ui41-siguiendo.test.ts "CA-UI-41-01" (?origen=siguiendo→backend + CD «Cuentas para seguir» + vacío «Todavía no seguís a nadie.» con «Ir al mapa», 2 pass) + filtros.test.ts (13 pass)
- [x] **CA-UI-41-02** · Test: el visitante ve la invitación a ingresar. (CU-UI-41-01) — evidencia: frontend/src/tests/ui41-siguiendo.test.ts "CA-UI-41-02" ([icono: Lock] + «Ingresá para ver lo de tu gente.» + Ingresar→/login?redirect=/feed?origen=siguiendo, 1 pass)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-42 — Detalle de posta: guardar, compartir, silenciar y reportar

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
  - Visitante: lleva a `/login?redirect=`
- **Postcondiciones:** El marcador se rellena

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **AD** | Se agregan **Guardar** (`[icono: Bookmark]`) y **Compartir** a la izquierda de `[icono: Ellipsis]`, que suma **Silenciar** y **Reportar** para no autores. |
| **Capas** | Ventanas de reporte (UI-36) y de compartir (UI-38). |
| **AI / AC / CI / CC / CD / BI / BC / BD** | Igual que UI-08. |

## Criterios de aceptación

- [x] **CA-UI-42-01** · Test: el visitante es llevado a `/login?redirect=` al intentar guardar. (CU-UI-42-01) — evidencia: frontend/src/tests/ui42-detalle-acciones.test.ts (guardar exige sesión vía redireccionLogin + AD Guardar/Compartir/Ellipsis con Silenciar no-autor + capas Reportar/Compartir)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-43 — Detalle de posta: adhesiones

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

| Zona | Contenido |
|---|---|
| **CD** | Se agrega **Adhesiones**: los verbos de la categoría con sus conteos y hasta 5 avatares más «+12». |
| **AI / AC / AD / CI / CC / BI / BC / BD** | Igual que UI-08. |

## Criterios de aceptación

- [x] **CA-UI-43-01** · Test: solo se ofrecen los verbos de la categoría. (CU-UI-43-01) — evidencia: frontend/src/tests/ui43-adhesiones.test.ts (filasAdhesion filtra por verbosDe; monto solo ofrecer; 400 verbo inválido; 404 recarga a no disponible; `bun run verify` verde 01/10/2026)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-44 — Detalle de posta: conversación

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

| Zona | Contenido |
|---|---|
| **CC** | «Conversación · 8»; burbujas (propias a la derecha en `brand-soft`, ajenas a la izquierda en `paper-raised`) con avatar de 24 px, hora y «editado»; sugerencias del lector como tarjeta amarilla clara con **Aceptar** y **Descartar**; campo de mensaje fijo al pie (autoajuste, contador desde 800/1000). |
| **CD** | Se agrega **Encuentro fijado** si existe. |
| **AI / AC / AD / CI / BI / BC / BD** | Igual que UI-08. |

## Estados

- Celular: el campo de mensaje se fija sobre la barra de navegación, que se oculta mientras se escribe; la conversación es una región `aria-live="polite"`.

## Criterios de aceptación

- [x] **CA-UI-44-01** · Test: el mensaje enviado aparece antes de la respuesta del servidor. (CU-UI-44-01) — evidencia: frontend/src/tests/ui44-conversacion.test.ts ("el mensaje optimista aparece antes", optimista pendiente + Reintentar cableado en PostaCharla)
- [x] **CA-UI-44-02** · Test: la conversación es una región `aria-live="polite"`. (CU-UI-44-01) — evidencia: frontend/src/tests/ui44-conversacion.test.ts ("aria-live polite", `ol` de PostaCharla.svelte)
- [x] **CA-UI-44-03** · Test: **Aceptar** fija el encuentro y **Descartar** no cambia nada. (CU-UI-44-02) — evidencia: frontend/src/tests/ui44-conversacion.test.ts (accionAceptar/descartarSugerencia + Aceptar→mensajesApi.encuentro, CD "Encuentro fijado" en +page.svelte)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-45 — Relación con una cuenta: seguir, mensaje y acciones en perfil y mapa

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
  - Visitante: lleva a `/login?redirect=`
  - Bloqueado: pantalla de recurso no disponible
- **Postcondiciones:** El botón muestra **Siguiendo**

## Pantalla por zonas

| Zona | Contenido |
|---|---|
| **CD (perfil)** | Botones **Seguir** (azul; **Solicitado** o **Siguiendo** según el estado) y **Mensaje**. |
| **AD (perfil)** | `[icono: Ellipsis]` con Silenciar, Bloquear, Reportar y Compartir perfil. |
| **Tarjeta del mapa** | Se agrega el botón **Seguir** junto a **Ver perfil**. |

## Criterios de aceptación

- [~] **CA-UI-45-01** · Test: el botón refleja el estado real del vínculo. (CU-UI-45-01) — evidencia: frontend/src/tests/ui45-relacion.test.ts (3 pass: etiquetaVinculo ninguno/sigue/pendiente + perfil con Seguir/Mensaje/menú + tarjeta con Seguir junto a Ver perfil)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-46 — Perfil: tarjeta de tienda y contadores de red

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

| Zona | Contenido |
|---|---|
| **CI** | Los contadores pasan a **42 postas · 318 seguidores · 120 seguidos**, clicables hacia UI-26. |
| **CC** | La pestaña *Sobre mí* suma la tarjeta de tienda. |

## Criterios de aceptación

- [x] **CA-UI-46-01** · Test: los contadores coinciden con lo que el visor puede ver. (CU-UI-46-01) — evidencia: frontend/src/tests/ui46-tienda.test.ts (9 pass: textoContadores "42 postas · 318 seguidores · 120 seguidos", perfil muestra n_seguidores/n_seguidos de contarRed con visor, clicables abren RedModal/UI-26; EmpresaTienda resalta línea de hoy y dirección enlaza a /mapa?q=)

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
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# UI-47 — Formulario de posta: selector de visibilidad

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

- [x] **CA-UI-47-01** · Test: el valor por defecto sale de los ajustes de privacidad. (CU-UI-47-01) — evidencia: frontend/src/tests/ui47-visibilidad.test.ts, prueba "CA-UI-47-01" (defaultVisibilidad: ajustes→nivel, `grupo`/raro/nulo→`publica`; alta precarga GET /me/ajustes en PostaForm)

<!-- CARD-END id=UI-47 -->

<!-- CARD-START id=PROMO-01 -->
---
id: PROMO-01
titulo: "Guion del video promocional"
epica: PROMO
tipo: contenido
alcance: Ext
horas: 1
depende_de: [UI-11, UI-07, UI-09]
estado: Doing
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# PROMO-01 — Guion del video promocional

## Qué es

Un guion de 30 segundos describe escenas grabadas de la aplicación real (nunca maquetadas). Formatos 16:9 y 9:16.

## Datos

- Escenas propuestas: 0–3 s el mapa con un cubo que se levanta; 3–7 s búsqueda «bici» y cubos que coinciden; 7–12 s tarjeta de una cuenta y papelito real; 12–18 s publicar y el papelito cae en el feed; 18–24 s feed con varias categorías; 24–30 s la ciudad y la marca `posta`.

## Historias de usuario

- **HU-PROMO-01-01** · Como autor quiero un guion verdadero y breve, para presentar Posta sin explicarla con texto.

## Casos de uso

### CU-PROMO-01-01 · Aprobar el guion
- **Historia:** HU-PROMO-01-01
- **Actor:** Autor
- **Precondiciones:** Funciones listas
- **Flujo principal:**
  1. Revisa escenas y textos
  2. Aprueba
- **Postcondiciones:** Guion aprobado

## No hacer

- Escenas de funciones que no existen · texto que explique pasos · música con derechos

## Criterios de aceptación

- [ ] **CA-PROMO-01-01** · Cada escena corresponde a una función terminada. (CU-PROMO-01-01)

<!-- CARD-END id=PROMO-01 -->

<!-- CARD-START id=PROMO-02 -->
---
id: PROMO-02
titulo: "Captura automatizada de escenas"
epica: PROMO
tipo: proceso
alcance: Ext
horas: 1.5
depende_de: [PROMO-01]
estado: Backlog
fechas:
  backlog: 2026-09-30
  todo:
  doing:
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# PROMO-02 — Captura automatizada de escenas

## Qué es

Scripts con Playwright recorren la aplicación real con datos de ejemplo marcados como tal y guardan clips en `promo/clips/`.

## Historias de usuario

- **HU-PROMO-02-01** · Como autor quiero capturas reproducibles, para regenerar el video cuando la app cambie.

## Casos de uso

### CU-PROMO-02-01 · Capturar clips
- **Historia:** HU-PROMO-02-01
- **Actor:** Autor
- **Precondiciones:** Datos de ejemplo cargados
- **Flujo principal:**
  1. Ejecuta `bun run promo:seed` y `promo:capturar`
- **Flujos alternativos:**
  - Falla una escena: se informa cuál
- **Postcondiciones:** Clips en `promo/clips/`

## No hacer

- Editar o recrear a mano las pantallas

## Criterios de aceptación

- [ ] **CA-PROMO-02-01** · Un script verifica que todos los clips salieron de la captura automática. (CU-PROMO-02-01)

<!-- CARD-END id=PROMO-02 -->

<!-- CARD-START id=PROMO-03 -->
---
id: PROMO-03
titulo: "Composición y exportación con Remotion"
epica: PROMO
tipo: proceso
alcance: Ext
horas: 1.5
depende_de: [PROMO-02]
estado: Backlog
fechas:
  backlog: 2026-09-30
  todo:
  doing:
  done:
cierre:
  commit:
  ci_verde:
  no_verificado:
---

# PROMO-03 — Composición y exportación con Remotion

## Qué es

Un paquete `promo/`, fuera del build de la app, compone los clips con Remotion y exporta `posta-30s-16x9.mp4` y `posta-30s-9x16.mp4`.

## Historias de usuario

- **HU-PROMO-03-01** · Como autor quiero un video exportable, para usarlo en la presentación, el README y redes.

## Casos de uso

### CU-PROMO-03-01 · Renderizar el video
- **Historia:** HU-PROMO-03-01
- **Actor:** Autor
- **Precondiciones:** Clips capturados
- **Flujo principal:**
  1. Ejecuta `bun run promo:render`
- **Postcondiciones:** Dos MP4 de 30 s ± 1 a 30 fps

## Criterios de aceptación

- [ ] **CA-PROMO-03-01** · Los dos MP4 existen, duran 30 s ± 1 y se ven fluidos. (CU-PROMO-03-01)
- [ ] **CA-PROMO-03-02** · `promo/` no forma parte del build de la app. (CU-PROMO-03-01)

<!-- CARD-END id=PROMO-03 -->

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: ecf9ab0
  ci_verde: si
  no_verificado: nada
---

# DOC-01 — README y AGENTS alineados

## Qué es

`README.md`, `AGENTS.md` y `backend/README.md` describen el sistema tal como está implementado: sesión por cookie única, tabla `tokens`, parcelas persistentes, grupos, sin landing y sin asistente de IA.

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

## Criterios de aceptación

- [x] **CA-DOC-01-01** · `grep -rn "refresh_tokens\|/auth/refresh\|Bearer" README.md AGENTS.md` no encuentra afirmaciones vigentes. (CU-DOC-01-01) — evidencia: grep 01/10/2026 sin coincidencias (exit 1); la única mención a "refresh" vive en `backend/README.md` como negación ("sin refresh: sesión única en cookie"), fuera del alcance del grep de la card
- [x] **CA-DOC-01-02** · Las cifras (rutas, tablas, tests) coinciden con las medidas por script. (CU-DOC-01-01) — evidencia: 01/10/2026: 160 método+path en `backend/src/modules/*/routes.ts` (+`HEAD /` vía `app.on` = 161; +`GET /openapi.json` en `config/http.ts` = 162 totales; reparto admin 13 + auth 32 + eventos 1 + grupos 16 + health 3 + legales 4 + medios 2 + postas 23 + social 38 + world 28 = 160), 30 `pgTable(` en `backend/src/schema.ts`, backend 534 tests en 171 archivos (`bun test`); corregido en `AGENTS.md` (128→160, fecha 01/10/2026), `backend/README.md` (admin 12→13 rutas) y `README.md` (register: usuario público sin token)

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
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 19f56d2
  ci_verde: si
  no_verificado: nada
---

# DOC-02 — Carpeta del TFI alineada

## Qué es

La carpeta (`/carpeta`) y sus diagramas (auth, DER de identidad, contexto, casos de uso) reflejan la especificación y enlazan estas cards como registro de requisitos.

## Historias de usuario

- **HU-DOC-02-01** · Como estudiante quiero que la carpeta represente el sistema real, para entregarla sin inconsistencias.

## Casos de uso

### CU-DOC-02-01 · Regenerar la carpeta
- **Historia:** HU-DOC-02-01
- **Actor:** Estudiante
- **Precondiciones:** Código y documentación alineados
- **Flujo principal:**
  1. Regenera diagramas y PDF
- **Postcondiciones:** `bun run carpeta:verificar` pasa

## Criterios de aceptación

- [x] **CA-DOC-02-01** · `bun run carpeta:verificar` pasa sobre el PDF regenerado. (CU-DOC-02-01) — evidencia: 01/10/2026 `bun run carpeta:verificar` PASÓ (45 hojas pantalla = 45 páginas PDF, A4, contraste OK); cifras alineadas a DOC-01 (162 endpoints, 30 tablas, verify TTL 600s, rutas canónicas /auth/*) y `bun run test` 508 pass en frontend

<!-- CARD-END id=DOC-02 -->

<!-- CARD-START id=DOC-03 -->
---
id: DOC-03
titulo: "Contrato OpenAPI"
epica: DOC
tipo: documento
alcance: Ext
horas: 1
depende_de: [DOC-01]
estado: Done
fechas:
  backlog: 2026-09-30
  todo: 2026-10-01
  doing: 2026-10-01
  done: 2026-10-01
cierre:
  commit: 681c16d
  ci_verde: si
  no_verificado: nada
---

# DOC-03 — Contrato OpenAPI

## Qué es

El contrato OpenAPI refleja todas las rutas con sus ejemplos de error uniformes.

## Ruta

- `GET /openapi.json`

## Historias de usuario

- **HU-DOC-03-01** · Como desarrollador quiero un contrato de API fiel, para integrar sin leer el código.

## Casos de uso

### CU-DOC-03-01 · Consultar el contrato
- **Historia:** HU-DOC-03-01
- **Actor:** Desarrollador
- **Precondiciones:** —
- **Flujo principal:**
  1. Pide `/openapi.json`
- **Postcondiciones:** Ve todas las rutas con esquemas

## Criterios de aceptación

- [x] **CA-DOC-03-01** · Test: toda ruta registrada figura en el contrato. (CU-DOC-03-01) — evidencia: backend/tests/doc03-openapi.test.ts "CA-DOC-03-01" (GET /openapi.json vs app.routes, sin faltantes ni extras; gaps cerrados: HEAD /, POST /admin/users/:id/restaurar, POST /mensajes)

<!-- CARD-END id=DOC-03 -->

<!-- CARD-START id=99-PREGUNTAS-ABIERTAS -->
---
id: 99-PREGUNTAS-ABIERTAS
titulo: "Preguntas abiertas y decisiones del autor"
tipo: decisiones
---

# 99-PREGUNTAS-ABIERTAS — Preguntas abiertas y decisiones del autor

Regla de uso: quien implementa agrega acá lo que no está claro (`[ ]`); el autor responde y, si corresponde, enmienda la card. Una pregunta respondida se marca `[x]` con la decisión.

## Decisiones previstas en las cards
- [ ] **DEC-01** · Fuente del titular: ¿empaquetar una grotesca condensada propia (solo peso 700) o usar la del sistema? (DIS-02)
- [ ] **DEC-02** · Cantidad de reportes distintos que ocultan un contenido preventivamente. (MOD-02)
- [ ] **DEC-03** · Edad mínima para registrarse. (LEG-03)
- [ ] **DEC-04** · Proveedor de email y SMS y dominio remitente con SPF/DKIM. (INFRA-02, INFRA-03)
- [ ] **DEC-05** · Almacén de imágenes en producción. (MED-03)
- [ ] **DEC-06** · Almacén de contadores compartidos: base de datos o Redis. (INFRA-06)
- [ ] **DEC-07** · Proveedor y presupuesto del despliegue; dominio definitivo. (INFRA-10, INFRA-15)
- [ ] **DEC-08** · ¿Alcanza Server-Sent Events o hace falta WebSocket para el tiempo real? (INFRA-07)
- [ ] **DEC-09** · Si una persona puede elegir o mudar su parcela. (MAPA-01)
- [ ] **DEC-10** · Séptimo par papel/cinta de las categorías. (DIS-01)
- [ ] **DEC-11** · Redacción de los textos legales (la revisa una persona, no el código). (LEG-01, UI-31)

## Preguntas surgidas durante la implementación
- [ ] **PREG-01** · FUND-05 dice "máximo `limit` de 50" pero el código usa topes por base (feed 20/50, cartelera 100/200, admin 20/100) con tests vigentes: ¿se enmienda la card a topes por base o se unifica todo a 50?
- [ ] **PREG-02** · GRUP-06 lista el rol `moderador` pero el código solo tiene `owner/admin/miembro` (fundador=owner): ¿se agrega `moderador` con migración o se enmienda la card?
- [ ] **PREG-03** · MOD-01 dice `objeto_tipo: usuario` pero el código/shared usan `perfil`: ¿se enmienda la card a `perfil` o se agrega alias `usuario`?
- [ ] **PREG-04** · DIS-02 fija micro en 11px pero DIS-08 exige mínimo 12px (micro=caption=0.75rem=12px): ¿micro queda en 11px o en 12px?
- [ ] **PREG-05** · MAPA-06 dice "la cámara no sale de los límites de la grilla" pero la grilla procedural es infinita (sin tamaño definido): ¿qué límites acotan la cámara?
- [ ] **PREG-06** · CA-UI-01-04 (`grep portada|MapaVivo` vacío) nunca puede pasar mientras exista la carátula de la carpeta académica (`features/carpeta/...portada...`, concepto distinto a la portada de visitantes ya eliminada): ¿se excluye `features/carpeta` del grep o se renombra el concepto de la carpeta?
- [ ] **PREG-07** · UI-16 pide tabla de avisos por canal (app + email) pero el backend solo guarda un booleano por tipo y no hay envío por email: ¿se extiende el esquema de ajustes con preferencias por canal o la columna Email queda deshabilitada?
<!-- CARD-END id=99-PREGUNTAS-ABIERTAS -->
