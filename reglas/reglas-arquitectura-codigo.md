# Reglas de Arquitectura de Código y Organización de Módulos

Guía de estilo e ingeniería para estructurar código en capas, módulos y carpetas de forma **predecible, testeable, desacoplada y escalable en el tiempo**.

Este documento une deliberadamente "arquitectura de código" y "estructura de carpetas" porque son la misma decisión vista desde dos ángulos: la carpeta es la materialización física del límite de módulo/capa que define la arquitectura. Separarlos en dos documentos tarde o temprano genera contradicciones entre "cómo pensamos el sistema" y "cómo está organizado en disco".

**Enfoque de esta guía:** agnóstica al lenguaje, pero orientada a **composición sobre herencia**. No asume clases, jerarquías ni el catálogo clásico de patrones de diseño orientados a objetos (GoF) como herramienta por defecto — esos patrones resuelven problemas específicos del paradigma de clases, y en un enfoque modular/funcional la mayoría se disuelven en funciones de orden superior, composición y límites de módulo explícitos (ver [Regla 16](#16-patrones-goF-reinterpretados-para-diseño-modularfuncional)). Esto no prohíbe usar una clase — ver [Regla 15](#15-cuándo-sí-tiene-sentido-una-clase) — pero no es el default.

Estas reglas son restricciones de diseño. Si romper una tiene una razón técnica concreta, esa razón debe documentarse (comentario, ADR — ver [Regla 21](#21-documentar-decisiones-arquitectónicas-adrs)).

---

## Índice

1. [Organizar por responsabilidad de negocio, no por tipo técnico](#1-organizar-por-responsabilidad-de-negocio-no-por-tipo-técnico)
2. [Vertical slices sobre capas horizontales globales](#2-vertical-slices-sobre-capas-horizontales-globales)
3. [Capas dentro de cada módulo](#3-capas-dentro-de-cada-módulo)
4. [La regla de dependencia](#4-la-regla-de-dependencia)
5. [Límite público de un módulo](#5-límite-público-de-un-módulo)
6. [Nomenclatura de carpetas y archivos](#6-nomenclatura-de-carpetas-y-archivos)
7. [Comunicación entre módulos](#7-comunicación-entre-módulos)
8. [Evitar ciclos de dependencia](#8-evitar-ciclos-de-dependencia)
9. [Shared/common: qué va ahí y qué no](#9-sharedcommon-qué-va-ahí-y-qué-no)
10. [Composición sobre herencia](#10-composición-sobre-herencia)
11. [Inyección de dependencias funcional](#11-inyección-de-dependencias-funcional)
12. [Estado: evitar mutable global, encapsular lo necesario](#12-estado-evitar-mutable-global-encapsular-lo-necesario)
13. [Funciones puras por defecto, efectos aislados](#13-funciones-puras-por-defecto-efectos-aislados)
14. [Errores como parte de la arquitectura](#14-errores-como-parte-de-la-arquitectura)
15. [Cuándo sí tiene sentido una clase](#15-cuándo-sí-tiene-sentido-una-clase)
16. [Patrones GoF reinterpretados para diseño modular/funcional](#16-patrones-goF-reinterpretados-para-diseño-modularfuncional)
17. [El caso Singleton](#17-el-caso-singleton)
18. [Si es difícil de testear, la arquitectura está mal](#18-si-es-difícil-de-testear-la-arquitectura-está-mal)
19. [Monorepo, multi-paquete y límites físicos](#19-monorepo-multi-paquete-y-límites-físicos)
20. [Composition root: dónde se arma todo](#20-composition-root-dónde-se-arma-todo)
21. [Documentar decisiones arquitectónicas (ADRs)](#21-documentar-decisiones-arquitectónicas-adrs)
22. [La arquitectura debe ser predecible](#22-la-arquitectura-debe-ser-predecible)
23. [Checklist previo a mergear un módulo nuevo](#23-checklist-previo-a-mergear-un-módulo-nuevo)

---

## 1. Organizar por Responsabilidad de Negocio, no por Tipo Técnico

* La primera división de carpetas responde a **qué hace el sistema**, no a **qué tipo de archivo es**.
* Una carpeta como `controllers/`, `services/`, `models/` a nivel raíz obliga a saltar entre 3-4 carpetas distintas para entender una sola funcionalidad — es organización por tipo técnico ("layers-first"), y no escala.

**Evitar (organización por tipo técnico, a nivel raíz)**

```text
src/
  controllers/
    user-controller
    order-controller
  services/
    user-service
    order-service
  models/
    user
    order
```

**Preferir (organización por responsabilidad de negocio)**

```text
src/
  modules/
    users/
      ...
    orders/
      ...
```

La pregunta guía no es "¿qué tipo de archivo es esto?" sino **"¿qué funcionalidad del negocio rompe si borro esta carpeta?"**.

---

## 2. Vertical Slices sobre Capas Horizontales Globales

* Cada módulo (`users/`, `orders/`, `billing/`) es una **rebanada vertical**: contiene todo lo necesario para esa funcionalidad, de punta a punta.
* Las capas técnicas (dominio, aplicación, infraestructura, interfaz — ver [Regla 3](#3-capas-dentro-de-cada-módulo)) existen **dentro** de cada módulo, no como carpetas globales que atraviesan todo el sistema.

```text
src/
  modules/
    orders/
      domain/
      application/
      infrastructure/
      interface/
    billing/
      domain/
      application/
      infrastructure/
      interface/
```

Esto permite entender, testear y — llegado el caso — extraer un módulo completo sin tener que tocar carpetas compartidas por todo el sistema.

---

## 3. Capas Dentro de Cada Módulo

Dentro de un módulo, separá por **responsabilidad arquitectónica**, no por conveniencia:

| Capa | Responsabilidad | Depende de |
|---|---|---|
| `domain/` | Reglas de negocio puras, tipos del dominio, invariantes | Nada externo |
| `application/` | Casos de uso, orquestación, coordina domain + infraestructura vía interfaces | `domain/` |
| `infrastructure/` | Implementaciones concretas: base de datos, colas, clientes HTTP externos | `domain/`, `application/` (interfaces) |
| `interface/` | Punto de entrada: handlers HTTP, handlers de eventos WebSocket, CLI | `application/` |

```text
modules/orders/
  domain/
    order                 // tipos + invariantes del dominio, sin dependencias externas
    order-policies         // reglas de negocio puras (funciones)
  application/
    create-order            // caso de uso: orquesta domain + puertos
    ports                    // interfaces que infrastructure implementa
  infrastructure/
    orders-repository         // implementación concreta (ej. contra Postgres)
    payment-gateway-client
  interface/
    orders-controller          // handler HTTP fino, delega a application/
```

Un caso de uso en `application/` nunca importa directamente algo de `infrastructure/` — depende de una interfaz (`ports`) que `infrastructure/` implementa. Esto es la Regla de Dependencia (ver [Regla 4](#4-la-regla-de-dependencia)) aplicada dentro del módulo.

---

## 4. La Regla de Dependencia

Las dependencias del código fuente solo pueden apuntar **hacia adentro**, nunca hacia afuera:

```text
interface/  →  application/  →  domain/
                    ↑
            infrastructure/
```

* `domain/` no importa nada de `application/`, `infrastructure/` ni `interface/`. Es el núcleo, no sabe que el resto existe.
* `application/` no importa detalles concretos de `infrastructure/` — importa **interfaces** que `infrastructure/` implementa (inversión de dependencia sin necesidad de clases: alcanza con un `type`/`interface` de función).
* `infrastructure/` e `interface/` son los detalles reemplazables; `domain/` y `application/` son lo estable.

**Test rápido:** si cambiás la base de datos, ¿tenés que tocar `domain/`? Si la respuesta es sí, la regla de dependencia está rota.

---

## 5. Límite Público de un Módulo

* Cada módulo expone una **API pública explícita** — típicamente un único archivo/punto de entrada (el que use la convención del lenguaje, ej. un archivo `index` o `mod`) — y todo lo demás es privado a ese módulo.
* Otros módulos importan **solo** desde ese punto de entrada, nunca desde archivos internos de otro módulo.

**Correcto**

```text
// modules/orders/index — única puerta de entrada al módulo
exportar createOrder desde ./application/create-order
exportar tipo Order desde ./domain/order
```

```text
// en otro módulo
importar { createOrder } desde modules/orders
```

**Evitar**

```text
// import "profundo" que rompe el encapsulamiento del módulo
importar { createOrder } desde modules/orders/application/create-order
```

Esto es encapsulamiento a nivel de módulo sin necesitar clases ni modificadores `private`/`public` — el propio sistema de módulos del lenguaje ya lo resuelve.

---

## 6. Nomenclatura de Carpetas y Archivos

* Un solo estilo de nombres de archivo en todo el repo (`kebab-case`, `camelCase` — elegí uno según la convención del lenguaje/ecosistema, mismo principio que la Regla 27 de la guía REST).
* El nombre del archivo describe **qué contiene**, no su tipo genérico: `create-order` es mejor que `order-service-2`.
* Evitá sufijos ambiguos y sin contrato claro: `-Helper`, `-Utils`, `-Manager` (ver [Regla 9](#9-sharedcommon-qué-va-ahí-y-qué-no)) — si necesitás ese sufijo para justificar la existencia del archivo, probablemente el archivo mezcla responsabilidades no relacionadas.
* Carpetas en plural para colecciones de conceptos (`modules/`, `policies/`), singular para lo que representa un concepto único.

---

## 7. Comunicación Entre Módulos

* Un módulo se comunica con otro **solo** a través de su API pública ([Regla 5](#5-límite-público-de-un-módulo)) — nunca accediendo directamente a su base de datos, su estado interno, o sus tipos privados.
* Si dos módulos necesitan coordinarse en una operación que involucra a ambos, esa orquestación vive en una capa explícita por encima de ambos (un módulo de orquestación, o un evento de dominio que ambos escuchan) — no metida dentro de uno de los dos módulos "porque ya estaba ahí".
* Preferí comunicación explícita (llamada directa a la API pública, o evento de dominio) antes que acoplamiento implícito vía estado compartido.

```text
// orders/application/create-order
importar reserveStock desde modules/inventory   // vía API pública de otro módulo

función createOrder(input):
  esperar reserveStock(input.items)
  // ...
```

---

## 8. Evitar Ciclos de Dependencia

* `moduleA` no debería depender de `moduleB` si `moduleB` depende (directa o transitivamente) de `moduleA`.
* Un ciclo de dependencias entre módulos es una señal de que el límite de módulo está mal trazado — probablemente hay un concepto compartido que debería vivir en un tercer módulo (o en `shared/`, ver [Regla 9](#9-sharedcommon-qué-va-ahí-y-qué-no)), en lugar de que cada uno dependa del otro.
* Corré una herramienta de detección de ciclos de dependencias en CI (la mayoría de los ecosistemas tienen una) — no confíes en detectarlos a simple vista a medida que el proyecto crece.

---

## 9. Shared/Common: Qué Va Ahí y Qué No

Una carpeta `shared/` (o `common/`, `core/`) es necesaria, pero es también el lugar donde termina la deuda técnica si no tiene reglas claras.

**Va en `shared/`:**

* Utilidades genéricas sin conocimiento del dominio (formateo de fechas, helpers HTTP genéricos, tipos utilitarios).
* Contratos verdaderamente transversales (ej. la estructura de error estándar de la [guía de REST](./reglas-api-rest.md)).
* Infraestructura técnica reutilizada por múltiples módulos (cliente de logging, cliente de métricas).

**No va en `shared/`:**

* Cualquier cosa con conocimiento de un dominio específico ("un helper para calcular el total de una orden" pertenece a `modules/orders/domain/`, no a `shared/`).
* Un archivo `utils` que crece sin límite y termina conteniendo funciones sin relación entre sí — eso es una señal de que no se pensó dónde pertenece cada cosa, no una carpeta legítima.

**Regla práctica:** si para entender una función en `shared/` necesitás entender las reglas de negocio de un módulo específico, esa función está en el lugar equivocado.

---

## 10. Composición sobre Herencia

* Preferí construir comportamiento combinando funciones pequeñas (composición) antes que extendiendo una jerarquía de tipos/clases (herencia).
* La herencia acopla al hijo con detalles de implementación del padre y es difícil de razonar cuando la jerarquía crece; la composición mantiene cada pieza independiente y testeable por separado.

**Composición (preferido)**

```text
withLogging(fn) = (req) => {
  log("request", req.id)
  retornar fn(req)
}

withAuth(fn) = (req) => {
  si no req.user: lanzar UnauthorizedError
  retornar fn(req)
}

handler = withLogging(withAuth(createOrderHandler))
```

**Herencia (evitar como default)**

```text
tipo BaseHandler { /* ... */ }
tipo AuthenticatedHandler extiende BaseHandler { /* ... */ }
tipo LoggedAuthenticatedHandler extiende AuthenticatedHandler { /* ... */ }
```

La versión compuesta permite combinar `withLogging` y `withAuth` en cualquier orden, reutilizarlos independientemente, y testearlos sin necesitar el resto de la jerarquía.

---

## 11. Inyección de Dependencias Funcional

No necesitás un contenedor de DI ni clases con constructores para inyectar dependencias — alcanza con pasarlas explícitamente como parámetros (o mediante *closures* que las capturan).

```text
// application/create-order

// Dependencias explícitas del caso de uso — el contrato es la forma de estos parámetros.
tipo CreateOrderDeps = {
  ordersRepository,
  paymentGateway
}

función makeCreateOrder(deps: CreateOrderDeps):
  retornar función createOrder(input):
    // usa deps.ordersRepository, deps.paymentGateway
```

```text
// composition root (ver Regla 20)
createOrder = makeCreateOrder({
  ordersRepository: postgresOrdersRepository,
  paymentGateway: stripeGateway
})
```

En testing, `makeCreateOrder` recibe implementaciones falsas sin necesitar mocks de framework:

```text
createOrder = makeCreateOrder({
  ordersRepository: inMemoryOrdersRepository,
  paymentGateway: fakePaymentGateway
})
```

---

## 12. Estado: Evitar Mutable Global, Encapsular lo Necesario

* El estado mutable compartido a nivel de módulo (una variable `let` a nivel de archivo, modificada desde varios lugares) es difícil de razonar y de testear — evitalo como default.
* Cuando un módulo genuinamente necesita estado propio (ej. una conexión de base de datos, una caché en memoria), encapsulalo detrás de una función/factory que lo expone de forma controlada, no como una variable exportada directamente mutable desde cualquier importador.

```text
// evitar: cualquier módulo que importe `cache` puede mutarlo libremente
variable exportada cache = {}
```

```text
// preferir: acceso controlado, mutación centralizada
función createCache():
  store = nuevo mapa vacío
  retornar {
    get: (key) => store.get(key),
    set: (key, value) => store.set(key, value)
  }

cache = createCache()   // exportado como instancia ya creada
```

---

## 13. Funciones Puras por Defecto, Efectos Aislados

* El código de `domain/` (reglas de negocio) debe ser, en su gran mayoría, funciones puras: misma entrada, misma salida, sin efectos secundarios (I/O, red, tiempo del sistema, aleatoriedad).
* Los efectos secundarios se concentran en `infrastructure/` y se invocan desde `application/` — nunca escondidos dentro de una función de `domain/` que aparenta ser pura.

```text
// domain/order-policies — pura, fácil de testear sin mocks
función calculateOrderTotal(items):
  retornar suma de (item.price * item.quantity) para cada item en items
```

```text
// application/create-order — orquesta la parte pura con los efectos
función makeCreateOrder({ ordersRepository }):
  retornar función createOrder(input):
    total = calculateOrderTotal(input.items)        // pura
    esperar ordersRepository.save({ ...input, total }) // efecto, aislado acá
```

Esta separación es lo que hace que testear `domain/` no requiera levantar una base de datos ni mockear nada.

---

## 14. Errores Como Parte de la Arquitectura

* Los errores de dominio son tipos explícitos, no excepciones genéricas (`Error("algo salió mal")`) ni strings.
* `domain/` y `application/` señalan condiciones de error mediante tipos de retorno explícitos (`Result`/`Either`) o excepciones tipadas específicas del dominio — nunca excepciones genéricas del lenguaje sin contexto.
* La traducción de un error de dominio a su representación externa (HTTP status + `ApiProblemDetails`, código de cierre WebSocket, etc.) ocurre **solo** en `interface/`, nunca en `domain/` ni `application/` — esas capas no deberían saber que existe HTTP o WebSockets.

```text
// domain/order-errors
tipo InsufficientStockError(productId) extiende Error:
  mensaje = "Insufficient stock for product " + productId
```

```text
// interface/orders-controller — acá, y solo acá, se mapea a HTTP
si error es InsufficientStockError:
  retornar respuesta(status: 409, body: toProblemDetails(error))
```

> Este tema merece su propio documento dedicado si querés profundizar en `Result`/`Either` vs. excepciones — mencionalo si querés que lo armemos por separado.

---

## 15. Cuándo Sí Tiene Sentido una Clase

Evitar OOP como default no significa prohibir clases. Una clase tiene sentido concreto cuando:

* Necesitás encapsular **estado mutable interno cohesivo** junto con el comportamiento que lo modifica de forma segura (ej. un parser incremental que acumula estado a medida que recibe chunks, una conexión con su propio ciclo de vida interno).
* El lenguaje/ecosistema lo exige por convención (ej. una clase de error que extiende `Error` para mantener stack traces correctos, un componente de un framework que lo requiere).

En esos casos, la clase se usa como **estructura de datos con comportamiento encapsulado**, no como vehículo para jerarquías de herencia. Si te encontrás escribiendo `extends` para reutilizar comportamiento entre clases no relacionadas por una jerarquía real del dominio, es una señal de volver a [Regla 10](#10-composición-sobre-herencia).

---

## 16. Patrones GoF Reinterpretados para Diseño Modular/Funcional

La mayoría del catálogo clásico de patrones de diseño resuelve problemas que nacen de la falta de funciones de primera clase y composición simple en OOP puro. En un enfoque modular/funcional, esto es a lo que se traducen:

| Patrón OOP clásico | Problema que resolvía | Equivalente funcional/modular |
|---|---|---|
| **Strategy** | Intercambiar un algoritmo en runtime | Pasar una función como parámetro |
| **Factory / Abstract Factory** | Centralizar la creación de instancias | Una función `createX()` / `makeX()` que devuelve el objeto/closure ya armado |
| **Decorator** | Añadir comportamiento sin modificar la clase original | Composición de funciones ([Regla 10](#10-composición-sobre-herencia)) — `withLogging(withAuth(handler))` |
| **Observer** | Notificar cambios a múltiples suscriptores | Event emitter / pub-sub explícito, o eventos de dominio |
| **Adapter** | Ajustar una interfaz incompatible a la esperada | Una función de mapeo simple entre dos tipos |
| **Template Method** | Definir el esqueleto de un algoritmo, variar un paso | Función de orden superior que recibe la parte variable como parámetro |
| **Command** | Encapsular una operación como objeto | Una función (con o sin closure) ya es un comando ejecutable |
| **Singleton** | Garantizar una única instancia accesible globalmente | Ver [Regla 17](#17-el-caso-singleton) — normalmente evitable, y cuando no, resoluble sin el patrón |
| **Builder** | Construir un objeto complejo paso a paso | Un objeto de opciones + una función `create(options)`, o funciones parciales encadenadas |

No es que estos problemas "no existan" fuera de OOP — es que la solución suele ser mucho más simple sin necesitar una clase dedicada a cada patrón.

---

## 17. El Caso Singleton

El Singleton resuelve un problema real: "necesito una única instancia compartida, accesible desde cualquier parte del código" (ej. un cliente de base de datos, un logger). El problema no es la necesidad — es la implementación clásica:

```text
// ❌ Singleton clásico: estado global oculto, difícil de testear/reemplazar
tipo Database:
  instancia_estática privada

  función_estática getInstance():
    si no existe instancia_estática: instancia_estática = nueva Database()
    retornar instancia_estática
```

Problemas de esta forma:

* **Estado global oculto**: cualquier módulo puede acceder a `Database.getInstance()` sin declarar la dependencia — no se ve en la firma de ninguna función.
* **Difícil de testear**: no podés inyectar una versión falsa sin trucos (mockear el módulo, resetear estático entre tests).
* **Orden de inicialización implícito**: la primera llamada crea la instancia, lo cual puede depender de qué código corre primero.

**Alternativa que da el mismo beneficio (instancia única, acceso conveniente) sin esos problemas:**

```text
// composition root: se crea UNA vez, explícitamente
db = createDatabaseConnection(config)

// se pasa explícitamente a quien lo necesita (Regla 11)
ordersRepository = createOrdersRepository(db)
```

Seguís teniendo una única instancia en todo el proceso — la diferencia es que la dependencia es **explícita y visible** en la firma de cada función que la usa, en vez de estar escondida detrás de un `getInstance()` global. Esto es lo que realmente te gusta del Singleton (conveniencia, no repetir instanciación) sin el costo de testing y acoplamiento oculto.

---

## 18. Si es Difícil de Testear, la Arquitectura Está Mal

* Si escribir un test unitario de un caso de uso requiere levantar una base de datos real, mockear 10 cosas, o depender de orden de ejecución global — no es un problema del test, es un síntoma de que la [Regla de Dependencia](#4-la-regla-de-dependencia) o la [inyección de dependencias](#11-inyección-de-dependencias-funcional) no se están respetando.
* Un buen indicador de arquitectura sana: `domain/` se testea sin ningún mock; `application/` se testea con implementaciones falsas simples de sus puertos; `infrastructure/` se testea con integración real (contra una base de datos de test), aislada del resto.

---

## 19. Monorepo, Multi-Paquete y Límites Físicos

* Cuando un módulo crece lo suficiente como para tener ciclo de vida propio (versión, deploy, equipo dueño), considerá promoverlo de "carpeta dentro de `modules/`" a **paquete físicamente separado** dentro de un monorepo.
* Un límite de módulo bien trazado (Reglas [5](#5-límite-público-de-un-módulo) y [7](#7-comunicación-entre-módulos)) hace esa migración mecánica: si ya solo se comunica vía su API pública, extraerlo a un paquete propio no rompe a nadie.
* No adoptes multi-paquete/monorepo complejo prematuramente si el proyecto no lo justifica todavía — es infraestructura adicional con costo real (ver el espíritu de la Regla 22 de la guía REST: no sobre-optimizar prematuramente).

---

## 20. Composition Root: Dónde se Arma Todo

* Debe existir **un único lugar** (o un conjunto reducido y explícito de lugares, ej. uno por entrypoint) donde se instancian las implementaciones concretas y se conectan con los casos de uso vía inyección de dependencias.
* Ningún módulo de `domain/` o `application/` decide por sí mismo qué implementación concreta de infraestructura usar — eso se resuelve una sola vez, arriba de todo.

```text
src/
  composition/
    server        // arma todo para el entrypoint HTTP
    worker         // arma todo para el entrypoint de background jobs
  modules/
    orders/
    inventory/
```

Esto evita que la lógica de "qué implementación usar" quede esparcida y duplicada por todo el código.

---

## 21. Documentar Decisiones Arquitectónicas (ADRs)

* Toda decisión que rompe una regla de esta guía, o que no es obvia a partir del código (ej. "por qué este módulo sí tiene una clase con estado"), se documenta en un **Architecture Decision Record** breve: contexto, decisión, consecuencias.
* Un ADR no necesita ser extenso — el objetivo es que alguien nuevo entienda el "por qué" sin tener que preguntarle a quien lo escribió.

```text
docs/
  adr/
    0001-vertical-slices-por-modulo.md
    0002-uso-de-clase-en-parser-de-stream.md
```

---

## 22. La Arquitectura Debe Ser Predecible

* Un desarrollador que entiende la estructura de `modules/orders/` debería poder navegar `modules/inventory/` sin sorpresas — mismas capas, mismo patrón de dependencias, misma convención de nombres.
* Minimizá excepciones arbitrarias entre módulos. La inconsistencia estructural es la forma más cara de deuda técnica, porque erosiona la capacidad de moverse rápido por todo el código, no solo por una parte.

---

## 23. Checklist Previo a Mergear un Módulo Nuevo

1. ¿La carpeta responde a una responsabilidad de negocio, no a un tipo técnico?
2. ¿Tiene un único punto de entrada público, y todo lo demás es privado al módulo?
3. ¿`domain/` está libre de dependencias externas (sin imports de infraestructura, sin I/O)?
4. ¿`application/` depende de interfaces, no de implementaciones concretas de `infrastructure/`?
5. ¿Alguna dependencia entre módulos genera un ciclo?
6. ¿Hay estado mutable compartido sin encapsular?
7. ¿Los errores de dominio son tipos explícitos, y se traducen a su forma externa solo en `interface/`?
8. ¿Se puede testear `domain/` sin mocks y `application/` con fakes simples?
9. ¿Se usó una clase, y si es así, está justificada (Regla 15) o se resuelve mejor con composición?
10. ¿La convención de nombres y capas es consistente con el resto de los módulos existentes?
11. ¿Una decisión no obvia quedó documentada en un ADR?

---

## Principio Final

Una buena arquitectura no se mide por cuántos patrones de diseño implementa, sino por qué tan fácil es **entender, testear, cambiar y extraer** una parte del sistema sin arrastrar al resto con ella.

```text
Responsabilidad de negocio + Capas + Dependencia hacia adentro + Composición + Estado explícito + Errores tipados
```

### Regla de Oro

> **Si para cambiar un detalle técnico (la base de datos, el framework HTTP, una librería) tenés que tocar las reglas de negocio, la arquitectura falló — sin importar cuántos patrones de diseño uses para justificarlo.**

La estructura del código debe ser **predecible, testeable sin fricción, desacoplada de los detalles técnicos y consistente entre módulos** — no simplemente "carpetas que compilan".
