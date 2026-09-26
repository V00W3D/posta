# Reglas de Diseño de APIs REST

> Guía de estilo e ingeniería para diseñar APIs HTTP RESTful **consistentes, predecibles, mantenibles, seguras y semánticamente correctas**.
> Aplicable a cualquier proyecto, independientemente del lenguaje o framework backend.

Estas reglas son **restricciones de diseño**, no sugerencias. Si una implementación necesita romper una regla, debe existir una razón técnica concreta, y esa razón debe quedar documentada (comentario, ADR, o sección "Excepciones" del endpoint).

---

## Índice

1. [Diseño basado en recursos](#1-diseño-basado-en-recursos)
2. [URLs predecibles y consistentes](#2-urls-predecibles-y-consistentes)
3. [Semántica HTTP estricta](#3-semántica-http-estricta)
4. [Seguridad e idempotencia](#4-seguridad-e-idempotencia)
5. [Códigos de estado con significado real](#5-códigos-de-estado-con-significado-real)
6. [Respuestas de error consistentes](#6-respuestas-de-error-consistentes)
7. [Separación de responsabilidades en la URL](#7-separación-de-responsabilidades-en-la-url)
8. [Evolución y compatibilidad](#8-evolución-y-compatibilidad)
9. [Contratos explícitos y autodescriptivos](#9-contratos-explícitos-y-autodescriptivos)
10. [Representaciones y content negotiation](#10-representaciones-y-content-negotiation)
11. [Statelessness](#11-statelessness)
12. [Cacheabilidad](#12-cacheabilidad)
13. [Concurrencia y control de versiones](#13-concurrencia-y-control-de-versiones)
14. [Atomicidad y consistencia](#14-atomicidad-y-consistencia-de-operaciones)
15. [Idempotency keys](#15-idempotency-keys-para-operaciones-no-idempotentes)
16. [Validación en los límites del sistema](#16-validación-en-los-límites-del-sistema)
17. [Autenticación vs. autorización](#17-autenticación-y-autorización-son-problemas-diferentes)
18. [No filtrar información sensible](#18-no-filtrar-información-sensible)
19. [Paginación, filtrado y ordenamiento](#19-paginación-filtrado-y-ordenamiento-consistentes)
20. [No disfrazar RPC de REST](#20-no-diseñar-una-rpc-disfrazada-de-rest)
21. [No sobre-modelar el dominio](#21-no-sobre-modelar-el-dominio)
22. [No sobre-optimizar el contrato](#22-no-sobre-optimizar-prematuramente-el-contrato)
23. [Observabilidad](#23-observabilidad-como-parte-del-diseño)
24. [Timeouts, límites y backpressure](#24-timeouts-límites-y-backpressure)
25. [Operaciones externas y reintentos](#25-operaciones-externas-y-reintentos)
26. [Consistencia temporal](#26-consistencia-temporal)
27. [Nombres consistentes](#27-nombres-consistentes)
28. [Semántica estable por campo](#28-una-representación-debe-tener-semántica-estable)
29. [No ocultar errores](#29-no-ocultar-errores)
30. [Seguridad de transporte y headers](#30-seguridad-de-transporte-y-headers)
31. [La API debe ser predecible](#31-la-api-debe-ser-predecible)
32. [Checklist previo a mergear un endpoint](#32-checklist-previo-a-mergear-un-endpoint)

---

## 1. Diseño Basado en Recursos

* La URL identifica un **recurso**, no una acción.
* El método HTTP expresa la operación sobre ese recurso.
* No incluyas verbos de acción en la URL cuando la operación ya pueda expresarse con semántica HTTP.
* Usa sustantivos para nombrar recursos; modela entidades reales del dominio, no funciones internas del servidor.

**Correcto**

```http
GET    /users
GET    /users/42
POST   /users
PATCH  /users/42
DELETE /users/42
```

**Evitar**

```http
GET  /getUsers
POST /createUser
POST /users/42/delete
POST /users/42/updateEmail
```

Si una operación representa genuinamente una acción de dominio que no puede modelarse como creación, modificación o eliminación de un recurso, `POST` es aceptable — pero requiere justificación semántica explícita (ver [Regla 20](#20-no-diseñar-una-rpc-disfrazada-de-rest)).

---

## 2. URLs Predecibles y Consistentes

* Estructura uniforme en toda la API.
* Colecciones en plural, identificadores para recursos individuales.
* Jerarquía intuitiva: `Colección → Identificador → Sub-recurso`.

```http
GET /users/42
GET /users/42/orders
GET /users/42/orders/918
```

* No alternes arbitrariamente entre convenciones distintas.
* Evita anidamientos de más de 2-3 niveles; si es necesario, considera exponer el sub-recurso también como colección de primer nivel filtrable (`GET /orders?userId=42`).
* Una URL debe poder inferirse razonablemente a partir del modelo de recursos.

La consistencia global de la API pesa más que cualquier preferencia estilística aislada.

---

## 3. Semántica HTTP Estricta

| Método    | Propósito |
|-----------|-----------|
| `GET`     | Recupera una representación. Sin efectos secundarios. Seguro e idempotente. |
| `POST`    | Crea recursos en una colección, crea sub-recursos, o ejecuta operaciones de dominio sin representación adecuada en otro verbo. |
| `PUT`     | Reemplaza **completamente** la representación de un recurso identificado por la URI. Idempotente. No es sinónimo de `PATCH`. |
| `PATCH`   | Modifica **parcialmente** un recurso. |
| `DELETE`  | Elimina el recurso identificado. Diseñado para ser idempotente. |
| `HEAD`    | Metadatos de la respuesta sin transferir el cuerpo. |
| `OPTIONS` | Anuncia capacidades/métodos soportados por el recurso (también usado por CORS preflight). |

```http
GET    /users/42
POST   /users
PUT    /users/42
PATCH  /users/42
DELETE /users/42
```

---

## 4. Seguridad e Idempotencia

No confundas:

* **Safe (seguro)**: la petición no solicita modificaciones de estado.
* **Idempotente**: repetir la misma petición produce el mismo efecto sobre el estado del servidor.

| Método  | Seguro | Idempotente |
|---------|:------:|:-----------:|
| GET     | Sí | Sí |
| HEAD    | Sí | Sí |
| OPTIONS | Sí | Sí |
| PUT     | No | Sí |
| DELETE  | No | Sí |
| POST    | No | No necesariamente |
| PATCH   | No necesariamente | No necesariamente |

No implementes comportamientos que contradigan estas propiedades sin una razón técnica documentada.

---

## 5. Códigos de Estado con Significado Real

```text
200 OK                     — éxito con cuerpo de respuesta
201 Created                — recurso creado (incluir Location header)
202 Accepted                — aceptado para procesamiento asíncrono
204 No Content              — éxito sin cuerpo de respuesta

400 Bad Request              — request mal formado / sintaxis inválida
401 Unauthorized             — falta autenticación o es inválida
403 Forbidden                 — autenticado, pero sin permiso
404 Not Found                  — recurso inexistente
405 Method Not Allowed          — verbo no soportado en ese recurso
409 Conflict                     — conflicto de estado (ej. duplicado)
412 Precondition Failed           — falla de concurrencia optimista
415 Unsupported Media Type         — Content-Type no soportado
422 Unprocessable Content           — sintaxis válida, semántica inválida
429 Too Many Requests                — rate limit excedido

500 Internal Server Error             — error no controlado
502 Bad Gateway                        — upstream inválido
503 Service Unavailable                 — sobrecarga o mantenimiento
504 Gateway Timeout                      — upstream no respondió a tiempo
```

* Nunca devuelvas `200 OK` para representar un error de aplicación.
* El código HTTP describe el **resultado real** de la operación, no si "la petición llegó".
* No inventes códigos personalizados; agota el espacio estándar antes de crear convenciones propias.

---

## 6. Respuestas de Error Consistentes

Estructura uniforme en toda la API. Preferir `application/problem+json` ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)) cuando sea apropiado:

```json
{
  "type": "https://api.ejemplo.com/errors/validation-error",
  "title": "Invalid request",
  "status": 422,
  "detail": "El campo email no tiene un formato válido",
  "instance": "/users",
  "errors": {
    "email": "Invalid email address"
  },
  "requestId": "7f2c1a3e-..."
}
```

* Diferencia explícitamente errores de **validación**, **autenticación**, **autorización**, **conflicto**, **inexistencia** e **internos**.
* Los errores de validación deben identificar el/los campo(s) afectado(s).
* Nunca expongas stack traces, queries SQL, rutas internas del filesystem, secretos, ni detalles de infraestructura.
* Incluí un `requestId`/`correlationId` para poder correlacionar con logs (ver [Regla 23](#23-observabilidad-como-parte-del-diseño)).

---

## 7. Separación de Responsabilidades en la URL

**Path** → identifica recursos.

```http
/users/42/orders/918
```

**Query params** → controlan la representación o selección: filtrar, ordenar, paginar, buscar, seleccionar campos.

```http
GET /users?role=admin
GET /orders?status=pending
GET /products?sort=price
GET /products?page=2&limit=50
```

**Nunca** uses query params para simular acciones:

```http
❌ GET /users?action=delete&id=42
❌ GET /orders?action=cancel&id=918
```

Las mutaciones de estado usan el verbo HTTP correspondiente, no un parámetro.

---

## 8. Evolución y Compatibilidad

Diseñá asumiendo que clientes existentes seguirán consumiendo la API indefinidamente.

* Evitá breaking changes innecesarios.
* No cambies silenciosamente el significado de un campo existente.
* No elimines campos sin estrategia de deprecación/migración (anunciar, marcar como `deprecated`, dar ventana de tiempo, luego remover).
* No cambies tipos de datos arbitrariamente (`string` → `number`, por ejemplo).
* Los campos nuevos deben ser aditivos y no rompen clientes existentes.
* Cuando un cambio incompatible sea inevitable, usá versionado explícito:

```http
GET /v2/users/42
Accept: application/vnd.ejemplo.v2+json
```

La estrategia elegida (URL, header, o content negotiation) debe ser **una sola** y consistente en toda la API.

---

## 9. Contratos Explícitos y Autodescriptivos

Cada endpoint debe dejar claro, sin necesidad de leer el código fuente:

* Qué recibe (body, params, headers, query).
* Qué devuelve (shape, tipos, nullability).
* Qué `Content-Type` acepta y produce.
* Qué códigos HTTP puede producir y en qué condiciones.
* Estructura de sus posibles errores.
* Requisitos de autenticación/autorización.
* Reglas de validación.

```http
POST /users
Content-Type: application/json
Accept: application/json
```

Usá especificaciones formales (**OpenAPI/Swagger**) como fuente de verdad, generada preferentemente a partir del código (ver [Apéndice TypeScript](#apéndice-aplicación-práctica-en-typescript)) para evitar que la documentación se desincronice del comportamiento real.

---

## 10. Representaciones y Content Negotiation

Un recurso y su representación no son lo mismo. El servidor debe distinguir:

* `Content-Type` → describe la representación **enviada**.
* `Accept` → indica qué representaciones puede **recibir** el cliente.

```http
GET /users/42
Accept: application/json
```

```http
200 OK
Content-Type: application/json
```

No mezcles formatos de representación arbitrariamente dentro de la misma API.

---

## 11. Stateless

Cada request debe contener toda la información necesaria para ser procesada, incluyendo autenticación:

```http
GET /users/42
Authorization: Bearer <token>
```

No diseñes flujos donde una request dependa de un estado conversacional implícito guardado en memoria del servidor entre requests. El estado de la aplicación puede (y debe) vivir en una base de datos o sistema externo — lo prohibido es la dependencia de sesión implícita en el proceso que atiende la request.

---

## 12. Cacheabilidad

Usá la semántica de caché HTTP en lugar de inventar una propia:

```http
Cache-Control: private, max-age=60
ETag: "user-42-v7"
Last-Modified: Wed, 21 Oct 2026 07:28:00 GMT
```

Validación condicional para reducir tráfico:

```http
If-None-Match: "user-42-v7"
If-Modified-Since: Wed, 21 Oct 2026 07:28:00 GMT
```

→ responde `304 Not Modified` cuando corresponda.

---

## 13. Concurrencia y Control de Versiones

No asumas que un recurso permanece igual entre lectura y escritura:

```text
Cliente A lee recurso v5
Cliente B modifica → v6
Cliente A sobrescribe basándose en v5  ← pérdida de datos silenciosa
```

Usá concurrencia optimista con `ETag`/`If-Match`:

```http
PATCH /products/42
If-Match: "product-42-v5"
```

Si el recurso cambió desde entonces, el servidor responde:

```http
412 Precondition Failed
```

Definí explícitamente la política de conflictos cuando el dominio lo requiera (last-write-wins, rechazo, merge manual, etc.).

---

## 14. Atomicidad y Consistencia de Operaciones

Si una petición representa una operación lógica que modifica varios recursos y debe ser atómica:

```text
crear pedido → crear líneas → actualizar inventario → registrar pago
```

No debe quedar estado parcialmente aplicado si una parte falla, salvo que el dominio permita explícitamente operaciones parciales (y en ese caso, comunicalo en la respuesta).

Usá transacciones, sagas/compensación, u outbox según la arquitectura. No confundas **request HTTP** con **transacción de base de datos**: una request puede contener cero, una o varias transacciones.

---

## 15. Idempotency Keys para Operaciones No Idempotentes

Cuando un `POST` pueda reintentarse por fallas de red y una repetición pueda causar efectos duplicados (pagos, órdenes, compras, comandos con efectos externos), usá una clave de idempotencia:

```http
POST /payments
Idempotency-Key: 8f7e1d3a-...
```

El servidor reconoce que múltiples intentos con la misma clave corresponden a la misma operación lógica y devuelve el resultado original en vez de re-ejecutar. **No asumas que un timeout implica que la operación no se ejecutó.**

---

## 16. Validación en los Límites del Sistema

```text
HTTP → Parsing → Validación → Autorización → Lógica de dominio → Persistencia
```

No confíes en que el cliente validó correctamente. Validá en el servidor:

* Tipos, formatos, rangos, longitudes.
* Campos requeridos y relaciones entre campos.
* Restricciones de dominio (reglas de negocio).

La validación del cliente mejora la UX; la validación del servidor garantiza la integridad. Nunca la primera reemplaza a la segunda.

---

## 17. Autenticación y Autorización Son Problemas Diferentes

```text
Authentication → ¿Quién sos?
Authorization  → ¿Qué podés hacer?
```

Un usuario puede estar correctamente autenticado y aun así no tener autorización para acceder a un recurso específico.

```http
GET /users/42
Authorization: Bearer ...
```

El servidor verifica **ambas** cosas de forma independiente. Nunca bases la autorización únicamente en datos controlados por el cliente (ej. un `role` enviado en el body).

---

## 18. No Filtrar Información Sensible

No devuelvas automáticamente todo lo almacenado internamente. Una entidad de base de datos no tiene que ser idéntica a su representación pública.

**Nunca expongas:**

```text
password_hash · internal_id · database_metadata
internal_notes · tokens · secret_keys · stack traces
```

Diseñá explícitamente las representaciones de salida:

```text
Database Model → Domain Model → API Representation (DTO)
```

No serialices entidades internas directamente "por comodidad" si eso compromete seguridad o contrato.

---

## 19. Paginación, Filtrado y Ordenamiento Consistentes

Las colecciones grandes nunca se devuelven ilimitadamente.

**Offset-based:**

```http
GET /products?page=2&limit=50
```

**Cursor-based** (preferible para datasets que cambian frecuentemente):

```http
GET /products?cursor=eyJpZCI6...&limit=50
```

Definí una estrategia consistente en toda la API para: límite máximo, tamaño por defecto, ordenamiento, filtros, cursores y metadatos de paginación (`total`, `hasNextPage`, `nextCursor`, etc.). Nunca permitas que un cliente solicite accidentalmente millones de registros por defecto.

---

## 20. No Diseñar una RPC Disfrazada de REST

No uses HTTP como mero transporte de un protocolo propio.

```http
❌ POST /users/42          { "action": "delete" }
✅ DELETE /users/42

❌ POST /products/42        { "action": "update", "price": 500 }
✅ PATCH /products/42       { "price": 500 }
```

Usá primero la semántica estándar de HTTP. Modelá una acción explícita como comando (`POST /orders/918/cancel`) solo cuando el dominio realmente lo requiera y no exista una representación razonable como recurso o modificación de recurso.

---

## 21. No Sobre-Modelar el Dominio

REST no implica que cada verbo del negocio se convierta en un endpoint. Evitá crear endpoints artificiales solo porque una función existe internamente:

```http
❌ POST /users/42/validate
❌ POST /users/42/calculate
❌ POST /users/42/process
```

Antes de crear un endpoint así, preguntate si en realidad representa: un recurso, una modificación de un recurso, una colección subordinada, o un comando de dominio genuinamente no-CRUD. La API modela el **sistema público**, no su implementación interna.

---

## 22. No Sobre-Optimizar Prematuramente el Contrato

El contrato debe ser claro antes que "inteligente". Evitá:

* Abstracciones innecesarias y endpoints genéricos (`POST /graphql`-style dentro de una API REST).
* Respuestas dinámicas difíciles de interpretar (shape que cambia según parámetros ocultos).
* Protocolos propios sin necesidad real.
* Sistemas de filtros excesivamente complejos.
* Campos cuyo significado cambia según el contexto.

Una API simple y predecible es más mantenible que una extremadamente flexible pero difícil de razonar.

---

## 23. Observabilidad como Parte del Diseño

Toda API de producción debe poder diagnosticarse sin reproducir el problema manualmente:

```http
X-Request-ID: 7f2c1a3e-...
```

* Request IDs / Correlation IDs propagados end-to-end.
* Logs estructurados (JSON), nunca texto libre sin estructura.
* Métricas: latencia, throughput, tasa de error por endpoint.
* Trazas distribuidas cuando exista arquitectura de microservicios.
* Nunca loguees información sensible (tokens, passwords, PII sin necesidad).

La observabilidad debe permitir responder: *¿qué ocurrió, dónde, cuánto tardó, por qué falló, a qué operación pertenece?*

---

## 24. Timeouts, Límites y Backpressure

Nunca asumas que una petición puede ejecutarse indefinidamente. Definí límites para:

* Tamaño del request/body y de archivos subidos.
* Tiempo máximo de ejecución.
* Número de elementos por request (paginación).
* Conexiones concurrentes y rate limits.

Cuando un recurso está saturado, usá semántica HTTP apropiada:

```http
429 Too Many Requests
Retry-After: 30

503 Service Unavailable
Retry-After: 120
```

No permitas que una API lenta consuma indefinidamente los recursos del servidor.

---

## 25. Operaciones Externas y Reintentos

```text
request enviado → servidor procesa → respuesta perdida → cliente reintenta
```

es un escenario **normal** en sistemas distribuidos. `timeout ≠ operación no ejecutada`.

Para operaciones con efectos externos:

* Usá idempotencia (ver [Regla 15](#15-idempotency-keys-para-operaciones-no-idempotentes)) e identificadores únicos.
* Considerá transacciones y patrones outbox/inbox cuando haya integración con otros sistemas.
* Definí explícitamente qué ocurre ante un reintento.

---

## 26. Consistencia Temporal

Preferí formatos estándar **ISO 8601 / RFC 3339**:

```json
{
  "createdAt": "2026-09-26T12:30:00Z"
}
```

* Definí claramente si un campo representa un instante, una fecha civil o una duración.
* No mezcles formatos arbitrariamente.
* No dependas del timezone local del servidor — usá siempre UTC en el transporte y convertí en el cliente.

---

## 27. Nombres Consistentes

Elegí una convención (`camelCase` o `snake_case`) y mantenela en **toda** la API:

```json
// ✅ consistente
{ "userId": 42, "createdAt": "...", "firstName": "Leandro" }
```

```json
// ❌ mezclado
{ "userId": 42, "created_at": "...", "FirstName": "..." }
```

La consistencia importa más que la convención específica elegida.

---

## 28. Una Representación Debe Tener Semántica Estable

Un campo no debe cambiar de significado según el endpoint:

```json
// ❌ "status" significa cosas distintas en /users y en /orders
{ "status": "active" }
```

Si dos conceptos son diferentes, deben tener nombres diferentes (`accountStatus` vs. `orderStatus`).

---

## 29. No Ocultar Errores

Nunca conviertas un fallo real en una respuesta aparentemente exitosa:

```http
❌ 200 OK
{ "success": false, "error": "Database unavailable" }
```

HTTP ya tiene semántica para comunicar errores — usala (`5xx`, `4xx` según corresponda).

---

## 30. Seguridad de Transporte y Headers

* HTTPS obligatorio en todo ambiente que no sea desarrollo local.
* `Strict-Transport-Security` en producción.
* CORS configurado explícitamente por origen permitido, nunca `*` junto con credenciales.
* Sanitizar/validar headers de entrada igual que el body.
* Rate limiting por IP/usuario/API key, con `429` + `Retry-After`.
* No exponer versiones de frameworks/servidores en headers (`X-Powered-By`, etc.) salvo necesidad justificada.

---

## 31. La API Debe Ser Predecible

Un desarrollador que conoce una parte de la API debería poder inferir razonablemente el resto:

```http
GET /users/42        GET /orders/918        GET /products/15
```

implica una lógica consistente para:

```http
PATCH /users/42       PATCH /orders/918       PATCH /products/15
```

Minimizá excepciones arbitrarias. **La sorpresa es deuda técnica.**

---

## 32. Checklist Previo a Mergear un Endpoint

Antes de agregar, modificar o revisar un endpoint, preguntate:

1. ¿Esto representa realmente un recurso?
2. ¿Existe un método HTTP cuya semántica ya represente esta operación?
3. ¿La URL identifica claramente el recurso?
4. ¿La operación respeta la semántica HTTP (safe/idempotente)?
5. ¿El cliente puede entender el contrato sin conocimiento implícito?
6. ¿Qué ocurre si la petición se repite?
7. ¿Qué ocurre si dos clientes modifican el mismo recurso a la vez?
8. ¿Qué ocurre si la respuesta se pierde en tránsito?
9. ¿Qué ocurre si una dependencia externa falla?
10. ¿La operación puede dejar el sistema en un estado parcialmente aplicado?
11. ¿La respuesta expone información que no debería exponerse?
12. ¿Un cliente existente seguirá funcionando después del cambio?
13. ¿La API sigue siendo consistente con el resto del sistema?
14. ¿Estoy usando HTTP o inventando un protocolo encima de HTTP?

---

## Principio Final

Una API REST bien diseñada no consiste en memorizar nombres de endpoints. Consiste en usar correctamente las semánticas existentes de:

```text
HTTP + Recursos + Representaciones + Estado + Cache + Contratos + Dominio
```

### Regla de Oro

> **Primero modelá correctamente el dominio y usá la semántica de HTTP; después agregá convenciones solo cuando resuelvan un problema real.**

La API debe ser **predecible, explícita, consistente, segura, observable y resistente a fallos** — no simplemente "una colección de endpoints que funcionan".
