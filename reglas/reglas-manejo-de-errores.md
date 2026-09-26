# Reglas para el Manejo de Errores en Aplicaciones

Guía de estilo e ingeniería para diseñar el manejo de errores de forma **explícita, predecible, informativa y segura**, a través de las capas de una aplicación.

Este documento complementa a la guía de [arquitectura de código](./reglas-arquitectura-codigo.md) (que ya establece, en su Regla 14, que los errores de dominio son tipos explícitos y que su traducción a HTTP/WebSocket ocurre solo en `interface/`) y a la guía de [APIs REST](./reglas-api-rest.md) (Regla 6, formato de error consistente). Acá se profundiza el manejo de errores como disciplina propia, independiente del protocolo de transporte.

Es agnóstica al lenguaje: los ejemplos usan pseudocódigo, no sintaxis de ningún lenguaje concreto — los principios aplican tanto si el mecanismo nativo del lenguaje son excepciones, tipos `Result`/`Either`, valores de error como retorno, o una combinación.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [Un error no es un evento, es información de negocio](#1-un-error-no-es-un-evento-es-información-de-negocio)
2. [Taxonomía: errores esperados vs. inesperados](#2-taxonomía-errores-esperados-vs-inesperados)
3. [Resultado explícito vs. excepción: cuándo usar cada uno](#3-resultado-explícito-vs-excepción-cuándo-usar-cada-uno)
4. [Errores de dominio son tipos, no strings](#4-errores-de-dominio-son-tipos-no-strings)
5. [Jerarquía de errores con propósito, no por estética](#5-jerarquía-de-errores-con-propósito-no-por-estética)
6. [Un error se traduce una sola vez, en el borde del sistema](#6-un-error-se-traduce-una-sola-vez-en-el-borde-del-sistema)
7. [No atrapes lo que no podés manejar](#7-no-atrapes-lo-que-no-podés-manejar)
8. [Nunca silencies un error](#8-nunca-silencies-un-error)
9. [Preservar la causa original al envolver un error](#9-preservar-la-causa-original-al-envolver-un-error)
10. [Contexto suficiente para diagnosticar sin reproducir](#10-contexto-suficiente-para-diagnosticar-sin-reproducir)
11. [Mensajes para humanos vs. datos para máquinas](#11-mensajes-para-humanos-vs-datos-para-máquinas)
12. [No exponer información sensible en el error](#12-no-exponer-información-sensible-en-el-error)
13. [Errores de validación: todos a la vez, no uno por vez](#13-errores-de-validación-todos-a-la-vez-no-uno-por-vez)
14. [Fail fast en el arranque, resiliencia en producción](#14-fail-fast-en-el-arranque-resiliencia-en-producción)
15. [Errores transitorios vs. permanentes](#15-errores-transitorios-vs-permanentes)
16. [Reintentos: backoff, límites y qué es seguro reintentar](#16-reintentos-backoff-límites-y-qué-es-seguro-reintentar)
17. [Circuit breaker ante dependencias externas fallando](#17-circuit-breaker-ante-dependencias-externas-fallando)
18. [Errores en concurrencia y paralelismo](#18-errores-en-concurrencia-y-paralelismo)
19. [Errores en operaciones asíncronas y en background](#19-errores-en-operaciones-asíncronas-y-en-background)
20. [Estados parcialmente fallidos](#20-estados-parcialmente-fallidos)
21. [Logging de errores: una vez, con nivel correcto](#21-logging-de-errores-una-vez-con-nivel-correcto)
22. [Errores como parte del contrato, no un anexo](#22-errores-como-parte-del-contrato-no-un-anexo)
23. [Testing del camino de error](#23-testing-del-camino-de-error)
24. [El manejo de errores debe ser predecible](#24-el-manejo-de-errores-debe-ser-predecible)
25. [Checklist previo a mergear manejo de errores nuevo](#25-checklist-previo-a-mergear-manejo-de-errores-nuevo)

---

## 1. Un Error no es un Evento, es Información de Negocio

* Un error bien diseñado responde tres preguntas: **qué pasó, por qué, y qué puede hacer quien lo recibe al respecto.**
* Tratar los errores como una ocurrencia secundaria ("ya lo resuelvo con un try/catch genérico al final") es la causa más común de sistemas donde nadie puede diagnosticar un fallo en producción sin adivinar.
* El manejo de errores se diseña **con la misma intención** que el camino feliz — no se improvisa después.

---

## 2. Taxonomía: Errores Esperados vs. Inesperados

No todos los errores son iguales, y tratarlos igual es la raíz de la mayoría de los malos diseños.

| Tipo | Ejemplo | Tratamiento |
|---|---|---|
| **Errores de negocio esperados** | Stock insuficiente, email duplicado, saldo negativo | Parte normal del flujo — se modelan como valores de retorno explícitos, no como algo "excepcional" |
| **Errores de validación de entrada** | Campo requerido faltante, formato inválido | Se detectan en el borde del sistema, antes de llegar al dominio |
| **Errores técnicos esperables** | Timeout de red, conexión perdida, servicio externo caído | Se anticipan explícitamente; el sistema define cómo reacciona (reintento, fallback, circuit breaker) |
| **Errores de programación** | Null donde no debería, índice fuera de rango, invariante violada | Bugs — no se "manejan" con lógica de negocio, se corrigen; en producción, fallan ruidosamente y se reportan |

Confundir la última categoría con las primeras dos es el error de diseño más común: envolver un bug de programación en un `try/catch` genérico que lo convierte silenciosamente en "un error más del negocio" oculta el problema real en vez de exponerlo.

---

## 3. Resultado Explícito vs. Excepción: Cuándo Usar Cada Uno

* **Errores esperados del dominio** (Regla 2): se modelan como parte del **tipo de retorno** de la función (`Result`/`Either`, unión de éxito/error, o el mecanismo equivalente del lenguaje) — quien llama a la función está obligado, por el propio tipo, a considerar el caso de error. No puede "olvidarse" de manejarlo.

```text
función reserveStock(productId, quantity) -> Result<Reservation, InsufficientStockError>
```

* **Errores excepcionales/de programación** (Regla 2): se propagan mediante el mecanismo de excepciones del lenguaje — no se espera que cada llamador los maneje puntualmente, se espera que un manejador de nivel superior los capture, reporte, y detenga la operación en curso de forma segura.
* La línea divisoria: **si el llamador razonablemente necesita decidir qué hacer ante ese error como parte de la lógica de negocio, es un resultado explícito. Si el error indica que algo que "nunca debería pasar" pasó, es una excepción.**

---

## 4. Errores de Dominio son Tipos, no Strings

* Cada error de dominio es un tipo con identidad propia y, cuando corresponda, datos estructurados relevantes — nunca un string genérico comparado por contenido.

**Evitar**

```text
lanzar Error("No hay stock suficiente para el producto " + productId)
```

**Preferir**

```text
tipo InsufficientStockError {
  productId
  requested
  available
}

lanzar InsufficientStockError(productId, requested, available)
```

* Un tipo permite a quien maneja el error discriminar por **identidad** (`si error es InsufficientStockError`), no por parseo de texto — comparar mensajes de error es tan fragil como parsear una URL para inferir qué endpoint es.

---

## 5. Jerarquía de Errores con Propósito, no por Estética

* Agrupá errores relacionados bajo un tipo base común cuando eso habilita un manejo genérico útil (ej. "todo error de validación tiene una lista de campos afectados"), no para tener una jerarquía prolija sin uso real.
* Evitá jerarquías profundas — dos niveles (`ApplicationError` → `ValidationError`/`NotFoundError`/`ConflictError`/etc.) suelen alcanzar. Una jerarquía de errores de 5 niveles es tan sobre-modelada como cualquier otro caso de sobre-ingeniería mencionado en las guías anteriores.
* Cada tipo concreto en la jerarquía debe existir porque **alguien lo maneja distinto** en algún punto del sistema — si dos tipos de error siempre se tratan igual en todos lados, probablemente son el mismo tipo con datos distintos, no dos tipos.

---

## 6. Un Error se Traduce Una Sola Vez, en el Borde del Sistema

* `domain/` y `application/` (ver la guía de arquitectura) no saben qué es un código HTTP, un código de cierre de WebSocket, o un exit code de proceso — producen errores de dominio puros.
* La traducción de un error de dominio a su representación externa ocurre en **un único punto centralizado** por tipo de entrada (un manejador de errores HTTP, un manejador de errores de WebSocket, un manejador de errores de job) — nunca dispersa en cada handler individual repitiendo el mismo `if/else` de mapeo.

```text
// interface/error-handler — único punto de traducción para HTTP
función mapErrorToHttpResponse(error):
  si error es ValidationError:   retornar 422 con detalles de campos
  si error es NotFoundError:      retornar 404
  si error es ConflictError:       retornar 409
  si error es UnauthorizedError:    retornar 401
  si error es ForbiddenError:        retornar 403
  en cualquier otro caso:              retornar 500, loguear con contexto completo
```

* Este único punto es también donde se aplica la Regla 6 de la guía REST (estructura de error consistente) — se define una sola vez y todos los errores la atraviesan.

---

## 7. No Atrapes lo que no Podés Manejar

* Un `catch`/manejo de error solo tiene sentido si hace algo útil con ese error específico: recuperarse, transformar el tipo, agregar contexto, o decidir un fallback. Si lo único que hace es volver a lanzar el mismo error sin agregar nada, no debería existir.

**Evitar**

```text
intentar:
  hacer_algo()
capturar error:
  lanzar error   // no agrega nada, solo ensucia la traza
```

* Atrapar un error genérico (`capturar cualquier error`) en un punto intermedio del sistema, sin distinguir tipos, esconde tanto errores de negocio esperados como bugs reales bajo el mismo manejo — viola la Regla 2. Reservá los manejadores genéricos para el borde del sistema (Regla 6), no para el medio de la lógica de negocio.

---

## 8. Nunca Silencies un Error

Mismo principio que la Regla 29 de la guía REST ("no ocultar errores"), aplicado a cualquier capa de la aplicación, no solo a la respuesta HTTP final.

**Evitar**

```text
intentar:
  operacion_critica()
capturar error:
  // no hacer nada — el error desaparece sin dejar rastro
```

* Un error atrapado y descartado sin loguear, reportar, o propagar de alguna forma es indistinguible de que la operación funcionó — y es una de las causas más difíciles de diagnosticar en producción, porque no hay ningún rastro de que algo falló.
* Si de verdad la intención es "este error es aceptable y no requiere acción", eso se documenta explícitamente en el código (comentario justificando por qué), no se asume implícitamente por la ausencia de manejo.

---

## 9. Preservar la Causa Original al Envolver un Error

* Cuando un error de una capa se traduce a un error de otra capa (ej. un error de infraestructura se convierte en un error de dominio), la causa original se adjunta como parte del nuevo error, nunca se descarta.

**Evitar**

```text
intentar:
  db.save(order)
capturar dbError:
  lanzar OrderSaveError("No se pudo guardar el pedido")   // se perdió el error original
```

**Preferir**

```text
intentar:
  db.save(order)
capturar dbError:
  lanzar OrderSaveError("No se pudo guardar el pedido", causa: dbError)
```

* Perder la causa original convierte cada bug en un misterio: se sabe que algo falló al guardar, pero no si fue un timeout, una constraint violada, o una conexión caída — información que estaba disponible y se tiró.

---

## 10. Contexto Suficiente para Diagnosticar sin Reproducir

Mismo principio que la Regla 23 de la guía REST y la Regla 26 de la guía WebSockets, aplicado a cada error individual: debe ser posible entender qué pasó sin tener que reproducir el problema manualmente.

Cada error, al loguearse, incluye como mínimo:

* Tipo/identidad del error.
* El identificador de correlación de la operación (`requestId`/`connectionId`, ver guías de REST y WebSockets).
* Los datos relevantes del dominio involucrados (qué entidad, qué operación) — sin incluir datos sensibles (ver [Regla 12](#12-no-exponer-información-sensible-en-el-error)).
* La causa original si el error envuelve a otro (Regla 9).
* La traza de pila (*stack trace*) completa, al menos en logs internos — nunca solo el mensaje.

---

## 11. Mensajes para Humanos vs. Datos para Máquinas

* Un error tiene dos audiencias distintas, y mezclarlas produce mensajes que no sirven bien a ninguna: quien **opera/depura** el sistema (necesita detalle técnico completo) y quien **consume la API/UI** (necesita un mensaje accionable, sin jerga interna).
* Separá explícitamente ambos: un código/tipo estable para la máquina, un mensaje legible para el humano, y — cuando el error es interno — un detalle técnico adicional que **no** se expone al consumidor externo.

```text
error interno completo (logs):
  tipo: InsufficientStockError
  productId: "p-42"
  requested: 5
  available: 2
  stackTrace: ...

error expuesto al cliente (API):
  code: "insufficient_stock"
  message: "No hay suficiente stock disponible para este producto"
```

---

## 12. No Exponer Información Sensible en el Error

Mismo principio que la Regla 18 de la guía REST y la Regla 28 de la guía de bases de datos, aplicado específicamente a los mensajes de error:

* Nunca un stack trace, una query SQL, una ruta de archivo interna, o un detalle de infraestructura llega al consumidor externo de la API — eso vive solo en logs internos.
* Nunca un error incluye, en su mensaje o payload externo, contraseñas, tokens, datos personales sensibles, aunque sean parte de los datos que causaron el error.
* Un mensaje de error demasiado específico puede ser, en sí mismo, una fuga de información (ej. "el usuario con ese email no existe" vs. "credenciales inválidas" en un flujo de login — lo primero confirma qué emails están registrados).

---

## 13. Errores de Validación: Todos a la Vez, no Uno por Vez

* Cuando una operación tiene múltiples campos que validar, el error devuelto reporta **todos** los campos inválidos encontrados, no solo el primero — mismo principio que la Regla 6 de la guía REST.
* Devolver errores de a uno obliga al consumidor a corregir y reintentar repetidamente para descubrir el siguiente problema — una mala experiencia evitable con una validación que acumula resultados en vez de cortar en el primer fallo.

```text
tipo ValidationError {
  errors: { campo: mensaje, campo: mensaje, ... }
}
```

---

## 14. Fail Fast en el Arranque, Resiliencia en Producción

* Durante el **arranque** de la aplicación (configuración inválida, variable de entorno faltante, conexión a una dependencia crítica imposible de establecer), el sistema falla inmediata y ruidosamente — nunca arranca "a medias" con una dependencia crítica rota, esperando que nadie la use.
* Durante la **operación normal**, ante un error en una request/operación puntual, el sistema se mantiene en pie y responde con el error correspondiente — un fallo aislado no debería derribar todo el proceso salvo que comprometa la integridad general (ver [Regla 2](#2-taxonomía-errores-esperados-vs-inesperados), errores de programación).

---

## 15. Errores Transitorios vs. Permanentes

* Un error **transitorio** (timeout de red, servicio temporalmente no disponible) puede resolverse solo con el tiempo o un reintento — un error **permanente** (validación fallida, recurso inexistente, no autorizado) no cambia de resultado si se reintenta exactamente igual.
* Todo error que cruza un límite de red (llamada a un servicio externo, a la base de datos) debe poder clasificarse explícitamente en una de las dos categorías — de esa clasificación depende si tiene sentido reintentar (ver [Regla 16](#16-reintentos-backoff-límites-y-qué-es-seguro-reintentar)).
* Reintentar un error permanente no solo es inútil, es dañino: consume recursos, retrasa la respuesta de error real al consumidor, y en casos de rate limiting puede empeorar la situación.

---

## 16. Reintentos: Backoff, Límites y Qué es Seguro Reintentar

Mismo principio que la Regla 25 de la guía REST y la Regla 9 de la guía WebSockets, formalizado como parte del manejo de errores:

* Solo se reintentan errores **transitorios** (Regla 15) sobre operaciones **idempotentes**, o que tienen una clave de idempotencia que previene duplicar el efecto.
* Backoff exponencial con jitter, nunca reintento inmediato en loop — un reintento inmediato masivo ante una dependencia caída empeora la caída (efecto de manada).
* Límite máximo de reintentos explícito; agotado ese límite, el error se propaga como definitivo — un reintento infinito silencioso es indistinguible, desde afuera, de que el sistema está colgado.

```text
backoff(intento) = min(base * 2^intento + jitter_aleatorio, máximo)
```

---

## 17. Circuit Breaker Ante Dependencias Externas Fallando

* Cuando una dependencia externa falla repetidamente, seguir intentando cada request contra ella (aunque sea con backoff) desperdicia recursos y demora cada respuesta con un timeout que se sabe, de antemano, que va a fallar.
* Un circuit breaker detecta la tasa de fallos de una dependencia y, al superar un umbral, **corta** las llamadas nuevas durante una ventana de tiempo, devolviendo el error inmediatamente (o un fallback) sin siquiera intentar la llamada — y periódicamente deja pasar una request de prueba para detectar si la dependencia se recuperó.
* Esto no reemplaza a los reintentos (Regla 16) — actúan en conjunto: reintento para fallos puntuales, circuit breaker para fallos sostenidos de una dependencia completa.

---

## 18. Errores en Concurrencia y Paralelismo

* Cuando varias operaciones concurrentes pueden fallar independientemente (ej. procesar un lote en paralelo), definí explícitamente la semántica de agregación: ¿la primera falla cancela todo (*fail-fast*), o se espera a que todas terminen y se reportan todos los errores juntos (*fail-slow*)?
* Nunca dejes que un error de una tarea concurrente se pierda silenciosamente porque nadie esperó su resultado — mismo principio que la Regla 8, aplicado específicamente a tareas en paralelo lanzadas y no esperadas ("fire and forget" no controlado).
* Ante condiciones de carrera sobre un recurso compartido (ver la Regla 13 de la guía de bases de datos, control de concurrencia optimista), el error de conflicto se modela como un tipo explícito de la Regla 4, no como una excepción genérica de "algo cambió".

---

## 19. Errores en Operaciones Asíncronas y en Background

* Un error ocurrido en un job en background, un consumidor de eventos, o cualquier proceso sin un llamador esperando la respuesta en vivo, **no tiene a quién devolverle el error directamente** — por lo tanto necesita un mecanismo explícito de reporte: reintento con backoff (Regla 16), cola de mensajes fallidos (*dead-letter queue*), alerta activa, o combinación de las anteriores.
* Nunca un error en background termina solo en un log que nadie revisa — si la operación importa lo suficiente como para ejecutarse en background, importa lo suficiente como para que su fallo sea visible activamente (métricas, alertas), no solo diagnosticable retroactivamente.
* Definí explícitamente qué pasa tras agotar los reintentos de un job: ¿se descarta, se archiva para revisión manual, se notifica a alguien? La ausencia de esta decisión explícita es la causa más común de trabajo perdido silenciosamente en sistemas asíncronos.

---

## 20. Estados Parcialmente Fallidos

* Mismo principio que la Regla 14 de la guía REST (atomicidad): si una operación lógica falla a mitad de camino habiendo modificado parte del estado, esa situación se maneja explícitamente — transacción que revierte todo, o una estrategia de compensación (deshacer lo ya aplicado) — nunca se deja el sistema en un estado a mitad de camino sin que nadie lo sepa.
* Cuando una operación agrupa múltiples sub-operaciones independientes que pueden fallar parcialmente por diseño (ej. un batch de notificaciones, donde algunas pueden fallar sin invalidar las demás), el resultado reporta explícitamente qué tuvo éxito y qué falló — no un simple éxito/fracaso binario que oculta el detalle.

```text
tipo BatchResult {
  succeeded: [...]
  failed: [{ item, error }, ...]
}
```

---

## 21. Logging de Errores: Una Vez, con Nivel Correcto

* Cada error se loguea **una sola vez**, en el punto donde deja de propagarse (normalmente el manejador central de la Regla 6) — loguear el mismo error en cada capa que lo re-lanza genera ruido duplicado que dificulta contar incidentes reales.
* El nivel de log refleja la naturaleza del error, no la conveniencia de quien lo escribió: un error de negocio esperado (stock insuficiente) no es del mismo nivel que un error de programación no capturado — mismo criterio de la Regla 2.

| Tipo de error | Nivel sugerido |
|---|---|
| Error de negocio esperado (404, 409, validación) | `info`/`debug` — es tráfico normal de la aplicación |
| Error técnico transitorio recuperado por reintento | `warn` |
| Error técnico no recuperado / error de programación | `error` |
| Error que compromete la integridad del sistema | `fatal`/`critical`, con alerta activa |

---

## 22. Errores Como Parte del Contrato, no un Anexo

* Igual que la Regla 9 de la guía REST y la Regla 24 de la guía WebSockets exigen contratos explícitos para el camino feliz, todo endpoint/evento/función pública documenta explícitamente **qué errores puede producir y bajo qué condiciones** — no solo su forma de éxito.
* Un consumidor (interno o externo) debe poder anticipar los errores posibles de una operación sin tener que leer la implementación.

---

## 23. Testing del Camino de Error

* El camino de error se testea con la misma rigurosidad que el camino feliz — un error no cubierto por tests es, en la práctica, comportamiento no especificado.
* Priorizá testear: cada tipo de error de dominio (Regla 4) se produce en las condiciones correctas; el manejador central (Regla 6) traduce cada tipo al resultado externo esperado; los reintentos (Regla 16) respetan sus límites; los errores parciales (Regla 20) reportan correctamente qué falló y qué no.
* Un test que solo verifica "la función lanza un error" sin verificar **qué tipo** de error y **con qué datos**, no está realmente testeando el contrato de error de esa función.

---

## 24. El Manejo de Errores Debe Ser Predecible

* Un desarrollador que entiende cómo se manejan los errores en un módulo debería poder inferir razonablemente cómo se manejan en cualquier otro — mismos tipos base, mismo patrón de traducción en el borde, mismo criterio de cuándo usar excepción vs. resultado explícito.
* Minimizá excepciones arbitrarias entre módulos o capas. La inconsistencia en el manejo de errores es de las formas más caras de deuda técnica, porque cada bug nuevo obliga a re-aprender "cómo se hacen las cosas acá" en vez de aplicar un criterio ya conocido.

---

## 25. Checklist Previo a Mergear Manejo de Errores Nuevo

1. ¿El error es de negocio esperado (resultado explícito) o de programación (excepción/fallo ruidoso)? ¿Se trató acorde a esa clasificación?
2. ¿El error de dominio es un tipo identificable, no un string?
3. ¿Se agrega este tipo de error a una jerarquía existente solo si alguien realmente lo maneja distinto?
4. ¿La traducción a HTTP/WebSocket/lo que corresponda ocurre en el único punto centralizado, no repetida en cada handler?
5. ¿Algún `catch`/manejo de error de este cambio no hace nada útil con el error (candidato a eliminarse)?
6. ¿Se preserva la causa original al envolver el error en uno de otra capa?
7. ¿Hay contexto suficiente en el log para diagnosticar sin reproducir?
8. ¿El mensaje expuesto al consumidor externo está libre de detalles internos sensibles?
9. ¿Si hay múltiples validaciones, se reportan todas juntas?
10. ¿Este error es transitorio o permanente, y el reintento (si aplica) respeta esa clasificación?
11. ¿Un fallo en background tiene un mecanismo explícito de reporte, no solo un log?
12. ¿El camino de error tiene tests que verifican el tipo específico producido, no solo "que algo falla"?

---

## Principio Final

Un buen manejo de errores no es "código defensivo everywhere" ni "un `try/catch` alrededor de todo" — es tratar el fallo como una parte tan diseñada del sistema como el éxito, con la misma claridad de tipos, contratos y responsabilidades.

```text
Taxonomía clara + Tipos explícitos + Traducción centralizada + Contexto preservado + Reintentos con criterio + Nada silencioso
```

### Regla de Oro

> **Un error que no se puede diagnosticar sin reproducirlo manualmente, o que desapareció sin dejar rastro, no fue manejado — fue escondido.**

El manejo de errores debe ser **explícito, informativo, seguro y consistente en todo el sistema** — no simplemente "código que evita que el proceso se caiga".
